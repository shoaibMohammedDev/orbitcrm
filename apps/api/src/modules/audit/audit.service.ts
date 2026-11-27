import { Inject, Injectable } from "@nestjs/common";
import type { AuditClassification, AuditEventDto } from "@orbitcrm/contracts";
import type { AuditEvent } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class AuditServiceQueries {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(input: {
    action?: string;
    classification?: AuditClassification;
    resourceType?: string;
    workspaceId: string;
  }): Promise<AuditEventDto[]> {
    const records = await this.prisma.auditEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      where: scopedWhere(input.workspaceId, {
        ...(input.action ? { action: input.action } : {}),
        ...(input.classification ? { classification: input.classification } : {}),
        ...(input.resourceType ? { resourceType: input.resourceType } : {}),
      }),
    });
    return records.map(toDto);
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
