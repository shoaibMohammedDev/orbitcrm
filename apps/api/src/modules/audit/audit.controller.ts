import { Controller, Get, Inject, Query, UseGuards } from "@nestjs/common";
import type { AuditClassification, AuditEventDto } from "@orbitcrm/contracts";
import { auditQuerySchema } from "@orbitcrm/validation";

import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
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
  ): Promise<AuditEventDto[]> {
    const parsed = auditQuerySchema.safeParse(query);
    const data = parsed.success ? parsed.data : undefined;

    return this.audit.list({
      ...(data?.action ? { action: data.action } : {}),
      ...(data?.classification
        ? { classification: data.classification as AuditClassification }
        : {}),
      ...(data?.resourceType ? { resourceType: data.resourceType } : {}),
      workspaceId: ctx.workspace.id,
    });
  }
}
