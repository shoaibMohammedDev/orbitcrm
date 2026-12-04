import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  ContactDto,
  CreateContactInput,
  CrmListQuery,
  PaginatedResponse,
  UpdateContactInput,
} from "@orbitcrm/contracts";
import type { Contact, Prisma } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { pageResponse, parseSort, resolvePagination } from "../../common/pagination";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

const CONTACT_SORT_FIELDS = ["name", "email", "createdAt", "updatedAt"] as const;

@Injectable()
export class ContactsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async list(
    workspaceId: string,
    query: CrmListQuery = {},
  ): Promise<PaginatedResponse<ContactDto>> {
    const { page, pageSize, skip, take } = resolvePagination(query);
    const q = query.q?.trim();
    const where: Prisma.ContactWhereInput = scopedWhere(workspaceId, {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { company: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    });
    const sort = parseSort(query.sort, CONTACT_SORT_FIELDS, {
      direction: "asc",
      field: "name",
    });
    const orderBy = { [sort.field]: sort.direction } as Prisma.ContactOrderByWithRelationInput;

    const [records, total] = await Promise.all([
      this.prisma.contact.findMany({ orderBy, skip, take, where }),
      this.prisma.contact.count({ where }),
    ]);

    return pageResponse(records.map(toContactDto), total, page, pageSize);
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

    await this.audit.emit({
      action: "contact.created",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { name: record.name },
      resourceId: record.id,
      resourceType: "contact",
      workspaceId,
    });

    return toContactDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateContactInput,
  ): Promise<ContactDto> {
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

    await this.audit.emit({
      action: "contact.updated",
      actorId: userId,
      classification: "BUSINESS",
      resourceId: id,
      resourceType: "contact",
      workspaceId,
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
