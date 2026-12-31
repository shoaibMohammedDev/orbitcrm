import { randomBytes } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { AuthProvider, Prisma, WorkspaceRole } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { AuthError } from "../../common/auth/auth.error";
import type { GoogleIdentityProfile } from "./google/google-profile";

type AccountProfile = {
  email: string;
  name?: string | null;
};

export interface PasswordRegistrationInput {
  email: string;
  name: string;
  passwordHash: string;
}

export interface PasswordUser {
  email: string;
  emailVerifiedAt: Date | null;
  id: string;
  name: string | null;
  passwordHash: string | null;
}

@Injectable()
export class AccountService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolveGoogleLogin(
    profile: GoogleIdentityProfile,
  ): Promise<{ created: boolean; userId: string }> {
    try {
      /*
       * User, Google identity, personal workspace, and Owner membership are created together. If any
       * insert fails, none persist, so a login never leaves a half-provisioned account behind.
       */
      return await this.prisma.$transaction(async (transaction) => {
        const identity = await transaction.oAuthIdentity.findUnique({
          where: {
            provider_providerAccountId: {
              provider: AuthProvider.GOOGLE,
              providerAccountId: profile.providerAccountId,
            },
          },
        });

        if (identity) {
          return { created: false, userId: identity.userId };
        }

        const existingUser = await transaction.user.findUnique({
          where: { email: profile.email },
          select: { id: true },
        });

        if (existingUser) {
          throw new AuthError(
            "account_link_required",
            "An account already exists for this email address and must be linked explicitly",
            409,
          );
        }

        const user = await transaction.user.create({
          data: {
            avatarUrl: profile.avatarUrl,
            email: profile.email,
            emailVerifiedAt: new Date(),
            identities: {
              create: {
                linkedEmail: profile.email,
                provider: AuthProvider.GOOGLE,
                providerAccountId: profile.providerAccountId,
              },
            },
            memberships: {
              create: {
                role: WorkspaceRole.OWNER,
                workspace: {
                  create: {
                    name: personalWorkspaceName(profile),
                    slug: personalWorkspaceSlug(profile.email),
                  },
                },
              },
            },
            name: profile.name,
          },
          select: { id: true },
        });

        return { created: true, userId: user.id };
      });
    } catch (error) {
      if (error instanceof AuthError) {
        throw error;
      }

      // A unique-constraint race on the email is reported as account_link_required.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AuthError(
          "account_link_required",
          "An account already exists for this email address and must be linked explicitly",
          409,
        );
      }

      throw error;
    }
  }

  async registerWithPassword(input: PasswordRegistrationInput): Promise<{ userId: string }> {
    try {
      /*
       * The user, personal workspace, and Owner membership are created atomically, matching the Google
       * path so registration leaves either a fully provisioned account or nothing.
       */
      return await this.prisma.$transaction(async (transaction) => {
        const existingUser = await transaction.user.findUnique({
          where: { email: input.email },
          select: { id: true },
        });

        if (existingUser) {
          throw new AuthError(
            "email_already_registered",
            "An account already exists for this email address",
            409,
          );
        }

        const user = await transaction.user.create({
          data: {
            email: input.email,
            emailVerifiedAt: new Date(),
            memberships: {
              create: {
                role: WorkspaceRole.OWNER,
                workspace: {
                  create: {
                    name: personalWorkspaceName(input),
                    slug: personalWorkspaceSlug(input.email),
                  },
                },
              },
            },
            name: input.name,
            passwordHash: input.passwordHash,
          },
          select: { id: true },
        });

        return { userId: user.id };
      });
    } catch (error) {
      if (error instanceof AuthError) {
        throw error;
      }

      // A concurrent registration that claimed the email first is reported as email_already_registered.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AuthError(
          "email_already_registered",
          "An account already exists for this email address",
          409,
        );
      }

      throw error;
    }
  }

  async findPasswordUser(email: string): Promise<PasswordUser | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { email: true, emailVerifiedAt: true, id: true, name: true, passwordHash: true },
    });
  }

  async findPasswordHash(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    return user?.passwordHash ?? null;
  }

  async findUserForVerification(email: string): Promise<{
    email: string;
    emailVerifiedAt: Date | null;
    id: string;
  } | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { email: true, emailVerifiedAt: true, id: true },
    });
  }

  async setPasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { emailVerifiedAt: null, id: userId },
      data: { emailVerifiedAt: new Date() },
    });
  }

  async linkGoogleIdentity(userId: string, profile: GoogleIdentityProfile): Promise<void> {
    const existingIdentity = await this.prisma.oAuthIdentity.findUnique({
      where: {
        provider_providerAccountId: {
          provider: AuthProvider.GOOGLE,
          providerAccountId: profile.providerAccountId,
        },
      },
      select: { userId: true },
    });

    if (existingIdentity) {
      if (existingIdentity.userId !== userId) {
        throw new AuthError("link_conflict", "This Google account is linked to another user", 409);
      }

      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, emailVerifiedAt: true },
    });

    if (!user) {
      throw new AuthError("link_requires_sign_in", "Sign in before linking a Google account", 401);
    }

    if (user.email !== profile.email) {
      throw new AuthError(
        "link_email_mismatch",
        "The Google account email must match the signed-in account",
        409,
      );
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.oAuthIdentity.create({
          data: {
            linkedEmail: profile.email,
            provider: AuthProvider.GOOGLE,
            providerAccountId: profile.providerAccountId,
            userId,
          },
        });

        if (!user.emailVerifiedAt) {
          await transaction.user.update({
            where: { id: userId },
            data: { emailVerifiedAt: new Date() },
          });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AuthError("link_conflict", "This Google account is linked to another user", 409);
      }

      throw error;
    }
  }

  /**
   * Guarantees the user has an Owner membership in a personal workspace.
   *
   * @remarks The workspace and membership upserts make repeated logins idempotent; an existing
   * membership short-circuits the check without writing anything.
   */
  async ensurePersonalWorkspace(userId: string, profile: AccountProfile): Promise<void> {
    const existingMembership = await this.prisma.workspaceMembership.findFirst({
      where: { userId },
      select: { id: true },
    });

    if (existingMembership) {
      return;
    }

    const slug = `personal-${userId}`;

    await this.prisma.$transaction(async (transaction) => {
      const workspace = await transaction.workspace.upsert({
        where: { slug },
        create: {
          name: personalWorkspaceName(profile),
          slug,
        },
        update: {},
        select: { id: true },
      });

      await transaction.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            userId,
            workspaceId: workspace.id,
          },
        },
        create: {
          role: WorkspaceRole.OWNER,
          userId,
          workspaceId: workspace.id,
        },
        update: {},
      });
    });
  }
}

// The generated name falls back to the email local part and is capped at 200 characters.
function personalWorkspaceName(profile: AccountProfile): string {
  const displayName = profile.name?.trim();

  if (displayName) {
    return `${displayName}'s workspace`.slice(0, 200);
  }

  const emailName = profile.email.split("@")[0]?.trim() || "Personal";

  return `${emailName}'s workspace`.slice(0, 200);
}

function personalWorkspaceSlug(email: string): string {
  const emailName = email.split("@")[0] ?? "";
  const base = emailName
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return `${base || "workspace"}-${randomBytes(4).toString("hex")}`.slice(0, 120);
}
