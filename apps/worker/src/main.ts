import { NestFactory } from "@nestjs/core";

import { loadWorkerEnv } from "./config/env";
import { parseBullMQConnection } from "./infrastructure/bullmq.connection";
import { WorkerModule } from "./worker.module";

async function bootstrap(): Promise<void> {
  await NestFactory.createApplicationContext(WorkerModule);

  const env = loadWorkerEnv();
  const connection = parseBullMQConnection(env.redisUrl);

  process.stdout.write(
    `OrbitCRM worker started (${env.nodeEnv}); Redis ${connection.host}:${connection.port}\n`,
  );
}

void bootstrap();
