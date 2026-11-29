import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateLeadInput, LeadDto, UpdateLeadInput } from "@orbitcrm/contracts";
import type { Lead } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class LeadsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(workspaceId: string): Promise<LeadDto[]> {
    const records = await this.prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });

    return records.map(toLeadDto);
  }

  async get(workspaceId: string, id: string): Promise<LeadDto> {
    const record = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!record) {
      throw new NotFoundException("Lead not found");
    }

    return toLeadDto(record);
  }

  async create(workspaceId: string, userId: string, input: CreateLeadInput): Promise<LeadDto> {
    const record = await this.prisma.lead.create({
      data: scopedCreate(workspaceId, {
        email: input.email,
        name: input.name,
        createdById: userId,
        ownerId: userId,
        phone: input.phone ?? null,
        source: input.source ?? null,
      }),
    });

    return toLeadDto(record);
  }

  async update(workspaceId: string, id: string, input: UpdateLeadInput): Promise<LeadDto> {
    const existing = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Lead not found");
    }

    // NOTE: No lead-conversion transition rules exist; any LeadStatus is currently accepted by the API.
    const record = await this.prisma.lead.update({
      data: {
        ...(input.email != null ? { email: input.email } : {}),
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.source !== undefined ? { source: input.source } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      where: { id },
    });

    return toLeadDto(record);
  }
}

function toLeadDto(record: Lead): LeadDto {
  return {
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    email: record.email,
    id: record.id,
    name: record.name,
    ownerId: record.ownerId,
    phone: record.phone,
    source: record.source,
    status: record.status,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
