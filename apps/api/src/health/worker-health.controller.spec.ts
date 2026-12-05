import type { ServerResponse } from "node:http";

import { NotFoundException, UnauthorizedException } from "@nestjs/common";

import { WorkerHealthController } from "./worker-health.controller";
import type { WorkerHealthService } from "./worker-health.service";

function setup(values: Record<string, string | undefined>) {
  const workerHealth = {
    check: jest.fn().mockResolvedValue({
      status: "ok",
      stale: false,
      heartbeat: null,
      ageMs: 120,
      reason: null,
    }),
    counts: jest.fn().mockResolvedValue({ waiting: 1, active: 2, failed: 3, delayed: 4 }),
    checkAi: jest.fn().mockResolvedValue("ok"),
  } as unknown as WorkerHealthService;
  const controller = new WorkerHealthController(
    { get: (key: string) => values[key] } as never,
    workerHealth,
  );
  const end = jest.fn();
  const setHeader = jest.fn();
  const response = { end, setHeader } as unknown as ServerResponse;
  return { controller, response, end, setHeader, workerHealth };
}

const production = { METRICS_TOKEN: "metrics-secret", NODE_ENV: "production" };

describe("WorkerHealthController", () => {
  it("returns worker health and queue counts to an authorized caller", async () => {
    const { controller, response, end, setHeader } = setup(production);

    await controller.worker("Bearer metrics-secret", response);

    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    const payload = JSON.parse(String(end.mock.calls[0]?.[0]));
    expect(payload.status).toBe("ok");
    expect(payload.counts).toEqual({ waiting: 1, active: 2, failed: 3, delayed: 4 });
  });

  it("returns AI health to an authorized caller", async () => {
    const { controller, response, end } = setup(production);

    await controller.ai("Bearer metrics-secret", response);

    expect(JSON.parse(String(end.mock.calls[0]?.[0]))).toEqual({ status: "ok" });
  });

  it("rejects missing and invalid tokens", async () => {
    const { controller, response } = setup(production);

    await expect(controller.worker(undefined, response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(controller.worker("Bearer wrong", response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("hides the endpoint in production when no token is configured", async () => {
    const { controller, response } = setup({ NODE_ENV: "production" });

    await expect(controller.worker(undefined, response)).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.ai(undefined, response)).rejects.toBeInstanceOf(NotFoundException);
  });
});
