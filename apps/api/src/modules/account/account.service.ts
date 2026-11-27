import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { AuthUser, UpdateUserPreferenceInput, UserPreferenceDto } from "@orbitcrm/contracts";
import { updateProfileSchema, updateUserPreferenceSchema } from "@orbitcrm/validation";

import { PasswordService } from "../auth/password.service";
import { PrismaService } from "../../infrastructure/database/prisma.service";

@Injectable()
export class AccountService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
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
  }
}
