import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CompanyDto, CreateCompanyInput, UpdateCompanyInput } from "@orbitcrm/contracts";
import type { Company } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class CompaniesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(workspaceId: string): Promise<CompanyDto[]> {
    const records = await this.prisma.company.findMany({
      orderBy: { name: "asc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });

    return records.map(toCompanyDto);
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

    return toCompanyDto(record);
  }

  async update(workspaceId: string, id: string, input: UpdateCompanyInput): Promise<CompanyDto> {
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
