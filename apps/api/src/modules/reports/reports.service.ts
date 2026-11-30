import { Inject, Injectable } from "@nestjs/common";
import type { ReportResult } from "@orbitcrm/contracts";

import { LeadStatus, TaskStatus } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class ReportsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TenantPrisma) private readonly tenant: TenantPrisma,
  ) {}

  async listReports(): Promise<{ id: string; name: string }[]> {
    return [
      { id: "leads", name: "Leads" },
      { id: "companies", name: "Companies" },
      { id: "contacts", name: "Contacts" },
      { id: "deals", name: "Deals" },
      { id: "pipeline", name: "Pipeline" },
      { id: "activities", name: "Activities" },
      { id: "tasks", name: "Tasks" },
    ];
  }

  async get(workspaceId: string, report: string): Promise<ReportResult> {
    const where = scopedWhere(workspaceId);

    switch (report) {
      case "leads": {
        const [total, qualified] = await Promise.all([
          this.tenant.lead.count({ where }),
          this.tenant.lead.count({
            where: scopedWhere(workspaceId, { status: LeadStatus.QUALIFIED }),
          }),
        ]);
        return this.result(workspaceId, "Leads", [
          { label: "Total leads", value: String(total) },
          { label: "Qualified", value: String(qualified) },
          // Conversion rate is qualified leads over all leads; the total check avoids dividing by zero.
          {
            label: "Conversion rate",
            value: total ? `${((qualified / total) * 100).toFixed(1)}%` : "0%",
          },
        ]);
      }
      case "companies":
        return this.result(workspaceId, "Companies", [
          { label: "Total companies", value: String(await this.prisma.company.count({ where })) },
        ]);
      case "contacts":
        return this.result(workspaceId, "Contacts", [
          { label: "Total contacts", value: String(await this.prisma.contact.count({ where })) },
        ]);
      case "deals": {
        const deals = await this.prisma.deal.findMany({
          where,
          select: { amount: true, currency: true, status: true },
        });
        const open = deals.filter((deal) => deal.status === "OPEN").length;
        const won = deals.filter((deal) => deal.status === "WON").length;
        /*
         * Open value is grouped by currency because amounts across currencies are not comparable.
         * Converting Decimal amounts through JS Number trades exactness for a simpler representation.
         */
        const byCurrency = new Map<string, string>();
        for (const deal of deals.filter((item) => item.status === "OPEN")) {
          byCurrency.set(
            deal.currency,
            (Number(byCurrency.get(deal.currency) ?? 0) + Number(deal.amount)).toFixed(2),
          );
        }
        return this.result(workspaceId, "Deals", [
          { label: "Open deals", value: String(open) },
          { label: "Won deals", value: String(won) },
          ...[...byCurrency.entries()].map(([currency, total]) => ({
            label: `Open value (${currency})`,
            value: total,
          })),
        ]);
      }
      case "pipeline": {
        const stages = await this.prisma.pipelineStage.findMany({
          include: { _count: { select: { deals: true } } },
          where: { pipeline: { workspaceId } },
          orderBy: { position: "asc" },
        });
        return this.result(
          workspaceId,
          "Pipeline",
          stages.map((stage) => ({ label: stage.name, value: String(stage._count.deals) })),
        );
      }
      case "activities":
        return this.result(workspaceId, "Activities", [
          { label: "Total activities", value: String(await this.prisma.activity.count({ where })) },
        ]);
      case "tasks": {
        const [total, done] = await Promise.all([
          this.prisma.task.count({ where }),
          this.prisma.task.count({ where: scopedWhere(workspaceId, { status: TaskStatus.DONE }) }),
        ]);
        return this.result(workspaceId, "Tasks", [
          { label: "Total tasks", value: String(total) },
          { label: "Completed", value: String(done) },
        ]);
      }
      default:
        return this.result(workspaceId, "Unknown", []);
    }
  }

  private result(
    workspaceId: string,
    title: string,
    rows: { label: string; value: string }[],
  ): ReportResult {
    return { generatedAt: new Date().toISOString(), rows, title, workspaceId };
  }
}
