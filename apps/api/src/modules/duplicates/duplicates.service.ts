import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { DuplicateCandidateDto, MergeRequestInput } from "@orbitcrm/contracts";

import { AuditService } from "../../common/audit/audit.service";
import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

type NormalizedRecord = { email: string | null; id: string; name: string | null };
type SupportedEntity = "lead" | "company" | "contact";

@Injectable()
export class DuplicatesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TenantPrisma) private readonly tenant: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /*
   * Duplicate detection groups records by normalized email, falling back to name when no
   * email exists. The first record in each group acts as the implicit primary; later matches
   * are returned as candidates so the caller can decide whether to merge them.
   */
  async candidates(workspaceId: string, entityType: string): Promise<DuplicateCandidateDto[]> {
    const records = await this.fetchRecords(workspaceId, entityType);
    const groups = new Map<string, NormalizedRecord[]>();

    for (const record of records) {
      const key = this.normalize(record.email ?? record.name ?? "");
      if (!key) continue;
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }

    return [...groups.entries()]
      .filter(([, items]) => items.length > 1)
      .flatMap(([key, items]) =>
        items.slice(1).map((item) => ({
          entityType,
          matchedOn: key,
          recordId: item.id,
          summary: item.name ?? item.email ?? item.id,
        })),
      );
  }

  /**
   * Removes a duplicate record after recording the merge in the audit log.
   *
   * @remarks No field-level merge occurs: the primary record is an audit label only and is
   * left unchanged. Deletion is final and is not reversed by this service.
   */
  async merge(workspaceId: string, actorId: string, input: MergeRequestInput): Promise<void> {
    if (!["lead", "company", "contact"].includes(input.entityType)) {
      throw new NotFoundException("Unsupported entity type");
    }

    const entityType = input.entityType as SupportedEntity;
    const records = await this.fetchRecords(workspaceId, entityType);
    const primary = records.find((record) => record.id === input.primaryId);
    const secondary = records.find((record) => record.id === input.secondaryId);

    if (!primary || !secondary) {
      throw new NotFoundException("One or both records were not found in this workspace");
    }

    // The audit entry is emitted before deletion so the removed values remain reviewable.
    await this.audit.emit({
      action: "duplicate.merge",
      actorId,
      classification: "BUSINESS",
      metadata: {
        matchedOn: this.normalize(secondary.email ?? secondary.name ?? ""),
        primary: { email: primary.email, id: primary.id, name: primary.name },
        secondary: { email: secondary.email, id: secondary.id, name: secondary.name },
      },
      resourceId: primary.id,
      resourceType: entityType,
      workspaceId,
    });

    if (entityType === "lead") {
      await this.tenant.lead.delete({ where: { id: secondary.id } });
    } else if (entityType === "company") {
      await this.prisma.company.delete({ where: { id: secondary.id } });
    } else {
      await this.prisma.contact.delete({ where: { id: secondary.id } });
    }
  }

  private async fetchRecords(workspaceId: string, entityType: string): Promise<NormalizedRecord[]> {
    const where = scopedWhere(workspaceId);

    if (entityType === "lead") {
      const records = await this.tenant.lead.findMany({ take: boundedTake(), where });
      return records.map((record) => ({ email: record.email, id: record.id, name: record.name }));
    }
    if (entityType === "company") {
      const records = await this.prisma.company.findMany({ take: boundedTake(), where });
      return records.map((record) => ({ email: record.domain, id: record.id, name: record.name }));
    }
    if (entityType === "contact") {
      const records = await this.prisma.contact.findMany({ take: boundedTake(), where });
      return records.map((record) => ({ email: record.email, id: record.id, name: record.name }));
    }
    throw new NotFoundException("Unsupported entity type");
  }

  // This normalization defines equality for duplicate detection; changing it reclassifies matches.
  private normalize(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
}
