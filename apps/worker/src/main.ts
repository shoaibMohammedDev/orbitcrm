import { NestFactory } from "@nestjs/core";

import { loadWorkerEnv } from "./config/env";
import { parseBullMQConnection } from "./infrastructure/bullmq.connection";
import { WorkerModule } from "./worker.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();

  const env = loadWorkerEnv();
  const connection = parseBullMQConnection(env.redisUrl);

  process.stdout.write(
    `OrbitCRM worker started (${env.nodeEnv}); Redis ${connection.host}:${connection.port}\n`,
  );

  let closing = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (closing) {
      return;
    }
    closing = true;
    process.stdout.write(`OrbitCRM worker received ${signal}; shutting down\n`);

    try {
      await app.close();
      process.stdout.write("OrbitCRM worker shut down cleanly\n");
      process.exit(0);
    } catch (error: unknown) {
      process.stderr.write(
        `OrbitCRM worker shutdown failed: ${error instanceof Error ? error.stack : String(error)}\n`,
      );
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
}

void bootstrap();
