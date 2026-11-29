import { randomBytes } from "node:crypto";

import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  checkRoleChange,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
  type WorkspaceDto,
  type WorkspaceMemberDto,
  type WorkspaceRole,
} from "@orbitcrm/contracts";
import { type Prisma, WorkspaceRole as PrismaWorkspaceRole } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { AuditService } from "../../common/audit/audit.service";
import { SessionService } from "../auth/session.service";
import { toApplicationRole } from "../../common/authorization/roles";
import { requireWorkspaceContext } from "../../common/tenancy/workspace-context";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";

@Injectable()
export class WorkspacesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async listWorkspaces(userId: string): Promise<WorkspaceDto[]> {
    const memberships = await this.prisma.workspaceMembership.findMany({
      where: { userId },
      include: {
        workspace: {
          include: {
            _count: { select: { memberships: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return memberships.map((membership) => ({
      createdAt: membership.workspace.createdAt.toISOString(),
      description: membership.workspace.description,
      id: membership.workspace.id,
      logoUrl: membership.workspace.logoUrl,
      memberCount: membership.workspace._count.memberships,
      name: membership.workspace.name,
      role: toApplicationRole(membership.role),
      slug: membership.workspace.slug,
      updatedAt: membership.workspace.updatedAt.toISOString(),
    }));
  }

  async getWorkspace(workspaceId: string, session: AuthenticatedSession): Promise<WorkspaceDto> {
    const context = requireWorkspaceContext(session);
    // Repeated context checks are intentional defense in depth against cross-tenant access. See ADR 0002.
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot access a different workspace");
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        _count: { select: { memberships: true } },
      },
    });

    if (!workspace) {
      throw new NotFoundException("Workspace not found");
    }

    return {
      createdAt: workspace.createdAt.toISOString(),
      description: workspace.description,
      id: workspace.id,
      logoUrl: workspace.logoUrl,
      memberCount: workspace._count.memberships,
      name: workspace.name,
      role: context.role,
      slug: workspace.slug,
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  async createWorkspace(userId: string, input: CreateWorkspaceInput): Promise<WorkspaceDto> {
    const slug = this.generateSlug(input.name);

    /*
     * The workspace and the creator's OWNER membership are created in one transaction so a
     * partially initialized workspace cannot be left without an owner.
     */
    const workspace = await this.prisma.$transaction(async (tx) => {
      return tx.workspace.create({
        data: {
          description: input.description ?? null,
          logoUrl: input.logoUrl ?? null,
          name: input.name,
          slug,
          memberships: {
            create: {
              role: PrismaWorkspaceRole.OWNER,
              userId,
            },
          },
        },
        include: {
          _count: { select: { memberships: true } },
        },
      });
    });

    return {
      createdAt: workspace.createdAt.toISOString(),
      description: workspace.description,
      id: workspace.id,
      logoUrl: workspace.logoUrl,
      memberCount: workspace._count.memberships,
      name: workspace.name,
      role: "OWNER",
      slug: workspace.slug,
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  async updateWorkspace(
    workspaceId: string,
    session: AuthenticatedSession,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceDto> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot update a different workspace");
    }

    if (
      Object.keys(input).length === 0 ||
      (!input.name && input.description === undefined && input.logoUrl === undefined)
    ) {
      throw new BadRequestException("No valid fields provided for update");
    }

    const data: Prisma.WorkspaceUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description;
    if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;

    const workspace = await this.prisma.workspace.update({
      where: { id: workspaceId },
      data,
      include: {
        _count: { select: { memberships: true } },
      },
    });

    return {
      createdAt: workspace.createdAt.toISOString(),
      description: workspace.description,
      id: workspace.id,
      logoUrl: workspace.logoUrl,
      memberCount: workspace._count.memberships,
      name: workspace.name,
      role: context.role,
      slug: workspace.slug,
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  async deleteWorkspace(workspaceId: string, session: AuthenticatedSession): Promise<void> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot delete a different workspace");
    }

    /*
     * A user cannot delete their only workspace: doing so would leave them without a workspace
     * context or any way back into the application, so another membership must exist first.
     */
    const otherMemberships = await this.prisma.workspaceMembership.count({
      where: {
        userId: context.user.id,
        workspaceId: { not: workspaceId },
      },
    });

    if (otherMemberships === 0) {
      throw new BadRequestException(
        "You cannot delete your only workspace. Please create or join another workspace first.",
      );
    }

    await this.prisma.workspace.delete({
      where: { id: workspaceId },
    });
  }

  async listMembers(
    workspaceId: string,
    session: AuthenticatedSession,
  ): Promise<WorkspaceMemberDto[]> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot list members of a different workspace");
    }

    const members = await this.prisma.workspaceMembership.findMany({
      where: { workspaceId },
      include: {
        user: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return members.map((m) => ({
      avatarUrl: m.user.avatarUrl,
      email: m.user.email,
      id: m.id,
      joinedAt: m.createdAt.toISOString(),
      name: m.user.name,
      role: toApplicationRole(m.role),
      userId: m.userId,
    }));
  }

  async updateMemberRole(
    workspaceId: string,
    targetUserId: string,
    session: AuthenticatedSession,
    newRole: WorkspaceRole,
  ): Promise<WorkspaceMemberDto> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot update roles in a different workspace");
    }

    const targetMembership = await this.prisma.workspaceMembership.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: targetUserId },
      },
    });

    if (!targetMembership) {
      throw new NotFoundException("Membership not found");
    }

    this.assertRoleChange(
      context.role,
      toApplicationRole(targetMembership.role),
      newRole,
      targetMembership.userId === session.user.id,
    );

    /*
     * A workspace must retain at least one Owner. Losing the last one would leave it with no member
     * authorized to manage roles or invite others, effectively orphaning the workspace.
     */
    if (targetMembership.role === PrismaWorkspaceRole.OWNER && newRole !== "OWNER") {
      const ownerCount = await this.prisma.workspaceMembership.count({
        where: {
          workspaceId,
          role: PrismaWorkspaceRole.OWNER,
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException("Cannot demote the last Owner of a workspace.");
      }
    }

    const updated = await this.prisma.workspaceMembership.update({
      where: { id: targetMembership.id },
      data: { role: newRole as PrismaWorkspaceRole },
      include: { user: true },
    });

    // Privilege changes invalidate the target's sessions so cached permissions cannot persist.
    await this.sessions.revokeAllForUser(updated.userId);
    this.auditEvent({
      action: "workspace.role_changed",
      actorId: session.user.id,
      classification: "SECURITY",
      metadata: { from: toApplicationRole(targetMembership.role), to: newRole },
      resourceId: updated.userId,
      resourceType: "workspace_member",
      workspaceId,
    });

    return {
      avatarUrl: updated.user.avatarUrl,
      email: updated.user.email,
      id: updated.id,
      joinedAt: updated.createdAt.toISOString(),
      name: updated.user.name,
      role: toApplicationRole(updated.role),
      userId: updated.userId,
    };
  }

  async removeMember(
    workspaceId: string,
    targetUserId: string,
    session: AuthenticatedSession,
  ): Promise<void> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot remove members from a different workspace");
    }

    const targetMembership = await this.prisma.workspaceMembership.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: targetUserId },
      },
    });

    if (!targetMembership) {
      throw new NotFoundException("Membership not found");
    }

    this.assertRoleChange(
      context.role,
      toApplicationRole(targetMembership.role),
      undefined,
      targetMembership.userId === session.user.id,
    );

    /*
     * A workspace must retain at least one Owner. Losing the last one would leave it with no member
     * authorized to manage roles or invite others, effectively orphaning the workspace.
     */
    if (targetMembership.role === PrismaWorkspaceRole.OWNER) {
      const ownerCount = await this.prisma.workspaceMembership.count({
        where: {
          workspaceId,
          role: PrismaWorkspaceRole.OWNER,
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException("Cannot remove the last Owner of a workspace.");
      }
    }

    await this.prisma.workspaceMembership.delete({
      where: { id: targetMembership.id },
    });

    await this.sessions.revokeAllForUser(targetUserId);
    this.auditEvent({
      action: "workspace.member_removed",
      actorId: session.user.id,
      classification: "SECURITY",
      resourceId: targetUserId,
      resourceType: "workspace_member",
      workspaceId,
    });
  }

  private auditEvent(input: Parameters<AuditService["emit"]>[0]): void {
    void this.audit.emit(input).catch(() => undefined);
  }

  private assertRoleChange(
    actor: WorkspaceRole,
    target: WorkspaceRole,
    next: WorkspaceRole | undefined,
    isSelf: boolean,
  ): void {
    const denial = checkRoleChange(actor, target, next, isSelf);

    if (denial === "ABOVE_OWN_ROLE") {
      throw new ForbiddenException("Cannot assign a role above your own");
    }

    if (denial === "OWNER_ONLY") {
      throw new ForbiddenException("Only Owners can grant the Owner role");
    }

    if (denial === "SELF_MODIFICATION") {
      throw new ForbiddenException("Cannot modify your own membership");
    }

    if (denial === "PEER_OR_HIGHER") {
      throw new ForbiddenException("Cannot manage a member with an equal or higher role");
    }
  }

  /*
   * Slugs are built from a normalized, truncated name plus a random suffix. NFKD normalization and
   * lowercasing make the base predictable, while the suffix avoids collisions between workspaces
   * that share a name.
   */
  private generateSlug(name: string): string {
    const base =
      name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "workspace";
    return `${base}-${randomBytes(4).toString("hex")}`.slice(0, 120);
  }
}
