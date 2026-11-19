import { randomBytes } from "node:crypto";

import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
  type WorkspaceDto,
  type WorkspaceMemberDto,
  type WorkspaceRole,
} from "@orbitcrm/contracts";
import { Prisma, WorkspaceRole as PrismaWorkspaceRole } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { requireWorkspaceContext } from "../../common/tenancy/workspace-context";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";

@Injectable()
export class WorkspacesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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
      role: membership.role as WorkspaceRole,
      slug: membership.workspace.slug,
      updatedAt: membership.workspace.updatedAt.toISOString(),
    }));
  }

  async getWorkspace(
    workspaceId: string,
    session: AuthenticatedSession,
  ): Promise<WorkspaceDto> {
    const context = requireWorkspaceContext(session);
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

  async createWorkspace(
    userId: string,
    input: CreateWorkspaceInput,
  ): Promise<WorkspaceDto> {
    const slug = this.generateSlug(input.name);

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

  async deleteWorkspace(
    workspaceId: string,
    session: AuthenticatedSession,
  ): Promise<void> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot delete a different workspace");
    }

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
      role: m.role as WorkspaceRole,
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

    // Protect last OWNER
    if (targetMembership.role === PrismaWorkspaceRole.OWNER && newRole !== "OWNER") {
      const ownerCount = await this.prisma.workspaceMembership.count({
        where: {
          workspaceId,
          role: PrismaWorkspaceRole.OWNER,
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException(
          "Cannot demote the last Owner of a workspace.",
        );
      }
    }

    const updated = await this.prisma.workspaceMembership.update({
      where: { id: targetMembership.id },
      data: { role: newRole as PrismaWorkspaceRole },
      include: { user: true },
    });

    return {
      avatarUrl: updated.user.avatarUrl,
      email: updated.user.email,
      id: updated.id,
      joinedAt: updated.createdAt.toISOString(),
      name: updated.user.name,
      role: updated.role as WorkspaceRole,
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

    if (targetMembership.role === PrismaWorkspaceRole.OWNER) {
      const ownerCount = await this.prisma.workspaceMembership.count({
        where: {
          workspaceId,
          role: PrismaWorkspaceRole.OWNER,
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException(
          "Cannot remove the last Owner of a workspace.",
        );
      }
    }

    await this.prisma.workspaceMembership.delete({
      where: { id: targetMembership.id },
    });
  }

  private generateSlug(name: string): string {
    const base = name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "workspace";
    return `${base}-${randomBytes(4).toString("hex")}`.slice(0, 120);
  }
}