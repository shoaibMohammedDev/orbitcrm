import { Controller, Get, Inject, Param, UseGuards } from "@nestjs/common";
import type { ReportResult } from "@orbitcrm/contracts";

import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { ReportsService } from "./reports.service";

@Controller("reports")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(@Inject(ReportsService) private readonly reports: ReportsService) {}

  @Get()
  @RequirePermissions("reports:read")
  list() {
    return this.reports.listReports();
  }

  @Get(":report")
  @RequirePermissions("reports:read")
  get(
    @Param("report") report: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<ReportResult> {
    return this.reports.get(ctx.workspace.id, report);
  }
}
