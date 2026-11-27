import { z } from "zod";

const MAX_REDIRECT_PATH_LENGTH = 512;
const DEFAULT_REDIRECT_PATH = "/dashboard";

/*
 * Redirect targets are constrained to a path with a single leading slash, no backslashes or
 * control characters, and a bounded length. Anything else falls back to /dashboard, preventing
 * an attacker-supplied value from becoming an external or scheme-relative redirect.
 */
export function sanitizeRedirectPath(value: unknown, fallback = DEFAULT_REDIRECT_PATH): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const path = value.trim();

  if (
    path.length === 0 ||
    path.length > MAX_REDIRECT_PATH_LENGTH ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\")
  ) {
    return fallback;
  }

  for (let index = 0; index < path.length; index += 1) {
    const code = path.charCodeAt(index);

    if (code < 32 || code === 127) {
      return fallback;
    }
  }

  return path;
}

export const redirectPathQuerySchema = z
  .string()
  .optional()
  .transform((value) => sanitizeRedirectPath(value));

export const workspaceSelectionSchema = z.object({
  workspaceId: z.string().uuid(),
});

export type WorkspaceSelectionInput = z.infer<typeof workspaceSelectionSchema>;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

export const registerSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(1).max(200),
  password: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(200),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
