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
  CompanyDto,
  CreateCompanyInput,
  PaginatedResponse,
  UpdateCompanyInput,
} from "@orbitcrm/contracts";
import {
  companyListQuerySchema,
  createCompanySchema,
  updateCompanySchema,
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
import { CompaniesService } from "./companies.service";

@Controller("companies")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class CompaniesController {
  constructor(@Inject(CompaniesService) private readonly companies: CompaniesService) {}

  @Get()
  @RequirePermissions("companies:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<CompanyDto>> {
    const parsed = companyListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid company query");
    }
    return this.companies.list(ctx.workspace.id, parsed.data);
  }

  @Get(":id")
  @RequirePermissions("companies:read")
  get(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CompanyDto> {
    return this.companies.get(ctx.workspace.id, parseUuidParam(id, "company id"));
  }

  @Post()
  @RequirePermissions("companies:create")
  async create(
    @Body() body: CreateCompanyInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CompanyDto> {
    const parsed = createCompanySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid company data");
    }
    return this.companies.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("companies:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateCompanyInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CompanyDto> {
    const parsed = updateCompanySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid company data");
    }
    return this.companies.update(
      ctx.workspace.id,
      parseUuidParam(id, "company id"),
      session.user.id,
      parsed.data,
    );
  }
}
