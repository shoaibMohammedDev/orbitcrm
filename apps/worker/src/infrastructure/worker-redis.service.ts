import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";

import { loadWorkerEnv } from "../config/env";
import { clientConnectionOptions, closeWithTimeout } from "./bullmq.connection";

@Injectable()
export class WorkerRedisService implements OnModuleDestroy {
  readonly client: Redis;

  constructor() {
    const env = loadWorkerEnv();
    this.client = new Redis(clientConnectionOptions(env.redisUrl));
    this.client.on("error", (error: Error) => {
      process.stderr.write(`[orbitcrm] worker Redis error: ${error.message}\n`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await closeWithTimeout(() => this.client.quit());
    this.client.disconnect();
  }
}
