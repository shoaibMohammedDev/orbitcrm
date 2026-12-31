import { createHash, randomBytes } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";

import { AuthError } from "../../../common/auth/auth.error";
import { TokenCipher } from "../../../common/security/token-cipher";
import { PrismaService } from "../../../infrastructure/database/prisma.service";
import { AccountService } from "../account.service";
import { PasswordService } from "../password.service";
import { TotpService } from "./totp.service";

export const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const RECOVERY_CODE_COUNT = 8;

@Injectable()
export class MfaService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(TokenCipher) private readonly cipher: TokenCipher,
    @Inject(TotpService) private readonly totp: TotpService,
  ) {}

  async isEnabled(userId: string): Promise<boolean> {
    const factor = await this.prisma.mfaFactor.findUnique({
      where: { userId },
      select: { confirmedAt: true },
    });

    return factor?.confirmedAt !== null && factor?.confirmedAt !== undefined;
  }

  async beginEnrollment(
    userId: string,
    email: string,
  ): Promise<{ otpauthUri: string; secret: string }> {
    const secret = this.totp.generateSecret();

    await this.prisma.mfaFactor.upsert({
      where: { userId },
      create: { secret: this.cipher.encrypt(secret), userId },
      update: { confirmedAt: null, secret: this.cipher.encrypt(secret) },
    });

    return { otpauthUri: this.totp.otpauthUri(email, secret), secret };
  }

  async confirmEnrollment(userId: string, code: string): Promise<string[]> {
    const factor = await this.prisma.mfaFactor.findUnique({ where: { userId } });

    if (!factor || !this.totp.verify(this.cipher.decrypt(factor.secret), code)) {
      throw new AuthError("mfa_invalid_code", "That authenticator code is invalid", 400);
    }

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      randomBytes(6).toString("hex"),
    );

    await this.prisma.$transaction([
      this.prisma.mfaFactor.update({
        where: { userId },
        data: { confirmedAt: new Date() },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((value) => ({ codeHash: hashCode(value), userId })),
      }),
    ]);

    return recoveryCodes;
  }

  async verify(userId: string, code: string): Promise<void> {
    const factor = await this.prisma.mfaFactor.findUnique({ where: { userId } });

    if (!factor?.confirmedAt || !this.totp.verify(this.cipher.decrypt(factor.secret), code)) {
      throw new AuthError("mfa_invalid_code", "That authenticator code is invalid", 400);
    }
  }

  async useRecoveryCode(userId: string, code: string): Promise<void> {
    const updated = await this.prisma.mfaRecoveryCode.updateMany({
      where: { codeHash: hashCode(code), usedAt: null, userId },
      data: { usedAt: new Date() },
    });

    if (updated.count !== 1) {
      throw new AuthError("mfa_invalid_code", "That recovery code is invalid or already used", 400);
    }
  }

  async disable(userId: string, code: string, password?: string): Promise<void> {
    await this.verify(userId, code);

    // Disabling MFA removes the second factor, so require a fresh password check as step-up.
    // Accounts created through Google OAuth have no password and rely on the Google login.
    const passwordHash = await this.account.findPasswordHash(userId);
    if (passwordHash && (!password || !(await this.passwords.verify(password, passwordHash)))) {
      throw new AuthError(
        "step_up_required",
        "Enter your password to disable two-factor authentication",
        401,
      );
    }

    await this.prisma.$transaction([
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaFactor.delete({ where: { userId } }),
    ]);
  }
}

function hashCode(code: string): string {
  return createHash("sha256").update(code.trim().toLowerCase()).digest("hex");
}
