import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type {
  ActivityDto,
  CreateActivityInput,
  PaginatedResponse,
  UpdateActivityInput,
} from "@orbitcrm/contracts";
import {
  activityListQuerySchema,
  createActivitySchema,
  updateActivitySchema,
} from "@orbitcrm/validation";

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
import { ActivitiesService } from "./activities.service";

@Controller("activities")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ActivitiesController {
  constructor(@Inject(ActivitiesService) private readonly activities: ActivitiesService) {}

  @Get()
  @RequirePermissions("activities:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<ActivityDto>> {
    const parsed = activityListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid activity query");
    }
    return this.activities.list(ctx.workspace.id, parsed.data);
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
    const activityId = parseUuidParam(id, "activity id");
    return this.activities.update(ctx.workspace.id, activityId, session.user.id, parsed.data);
  }
}
