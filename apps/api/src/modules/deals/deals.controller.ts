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
  Res,
  UseGuards,
} from "@nestjs/common";
import type {
  BulkActionInput,
  BulkActionResult,
  CreateDealInput,
  DealDto,
  DealStageTotal,
  PaginatedResponse,
  UpdateDealInput,
} from "@orbitcrm/contracts";
import {
  bulkActionSchema,
  createDealSchema,
  dealExportQuerySchema,
  dealListQuerySchema,
  moveDealStageSchema,
  updateDealSchema,
  updateOwnerSchema,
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
import { DealsService } from "./deals.service";

interface CsvResponse {
  send(body: string): void;
  setHeader(name: string, value: string): void;
}

@Controller("deals")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class DealsController {
  constructor(@Inject(DealsService) private readonly deals: DealsService) {}

  @Get()
  @RequirePermissions("deals:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<DealDto>> {
    const parsed = dealListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid deal query");
    }
    return this.deals.list(ctx.workspace.id, parsed.data);
  }

  @Get("by-stage")
  @RequirePermissions("deals:read")
  byStage(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<DealStageTotal[]> {
    return this.deals.byStage(ctx.workspace.id);
  }

  @Get("export")
  @RequirePermissions("deals:read")
  async export(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @Res() response: CsvResponse,
  ): Promise<void> {
    const parsed = dealExportQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid export query");
    }
    const csv = await this.deals.exportCsv(ctx.workspace.id, parsed.data);
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="deals.csv"');
    response.send(csv);
  }

  @Get(":id")
  @RequirePermissions("deals:read")
  get(@Param("id") id: string, @CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<DealDto> {
    return this.deals.get(ctx.workspace.id, parseUuidParam(id, "deal id"));
  }

  @Post("bulk")
  @RequirePermissions("deals:update")
  async bulk(
    @Body() body: BulkActionInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<BulkActionResult> {
    const parsed = bulkActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid bulk action");
    }
    return this.deals.bulk(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Post(":id/stage")
  @RequirePermissions("deals:update")
  async moveStage(
    @Param("id") id: string,
    @Body() body: { stageId: string },
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<DealDto> {
    const parsed = moveDealStageSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid stage move");
    }
    return this.deals.moveStage(
      ctx.workspace.id,
      parseUuidParam(id, "deal id"),
      session.user.id,
      parsed.data.stageId,
    );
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

  @Patch(":id/owner")
  @RequirePermissions("deals:update")
  async assignOwner(
    @Param("id") id: string,
    @Body() body: { ownerId: string | null },
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<DealDto> {
    const parsed = updateOwnerSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid owner assignment");
    }
    return this.deals.assignOwner(
      ctx.workspace.id,
      parseUuidParam(id, "deal id"),
      session.user.id,
      parsed.data.ownerId,
    );
  }

  @Patch(":id")
  @RequirePermissions("deals:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateDealInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<DealDto> {
    const parsed = updateDealSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid deal data");
    }
    return this.deals.update(
      ctx.workspace.id,
      parseUuidParam(id, "deal id"),
      session.user.id,
      parsed.data,
    );
  }
}
