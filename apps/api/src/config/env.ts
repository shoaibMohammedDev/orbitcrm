import type { ConfigService } from "@nestjs/config";
import { z } from "zod";

const googleKeys = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL"] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.coerce.number().int().positive().max(65535).default(3001),
    COOKIE_DOMAIN: z.string().min(1).optional(),
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1).optional(),
    WEB_ORIGIN: z.string().url(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_CALLBACK_URL: z.string().url().optional(),
  })
  .superRefine((env, context) => {
    const provided = googleKeys.filter((key) => Boolean(env[key]));

    if (provided.length > 0 && provided.length < googleKeys.length) {
      context.addIssue({
        code: "custom",
        message: "Google authentication requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_CALLBACK_URL together",
        path: ["GOOGLE_CLIENT_ID"],
      });
    }

    if (env.NODE_ENV === "production" && provided.length !== googleKeys.length) {
      context.addIssue({
        code: "custom",
        message: "Google authentication is required in production",
        path: ["GOOGLE_CLIENT_ID"],
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join(".") || "environment"))];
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
