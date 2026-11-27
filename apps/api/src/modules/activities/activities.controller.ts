import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { ActivityDto, CreateActivityInput, UpdateActivityInput } from "@orbitcrm/contracts";
import { createActivitySchema, updateActivitySchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { ActivitiesService } from "./activities.service";

@Controller("activities")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ActivitiesController {
  constructor(@Inject(ActivitiesService) private readonly activities: ActivitiesService) {}

  @Get()
  @RequirePermissions("activities:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<ActivityDto[]> {
    return this.activities.list(ctx.workspace.id);
  }

  @Post()
  @RequirePermissions("activities:create")
  async create(
    @Body() body: CreateActivityInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ActivityDto> {
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid activity data");
    return this.activities.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("activities:update")
  async update(
    @Body() body: UpdateActivityInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
    @Param("id") id: string,
  ): Promise<ActivityDto> {
    const parsed = updateActivitySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid activity data");
    return this.activities.update(ctx.workspace.id, id, session.user.id, parsed.data);
  }
}
