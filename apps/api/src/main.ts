import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module";
import { runWithRequestContext } from "./common/context/request-context";
import { httpRequestDurationSeconds, httpRequestsTotal } from "./health/metrics";

const STANDARD_BODY_LIMIT_BYTES = 100 * 1024;
const IMPORT_BODY_LIMIT = "3mb";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  const config = app.get(ConfigService);
  const logger = app.get(Logger);
  app.useLogger(logger);

  app.enableShutdownHooks();

  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const started = process.hrtime.bigint();
    response.once("finish", () => {
      const expressRequest = request as IncomingMessage & { route?: { path?: string } };
      const labels = {
        method: request.method ?? "GET",
        route: expressRequest.route?.path ?? "unmatched",
        status: String(response.statusCode),
      };
      httpRequestsTotal.inc(labels);
      httpRequestDurationSeconds.observe(labels, Number(process.hrtime.bigint() - started) / 1e9);
    });
    next();
  });

  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const contextual = request as IncomingMessage & { id?: string; requestId?: string };
    const requestId = contextual.id ?? contextual.requestId ?? randomUUID();
    contextual.requestId = requestId;
    response.setHeader("X-Request-Id", requestId);
    runWithRequestContext({ requestId }, next);
  });

  const trustProxy = config.get<number>("TRUST_PROXY") ?? 1;
  app.getHttpAdapter().getInstance().set("trust proxy", trustProxy);

  app.setGlobalPrefix("api/v1");
  app.enableCors({
    allowedHeaders: ["Content-Type"],
    credentials: true,
    methods: ["DELETE", "GET", "PATCH", "POST", "OPTIONS"],
    origin: config.getOrThrow<string>("WEB_ORIGIN"),
  });

  // Import payloads legitimately carry up to 2 MB of CSV, while every other route should reject
  // oversized bodies before they reach a controller. The parser itself remains bounded at 3 MB.
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const isImport = request.url?.startsWith("/api/v1/imports") ?? false;
    const contentLength = Number(request.headers["content-length"] ?? 0);

    if (!isImport && Number.isFinite(contentLength) && contentLength > STANDARD_BODY_LIMIT_BYTES) {
      response.statusCode = 413;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ message: "Payload Too Large", statusCode: 413 }));
      return;
    }

    next();
  });
  app.useBodyParser("json", { limit: IMPORT_BODY_LIMIT });
  app.useBodyParser("urlencoded", { extended: true, limit: "100kb" });

  const production = config.get<string>("NODE_ENV") === "production";
  app.use((_request: IncomingMessage, response: ServerResponse, next: () => void) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    response.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");

    if (production) {
      response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }

    next();
  });

  const port = Number(process.env.PORT || config.getOrThrow<number>("API_PORT"));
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
