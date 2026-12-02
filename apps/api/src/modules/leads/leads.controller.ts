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
  ConvertLeadInput,
  CreateLeadInput,
  LeadConversionResult,
  LeadDto,
  PaginatedResponse,
  UpdateLeadInput,
} from "@orbitcrm/contracts";
import {
  bulkActionSchema,
  convertLeadSchema,
  createLeadSchema,
  leadExportQuerySchema,
  leadListQuerySchema,
  updateLeadSchema,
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
import { LeadsService } from "./leads.service";

interface CsvResponse {
  send(body: string): void;
  setHeader(name: string, value: string): void;
}

@Controller("leads")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class LeadsController {
  constructor(@Inject(LeadsService) private readonly leads: LeadsService) {}

  @Get()
  @RequirePermissions("leads:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<LeadDto>> {
    const parsed = leadListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid lead query");
    }
    return this.leads.list(ctx.workspace.id, parsed.data);
  }

  @Get("export")
  @RequirePermissions("leads:read")
  async export(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @Res() response: CsvResponse,
  ): Promise<void> {
    const parsed = leadExportQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid export query");
    }
    const csv = await this.leads.exportCsv(ctx.workspace.id, parsed.data);
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="leads.csv"');
    response.send(csv);
  }

  @Get(":id")
  @RequirePermissions("leads:read")
  get(@Param("id") id: string, @CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<LeadDto> {
    return this.leads.get(ctx.workspace.id, parseUuidParam(id, "lead id"));
  }

  @Post("bulk")
  @RequirePermissions("leads:update")
  async bulk(
    @Body() body: BulkActionInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<BulkActionResult> {
    const parsed = bulkActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid bulk action");
    }
    return this.leads.bulk(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Post(":id/convert")
  @RequirePermissions("leads:update")
  async convert(
    @Param("id") id: string,
    @Body() body: ConvertLeadInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<LeadConversionResult> {
    const parsed = convertLeadSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException("Invalid conversion data");
    }
    return this.leads.convert(
      ctx.workspace.id,
      session.user.id,
      parseUuidParam(id, "lead id"),
      parsed.data,
    );
  }

  @Post()
  @RequirePermissions("leads:create")
  async create(
    @Body() body: CreateLeadInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<LeadDto> {
    const parsed = createLeadSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid lead data");
    }
    return this.leads.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id/owner")
  @RequirePermissions("leads:update")
  async assignOwner(
    @Param("id") id: string,
    @Body() body: { ownerId: string | null },
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<LeadDto> {
    const parsed = updateOwnerSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid owner assignment");
    }
    return this.leads.assignOwner(
      ctx.workspace.id,
      parseUuidParam(id, "lead id"),
      session.user.id,
      parsed.data.ownerId,
    );
  }

  @Patch(":id")
  @RequirePermissions("leads:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateLeadInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<LeadDto> {
    const parsed = updateLeadSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid lead data");
    }
    return this.leads.update(
      ctx.workspace.id,
      parseUuidParam(id, "lead id"),
      session.user.id,
      parsed.data,
    );
  }
}
