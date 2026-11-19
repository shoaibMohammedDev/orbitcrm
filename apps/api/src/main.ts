import "reflect-metadata";
import type { IncomingMessage, ServerResponse } from "node:http";

import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";

import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);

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

  await app.listen(config.getOrThrow<number>("API_PORT"), "0.0.0.0");
}

void bootstrap();
