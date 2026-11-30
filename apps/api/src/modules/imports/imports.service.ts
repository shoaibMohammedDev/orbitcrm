import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ImportJobDto } from "@orbitcrm/contracts";
import type { ImportJob } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

type SupportedEntity = "lead" | "company" | "contact";

@Injectable()
export class ImportsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TenantPrisma) private readonly tenant: TenantPrisma,
  ) {}

  async list(workspaceId: string): Promise<ImportJobDto[]> {
    const records = await this.prisma.importJob.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });
    return records.map(toDto);
  }

  async preview(
    workspaceId: string,
    actorId: string,
    entityType: string,
    fileName: string,
    csv: string,
    commit: boolean,
  ) {
    if (!["lead", "company", "contact"].includes(entityType)) {
      throw new NotFoundException("Unsupported entity type");
    }

    const rows = parseCsv(csv);
    const job = await this.prisma.importJob.create({
      data: {
        createdById: actorId,
        entityType,
        fileName,
        status: commit ? "PROCESSING" : "PENDING",
        totalRows: rows.length,
        workspaceId,
      },
    });

    if (!commit) {
      return { job: toDto(job), rows: rows.slice(0, 5) };
    }

    let processed = 0;
    const errors: { row: number; message: string }[] = [];

    for (const [index, row] of rows.entries()) {
      try {
        await this.insertRow(workspaceId, actorId, entityType as SupportedEntity, row);
        processed += 1;
      } catch (error) {
        errors.push({
          message: error instanceof Error ? error.message : "Invalid row",
          // Line 1 is the header, so row numbers are 1-based from index + 2.
          row: index + 2,
        });
      }
    }

    /*
     * Per-row failures are collected in the error report but do not fail the job: a partially
     * imported file still ends COMPLETED, so callers must inspect errorReport for skipped rows.
     */
    const updated = await this.prisma.importJob.update({
      data: { errorReport: errors as never, processedRows: processed, status: "COMPLETED" },
      where: { id: job.id },
    });

    return { job: toDto(updated), rows: rows.slice(0, 5) };
  }

  private async insertRow(
    workspaceId: string,
    actorId: string,
    entityType: SupportedEntity,
    row: Record<string, string>,
  ) {
    const name = row.name?.trim();
    if (!name) throw new Error("Missing name");

    if (entityType === "lead") {
      const email = row.email?.trim();
      if (!email) throw new Error("Missing email");
      await this.tenant.lead.create({
        data: { createdById: actorId, email, name, ownerId: actorId, workspaceId },
      });
    } else if (entityType === "company") {
      await this.prisma.company.create({ data: { createdById: actorId, name, workspaceId } });
    } else {
      const email = row.email?.trim();
      if (!email) throw new Error("Missing email");
      await this.prisma.contact.create({
        data: { createdById: actorId, email, name, workspaceId },
      });
    }
  }
}

/*
 * This parser splits only on commas and newlines. Quoted fields, embedded commas, and escaping are
 * not supported, so such input is misparsed rather than rejected.
 */
function parseCsv(csv: string): Record<string, string>[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = (lines[0] ?? "").split(",").map((header) => header.trim());
  return lines
    .slice(1)
    .map((line) =>
      Object.fromEntries(
        line.split(",").map((value, index) => [headers[index] ?? `column${index}`, value.trim()]),
      ),
    );
}

function toDto(record: ImportJob): ImportJobDto {
  return {
    createdAt: record.createdAt.toISOString(),
    entityType: record.entityType,
    errorReport: record.errorReport,
    fileName: record.fileName,
    id: record.id,
    processedRows: record.processedRows,
    status: record.status,
    totalRows: record.totalRows,
  };
}
