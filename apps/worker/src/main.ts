import { NestFactory } from "@nestjs/core";

import { loadWorkerEnv } from "./config/env";
import { parseBullMQConnection } from "./infrastructure/bullmq.connection";
import { WorkerModule } from "./worker.module";

const SHUTDOWN_TIMEOUT_MS = 15_000;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();

  const env = loadWorkerEnv();
  const connection = parseBullMQConnection(env.redisUrl);

  process.stdout.write(
    `OrbitCRM worker started (${env.nodeEnv}); Redis ${connection.host}:${connection.port}; concurrency ${env.workerConcurrency}\n`,
  );

  let closing = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (closing) {
      return;
    }
    closing = true;
    process.stdout.write(`OrbitCRM worker received ${signal}; shutting down\n`);

    const timer = setTimeout(() => {
      process.stderr.write("OrbitCRM worker shutdown timed out; forcing exit\n");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();

    try {
      await app.close();
      clearTimeout(timer);
      process.stdout.write("OrbitCRM worker shut down cleanly\n");
      process.exit(0);
    } catch (error: unknown) {
      clearTimeout(timer);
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

bootstrap().catch((error: unknown) => {
  process.stderr.write(
    `OrbitCRM worker failed to start: ${error instanceof Error ? error.stack : String(error)}\n`,
  );
  process.exit(1);
});
