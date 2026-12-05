import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { z } from "zod";

import { TenantPrisma } from "../infrastructure/database/tenant-prisma.service";

const aiQueryResponseSchema = z.object({
  answer: z.string(),
  sources: z.array(z.string()),
});

const aiIngestResponseSchema = z.object({
  chunk_overlap: z.number().int().nonnegative(),
  chunk_size: z.number().int().positive(),
  chunks_created: z.number().int().nonnegative(),
  source: z.string(),
  workspace_id: z.string(),
});

export type AiQueryResponse = z.infer<typeof aiQueryResponseSchema>;
export type AiIngestResponse = z.infer<typeof aiIngestResponseSchema>;
export type AiSyncResponse = AiIngestResponse & { records: number };

const REQUEST_TIMEOUT_MS = 30_000;
const INGEST_TIMEOUT_MS = 60_000;
const SYNC_TIMEOUT_MS = 180_000;
const CRM_SNAPSHOT_PREFIX = "CRM snapshot";
const CRM_RECORD_LIMIT = 50;
const AI_INGEST_TEXT_MAX = 50_000;
const AI_SYNC_TEXT_MAX = 200_000;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(@Inject(TenantPrisma) private readonly prisma: TenantPrisma) {}

  async query(workspaceId: string, question: string): Promise<AiQueryResponse> {
    const { baseUrl, token } = this.connection();

    try {
      const response = await fetch(`${baseUrl}/api/v1/ai/query`, {
        body: JSON.stringify({ question, workspace_id: workspaceId }),
        headers: {
          "content-type": "application/json",
          "x-ai-internal-token": token,
        },
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        this.logger.error(
          `AI copilot query responded with status ${response.status}: ${detail.slice(0, 300)}`,
        );
        throw new Error(`AI copilot responded with status ${response.status}`);
      }

      const parsed = aiQueryResponseSchema.safeParse(await response.json());

      if (!parsed.success) {
        throw new Error("AI copilot returned an invalid response");
      }

      return parsed.data;
    } catch (error) {
      this.logger.error(
        `AI copilot query failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
      throw new ServiceUnavailableException("AI copilot is unavailable");
    }
  }

  async ingest(workspaceId: string, text: string, source: string): Promise<AiIngestResponse> {
    return this.ingestText(workspaceId, text, source, INGEST_TIMEOUT_MS, AI_INGEST_TEXT_MAX);
  }

  async syncCrm(workspaceId: string): Promise<AiSyncResponse> {
    const [leads, companies, contacts, deals] = await Promise.all([
      this.prisma.lead.findMany({
        orderBy: { updatedAt: "desc" },
        select: {
          email: true,
          name: true,
          owner: { select: { email: true, name: true } },
          phone: true,
          source: true,
          status: true,
        },
        take: CRM_RECORD_LIMIT,
        where: { workspaceId },
      }),
      this.prisma.company.findMany({
        orderBy: { name: "asc" },
        select: { domain: true, name: true, phone: true },
        take: CRM_RECORD_LIMIT,
        where: { workspaceId },
      }),
      this.prisma.contact.findMany({
        orderBy: { updatedAt: "desc" },
        select: {
          company: { select: { name: true } },
          email: true,
          name: true,
          phone: true,
        },
        take: CRM_RECORD_LIMIT,
        where: { workspaceId },
      }),
      this.prisma.deal.findMany({
        orderBy: { updatedAt: "desc" },
        select: {
          amount: true,
          company: { select: { name: true } },
          currency: true,
          owner: { select: { email: true, name: true } },
          status: true,
          title: true,
        },
        take: CRM_RECORD_LIMIT,
        where: { workspaceId },
      }),
    ]);

    const records = leads.length + companies.length + contacts.length + deals.length;

    if (records === 0) {
      throw new BadRequestException("This workspace has no CRM records to sync yet");
    }

    const lines = [
      `CRM snapshot for workspace ${workspaceId} generated ${new Date().toISOString()}.`,
      `Leads (${leads.length}):`,
      ...(leads.length > 0
        ? leads.map(
            (lead) =>
              `- ${lead.name} | status ${lead.status} | email ${lead.email} | phone ${lead.phone ?? "n/a"} | source ${lead.source ?? "n/a"} | owner ${lead.owner?.name ?? lead.owner?.email ?? "unassigned"}`,
          )
        : ["- None"]),
      `Companies (${companies.length}):`,
      ...(companies.length > 0
        ? companies.map(
            (company) =>
              `- ${company.name} | domain ${company.domain ?? "n/a"} | phone ${company.phone ?? "n/a"}`,
          )
        : ["- None"]),
      `Contacts (${contacts.length}):`,
      ...(contacts.length > 0
        ? contacts.map(
            (contact) =>
              `- ${contact.name} | email ${contact.email} | phone ${contact.phone ?? "n/a"} | company ${contact.company?.name ?? "n/a"}`,
          )
        : ["- None"]),
      `Deals (${deals.length}):`,
      ...(deals.length > 0
        ? deals.map(
            (deal) =>
              `- ${deal.title} | status ${deal.status} | amount ${deal.amount.toString()} ${deal.currency} | company ${deal.company?.name ?? "n/a"} | owner ${deal.owner?.name ?? deal.owner?.email ?? "unassigned"}`,
          )
        : ["- None"]),
    ];

    const text = lines.join("\n");
    if (text.length > AI_SYNC_TEXT_MAX) {
      throw new BadRequestException("CRM snapshot is too large to sync");
    }

    const source = `${CRM_SNAPSHOT_PREFIX} ${new Date().toISOString()}`;
    const result = await this.ingestText(
      workspaceId,
      text,
      source,
      SYNC_TIMEOUT_MS,
      AI_SYNC_TEXT_MAX,
    );

    await this.prisma.aiKnowledgeBase.deleteMany({
      where: {
        source: { not: source, startsWith: `${CRM_SNAPSHOT_PREFIX} ` },
        workspaceId,
      },
    });

    return { ...result, records };
  }

  private async ingestText(
    workspaceId: string,
    text: string,
    source: string,
    timeoutMs: number,
    maxTextLength: number,
  ): Promise<AiIngestResponse> {
    if (text.length > maxTextLength) {
      throw new BadRequestException("Knowledge text is too large");
    }

    const { baseUrl, token } = this.connection();

    try {
      const response = await fetch(`${baseUrl}/api/v1/ai/ingest`, {
        body: JSON.stringify({ source, text, workspaceId }),
        headers: {
          "content-type": "application/json",
          "x-ai-internal-token": token,
        },
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        this.logger.error(
          `AI copilot ingest responded with status ${response.status}: ${detail.slice(0, 300)}`,
        );
        throw new Error(`AI copilot responded with status ${response.status}`);
      }

      const parsed = aiIngestResponseSchema.safeParse(await response.json());

      if (!parsed.success) {
        throw new Error("AI copilot returned an invalid ingest response");
      }

      return parsed.data;
    } catch (error) {
      this.logger.error(
        `AI copilot ingest failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
      throw new ServiceUnavailableException("AI copilot could not store the knowledge");
    }
  }

  private connection(): { baseUrl: string; token: string } {
    const baseUrl = process.env.AI_COPILOT_URL?.replace(/\/+$/, "");
    const token = process.env.AI_INTERNAL_TOKEN;

    if (!baseUrl || !token) {
      throw new ServiceUnavailableException("AI copilot is not configured");
    }

    return { baseUrl, token };
  }
}
