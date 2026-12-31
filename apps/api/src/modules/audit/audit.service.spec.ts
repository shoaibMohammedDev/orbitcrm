import { AuditServiceQueries } from "./audit.service";

const auditEvent = {
  action: "deal.created",
  actorId: "user-1",
  classification: "BUSINESS",
  correlationId: null,
  createdAt: new Date("2026-11-29T00:00:00.000Z"),
  id: "audit-1",
  metadata: { source: "test" },
  resourceId: "deal-1",
  resourceType: "deal",
  workspaceId: "workspace-1",
} as const;

describe("AuditServiceQueries.list", () => {
  it("sets the workspace GUC before reading the audit page", async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);
    const findMany = jest.fn().mockResolvedValue([auditEvent]);
    const count = jest.fn().mockResolvedValue(1);
    const tx = { $executeRaw: executeRaw, auditEvent: { findMany, count } };
    const prisma = { $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(tx)) };
    const service = new AuditServiceQueries(prisma as never);

    const result = await service.list({
      page: 1,
      pageSize: 20,
      workspaceId: "workspace-1",
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(executeRaw).toHaveBeenCalledTimes(1);

    const [strings, ...params] = executeRaw.mock.calls[0];
    expect(strings.join(" ")).toContain("set_config");
    expect(params).toEqual(["workspace-1"]);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ workspaceId: "workspace-1" }),
      }),
    );
    expect(count).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-1" }) }),
    );
    expect(result.items).toEqual([
      expect.objectContaining({ id: "audit-1", workspaceId: "workspace-1" }),
    ]);
    expect(result.total).toBe(1);
  });
});