import { validateEnv } from "./env";

function baseEnv(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
    NODE_ENV: "development",
    WEB_ORIGIN: "http://localhost:3000",
    ...overrides,
  };
}

describe("validateEnv", () => {
  it("accepts a development environment with no Google settings", () => {
    expect(validateEnv(baseEnv()).GOOGLE_CLIENT_ID).toBeUndefined();
  });

  it("rejects a partial Google configuration", () => {
    expect(() =>
      validateEnv(
        baseEnv({ GOOGLE_CALLBACK_URL: "http://localhost:3000/api/v1/auth/google/callback" }),
      ),
    ).toThrow("GOOGLE_CLIENT_ID");
  });

  it("accepts a complete Google configuration", () => {
    const env = validateEnv(
      baseEnv({
        GOOGLE_CALLBACK_URL: "http://localhost:3000/api/v1/auth/google/callback",
        GOOGLE_CLIENT_ID: "client-id",
        GOOGLE_CLIENT_SECRET: "client-secret",
      }),
    );

    expect(env.GOOGLE_CLIENT_ID).toBe("client-id");
  });

  it("requires Google, Redis, SMTP and the encryption key in production", () => {
    expect(() => validateEnv(baseEnv({ NODE_ENV: "production" }))).toThrow(
      "Invalid environment configuration",
    );

    const env = validateEnv(
      baseEnv({
        GOOGLE_CALLBACK_URL: "https://app.example.com/api/v1/auth/google/callback",
        GOOGLE_CLIENT_ID: "client-id",
        GOOGLE_CLIENT_SECRET: "client-secret",
        INTEGRATION_ENCRYPTION_KEY: "a-stable-production-encryption-key",
        NODE_ENV: "production",
        REDIS_URL: "redis://localhost:6379",
        SMTP_FROM: "OrbitCRM <no-reply@example.com>",
        SMTP_HOST: "smtp.example.com",
      }),
    );

    expect(env.SMTP_HOST).toBe("smtp.example.com");
  });
});
