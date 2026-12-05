import { EventEmitter } from "node:events";

import { Queue, Worker } from "bullmq";

import type { WorkerHeartbeatService } from "./worker-heartbeat.service";
import { WorkerRuntime } from "./worker-runtime";
import type { WebhookDeliveryProcessor } from "../processors/webhook-delivery.processor";

jest.mock("bullmq");

describe("WorkerRuntime", () => {
  const original = { ...process.env };
  let runtime: WorkerRuntime;
  let fakeWorker: EventEmitter & { close: jest.Mock };
  let heartbeat: {
    markReady: jest.Mock;
    markDraining: jest.Mock;
    recordCompleted: jest.Mock;
    recordFailed: jest.Mock;
    recordStalled: jest.Mock;
    recordRedisError: jest.Mock;
    stop: jest.Mock;
  };

  beforeEach(() => {
    process.env = { ...original, REDIS_URL: "redis://localhost:6379" };
    fakeWorker = Object.assign(new EventEmitter(), {
      close: jest.fn().mockResolvedValue(undefined),
    });
    (Worker as unknown as jest.Mock).mockImplementation(() => fakeWorker);
    (Queue as unknown as jest.Mock).mockImplementation(() => ({
      close: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
    }));
    heartbeat = {
      markReady: jest.fn(),
      markDraining: jest.fn(),
      recordCompleted: jest.fn(),
      recordFailed: jest.fn(),
      recordStalled: jest.fn(),
      recordRedisError: jest.fn(),
      stop: jest.fn().mockResolvedValue(undefined),
    };
    runtime = new WorkerRuntime(
      { process: jest.fn() } as unknown as WebhookDeliveryProcessor,
      heartbeat as unknown as WorkerHeartbeatService,
    );
  });

  afterEach(() => {
    process.env = { ...original };
    jest.clearAllMocks();
  });

  it("creates one worker with bounded stalled and retention options", async () => {
    await runtime.onModuleInit();

    expect(Worker).toHaveBeenCalledTimes(1);
    const options = (Worker as unknown as jest.Mock).mock.calls[0][2];
    expect(options).toEqual(
      expect.objectContaining({
        concurrency: 2,
        stalledInterval: 30_000,
        maxStalledCount: 2,
        lockDuration: 30_000,
        drainDelay: 5_000,
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      }),
    );
    expect(options.connection.maxRetriesPerRequest).toBeNull();
  });

  it("feeds worker events into the heartbeat", async () => {
    await runtime.onModuleInit();

    fakeWorker.emit("ready");
    fakeWorker.emit("stalled", "job-9");
    fakeWorker.emit("completed", { id: "job-1" });
    fakeWorker.emit("failed", { id: "job-2" }, new Error("boom"));
    fakeWorker.emit("error", new Error("redis down"));

    expect(heartbeat.markReady).toHaveBeenCalled();
    expect(heartbeat.recordStalled).toHaveBeenCalledWith("job-9");
    expect(heartbeat.recordCompleted).toHaveBeenCalled();
    expect(heartbeat.recordFailed).toHaveBeenCalledWith("boom");
    expect(heartbeat.recordRedisError).toHaveBeenCalledWith("redis down");
  });

  it("stops the heartbeat and closes the worker on shutdown", async () => {
    await runtime.onModuleInit();
    await runtime.onModuleDestroy();

    expect(heartbeat.markDraining).toHaveBeenCalled();
    expect(fakeWorker.close).toHaveBeenCalled();
    expect(heartbeat.stop).toHaveBeenCalled();
  });
});
