import "reflect-metadata";
import type { IncomingMessage, ServerResponse } from "node:http";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";

import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const logger = new Logger("Bootstrap");

  app.enableShutdownHooks();

  app.setGlobalPrefix("api/v1");
  app.enableCors({
    allowedHeaders: ["Content-Type"],
    credentials: true,
    methods: ["DELETE", "GET", "PATCH", "POST", "OPTIONS"],
    origin: config.getOrThrow<string>("WEB_ORIGIN"),
  });

  app.use((_request: IncomingMessage, response: ServerResponse, next: () => void) => {
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });

   const port = Number(process.env.PORT ?? config.getOrThrow<number>("API_PORT"));
   await app.listen(port, "0.0.0.0");

  let closing = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (closing) {
      return;
    }
    closing = true;
    logger.log(`Received ${signal}; shutting down API`);

    try {
      await app.close();
      logger.log("API shut down cleanly");
      process.exit(0);
    } catch (error: unknown) {
      logger.error("API shutdown failed", error instanceof Error ? error.stack : String(error));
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
