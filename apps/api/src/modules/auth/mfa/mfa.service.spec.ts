import { createHash } from "node:crypto";

import { AuthError } from "../../../common/auth/auth.error";
import type { TokenCipher } from "../../../common/security/token-cipher";
import type { PrismaService } from "../../../infrastructure/database/prisma.service";
import { MfaService } from "./mfa.service";
import type { TotpService } from "./totp.service";

function hash(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

describe("MfaService", () => {
  let prisma: {
    mfaFactor: { delete: jest.Mock; findUnique: jest.Mock; update: jest.Mock; upsert: jest.Mock };
    mfaRecoveryCode: { createMany: jest.Mock; deleteMany: jest.Mock; updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let account: { findPasswordHash: jest.Mock };
  let passwords: { verify: jest.Mock };
  let totp: { generateSecret: jest.Mock; otpauthUri: jest.Mock; verify: jest.Mock };
  let service: MfaService;

  beforeEach(() => {
    prisma = {
      mfaFactor: {
        delete: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue({
          confirmedAt: new Date(),
          secret: "enc:SECRET",
          userId: "user-1",
        }),
        update: jest.fn().mockResolvedValue({}),
        upsert: jest.fn().mockResolvedValue({}),
      },
      mfaRecoveryCode: {
        createMany: jest.fn().mockResolvedValue({ count: 8 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((operations: unknown[]) => Promise.all(operations)),
    };
    account = { findPasswordHash: jest.fn().mockResolvedValue(null) };
    passwords = { verify: jest.fn().mockResolvedValue(true) };
    totp = {
      generateSecret: jest.fn().mockReturnValue("SECRET"),
      otpauthUri: jest.fn().mockReturnValue("otpauth://totp/OrbitCRM"),
      verify: jest.fn().mockReturnValue(true),
    };
    service = new MfaService(
      prisma as unknown as PrismaService,
      account as never,
      passwords as never,
      {
        decrypt: (value: string) => value.replace(/^enc:/, ""),
        encrypt: (value: string) => `enc:${value}`,
      } as unknown as TokenCipher,
      totp as unknown as TotpService,
    );
  });

  it("stores only an encrypted secret during enrollment", async () => {
    await expect(service.beginEnrollment("user-1", "person@example.com")).resolves.toEqual({
      otpauthUri: "otpauth://totp/OrbitCRM",
      secret: "SECRET",
    });

    expect(prisma.mfaFactor.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { secret: "enc:SECRET", userId: "user-1" },
      }),
    );
  });

  it("confirms enrollment and returns hashed single-use recovery codes", async () => {
    const codes = await service.confirmEnrollment("user-1", "123456");

    expect(codes).toHaveLength(8);
    expect(prisma.mfaRecoveryCode.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([expect.objectContaining({ userId: "user-1" })]),
    });
    const data = prisma.mfaRecoveryCode.createMany.mock.calls[0]?.[0] as {
      data: Array<{ codeHash: string }>;
    };
    expect(data.data[0]?.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(data.data[0]?.codeHash).not.toBe(codes[0]);
  });

  it("rejects an invalid authenticator code", async () => {
    totp.verify.mockReturnValue(false);

    await expect(service.confirmEnrollment("user-1", "000000")).rejects.toBeInstanceOf(AuthError);
  });

  it("consumes a recovery code only once", async () => {
    await expect(service.useRecoveryCode("user-1", "ABC123DEF")).resolves.toBeUndefined();
    expect(prisma.mfaRecoveryCode.updateMany).toHaveBeenCalledWith({
      data: { usedAt: expect.any(Date) },
      where: { codeHash: hash("abc123def"), usedAt: null, userId: "user-1" },
    });

    prisma.mfaRecoveryCode.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.useRecoveryCode("user-1", "ABC123DEF")).rejects.toMatchObject({
      code: "mfa_invalid_code",
    });
  });
});
