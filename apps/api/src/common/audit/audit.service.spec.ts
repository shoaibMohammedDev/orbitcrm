import { AuditService } from "./audit.service";

describe("AuditService.emit", () => {
  it("sets the workspace GUC before inserting the audit row", async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);
    const create = jest.fn().mockResolvedValue({ id: "audit-1" });
    const tx = { $executeRaw: executeRaw, auditEvent: { create } };
    const prisma = { $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(tx)) };
    const service = new AuditService(prisma as never);

    await service.emit({
      action: "test.action",
      actorId: "user-1",
      classification: "SECURITY",
      metadata: { ok: 1, token: "secret" },
      resourceId: "res-1",
      resourceType: "test",
      workspaceId: "workspace-1",
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(executeRaw).toHaveBeenCalledTimes(1);

    const [strings, ...params] = executeRaw.mock.calls[0];
    expect(strings.join(" ")).toContain("set_config");
    expect(params).toEqual(["workspace-1"]);

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "test.action",
        actorId: "user-1",
        classification: "SECURITY",
        resourceId: "res-1",
        resourceType: "test",
        workspaceId: "workspace-1",
        metadata: { ok: 1, token: "[REDACTED]" },
      }),
    });
  });

  it("does not insert the audit row outside the GUC transaction", async () => {
    const create = jest.fn();
    const tx = { $executeRaw: jest.fn().mockResolvedValue(1), auditEvent: { create } };
    const prisma = { $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(tx)) };
    const service = new AuditService(prisma as never);

    await service.emit({
      action: "test.action",
      actorId: "user-1",
      resourceType: "test",
      workspaceId: "workspace-1",
    });

    expect(create).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function));
  });
});