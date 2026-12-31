import { RlsService } from "./rls.service";
import type { PrismaService } from "./prisma.service";

describe("RlsService.withTenantContext", () => {
  let service: RlsService;
  let executeRaw: jest.Mock;
  let transaction: jest.Mock;

  beforeEach(() => {
    executeRaw = jest.fn().mockResolvedValue(1);
    transaction = jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = { $executeRaw: executeRaw };
      return fn(tx);
    });

    service = new RlsService({ $transaction: transaction } as unknown as PrismaService);
  });

  it("executes SET LOCAL before invoking the callback", async () => {
    const callback = jest.fn().mockResolvedValue("result");
    const order: string[] = [];
    executeRaw.mockImplementation(async () => {
      order.push("set-config");
    });
    callback.mockImplementation(async () => {
      order.push("callback");
      return "result";
    });

    const result = await service.withTenantContext("ws-1", callback);

    expect(result).toBe("result");
    expect(executeRaw).toHaveBeenCalledTimes(1);
    const [strings, ...params] = executeRaw.mock.calls[0];
    expect(strings.join(" ")).toContain("set_config");
    expect(params).toEqual(["ws-1"]);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(order).toEqual(["set-config", "callback"]);
  });
});