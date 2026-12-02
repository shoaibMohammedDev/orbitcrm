import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type {
  CreateWorkspaceInput,
  UpdateMemberRoleInput,
  UpdateWorkspaceInput,
  WorkspaceDto,
  WorkspaceMemberDto,
} from "@orbitcrm/contracts";
import {
  createWorkspaceSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
} from "@orbitcrm/validation";

import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseUuidParam } from "../../common/validation/parse";
import { WorkspacesService } from "./workspaces.service";

@Controller("workspaces")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class WorkspacesController {
  constructor(@Inject(WorkspacesService) private readonly workspaces: WorkspacesService) {}

  @RequirePermissions("workspace:read")
  @Post()
  async createWorkspace(
    @Body() body: CreateWorkspaceInput,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceDto> {
    const parsed = createWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid workspace data");
    }
    return this.workspaces.createWorkspace(session.user.id, parsed.data);
  }

  @RequirePermissions("workspace:read")
  @Get()
  async listWorkspaces(@CurrentSession() session: AuthenticatedSession): Promise<WorkspaceDto[]> {
    return this.workspaces.listWorkspaces(session.user.id);
  }

  @Get("current")
  @RequirePermissions("workspace:read")
  async getCurrentWorkspace(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceDto> {
    return this.workspaces.getWorkspace(ctx.workspace.id, session);
  }

  @Get("current/members")
  @RequirePermissions("members:read")
  async listMembers(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceMemberDto[]> {
    return this.workspaces.listMembers(ctx.workspace.id, session);
  }

  @Patch("current")
  @RequirePermissions("workspace:update")
  async updateWorkspace(
    @Body() body: UpdateWorkspaceInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceDto> {
    const parsed = updateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid workspace update data");
    }
    return this.workspaces.updateWorkspace(ctx.workspace.id, session, parsed.data);
  }

  @Patch("current/members/:userId")
  @RequirePermissions("members:manage")
  async updateMemberRole(
    @Param("userId") userId: string,
    @Body() body: UpdateMemberRoleInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceMemberDto> {
    const parsed = updateMemberRoleSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid role data");
    }
    return this.workspaces.updateMemberRole(
      ctx.workspace.id,
      parseUuidParam(userId, "user id"),
      session,
      parsed.data.role,
    );
  }

  @Delete("current/members/:userId")
  @RequirePermissions("members:manage")
  async removeMember(
    @Param("userId") userId: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    return this.workspaces.removeMember(
      ctx.workspace.id,
      parseUuidParam(userId, "user id"),
      session,
    );
  }

  @Delete("current")
  @RequirePermissions("workspace:delete")
  async deleteWorkspace(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    return this.workspaces.deleteWorkspace(ctx.workspace.id, session);
  }
}
