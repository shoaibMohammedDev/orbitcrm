import { Inject, Injectable } from "@nestjs/common";
import type { AuditClassification, AuditEventDto, AuditEventPageDto } from "@orbitcrm/contracts";
import type { AuditEvent } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class AuditServiceQueries {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(input: {
    action?: string;
    classification?: AuditClassification;
    page: number;
    pageSize: number;
    resourceType?: string;
    workspaceId: string;
  }): Promise<AuditEventPageDto> {
    const where = scopedWhere(input.workspaceId, {
      ...(input.action ? { action: input.action } : {}),
      ...(input.classification ? { classification: input.classification } : {}),
      ...(input.resourceType ? { resourceType: input.resourceType } : {}),
    });

    const [records, total] = await this.prisma.$transaction(async (tx) => {
      // audit_events is RLS-protected (see the add_audit_events_rls migration). Set the
      // workspace GUC on this transaction so the policy applies to the list and count.
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${input.workspaceId}, true)`;

      const [records, total] = await Promise.all([
        tx.auditEvent.findMany({
          orderBy: { createdAt: "desc" },
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
          where,
        }),
        tx.auditEvent.count({ where }),
      ]);

      return [records, total] as const;
    });

    return {
      items: records.map(toDto),
      page: input.page,
      pageSize: input.pageSize,
      total,
    };
  }
}

function toDto(record: AuditEvent): AuditEventDto {
  return {
    action: record.action,
    actorId: record.actorId,
    classification: record.classification,
    correlationId: record.correlationId,
    createdAt: record.createdAt.toISOString(),
    id: record.id,
    metadata: record.metadata,
    resourceId: record.resourceId,
    resourceType: record.resourceType,
    workspaceId: record.workspaceId,
  };
}
