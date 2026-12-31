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
  function productionEnv(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return baseEnv({
      GOOGLE_CALLBACK_URL: "https://app.example.com/api/v1/auth/google/callback",
      GOOGLE_CLIENT_ID: "client-id",
      GOOGLE_CLIENT_SECRET: "client-secret",
      INTEGRATION_ENCRYPTION_KEY: "a-stable-production-encryption-key",
      NODE_ENV: "production",
      REDIS_URL: "redis://localhost:6379",
      SMTP_FROM: "OrbitCRM <no-reply@example.com>",
      SMTP_HOST: "smtp.example.com",
      UPSTASH_REDIS_REST_TOKEN: "token",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      WEB_ORIGIN: "https://app.example.com",
      ...overrides,
    });
  }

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

  it("preserves the AI copilot settings used by the proxy", () => {
    const env = validateEnv(
      baseEnv({
        AI_COPILOT_URL: "http://127.0.0.1:8000",
        AI_INTERNAL_TOKEN: "internal-token",
      }),
    );

    expect(env.AI_COPILOT_URL).toBe("http://127.0.0.1:8000");
    expect(env.AI_INTERNAL_TOKEN).toBe("internal-token");
  });

  it("rejects a partial AI copilot configuration", () => {
    expect(() => validateEnv(baseEnv({ AI_COPILOT_URL: "http://127.0.0.1:8000" }))).toThrow(
      "AI_COPILOT_URL",
    );
  });

  it("accepts SMTP credentials configured together", () => {
    const env = validateEnv(
      baseEnv({
        SMTP_HOST: "smtp.example.com",
        SMTP_PASS: "smtp-password",
        SMTP_USER: "smtp-user",
      }),
    );

    expect(env.SMTP_USER).toBe("smtp-user");
    expect(env.SMTP_PASS).toBe("smtp-password");
  });

  it("rejects a partial SMTP credential pair", () => {
    expect(() =>
      validateEnv(baseEnv({ SMTP_HOST: "smtp.example.com", SMTP_USER: "smtp-user" })),
    ).toThrow("SMTP_USER");
    expect(() =>
      validateEnv(baseEnv({ SMTP_HOST: "smtp.example.com", SMTP_PASS: "smtp-password" })),
    ).toThrow("SMTP_USER");
  });

  it("rejects a weak AI copilot token in production", () => {
    expect(() =>
      validateEnv(
        baseEnv({
          AI_COPILOT_URL: "http://127.0.0.1:8000",
          AI_INTERNAL_TOKEN: "too-short",
          NODE_ENV: "production",
        }),
      ),
    ).toThrow("AI_INTERNAL_TOKEN");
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

  it("requires Google, Redis, Upstash, SMTP and the encryption key in production", () => {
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
        UPSTASH_REDIS_REST_TOKEN: "token",
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        WEB_ORIGIN: "https://app.example.com",
      }),
    );

    expect(env.SMTP_HOST).toBe("smtp.example.com");
    expect(env.UPSTASH_REDIS_REST_URL).toBe("https://example.upstash.io");
  });

  it("requires production WEB_ORIGIN to be a secure origin", () => {
    expect(() =>
      validateEnv(
        baseEnv({
          GOOGLE_CALLBACK_URL: "https://app.example.com/api/v1/auth/google/callback",
          GOOGLE_CLIENT_ID: "client-id",
          GOOGLE_CLIENT_SECRET: "client-secret",
          INTEGRATION_ENCRYPTION_KEY: "a-stable-production-encryption-key",
          NODE_ENV: "production",
          REDIS_URL: "redis://localhost:6379",
          SMTP_FROM: "OrbitCRM <no-reply@example.com>",
          SMTP_HOST: "smtp.example.com",
          UPSTASH_REDIS_REST_TOKEN: "token",
          UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
          WEB_ORIGIN: "http://app.example.com",
        }),
      ),
    ).toThrow("WEB_ORIGIN");
  });

  it("rejects COOKIE_DOMAIN outside production", () => {
    expect(() => validateEnv(baseEnv({ COOKIE_DOMAIN: "example.com" }))).toThrow("COOKIE_DOMAIN");
  });

  it("rejects a COOKIE_DOMAIN that is not a parent of WEB_ORIGIN", () => {
    expect(() => validateEnv(productionEnv({ COOKIE_DOMAIN: "evil.example" }))).toThrow(
      "COOKIE_DOMAIN",
    );
    expect(() => validateEnv(productionEnv({ COOKIE_DOMAIN: "127.0.0.1" }))).toThrow(
      "COOKIE_DOMAIN",
    );
  });

  it("accepts a valid parent COOKIE_DOMAIN in production", () => {
    const env = validateEnv(productionEnv({ COOKIE_DOMAIN: ".example.com" }));
    expect(env.COOKIE_DOMAIN).toBe(".example.com");
  });

  it("defaults to the SMTP provider", () => {
    expect(validateEnv(baseEnv()).EMAIL_PROVIDER).toBe("smtp");
  });

  it("defaults the Gmail request timeout to 15 seconds", () => {
    expect(validateEnv(baseEnv()).GMAIL_REQUEST_TIMEOUT_MS).toBe(15000);
  });

  it("accepts a custom Gmail request timeout", () => {
    expect(
      validateEnv(baseEnv({ GMAIL_REQUEST_TIMEOUT_MS: "30000" })).GMAIL_REQUEST_TIMEOUT_MS,
    ).toBe(30000);
  });

  it("rejects a non-positive or oversized Gmail request timeout", () => {
    expect(() => validateEnv(baseEnv({ GMAIL_REQUEST_TIMEOUT_MS: "0" }))).toThrow(
      "Invalid environment configuration",
    );
    expect(() => validateEnv(baseEnv({ GMAIL_REQUEST_TIMEOUT_MS: "60001" }))).toThrow(
      "Invalid environment configuration",
    );
  });

  it("rejects a partial Gmail configuration", () => {
    expect(() =>
      validateEnv(
        baseEnv({
          EMAIL_PROVIDER: "gmail",
          GMAIL_CLIENT_ID: "client-id",
          GMAIL_CLIENT_SECRET: "client-secret",
        }),
      ),
    ).toThrow("GMAIL_CLIENT_ID");
  });

  it("rejects Gmail settings while SMTP is the active provider", () => {
    expect(() => validateEnv(baseEnv({ GMAIL_REFRESH_TOKEN: "token" }))).toThrow("EMAIL_PROVIDER");
  });

  it("accepts a Gmail-only production environment without SMTP", () => {
    const env = validateEnv(
      baseEnv({
        EMAIL_PROVIDER: "gmail",
        GMAIL_CLIENT_ID: "client-id",
        GMAIL_CLIENT_SECRET: "client-secret",
        GMAIL_REFRESH_TOKEN: "refresh-token",
        GMAIL_SENDER_EMAIL: "no-reply@example.com",
        GOOGLE_CALLBACK_URL: "https://app.example.com/api/v1/auth/google/callback",
        GOOGLE_CLIENT_ID: "client-id",
        GOOGLE_CLIENT_SECRET: "client-secret",
        INTEGRATION_ENCRYPTION_KEY: "a-stable-production-encryption-key",
        NODE_ENV: "production",
        REDIS_URL: "redis://localhost:6379",
        UPSTASH_REDIS_REST_TOKEN: "token",
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        WEB_ORIGIN: "https://app.example.com",
      }),
    );

    expect(env.EMAIL_PROVIDER).toBe("gmail");
    expect(env.SMTP_HOST).toBeUndefined();
  });

  it("requires the Upstash REST credentials in production", () => {
    expect(() =>
      validateEnv(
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
      ),
    ).toThrow("UPSTASH_REDIS_REST_URL");
  });
});
