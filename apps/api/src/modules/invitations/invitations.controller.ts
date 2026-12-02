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
import type {
  CreateInvitationInput,
  InvitationPreviewDto,
  WorkspaceInvitationDto,
} from "@orbitcrm/contracts";
import { inviteMemberSchema, invitationTokenSchema } from "@orbitcrm/validation";

import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { parseOrBadRequest, parseUuidParam } from "../../common/validation/parse";
import { InvitationsService } from "./invitations.service";

@Controller()
export class InvitationsController {
  constructor(@Inject(InvitationsService) private readonly invitations: InvitationsService) {}

  @Post("workspaces/current/invitations")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions("invitations:create")
  async createInvitation(
    @Body() body: CreateInvitationInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<{ inviteToken: string; invitation: WorkspaceInvitationDto }> {
    const parsed = inviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid invitation data");
    }
    return this.invitations.createInvitation(ctx.workspace.id, session, parsed.data);
  }

  @Get("workspaces/current/invitations")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions("invitations:manage")
  async listInvitations(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WorkspaceInvitationDto[]> {
    return this.invitations.listInvitations(ctx.workspace.id, session);
  }

  @Delete("workspaces/current/invitations/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions("invitations:manage")
  async cancelInvitation(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    return this.invitations.cancelInvitation(
      ctx.workspace.id,
      parseUuidParam(id, "invitation id"),
      session,
    );
  }

  @Get("invitations/:token")
  @SkipPermissions()
  @UseGuards(SessionAuthGuard)
  async previewInvitation(@Param("token") token: string): Promise<InvitationPreviewDto> {
    return this.invitations.previewInvitation(
      parseOrBadRequest(invitationTokenSchema, token, "Invalid invitation token"),
    );
  }

  @Post("invitations/:token/accept")
  @SkipPermissions()
  @UseGuards(SessionAuthGuard)
  async acceptInvitation(
    @Param("token") token: string,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<{ workspaceId: string; workspaceName: string }> {
    return this.invitations.acceptInvitation(
      parseOrBadRequest(invitationTokenSchema, token, "Invalid invitation token"),
      session,
    );
  }
}
