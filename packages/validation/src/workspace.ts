import { WORKSPACE_ROLES } from "@orbitcrm/contracts";
import { z } from "zod";

// Cleared optional fields arrive as empty strings from forms and are normalized to null.
const optionalNullableString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .optional()
    .transform((value) => (value === "" ? null : value));

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(200),
  description: z.string().trim().max(2000).optional(),
  logoUrl: z.string().trim().url().max(2048).optional(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  description: optionalNullableString(2000),
  logoUrl: optionalNullableString(2048),
});

export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().email().max(320).toLowerCase(),
  role: z.enum(WORKSPACE_ROLES),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: z.enum(WORKSPACE_ROLES),
});

export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

// The raw token from the invitation link; only its SHA-256 hash is persisted.
export const invitationTokenSchema = z.object({
  token: z.string().trim().min(20).max(128),
});

export type InvitationTokenInput = z.infer<typeof invitationTokenSchema>;
