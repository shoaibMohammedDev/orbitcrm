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
  CreateTaskInput,
  PaginatedResponse,
  TaskDto,
  UpdateTaskInput,
} from "@orbitcrm/contracts";
import { createTaskSchema, taskListQuerySchema, updateTaskSchema } from "@orbitcrm/validation";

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
import { TasksService } from "./tasks.service";

@Controller("tasks")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class TasksController {
  constructor(@Inject(TasksService) private readonly tasks: TasksService) {}

  @Get()
  @RequirePermissions("tasks:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<TaskDto>> {
    const parsed = taskListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid task query");
    }
    return this.tasks.list(ctx.workspace.id, parsed.data);
  }

  @Post()
  @RequirePermissions("tasks:create")
  async create(
    @Body() body: CreateTaskInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<TaskDto> {
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid task data");
    return this.tasks.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("tasks:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateTaskInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<TaskDto> {
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid task data");
    return this.tasks.update(
      ctx.workspace.id,
      parseUuidParam(id, "task id"),
      session.user.id,
      parsed.data,
    );
  }
}
