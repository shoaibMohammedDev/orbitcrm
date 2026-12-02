import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { CreateTeamInput, TeamDto, TeamMemberDto } from "@orbitcrm/contracts";
import { createTeamSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseUuidParam } from "../../common/validation/parse";
import { TeamsService } from "./teams.service";

@Controller("teams")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class TeamsController {
  constructor(@Inject(TeamsService) private readonly teams: TeamsService) {}

  @Get()
  @RequirePermissions("teams:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<TeamDto[]> {
    return this.teams.list(ctx.workspace.id);
  }

  @Get(":id/members")
  @RequirePermissions("teams:read")
  members(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<TeamMemberDto[]> {
    return this.teams.members(ctx.workspace.id, parseUuidParam(id, "team id"));
  }

  @Post()
  @RequirePermissions("teams:manage")
  async create(
    @Body() body: CreateTeamInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<TeamDto> {
    const parsed = createTeamSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid team data");
    return this.teams.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Post(":id/members/:userId")
  @RequirePermissions("teams:manage")
  async addMember(
    @Param("id") id: string,
    @Param("userId") userId: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.teams.addMember(
      ctx.workspace.id,
      parseUuidParam(id, "team id"),
      session.user.id,
      parseUuidParam(userId, "user id"),
      false,
    );
  }

  @Delete(":id/members/:userId")
  @RequirePermissions("teams:manage")
  async removeMember(
    @Param("id") id: string,
    @Param("userId") userId: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.teams.removeMember(
      ctx.workspace.id,
      parseUuidParam(id, "team id"),
      session.user.id,
      parseUuidParam(userId, "user id"),
    );
  }
}
