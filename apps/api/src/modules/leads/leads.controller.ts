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
import type { CreateLeadInput, LeadDto, UpdateLeadInput } from "@orbitcrm/contracts";
import { createLeadSchema, updateLeadSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { LeadsService } from "./leads.service";

@Controller("leads")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class LeadsController {
  constructor(@Inject(LeadsService) private readonly leads: LeadsService) {}

  @Get()
  @RequirePermissions("leads:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<LeadDto[]> {
    return this.leads.list(ctx.workspace.id);
  }

  @Get(":id")
  @RequirePermissions("leads:read")
  get(@Param("id") id: string, @CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<LeadDto> {
    return this.leads.get(ctx.workspace.id, id);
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

  @Patch(":id")
  @RequirePermissions("leads:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateLeadInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<LeadDto> {
    const parsed = updateLeadSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid lead data");
    }

    return this.leads.update(ctx.workspace.id, id, parsed.data);
  }
}
