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
import type {
  CreateDealInput,
  DealDto,
  DealStageTotal,
  UpdateDealInput,
} from "@orbitcrm/contracts";
import { createDealSchema, updateDealSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { DealsService } from "./deals.service";

@Controller("deals")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class DealsController {
  constructor(@Inject(DealsService) private readonly deals: DealsService) {}

  @Get()
  @RequirePermissions("deals:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<DealDto[]> {
    return this.deals.list(ctx.workspace.id);
  }

  @Get("by-stage")
  @RequirePermissions("deals:read")
  byStage(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<DealStageTotal[]> {
    return this.deals.byStage(ctx.workspace.id);
  }

  @Get(":id")
  @RequirePermissions("deals:read")
  get(@Param("id") id: string, @CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<DealDto> {
    return this.deals.get(ctx.workspace.id, id);
  }

  @Post()
  @RequirePermissions("deals:create")
  async create(
    @Body() body: CreateDealInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<DealDto> {
    const parsed = createDealSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid deal data");
    }

    return this.deals.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("deals:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateDealInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<DealDto> {
    const parsed = updateDealSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid deal data");
    }

    return this.deals.update(ctx.workspace.id, id, parsed.data);
  }
}
