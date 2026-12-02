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
import { RedisService } from "../../infrastructure/redis/redis.service";
import { getCookie } from "../../common/http/cookies";

// Redis key TTL strictly matches the session expiry (7 days = 604800 seconds).
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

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

/*
 * The strictly-typed, minimal session payload cached in Redis. It intentionally contains no PII
 * (no email, name, IP, or user agent): profile data is hydrated from Postgres on validation.
 */
export interface SessionCachePayload {
  userId: string;
  workspaceId: string;
  createdAt: number;
  deviceId: string;
}

/*
 * SessionService uses Upstash Redis as the sole source of truth for active session validity.
 * The Postgres `sessions` table is kept only as an immutable audit log (device list, IP, user
 * agent, last-used timestamps). Redis holds a minimal payload plus a per-user index of session
 * ids so list/revoke-all remain O(1) without scanning.
 */
@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
  ) {}

  async create(userId: string, context: CreateSessionContext = {}): Promise<CreatedSession> {
    const memberships = await this.prisma.workspaceMembership.findMany({
      where: { userId },
      select: { workspaceId: true },
    });

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    // A user with exactly one membership starts with it active; otherwise selection is required.
    const activeWorkspaceId =
      memberships.length === 1 ? (memberships[0]?.workspaceId ?? null) : null;

    // 1. Audit log (Postgres): immutable record powering the device/session list UI.
    const record = await this.prisma.session.create({
      data: {
        activeWorkspaceId,
        expiresAt,
        tokenHash,
        userId,
        ...(context.ipAddress ? { ipAddress: context.ipAddress.slice(0, 64) } : {}),
        ...(context.userAgent ? { userAgent: context.userAgent.slice(0, 512) } : {}),
      },
      include: sessionInclude,
    });

    // 2. Active session (Redis): sole source of truth for validity. Minimal payload only.
    const payload: SessionCachePayload = {
      userId,
      workspaceId: activeWorkspaceId ?? "",
      createdAt: Date.now(),
      deviceId: randomBytes(16).toString("hex"),
    };
    await this.redis.setSession(tokenHash, payload, SESSION_TTL_SECONDS);
    await this.redis.addSessionToUserIndex(userId, tokenHash);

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

    const tokenHash = hashToken(token);

    // Validity is decided exclusively by Redis. A miss means the session does not exist / was
    // revoked; no DB fallback. Upstash errors propagate (fail closed) rather than bypassing auth.
    const payload = await this.redis.getSession<SessionCachePayload>(tokenHash);
    if (!payload) {
      return null;
    }

    // Profile and memberships are hydrated from Postgres; they are never cached in Redis (no PII).
    const record = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: sessionInclude,
    });

    const now = Date.now();

    // Reconcile the Redis entry against the audit log: revocation, absolute expiry, and idle
    // expiry are all enforced here so a stolen idle cookie cannot be replayed indefinitely.
    if (
      !record ||
      record.revokedAt ||
      record.expiresAt.getTime() <= now ||
      record.lastUsedAt.getTime() <= now - SESSION_IDLE_TTL_MS
    ) {
      await this.redis.deleteSession(tokenHash);
      return null;
    }

    // Throttle the activity write so validation stays cheap; lastUsedAt powers both idle
    // expiry and the device list shown in account settings.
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

    const tokenHash = hashToken(token);

    // Instant invalidation: the Redis key is deleted so the very next request fails validation.
    await this.redis.deleteSession(tokenHash);

    await this.prisma.session.updateMany({
      where: { revokedAt: null, tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    const tokenHashes = await this.redis.getUserSessions(userId);
    for (const tokenHash of tokenHashes) {
      await this.redis.deleteSession(tokenHash);
    }
    await this.redis.clearUserSessions(userId);

    await this.prisma.session.updateMany({
      where: { revokedAt: null, userId },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllExcept(userId: string, currentSessionId: string): Promise<number> {
    // currentSessionId is the Postgres session id; resolve its tokenHash for the Redis index.
    const current = await this.prisma.session.findUnique({
      where: { id: currentSessionId },
      select: { tokenHash: true },
    });
    const currentHash = current?.tokenHash;

    const tokenHashes = await this.redis.getUserSessions(userId);
    let revoked = 0;
    for (const tokenHash of tokenHashes) {
      if (tokenHash !== currentHash) {
        await this.redis.deleteSession(tokenHash);
        revoked += 1;
      }
    }
    await this.redis.setUserSessions(
      userId,
      currentHash ? tokenHashes.filter((hash) => hash === currentHash) : [],
    );

    await this.prisma.session.updateMany({
      where: { id: { not: currentSessionId }, revokedAt: null, userId },
      data: { revokedAt: new Date() },
    });

    return revoked;
  }

  async listForUser(userId: string, currentSessionId: string): Promise<AccountSessionDto[]> {
    // Served from the audit log; the device list needs IP/user-agent/last-used, which are PII and
    // therefore never stored in Redis.
    const records = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        // Idle-expired rows remain in the audit log, but must not appear as active devices.
        lastUsedAt: { gt: new Date(Date.now() - SESSION_IDLE_TTL_MS) },
      },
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
    const record = await this.prisma.session.findFirst({
      where: { id, revokedAt: null, userId },
      select: { tokenHash: true },
    });

    if (!record) {
      return false;
    }

    await this.redis.deleteSession(record.tokenHash);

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

    // sessionId is the Postgres session id; the Redis entry is keyed by tokenHash.
    const record = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: { expiresAt: true, lastUsedAt: true, revokedAt: true, tokenHash: true },
    });

    if (
      !record ||
      record.revokedAt ||
      record.expiresAt.getTime() <= Date.now() ||
      record.lastUsedAt.getTime() <= Date.now() - SESSION_IDLE_TTL_MS
    ) {
      throw new AuthError("session_expired", "Your session has expired", 401);
    }

    const payload = await this.redis.getSession<SessionCachePayload>(record.tokenHash);
    if (!payload) {
      throw new AuthError("session_expired", "Your session has expired", 401);
    }

    // Keep the cache entry alive only for the remaining absolute lifetime; never extend the
    // server-side session past its audit-log expiry just because the workspace changed.
    const remainingTtlSeconds = Math.max(
      1,
      Math.floor((record.expiresAt.getTime() - Date.now()) / 1000),
    );
    await this.redis.setSession(record.tokenHash, { ...payload, workspaceId }, remainingTtlSeconds);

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

    const fresh = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: sessionInclude,
    });

    if (!fresh) {
      throw new AuthError("session_expired", "Your session has expired", 401);
    }

    return toAuthenticatedSession(fresh);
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

// Only the SHA-256 digest is used as the Redis key and audit tokenHash; the raw token exists
// solely in the response cookie.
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
