import { Inject, Injectable } from "@nestjs/common";

import { AuditService } from "../../common/audit/audit.service";
import { PrismaService } from "../../infrastructure/database/prisma.service";

/*
 * Auth and account events are workspace-scoped in the audit schema. The user's first
 * membership is used so events can be recorded even before a workspace is active.
 */
@Injectable()
export class AuthAuditService {
  constructor(
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async security(input: {
    action: string;
    actorId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const membership = await this.prisma.workspaceMembership.findFirst({
        where: { userId: input.actorId },
        orderBy: { createdAt: "asc" },
        select: { workspaceId: true },
      });

      if (!membership) {
        return;
      }

      await this.audit.emit({
        action: input.action,
        actorId: input.actorId,
        classification: "SECURITY",
        ...(input.metadata ? { metadata: input.metadata } : {}),
        resourceId: input.actorId,
        resourceType: "user",
        workspaceId: membership.workspaceId,
      });
    } catch {
      // Auditing must not turn a successful authentication into a failed request.
    }
  }
}
