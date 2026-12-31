import { isIP } from "node:net";

import type { ConfigService } from "@nestjs/config";
import { z } from "zod";

// Google settings are all-or-nothing: a partial set is rejected so OAuth cannot start with
// incomplete credentials.
const googleKeys = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL"] as const;

// Gmail delivery uses a dedicated OAuth client so gmail.send is not added to the sign-in flow.
const gmailKeys = [
  "GMAIL_CLIENT_ID",
  "GMAIL_CLIENT_SECRET",
  "GMAIL_REFRESH_TOKEN",
  "GMAIL_SENDER_EMAIL",
] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.coerce.number().int().positive().max(65535).default(3001),
    COOKIE_DOMAIN: z.string().min(1).optional(),
    DATABASE_URL: z.string().min(1),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    TRUST_PROXY: z.coerce.number().int().nonnegative().default(1),
    REDIS_URL: z.string().min(1).optional(),
    WORKER_HEARTBEAT_TTL_SECONDS: z.coerce.number().int().min(10).max(300).default(30),
    WEBHOOK_RESULT_CONCURRENCY: z.coerce.number().int().positive().max(20).default(3),
    UPSTASH_REDIS_REST_URL: z.string().url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
    WEB_ORIGIN: z.string().url(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_CALLBACK_URL: z.string().url().optional(),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().max(65535).default(587),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    SMTP_FROM: z.string().min(1).optional(),
    EMAIL_PROVIDER: z.enum(["gmail", "smtp"]).default("smtp"),
    GMAIL_CLIENT_ID: z.string().min(1).optional(),
    GMAIL_CLIENT_SECRET: z.string().min(1).optional(),
    GMAIL_REFRESH_TOKEN: z.string().min(1).optional(),
    GMAIL_SENDER_EMAIL: z.string().email().optional(),
    GMAIL_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().max(60000).default(15000),
    CONTACT_EMAIL: z.string().email().optional(),
    AI_COPILOT_URL: z.string().url().optional(),
    AI_INTERNAL_TOKEN: z.string().min(1).optional(),
    METRICS_TOKEN: z.string().min(1).optional(),
    INTEGRATION_ENCRYPTION_KEY: z.string().min(32).optional(),
    INTEGRATION_ENCRYPTION_KEY_PREVIOUS: z.string().optional(),
  })
  .superRefine((env, context) => {
    const provided = googleKeys.filter((key) => Boolean(env[key]));

    if (provided.length > 0 && provided.length < googleKeys.length) {
      context.addIssue({
        code: "custom",
        message:
          "Google authentication requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_CALLBACK_URL together",
        path: ["GOOGLE_CLIENT_ID"],
      });
    }

    // The Copilot URL and internal token are a single trust configuration. A half-configured
    // proxy silently fails at request time, so reject it at startup instead.
    const aiConfigured = [env.AI_COPILOT_URL, env.AI_INTERNAL_TOKEN].filter(Boolean).length;
    if (aiConfigured === 1) {
      context.addIssue({
        code: "custom",
        message: "AI_COPILOT_URL and AI_INTERNAL_TOKEN must be configured together",
        path: ["AI_COPILOT_URL"],
      });
    }

    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) {
      context.addIssue({
        code: "custom",
        message: "SMTP_USER and SMTP_PASS must be configured together",
        path: ["SMTP_USER"],
      });
    }

    const gmailProvided = gmailKeys.filter((key) => Boolean(env[key]));
    if (env.EMAIL_PROVIDER === "gmail" && gmailProvided.length !== gmailKeys.length) {
      context.addIssue({
        code: "custom",
        message:
          "Gmail delivery requires GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, and GMAIL_SENDER_EMAIL together",
        path: ["GMAIL_CLIENT_ID"],
      });
    }

    if (env.EMAIL_PROVIDER === "smtp" && gmailProvided.length > 0) {
      context.addIssue({
        code: "custom",
        message: "Gmail settings require EMAIL_PROVIDER=gmail",
        path: ["EMAIL_PROVIDER"],
      });
    }

    // The Python service rejects short tokens; catch it before the API starts forwarding traffic.
    if (
      env.NODE_ENV === "production" &&
      env.AI_INTERNAL_TOKEN &&
      env.AI_INTERNAL_TOKEN.length < 32
    ) {
      context.addIssue({
        code: "custom",
        message: "AI_INTERNAL_TOKEN must be at least 32 characters in production",
        path: ["AI_INTERNAL_TOKEN"],
      });
    }

    // In production the Google configuration, the integration encryption key, and Redis are
    // all mandatory; startup fails rather than running with degraded security.
    if (env.NODE_ENV === "production" && provided.length !== googleKeys.length) {
      context.addIssue({
        code: "custom",
        message: "Google authentication is required in production",
        path: ["GOOGLE_CLIENT_ID"],
      });
    }

    if (env.NODE_ENV === "production") {
      const webOrigin = new URL(env.WEB_ORIGIN);
      if (
        webOrigin.protocol !== "https:" ||
        webOrigin.username ||
        webOrigin.password ||
        webOrigin.pathname !== "/" ||
        webOrigin.search ||
        webOrigin.hash
      ) {
        context.addIssue({
          code: "custom",
          message:
            "WEB_ORIGIN must be an HTTPS origin without credentials, path, query, or fragment in production",
          path: ["WEB_ORIGIN"],
        });
      }
    }

    // A session cookie scoped to a shared parent domain is exposed to every sibling
    // subdomain, so allow it only in production and only for the web origin's own domain.
    if (env.COOKIE_DOMAIN) {
      const domain = env.COOKIE_DOMAIN.replace(/^\./, "").toLowerCase();
      const webHost = new URL(env.WEB_ORIGIN).hostname.toLowerCase();
      const shapeIsValid =
        domain.length <= 253 &&
        !isIP(domain) &&
        /^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain) &&
        !domain.split(".").some((label) => label.endsWith("-"));
      const isWebHostOrParent = webHost === domain || webHost.endsWith(`.${domain}`);

      if (env.NODE_ENV !== "production" || !shapeIsValid || !isWebHostOrParent) {
        context.addIssue({
          code: "custom",
          message:
            "COOKIE_DOMAIN must be a valid parent domain of WEB_ORIGIN and is only allowed in production",
          path: ["COOKIE_DOMAIN"],
        });
      }
    }

    if (env.NODE_ENV === "production" && !env.INTEGRATION_ENCRYPTION_KEY) {
      context.addIssue({
        code: "custom",
        message: "INTEGRATION_ENCRYPTION_KEY is required in production",
        path: ["INTEGRATION_ENCRYPTION_KEY"],
      });
    }

    if (env.NODE_ENV === "production" && !env.REDIS_URL) {
      context.addIssue({
        code: "custom",
        message: "REDIS_URL is required in production",
        path: ["REDIS_URL"],
      });
    }

    if (
      env.NODE_ENV === "production" &&
      (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN)
    ) {
      context.addIssue({
        code: "custom",
        message: "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
        path: ["UPSTASH_REDIS_REST_URL"],
      });
    }

    // Account recovery and verification emails need the selected provider to be usable.
    if (env.NODE_ENV === "production" && env.EMAIL_PROVIDER === "smtp" && !env.SMTP_HOST) {
      context.addIssue({
        code: "custom",
        message: "SMTP_HOST is required in production when EMAIL_PROVIDER=smtp",
        path: ["SMTP_HOST"],
      });
    }

    if (env.NODE_ENV === "production" && env.EMAIL_PROVIDER === "smtp" && !env.SMTP_FROM) {
      context.addIssue({
        code: "custom",
        message: "SMTP_FROM is required in production when EMAIL_PROVIDER=smtp",
        path: ["SMTP_FROM"],
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const names = [
      ...new Set(result.error.issues.map((issue) => issue.path.join(".") || "environment")),
    ];
    throw new Error(`Invalid environment configuration: ${names.join(", ")}`);
  }

  return result.data;
}

export interface GoogleConfig {
  callbackUrl: string;
  clientId: string;
  clientSecret: string;
}

export function getGoogleConfig(config: ConfigService): GoogleConfig | null {
  const clientId = config.get<string>("GOOGLE_CLIENT_ID");
  const clientSecret = config.get<string>("GOOGLE_CLIENT_SECRET");
  const callbackUrl = config.get<string>("GOOGLE_CALLBACK_URL");

  if (!clientId || !clientSecret || !callbackUrl) {
    return null;
  }

  return { callbackUrl, clientId, clientSecret };
}
