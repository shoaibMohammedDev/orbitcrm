import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ContactDto, CreateContactInput, UpdateContactInput } from "@orbitcrm/contracts";
import type { Contact } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class ContactsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(workspaceId: string): Promise<ContactDto[]> {
    const records = await this.prisma.contact.findMany({
      orderBy: { name: "asc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });

    return records.map(toContactDto);
  }

  async get(workspaceId: string, id: string): Promise<ContactDto> {
    const record = await this.prisma.contact.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!record) {
      throw new NotFoundException("Contact not found");
    }

    return toContactDto(record);
  }

  async create(
    workspaceId: string,
    userId: string,
    input: CreateContactInput,
  ): Promise<ContactDto> {
    await this.assertWorkspace(workspaceId, input.companyId ?? undefined);

    const record = await this.prisma.contact.create({
      data: scopedCreate(workspaceId, {
        companyId: input.companyId ?? null,
        createdById: userId,
        email: input.email,
        name: input.name,
        phone: input.phone ?? null,
      }),
    });

    return toContactDto(record);
  }

  async update(workspaceId: string, id: string, input: UpdateContactInput): Promise<ContactDto> {
    const existing = await this.prisma.contact.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Contact not found");
    }

    await this.assertWorkspace(workspaceId, input.companyId ?? undefined);

    const record = await this.prisma.contact.update({
      data: {
        ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
        ...(input.email != null ? { email: input.email } : {}),
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
      },
      where: { id },
    });

    return toContactDto(record);
  }

  private async assertWorkspace(workspaceId: string, companyId: string | undefined): Promise<void> {
    if (!companyId) {
      return;
    }

    const company = await this.prisma.company.findFirst({
      where: scopedWhere(workspaceId, { id: companyId }),
      select: { id: true },
    });

    if (!company) {
      throw new NotFoundException("Company not found in this workspace");
    }
  }
}

function toContactDto(record: Contact): ContactDto {
  return {
    companyId: record.companyId,
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    email: record.email,
    id: record.id,
    name: record.name,
    phone: record.phone,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
