import { Controller, Get, Inject, Param, Patch, UseGuards } from "@nestjs/common";
import type { NotificationDto } from "@orbitcrm/contracts";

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
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  @RequirePermissions("notifications:read")
  list(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<NotificationDto[]> {
    return this.notifications.list(ctx.workspace.id, session.user.id);
  }

  @Patch("read-all")
  @RequirePermissions("notifications:manage")
  async markAllRead(
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.notifications.markAllRead(ctx.workspace.id, session.user.id);
  }

  @Patch(":id/read")
  @RequirePermissions("notifications:manage")
  async markRead(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.notifications.markRead(
      ctx.workspace.id,
      session.user.id,
      parseUuidParam(id, "notification id"),
    );
  }
}
