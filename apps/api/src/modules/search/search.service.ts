import { Inject, Injectable } from "@nestjs/common";
import {
  hasWorkspacePermission,
  type SearchResponse,
  type SearchResultItem,
  type WorkspaceRole,
} from "@orbitcrm/contracts";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class SearchService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TenantPrisma) private readonly tenant: TenantPrisma,
  ) {}

  /**
   * Searches entities the caller may read within the caller's workspace.
   *
   * @remarks Each entity is gated by its read permission in addition to workspace scoping, so results
   * are permission-filtered as well as tenant-filtered. Tenant isolation is enforced in application
   * code, not by the database.
   */
  async search(workspaceId: string, role: WorkspaceRole, query: string): Promise<SearchResponse> {
    const results: SearchResultItem[] = [];
    // Case-insensitive contains over each entity's own fields, with at most five results per entity.
    const match = { contains: query, mode: "insensitive" as const };

    if (hasWorkspacePermission(role, "leads:read")) {
      const leads = await this.tenant.lead.findMany({
        select: { email: true, id: true, name: true },
        take: 5,
        where: scopedWhere(workspaceId, {
          OR: [{ name: match }, { email: match }, { source: match }],
        }),
      });
      results.push(
        ...leads.map((lead) => ({
          entityType: "lead" as const,
          id: lead.id,
          subtitle: lead.email,
          title: lead.name,
        })),
      );
    }

    if (hasWorkspacePermission(role, "companies:read")) {
      const companies = await this.prisma.company.findMany({
        select: { domain: true, id: true, name: true },
        take: 5,
        where: scopedWhere(workspaceId, {
          OR: [{ name: match }, { domain: match }, { phone: match }],
        }),
      });
      results.push(
        ...companies.map((company) => ({
          entityType: "company" as const,
          id: company.id,
          subtitle: company.domain ?? "Company",
          title: company.name,
        })),
      );
    }

    if (hasWorkspacePermission(role, "contacts:read")) {
      const contacts = await this.prisma.contact.findMany({
        select: { email: true, id: true, name: true },
        take: 5,
        where: scopedWhere(workspaceId, {
          OR: [{ name: match }, { email: match }, { phone: match }],
        }),
      });
      results.push(
        ...contacts.map((contact) => ({
          entityType: "contact" as const,
          id: contact.id,
          subtitle: contact.email,
          title: contact.name,
        })),
      );
    }

    if (hasWorkspacePermission(role, "deals:read")) {
      const deals = await this.prisma.deal.findMany({
        select: { currency: true, id: true, title: true },
        take: 5,
        where: scopedWhere(workspaceId, { title: match }),
      });
      results.push(
        ...deals.map((deal) => ({
          entityType: "deal" as const,
          id: deal.id,
          subtitle: deal.currency,
          title: deal.title,
        })),
      );
    }

    return { query, results };
  }
}
