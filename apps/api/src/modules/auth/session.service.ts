import { createHash, randomBytes } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import type { AccountSessionDto, AuthSession, AuthWorkspace } from "@orbitcrm/contracts";
import type { Prisma } from "@orbitcrm/database";

import {
  SESSION_ACTIVITY_WRITE_INTERVAL_MS,
  SESSION_COOKIE_NAME,
  SESSION_IDLE_TTL_MS,
  SESSION_TTL_MS,
} from "../../common/auth/auth.constants";
import { AuthError } from "../../common/auth/auth.error";
import { toApplicationRole } from "../../common/authorization/roles";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { getCookie } from "../../common/http/cookies";

const sessionInclude = {
  user: {
    include: {
      memberships: {
        include: { workspace: true },
        orderBy: { createdAt: "asc" },
      },
    },
  },
} satisfies Prisma.SessionInclude;

type SessionRecord = Prisma.SessionGetPayload<{ include: typeof sessionInclude }>;

export interface CreateSessionContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface CreatedSession {
  expiresAt: Date;
  session: AuthenticatedSession;
  token: string;
}

@Injectable()
export class SessionService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, context: CreateSessionContext = {}): Promise<CreatedSession> {
    const memberships = await this.prisma.workspaceMembership.findMany({
      where: { userId },
      select: { workspaceId: true },
    });

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    // A user with exactly one membership starts with it active; otherwise selection is required.
    const activeWorkspaceId =
      memberships.length === 1 ? (memberships[0]?.workspaceId ?? null) : null;

    // Client-supplied context is truncated before storage; raw values are not kept.
    const record = await this.prisma.session.create({
      data: {
        activeWorkspaceId,
        expiresAt,
        tokenHash: hashToken(token),
        userId,
        ...(context.ipAddress ? { ipAddress: context.ipAddress.slice(0, 64) } : {}),
        ...(context.userAgent ? { userAgent: context.userAgent.slice(0, 512) } : {}),
      },
      include: sessionInclude,
    });

    return {
      expiresAt: record.expiresAt,
      session: toAuthenticatedSession(record),
      token,
    };
  }

  async validateToken(token: string | undefined): Promise<AuthenticatedSession | null> {
    if (!token || token.length > 512) {
      return null;
    }

    const now = Date.now();
    const record = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: sessionInclude,
    });

    if (
      !record ||
      record.revokedAt ||
      record.expiresAt.getTime() <= now ||
      record.lastUsedAt.getTime() <= now - SESSION_IDLE_TTL_MS
    ) {
      return null;
    }

    // Throttle the write so validation stays cheap; lastUsedAt powers idle expiry and device UX.
    if (record.lastUsedAt.getTime() <= now - SESSION_ACTIVITY_WRITE_INTERVAL_MS) {
      await this.prisma.session.updateMany({
        where: { id: record.id, revokedAt: null },
        data: { lastUsedAt: new Date(now) },
      });
    }

    return toAuthenticatedSession(record);
  }

  async validateCookieHeader(
    cookieHeader: string | undefined,
  ): Promise<AuthenticatedSession | null> {
    return this.validateToken(getCookie(cookieHeader, SESSION_COOKIE_NAME));
  }

  async revokeToken(token: string | undefined): Promise<void> {
    if (!token || token.length > 512) {
      return;
    }

    await this.prisma.session.updateMany({
      where: {
        revokedAt: null,
        tokenHash: hashToken(token),
      },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { revokedAt: null, userId },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllExcept(userId: string, currentSessionId: string): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: { id: { not: currentSessionId }, revokedAt: null, userId },
      data: { revokedAt: new Date() },
    });

    return result.count;
  }

  async listForUser(userId: string, currentSessionId: string): Promise<AccountSessionDto[]> {
    const records = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        expiresAt: true,
        id: true,
        ipAddress: true,
        lastUsedAt: true,
        userAgent: true,
      },
    });

    return records.map((record) => ({
      createdAt: record.createdAt.toISOString(),
      current: record.id === currentSessionId,
      expiresAt: record.expiresAt.toISOString(),
      id: record.id,
      ipAddress: record.ipAddress,
      lastUsedAt: record.lastUsedAt.toISOString(),
      userAgent: record.userAgent,
    }));
  }

  async revokeById(id: string, userId: string): Promise<boolean> {
    const updated = await this.prisma.session.updateMany({
      where: { id, revokedAt: null, userId },
      data: { revokedAt: new Date() },
    });

    return updated.count === 1;
  }

  // Switching revalidates membership and that the session is still live before persisting.
  async setActiveWorkspace(
    sessionId: string,
    userId: string,
    workspaceId: string,
  ): Promise<AuthenticatedSession> {
    const membership = await this.prisma.workspaceMembership.findUnique({
      where: {
        workspaceId_userId: {
          userId,
          workspaceId,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new AuthError("workspace_forbidden", "You are not a member of this workspace", 403);
    }

    const updated = await this.prisma.session.updateMany({
      where: {
        expiresAt: { gt: new Date() },
        id: sessionId,
        revokedAt: null,
        userId,
      },
      data: { activeWorkspaceId: workspaceId },
    });

    if (updated.count !== 1) {
      throw new AuthError("session_expired", "Your session has expired", 401);
    }

    const record = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: sessionInclude,
    });

    if (!record) {
      throw new AuthError("session_expired", "Your session has expired", 401);
    }

    return toAuthenticatedSession(record);
  }

  toContract(session: AuthenticatedSession): AuthSession {
    return {
      activeWorkspace: session.activeWorkspace,
      expiresAt: session.expiresAt.toISOString(),
      memberships: session.memberships,
      user: session.user,
    };
  }
}

// Only the SHA-256 digest is persisted; the raw token exists solely in the response cookie.
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function toAuthenticatedSession(record: SessionRecord): AuthenticatedSession {
  const memberships: AuthWorkspace[] = record.user.memberships.map((membership) => ({
    description: membership.workspace.description,
    id: membership.workspace.id,
    logoUrl: membership.workspace.logoUrl,
    name: membership.workspace.name,
    role: toApplicationRole(membership.role),
    slug: membership.workspace.slug,
  }));

  const activeWorkspace = record.activeWorkspaceId
    ? (memberships.find((workspace) => workspace.id === record.activeWorkspaceId) ?? null)
    : null;

  return {
    activeWorkspace,
    expiresAt: record.expiresAt,
    memberships,
    sessionId: record.id,
    user: {
      avatarUrl: record.user.avatarUrl,
      email: record.user.email,
      emailVerifiedAt: record.user.emailVerifiedAt?.toISOString() ?? null,
      id: record.user.id,
      name: record.user.name,
    },
  };
}
