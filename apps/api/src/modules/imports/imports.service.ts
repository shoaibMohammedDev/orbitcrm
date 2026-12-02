import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ImportJobDto } from "@orbitcrm/contracts";
import type { ImportJob } from "@orbitcrm/database";
import { createCompanySchema, createContactSchema, createLeadSchema } from "@orbitcrm/validation";

import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";
import { CsvParseError, MAX_IMPORT_CELL_LENGTH, parseImportCsv } from "./csv-parser";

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

    let parsedCsv;
    try {
      parsedCsv = parseImportCsv(csv);
    } catch (error) {
      throw new BadRequestException(error instanceof CsvParseError ? error.message : "Invalid CSV");
    }

    const { headers, rows } = parsedCsv;
    if (headers.length === 0 || rows.length === 0) {
      throw new BadRequestException("CSV must include a header and at least one data row");
    }

    const normalizedHeaders = headers.map((header) => header.trim().toLowerCase());
    if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
      throw new BadRequestException("CSV headers must be unique");
    }

    const previewRows = rows.slice(0, 5).map((values) => recordFromRow(headers, values));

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
      return { job: toDto(job), rows: previewRows };
    }

    let processed = 0;
    const errors: { row: number; message: string }[] = [];

    for (const [index, values] of rows.entries()) {
      const rowNumber = index + 2;

      try {
        if (values.length > headers.length) {
          throw new Error("Row has more columns than the header");
        }

        const row = recordFromRow(normalizedHeaders, values);
        for (const [column, value] of Object.entries(row)) {
          if (value.length > MAX_IMPORT_CELL_LENGTH) {
            throw new Error(`Column "${column}" is too long`);
          }
        }

        await this.insertRow(workspaceId, actorId, entityType as SupportedEntity, row);
        processed += 1;
      } catch (error) {
        errors.push({
          message: error instanceof Error ? error.message : "Invalid row",
          row: rowNumber,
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

    return { job: toDto(updated), rows: previewRows };
  }

  private async insertRow(
    workspaceId: string,
    actorId: string,
    entityType: SupportedEntity,
    row: Record<string, string>,
  ) {
    const name = row.name ?? "";

    if (entityType === "lead") {
      const parsed = createLeadSchema.safeParse({
        email: row.email ?? "",
        name,
        ...(row.phone ? { phone: row.phone } : {}),
        ...(row.source ? { source: row.source } : {}),
      });
      if (!parsed.success) throw new Error(validationMessage(parsed.error));

      await this.tenant.lead.create({
        data: {
          createdById: actorId,
          email: parsed.data.email,
          name: parsed.data.name,
          ownerId: actorId,
          ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
          ...(parsed.data.source ? { source: parsed.data.source } : {}),
          workspaceId,
        },
      });
    } else if (entityType === "company") {
      const parsed = createCompanySchema.safeParse({
        name,
        ...(row.domain ? { domain: row.domain } : {}),
        ...(row.phone ? { phone: row.phone } : {}),
      });
      if (!parsed.success) throw new Error(validationMessage(parsed.error));

      await this.prisma.company.create({
        data: {
          createdById: actorId,
          name: parsed.data.name,
          ...(parsed.data.domain ? { domain: parsed.data.domain } : {}),
          ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
          workspaceId,
        },
      });
    } else {
      const parsed = createContactSchema.safeParse({
        email: row.email ?? "",
        name,
        ...(row.phone ? { phone: row.phone } : {}),
      });
      if (!parsed.success) throw new Error(validationMessage(parsed.error));

      await this.prisma.contact.create({
        data: {
          createdById: actorId,
          email: parsed.data.email,
          name: parsed.data.name,
          ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
          workspaceId,
        },
      });
    }
  }
}

function recordFromRow(headers: string[], values: string[]): Record<string, string> {
  return Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()]));
}

function validationMessage(error: { issues: { message: string; path: PropertyKey[] }[] }): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid row";

  const field = issue.path.join(".");
  return field ? `${field}: ${issue.message}` : issue.message;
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
