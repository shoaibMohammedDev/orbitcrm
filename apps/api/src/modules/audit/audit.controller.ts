import { Controller, Get, Inject, Query, UseGuards } from "@nestjs/common";
import type { AuditEventPageDto } from "@orbitcrm/contracts";
import { auditQuerySchema } from "@orbitcrm/validation";

import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseOrBadRequest } from "../../common/validation/parse";
import { AuditServiceQueries } from "./audit.service";

@Controller("audit")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class AuditController {
  constructor(@Inject(AuditServiceQueries) private readonly audit: AuditServiceQueries) {}

  @Get()
  @RequirePermissions("audit:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<AuditEventPageDto> {
    const data = parseOrBadRequest(auditQuerySchema, query, "Invalid audit query");

    return this.audit.list({
      ...(data.action ? { action: data.action } : {}),
      ...(data.classification ? { classification: data.classification } : {}),
      ...(data.resourceType ? { resourceType: data.resourceType } : {}),
      page: data.page,
      pageSize: data.pageSize,
      workspaceId: ctx.workspace.id,
    });
  }
}
