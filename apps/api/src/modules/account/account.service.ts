import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  AccountExport,
  AuthUser,
  UpdateUserPreferenceInput,
  UserPreferenceDto,
} from "@orbitcrm/contracts";
import { updateProfileSchema, updateUserPreferenceSchema } from "@orbitcrm/validation";

import { AuthAuditService } from "../auth/auth-audit.service";
import { PasswordService } from "../auth/password.service";
import { SessionService } from "../auth/session.service";
import { PrismaService } from "../../infrastructure/database/prisma.service";

@Injectable()
export class AccountService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuthAuditService) private readonly audit: AuthAuditService,
  ) {}

  async updateName(userId: string, name: string): Promise<AuthUser> {
    const parsed = updateProfileSchema.safeParse({ name });
    if (!parsed.success) throw new BadRequestException("Invalid profile data");

    return this.prisma.user.update({
      data: { name: parsed.data.name },
      select: { avatarUrl: true, email: true, id: true, name: true },
      where: { id: userId },
    });
  }

  async getPreferences(userId: string): Promise<UserPreferenceDto> {
    const record = await this.prisma.userPreference.findUnique({ where: { userId } });
    return {
      emailNotifications: record?.emailNotifications ?? true,
      locale: record?.locale ?? null,
      timezone: record?.timezone ?? null,
    };
  }

  async updatePreferences(
    userId: string,
    input: UpdateUserPreferenceInput,
  ): Promise<UserPreferenceDto> {
    const parsed = updateUserPreferenceSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException("Invalid preference data");

    const data = parsed.data;
    const record = await this.prisma.userPreference.upsert({
      create: {
        emailNotifications: data.emailNotifications ?? true,
        locale: data.locale ?? null,
        timezone: data.timezone ?? null,
        userId,
      },
      update: {
        ...(data.emailNotifications !== undefined
          ? { emailNotifications: data.emailNotifications }
          : {}),
        ...(data.locale !== undefined ? { locale: data.locale } : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      },
      where: { userId },
    });

    return {
      emailNotifications: record.emailNotifications,
      locale: record.locale,
      timezone: record.timezone,
    };
  }

  async exportAccount(userId: string): Promise<AccountExport> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        avatarUrl: true,
        email: true,
        emailVerifiedAt: true,
        id: true,
        name: true,
      },
    });

    if (!user) {
      throw new NotFoundException("Account not found");
    }

    const [memberships, preferences, sessions] = await Promise.all([
      this.prisma.workspaceMembership.findMany({
        where: { userId },
        select: { createdAt: true, role: true, workspaceId: true },
      }),
      this.getPreferences(userId),
      this.prisma.session.findMany({
        where: { userId },
        select: { createdAt: true, expiresAt: true, ipAddress: true },
      }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      memberships: memberships.map((membership) => ({
        joinedAt: membership.createdAt.toISOString(),
        role: membership.role.replace(
          "MEMBER",
          "VIEWER",
        ) as AccountExport["memberships"][number]["role"],
        workspaceId: membership.workspaceId,
      })),
      preferences,
      sessions: sessions.map((session) => ({
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
        ipAddress: session.ipAddress,
      })),
      user: {
        avatarUrl: user.avatarUrl,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
        id: user.id,
        name: user.name,
      },
    };
  }

  async deleteAccount(
    userId: string,
    password: string | undefined,
    confirmed: boolean,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException("Account not found");
    }

    if (user.passwordHash) {
      if (!password || !(await this.passwords.verify(password, user.passwordHash))) {
        throw new BadRequestException("Current password is incorrect");
      }
    } else if (!confirmed) {
      throw new BadRequestException("Confirmation is required");
    }

    const memberships = await this.prisma.workspaceMembership.findMany({
      where: { userId },
      select: { workspaceId: true },
    });

    await this.prisma.$transaction(async (transaction) => {
      for (const membership of memberships) {
        const memberCount = await transaction.workspaceMembership.count({
          where: { workspaceId: membership.workspaceId },
        });

        if (memberCount === 1) {
          await transaction.workspace.delete({ where: { id: membership.workspaceId } });
        }
      }

      await transaction.user.delete({ where: { id: userId } });
    });

    void this.audit.security({ action: "account.deleted", actorId: userId });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    if (!user?.passwordHash || !(await this.passwords.verify(currentPassword, user.passwordHash))) {
      throw new BadRequestException("Current password is incorrect");
    }

    await this.prisma.user.update({
      data: { passwordHash: await this.passwords.hash(newPassword) },
      where: { id: userId },
    });

    // A password change is a credential change: existing cookies must stop working.
    await this.sessions.revokeAllForUser(userId);
    void this.audit.security({
      action: "auth.password_changed",
      actorId: userId,
      metadata: { source: "account_security" },
    });
  }
}
