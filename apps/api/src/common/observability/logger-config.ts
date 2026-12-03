import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";

import type { ConfigService } from "@nestjs/config";

/*
 * Access-log safety: pino-http logs the request URL and parsed query params through its
 * default serializers, which would expose raw one-time tokens (email verification,
 * password reset) in the query string. This serializer emits a sanitized URL and query
 * where every `token` parameter value is replaced, and the redact paths below additionally
 * censor the parsed `req.query.token` regardless of which serializer runs.
 */
export function buildPinoHttpConfig(config: ConfigService) {
  return {
    autoLogging: {
      ignore: (request: IncomingMessage) => request.url?.startsWith("/api/v1/health") ?? false,
    },
    genReqId: (request: IncomingMessage & { requestId?: string; id?: string }) =>
      request.requestId ?? request.id ?? randomUUID(),
    level: config.get<string>("LOG_LEVEL") ?? "info",
    redact: {
      censor: "[REDACTED]",
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body.password",
        "req.body.confirmPassword",
        "req.body.token",
        "req.query.token",
        "res.headers.set-cookie",
      ],
    },
    serializers: {
      req(request: IncomingMessage) {
        const rawQuery = request.url?.split("?", 2)[1];
        const query = rawQuery ? Object.fromEntries(new URLSearchParams(rawQuery)) : {};
        const sanitizedQuery = sanitizeTokenParams(query);
        const queryString = serializeQuery(sanitizedQuery);

        return {
          method: request.method,
          url: queryString
            ? `${request.url?.split("?", 2)[0]}?${queryString}`
            : request.url?.split("?", 2)[0],
          query: sanitizedQuery,
        };
      },
    },
  };
}

function serializeQuery(params: Record<string, unknown>): string {
  return Object.entries(params)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
}

export function sanitizeTokenParams(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, key === "token" ? "[REDACTED]" : value]),
  );
}
