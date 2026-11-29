import { Prisma } from "@orbitcrm/database";

import { LeadsService } from "./leads.service";

const now = new Date("2026-11-29T00:00:00.000Z");

function buildLead(status = "NEW") {
  return {
    createdAt: now,
    createdById: "actor-1",
    email: "jane@acme.com",
    id: "lead-1",
    name: "Jane Doe",
    ownerId: "owner-1",
    phone: null,
    source: null,
    status,
    updatedAt: now,
    workspaceId: "workspace-1",
  };
}

function buildCompany(id = "company-1", name = "Acme") {
  return {
    createdAt: now,
    createdById: "actor-1",
    domain: "acme.com",
    id,
    name,
    phone: null,
    updatedAt: now,
    workspaceId: "workspace-1",
  };
}

function buildContact(companyId: string) {
  return {
    companyId,
    createdAt: now,
    createdById: "actor-1",
    email: "jane@acme.com",
    id: "contact-1",
    name: "Jane Doe",
    phone: null,
    updatedAt: now,
    workspaceId: "workspace-1",
  };
}

function buildDeal(companyId: string) {
  return {
    amount: new Prisma.Decimal("100.00"),
    companyId,
    createdAt: now,
    createdById: "actor-1",
    currency: "USD",
    id: "deal-1",
    ownerId: "owner-1",
    stageId: "stage-1",
    status: "OPEN",
    title: "Jane Doe - Acme",
    updatedAt: now,
    workspaceId: "workspace-1",
  };
}

function setup(existingCompany: ReturnType<typeof buildCompany> | null = null) {
  const lead = buildLead();
  const company = existingCompany ?? buildCompany();
  const contact = buildContact(company.id);
  const deal = buildDeal(company.id);

  const tx = {
    company: {
      create: jest.fn().mockResolvedValue(company),
      findFirst: jest.fn().mockResolvedValue(existingCompany),
    },
    contact: { create: jest.fn().mockResolvedValue(contact) },
    deal: { create: jest.fn().mockResolvedValue(deal) },
    lead: {
      findFirst: jest.fn().mockResolvedValue(lead),
      update: jest.fn().mockResolvedValue({ ...lead, status: "CONVERTED" }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    lead: { findFirst: jest.fn().mockResolvedValue(lead) },
  };
  const audit = { emit: jest.fn().mockResolvedValue(undefined) };
  const notifications = { create: jest.fn().mockResolvedValue(undefined) };
  const pipelines = { defaultStageId: jest.fn().mockResolvedValue("stage-1") };
  const relations = { assertAll: jest.fn().mockResolvedValue(undefined) };

  const service = new LeadsService(
    prisma as never,
    audit as never,
    notifications as never,
    pipelines as never,
    relations as never,
  );

  return { service, tx, prisma, audit, notifications, pipelines };
}

describe("LeadsService.convert", () => {
  it("creates company, contact, and deal atomically and marks the lead converted", async () => {
    const { service, tx, audit, notifications } = setup();

    const result = await service.convert("workspace-1", "actor-1", "lead-1", {
      companyName: "Acme",
    });

    expect(result.lead.status).toBe("CONVERTED");
    expect(result.company.domain).toBe("acme.com");
    expect(result.contact.companyId).toBe("company-1");
    expect(result.deal.stageId).toBe("stage-1");
    expect(tx.company.create).toHaveBeenCalled();
    expect(tx.deal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: "USD", stageId: "stage-1" }),
      }),
    );
    expect(audit.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "lead.converted",
        classification: "BUSINESS",
        resourceId: "lead-1",
        workspaceId: "workspace-1",
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Lead converted", type: "SUCCESS", userId: "owner-1" }),
    );
  });

  it("reuses a company resolved by domain instead of creating a duplicate", async () => {
    const existing = buildCompany("existing-company", "Existing Acme");
    const { service, tx, pipelines } = setup(existing);

    const result = await service.convert("workspace-1", "actor-1", "lead-1", {});

    expect(tx.company.create).not.toHaveBeenCalled();
    expect(result.company.id).toBe("existing-company");
    expect(pipelines.defaultStageId).toHaveBeenCalledWith("workspace-1");
  });

  it("rejects a second conversion", async () => {
    const converted = buildLead("CONVERTED");
    const { service, prisma, tx } = setup();
    tx.lead.findFirst.mockResolvedValue(converted);
    prisma.lead.findFirst.mockResolvedValue(converted);

    await expect(service.convert("workspace-1", "actor-1", "lead-1", {})).rejects.toThrow(
      "Lead already converted",
    );
    expect(tx.lead.update).not.toHaveBeenCalled();
  });
});
