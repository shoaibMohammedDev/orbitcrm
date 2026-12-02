import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";

import { AiService } from "./ai.service";

const INGEST_RESPONSE = {
  chunk_overlap: 50,
  chunk_size: 500,
  chunks_created: 1,
  source: "note",
  workspace_id: "workspace-1",
};

function jsonResponse(payload: unknown, ok = true): Response {
  return {
    json: async () => payload,
    ok,
    status: ok ? 200 : 503,
  } as Response;
}

function buildService() {
  const prisma = {
    aiKnowledgeBase: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
    company: { findMany: jest.fn().mockResolvedValue([]) },
    contact: { findMany: jest.fn().mockResolvedValue([]) },
    deal: { findMany: jest.fn().mockResolvedValue([]) },
    lead: { findMany: jest.fn().mockResolvedValue([]) },
  };

  return { prisma, service: new AiService(prisma as never) };
}

describe("AiService", () => {
  const originalUrl = process.env.AI_COPILOT_URL;
  const originalToken = process.env.AI_INTERNAL_TOKEN;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    process.env.AI_COPILOT_URL = "http://ai.local/";
    process.env.AI_INTERNAL_TOKEN = "internal-token";
    fetchMock = jest.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchMock.mockRestore();
    if (originalUrl === undefined) {
      delete process.env.AI_COPILOT_URL;
    } else {
      process.env.AI_COPILOT_URL = originalUrl;
    }
    if (originalToken === undefined) {
      delete process.env.AI_INTERNAL_TOKEN;
    } else {
      process.env.AI_INTERNAL_TOKEN = originalToken;
    }
  });

  it("queries the Python service with the server-derived workspace id", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: "Answer", sources: ["Source"] }));
    const { service } = buildService();

    const result = await service.query("workspace-1", "Question?");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://ai.local/api/v1/ai/query",
      expect.objectContaining({
        body: JSON.stringify({ question: "Question?", workspace_id: "workspace-1" }),
        headers: expect.objectContaining({ "x-ai-internal-token": "internal-token" }),
        method: "POST",
      }),
    );
    expect(result).toEqual({ answer: "Answer", sources: ["Source"] });
  });

  it("returns a safe service error when the query fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "down" }, false));
    const { service } = buildService();

    await expect(service.query("workspace-1", "Question?")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("returns a safe service error when the response contract is invalid", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: 1 }));
    const { service } = buildService();

    await expect(service.query("workspace-1", "Question?")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("ingests text into the supplied workspace", async () => {
    fetchMock.mockResolvedValue(jsonResponse(INGEST_RESPONSE));
    const { service } = buildService();

    const result = await service.ingest("workspace-1", "Some workspace knowledge.", "note");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://ai.local/api/v1/ai/ingest",
      expect.objectContaining({
        body: JSON.stringify({
          source: "note",
          text: "Some workspace knowledge.",
          workspaceId: "workspace-1",
        }),
      }),
    );
    expect(result).toEqual(INGEST_RESPONSE);
  });

  it("syncs CRM data for one workspace and replaces its previous snapshot", async () => {
    fetchMock.mockResolvedValue(jsonResponse(INGEST_RESPONSE));
    const { prisma, service } = buildService();
    prisma.lead.findMany.mockResolvedValue([
      {
        email: "a@example.com",
        name: "Avery",
        owner: null,
        phone: null,
        source: null,
        status: "NEW",
      },
    ]);
    prisma.company.findMany.mockResolvedValue([{ domain: null, name: "Acme", phone: null }]);
    prisma.contact.findMany.mockResolvedValue([
      { company: null, email: "c@example.com", name: "Contact", phone: null },
    ]);
    prisma.deal.findMany.mockResolvedValue([
      {
        amount: { toString: () => "100.00" },
        company: null,
        currency: "USD",
        owner: null,
        status: "OPEN",
        title: "Deal",
      },
    ]);

    const result = await service.syncCrm("workspace-1");

    for (const model of [prisma.lead, prisma.company, prisma.contact, prisma.deal]) {
      expect(model.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50, where: { workspaceId: "workspace-1" } }),
      );
    }
    expect(prisma.aiKnowledgeBase.deleteMany).toHaveBeenCalledWith({
      where: {
        source: { not: expect.any(String), startsWith: "CRM snapshot " },
        workspaceId: "workspace-1",
      },
    });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(request.body)) as { text: string };
    expect(body.text).toContain("Leads (1):");
    expect(body.text).toContain("Companies (1):");
    expect(body.text).toContain("Contacts (1):");
    expect(body.text).toContain("Deals (1):");
    expect(result).toEqual({ ...INGEST_RESPONSE, records: 4 });
  });

  it("rejects a CRM sync when the workspace has no records", async () => {
    const { service } = buildService();

    await expect(service.syncCrm("workspace-1")).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects manual ingest text above the API limit", async () => {
    const { service } = buildService();

    await expect(service.ingest("workspace-1", "x".repeat(50_001), "note")).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a CRM snapshot above the sync limit", async () => {
    const { prisma, service } = buildService();
    prisma.lead.findMany.mockResolvedValue(
      Array.from({ length: 50 }, () => ({
        email: "a@example.com",
        name: "x".repeat(5_000),
        owner: null,
        phone: null,
        source: null,
        status: "NEW",
      })),
    );

    await expect(service.syncCrm("workspace-1")).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call the Python service when the AI configuration is missing", async () => {
    delete process.env.AI_COPILOT_URL;
    const { service } = buildService();

    await expect(service.query("workspace-1", "Question?")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
