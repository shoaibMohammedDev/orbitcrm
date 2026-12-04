import { createHash, randomBytes } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { AuthTokenType, type Prisma } from "@orbitcrm/database";

import { PrismaService } from "../../infrastructure/database/prisma.service";

export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthTokenService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async issue(userId: string, type: AuthTokenType, ttlMs: number): Promise<string> {
    const token = randomBytes(32).toString("base64url");

    // Only the newest link for a given purpose remains usable.
    await this.prisma.$transaction([
      this.prisma.authToken.updateMany({
        where: { type, usedAt: null, userId },
        data: { usedAt: new Date() },
      }),
      this.prisma.authToken.create({
        data: {
          expiresAt: new Date(Date.now() + ttlMs),
          tokenHash: hashToken(token),
          type,
          userId,
        },
      }),
    ]);

    return token;
  }

  async consume(token: string, type: AuthTokenType): Promise<string | null> {
    return this.consumeWith(token, type, async (_transaction, userId) => userId);
  }

  async consumeEmailVerification(token: string): Promise<string | null> {
    return this.consumeWith(
      token,
      AuthTokenType.EMAIL_VERIFICATION,
      async (transaction, userId) => {
        await transaction.user.updateMany({
          where: { emailVerifiedAt: null, id: userId },
          data: { emailVerifiedAt: new Date() },
        });
        return userId;
      },
    );
  }

  private async consumeWith(
    token: string,
    type: AuthTokenType,
    onConsume: (transaction: Prisma.TransactionClient, userId: string) => Promise<string>,
  ): Promise<string | null> {
    if (!token || token.length > 512) {
      return null;
    }

    const now = new Date();

    return this.prisma.$transaction(async (transaction) => {
      const record = await transaction.authToken.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { expiresAt: true, id: true, type: true, usedAt: true, userId: true },
      });

      if (
        !record ||
        record.type !== type ||
        record.usedAt ||
        record.expiresAt.getTime() <= now.getTime()
      ) {
        return null;
      }

      // The conditional update makes consumption atomic across concurrent requests.
      const claimed = await transaction.authToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });

      return claimed.count === 1 ? onConsume(transaction, record.userId) : null;
    });
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
