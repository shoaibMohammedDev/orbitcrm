// apps/api/src/main.ts
// Import necessary modules and types
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module";
import { httpRequestsTotal, httpRequestDurationSeconds } from "./health/metrics";
import { runWithRequestContext } from "./common/context/request-context";
import {
  assertBodySize,
  BodyTooLargeError,
  isImportPath,
  STANDARD_BODY_LIMIT_BYTES,
} from "./common/http/body-limit";

// The JSON parser allows 3 MB so 2 MB CSV imports can reach validation; the
// per-request policy below caps ordinary API bodies at 100 KB.
const IMPORT_BODY_LIMIT = "3mb";

// Bootstrap function to set up the NestJS application
async function bootstrap(): Promise<void> {
  // Create the NestJS application instance
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false, // Disable built-in body parser
    bufferLogs: true, // Buffer logs for better performance
  });

  // Get the ConfigService and Logger instances
  const config = app.get(ConfigService);
  const logger = app.get(Logger);
  app.useLogger(logger); // Use the custom logger

  // Enable graceful shutdown hooks
  app.enableShutdownHooks();

  // Middleware to measure request duration and log metrics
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

  // Middleware to add a unique request ID to each request
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const contextual = request as IncomingMessage & { id?: string; requestId?: string };
    const requestId = contextual.id ?? contextual.requestId ?? randomUUID();
    contextual.requestId = requestId;
    response.setHeader("X-Request-Id", requestId);
    runWithRequestContext({ requestId }, next);
  });

  // Configure trust proxy settings
  const trustProxy = config.get<number>("TRUST_PROXY") ?? 1;
  app.getHttpAdapter().getInstance().set("trust proxy", trustProxy);

  // Set global prefix for all routes
  app.setGlobalPrefix("api/v1");

  // Configure CORS settings
  app.enableCors({
    allowedHeaders: ["Content-Type"],
    credentials: true,
    methods: ["DELETE", "GET", "PATCH", "POST", "OPTIONS"],
    origin: config.getOrThrow<string>("WEB_ORIGIN"),
  });

  // Fast rejection based on the declared length. The parser-level check below is
  // authoritative because chunked requests do not carry Content-Length.
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const contentLength = Number(request.headers["content-length"] ?? 0);

    if (
      !isImportPath(request.url) &&
      Number.isFinite(contentLength) &&
      contentLength > STANDARD_BODY_LIMIT_BYTES
    ) {
      response.statusCode = 413;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ message: "Payload Too Large", statusCode: 413 }));
      return;
    }

    next();
  });

  // Configure body parsers for JSON and URL-encoded data
  app.useBodyParser("json", {
    limit: IMPORT_BODY_LIMIT,
    verify: (request: IncomingMessage, _response: ServerResponse, buffer: Buffer) => {
      assertBodySize(request.url, buffer.length);
    },
  });
  app.useBodyParser("urlencoded", { extended: true, limit: "100kb" });

  // Map parser-level size rejections to the same response shape as the fast path.
  app.use(
    (
      error: unknown,
      _request: IncomingMessage,
      response: ServerResponse,
      next: (error?: unknown) => void,
    ) => {
      if (error instanceof BodyTooLargeError) {
        response.statusCode = 413;
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ message: "Payload Too Large", statusCode: 413 }));
        return;
      }

      next(error);
    },
  );

  // Set security headers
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

  // Start the server on the specified port
  const port = Number(process.env.PORT || config.getOrThrow<number>("API_PORT"));
  await app.listen(port, "0.0.0.0");

  // Graceful shutdown handling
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

// Bootstrap the application
bootstrap().catch((error: unknown) => {
  console.error("API bootstrap failed", error instanceof Error ? error.message : error);
  process.exit(1);
});
