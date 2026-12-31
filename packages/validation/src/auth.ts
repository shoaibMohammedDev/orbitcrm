import { z } from "zod";

import { isStrongPassword } from "./password";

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

export const workspaceSelectionSchema = z.object({
  workspaceId: z.string().uuid(),
});

export type WorkspaceSelectionInput = z.infer<typeof workspaceSelectionSchema>;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

export const registerSchema = z
  .object({
    email: emailSchema,
    name: z.string().trim().min(1).max(200),
    password: passwordSchema,
  })
  .superRefine((value, context) => {
    if (!isStrongPassword(value.password, [value.email, value.name])) {
      context.addIssue({
        code: "custom",
        message: "Choose a password that is harder to guess.",
        path: ["password"],
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
  })
  .superRefine((value, context) => {
    if (!isStrongPassword(value.newPassword)) {
      context.addIssue({
        code: "custom",
        message: "Choose a password that is harder to guess.",
        path: ["newPassword"],
      });
    }
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().max(PASSWORD_MAX_LENGTH).optional(),
});

export const deleteAccountQuerySchema = z.object({
  confirm: z.enum(["true", "false"]).optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    token: z.string().min(20).max(512),
  })
  .superRefine((value, context) => {
    if (!isStrongPassword(value.password)) {
      context.addIssue({
        code: "custom",
        message: "Choose a password that is harder to guess.",
        path: ["password"],
      });
    }
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verificationTokenSchema = z.string().min(20).max(512);

export const verifyEmailSchema = z.object({
  token: verificationTokenSchema,
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

const authenticatorCodeSchema = z.string().regex(/^\d{6}$/);

export const mfaCodeSchema = z.object({
  code: authenticatorCodeSchema,
});

export const mfaDisableSchema = z.object({
  code: authenticatorCodeSchema,
  password: z.string().min(1).max(200).optional(),
});

export const mfaVerifySchema = z
  .object({
    challenge: z.string().min(20).max(512),
    code: authenticatorCodeSchema.optional(),
    recoveryCode: z.string().trim().min(8).max(64).optional(),
  })
  .refine((value) => Boolean(value.code || value.recoveryCode), {
    message: "Provide an authenticator code or a recovery code",
  });

export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(200),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
