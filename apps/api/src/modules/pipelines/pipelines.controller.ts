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
import type { CreatePipelineInput, PipelineDto, ReorderStagesInput } from "@orbitcrm/contracts";
import { createPipelineSchema, reorderStagesSchema } from "@orbitcrm/validation";

import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseUuidParam } from "../../common/validation/parse";
import { PipelinesService } from "./pipelines.service";

@Controller("pipelines")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class PipelinesController {
  constructor(@Inject(PipelinesService) private readonly pipelines: PipelinesService) {}

  @Get()
  @RequirePermissions("pipelines:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<PipelineDto[]> {
    return this.pipelines.list(ctx.workspace.id);
  }

  @Post()
  @RequirePermissions("pipelines:manage")
  async create(
    @Body() body: CreatePipelineInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PipelineDto> {
    const parsed = createPipelineSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid pipeline data");
    }

    return this.pipelines.create(ctx.workspace.id, parsed.data.name);
  }

  @Patch(":id/stages")
  @RequirePermissions("pipelines:manage")
  async reorder(
    @Param("id") id: string,
    @Body() body: ReorderStagesInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PipelineDto> {
    const parsed = reorderStagesSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid stage order");
    }

    return this.pipelines.reorder(ctx.workspace.id, parseUuidParam(id, "pipeline id"), parsed.data);
  }
}
