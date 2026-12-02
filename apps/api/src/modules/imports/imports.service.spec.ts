import type { PrismaService } from "../../infrastructure/database/prisma.service";
import type { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { ImportsService } from "./imports.service";

function jobRecord(overrides: Record<string, unknown> = {}) {
  return {
    createdAt: new Date("2026-12-03T00:00:00.000Z"),
    entityType: "lead",
    errorReport: null,
    fileName: "file.csv",
    id: "job-1",
    processedRows: 0,
    status: "PENDING",
    totalRows: 0,
    workspaceId: "workspace-1",
    ...overrides,
  };
}

function createPrismaMock() {
  return {
    company: { create: jest.fn() },
    contact: { create: jest.fn() },
    importJob: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(jobRecord(data)),
      ),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(jobRecord({ ...data, status: "COMPLETED" })),
      ),
    },
  };
}

describe("ImportsService", () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let tenant: { lead: { create: jest.Mock } };
  let service: ImportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    tenant = { lead: { create: jest.fn().mockResolvedValue({}) } };
    service = new ImportsService(
      prisma as unknown as PrismaService,
      tenant as unknown as TenantPrisma,
    );
  });

  it("previews quoted CSV rows without writing CRM records", async () => {
    const result = await service.preview(
      "workspace-1",
      "user-1",
      "lead",
      "file.csv",
      'name,email\n"Acme, Inc.",a@example.com',
      false,
    );

    expect(result.rows).toEqual([{ email: "a@example.com", name: "Acme, Inc." }]);
    expect(tenant.lead.create).not.toHaveBeenCalled();
  });

  it("normalizes valid rows through the shared create schema", async () => {
    await service.preview(
      "workspace-1",
      "user-1",
      "lead",
      "file.csv",
      "name,email\n  Ada  ,ADA@EXAMPLE.COM ",
      true,
    );

    expect(tenant.lead.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "ada@example.com",
        name: "Ada",
        ownerId: "user-1",
      }),
    });
    expect(prisma.importJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ processedRows: 1, status: "COMPLETED" }),
      }),
    );
  });

  it("records invalid rows without importing them", async () => {
    await service.preview(
      "workspace-1",
      "user-1",
      "lead",
      "file.csv",
      "name,email\nAda,not-an-email",
      true,
    );

    expect(tenant.lead.create).not.toHaveBeenCalled();
    expect(prisma.importJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          errorReport: expect.arrayContaining([
            expect.objectContaining({ message: expect.stringContaining("email"), row: 2 }),
          ]),
          processedRows: 0,
        }),
      }),
    );
  });

  it("rejects malformed CSV and unsupported entity types", async () => {
    await expect(
      service.preview("workspace-1", "user-1", "lead", "file.csv", 'name\n"unterminated', false),
    ).rejects.toThrow("Unterminated quoted field");

    await expect(
      service.preview("workspace-1", "user-1", "deal", "file.csv", "name\nAcme", false),
    ).rejects.toThrow("Unsupported entity type");
  });
});
