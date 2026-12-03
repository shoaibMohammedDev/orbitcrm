import type { IncomingMessage } from "node:http";

import { buildPinoHttpConfig, sanitizeTokenParams } from "./logger-config";

describe("logger-config", () => {
  describe("sanitizeTokenParams", () => {
    it("redacts the token query parameter", () => {
      expect(sanitizeTokenParams({ token: "raw-token", email: "person@example.com" })).toEqual({
        email: "person@example.com",
        token: "[REDACTED]",
      });
    });

    it("leaves non-token parameters untouched", () => {
      expect(sanitizeTokenParams({ verified: "1", error: "invalid_verification_token" })).toEqual({
        error: "invalid_verification_token",
        verified: "1",
      });
    });
  });

  describe("request serializer", () => {
    const config = {
      get: jest.fn((key: string) => (key === "LOG_LEVEL" ? "info" : undefined)),
    };
    const serializers = buildPinoHttpConfig(config as never).serializers as {
      req: (request: IncomingMessage) => Record<string, unknown>;
    };

    it("redacts the token in the URL and query of a verification request", () => {
      const request = {
        method: "GET",
        url: "/api/v1/auth/verify-email?token=raw-secret-token&error=invalid_verification_token",
      } as IncomingMessage;

      const logged = serializers.req(request);

      expect(logged.url).toBe(
        "/api/v1/auth/verify-email?token=[REDACTED]&error=invalid_verification_token",
      );
      expect(logged.query).toEqual({
        error: "invalid_verification_token",
        token: "[REDACTED]",
      });
    });

    it("leaves token-free request URLs unchanged", () => {
      const request = {
        method: "GET",
        url: "/api/v1/health?foo=bar",
      } as IncomingMessage;

      const logged = serializers.req(request);

      expect(logged.url).toBe("/api/v1/health?foo=bar");
      expect(logged.query).toEqual({ foo: "bar" });
    });

    it("includes the parsed query without token values", () => {
      const request = {
        method: "POST",
        url: "/api/v1/auth/verify-email?token=raw-secret-token",
      } as IncomingMessage;

      const logged = serializers.req(request);

      expect(logged.query).toEqual({ token: "[REDACTED]" });
    });
  });

  it("configures redaction for the parsed token query parameter", () => {
    const config = { get: jest.fn() };
    const pinoHttp = buildPinoHttpConfig(config as never);

    expect(pinoHttp.redact.paths).toContain("req.query.token");
  });
});
