import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  CompanyDto,
  CreateCompanyInput,
  CrmListQuery,
  PaginatedResponse,
  UpdateCompanyInput,
} from "@orbitcrm/contracts";
import type { Company, Prisma } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { pageResponse, parseSort, resolvePagination } from "../../common/pagination";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

const COMPANY_SORT_FIELDS = ["name", "domain", "createdAt", "updatedAt"] as const;

@Injectable()
export class CompaniesService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async list(
    workspaceId: string,
    query: CrmListQuery = {},
  ): Promise<PaginatedResponse<CompanyDto>> {
    const { page, pageSize, skip, take } = resolvePagination(query);
    const q = query.q?.trim();
    const where: Prisma.CompanyWhereInput = scopedWhere(workspaceId, {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { domain: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    });
    const sort = parseSort(query.sort, COMPANY_SORT_FIELDS, {
      direction: "asc",
      field: "name",
    });
    const orderBy = { [sort.field]: sort.direction } as Prisma.CompanyOrderByWithRelationInput;

    const [records, total] = await Promise.all([
      this.prisma.company.findMany({ orderBy, skip, take, where }),
      this.prisma.company.count({ where }),
    ]);

    return pageResponse(records.map(toCompanyDto), total, page, pageSize);
  }

  async get(workspaceId: string, id: string): Promise<CompanyDto> {
    const record = await this.prisma.company.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!record) {
      throw new NotFoundException("Company not found");
    }

    return toCompanyDto(record);
  }

  async create(
    workspaceId: string,
    userId: string,
    input: CreateCompanyInput,
  ): Promise<CompanyDto> {
    const record = await this.prisma.company.create({
      data: scopedCreate(workspaceId, {
        createdById: userId,
        domain: input.domain ?? null,
        name: input.name,
        phone: input.phone ?? null,
      }),
    });

    await this.audit.emit({
      action: "company.created",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { name: record.name },
      resourceId: record.id,
      resourceType: "company",
      workspaceId,
    });

    return toCompanyDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateCompanyInput,
  ): Promise<CompanyDto> {
    const existing = await this.prisma.company.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Company not found");
    }

    const record = await this.prisma.company.update({
      data: {
        ...(input.domain !== undefined ? { domain: input.domain } : {}),
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
      },
      where: { id },
    });

    await this.audit.emit({
      action: "company.updated",
      actorId: userId,
      classification: "BUSINESS",
      resourceId: id,
      resourceType: "company",
      workspaceId,
    });

    return toCompanyDto(record);
  }
}

function toCompanyDto(record: Company): CompanyDto {
  return {
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    domain: record.domain,
    id: record.id,
    name: record.name,
    phone: record.phone,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
