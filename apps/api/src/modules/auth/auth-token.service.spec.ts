import { AuthTokenType } from "@orbitcrm/database";

import { AuthTokenService } from "./auth-token.service";
import type { PrismaService } from "../../infrastructure/database/prisma.service";

describe("AuthTokenService", () => {
  let authToken: {
    create: jest.Mock;
    findUnique: jest.Mock;
    updateMany: jest.Mock;
  };
  let user: { updateMany: jest.Mock };
  let prisma: { authToken: typeof authToken; user: typeof user; $transaction: jest.Mock };
  let service: AuthTokenService;

  beforeEach(() => {
    authToken = {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    user = { updateMany: jest.fn().mockResolvedValue({ count: 1 }) };
    prisma = {
      authToken,
      user,
      $transaction: jest.fn((argument: unknown) =>
        Array.isArray(argument)
          ? Promise.all(argument)
          : (argument as (client: { authToken: typeof authToken; user: typeof user }) => unknown)({
              authToken,
              user,
            }),
      ),
    };
    service = new AuthTokenService(prisma as unknown as PrismaService);
  });

  it("stores only a hash and invalidates earlier links for the same purpose", async () => {
    const token = await service.issue("user-1", AuthTokenType.PASSWORD_RESET, 1_800_000);

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(authToken.updateMany).toHaveBeenCalledWith({
      data: { usedAt: expect.any(Date) },
      where: { type: AuthTokenType.PASSWORD_RESET, usedAt: null, userId: "user-1" },
    });
    expect(authToken.create).toHaveBeenCalledWith({
      data: {
        expiresAt: expect.any(Date),
        tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        type: AuthTokenType.PASSWORD_RESET,
        userId: "user-1",
      },
    });
  });

  it("consumes a valid token exactly once", async () => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      id: "token-1",
      type: AuthTokenType.PASSWORD_RESET,
      usedAt: null,
      userId: "user-1",
    });

    await expect(service.consume("raw-token", AuthTokenType.PASSWORD_RESET)).resolves.toBe(
      "user-1",
    );
    expect(authToken.updateMany).toHaveBeenCalledWith({
      data: { usedAt: expect.any(Date) },
      where: { id: "token-1", usedAt: null },
    });
  });

  it.each([
    ["wrong purpose", AuthTokenType.EMAIL_VERIFICATION],
    ["used token", AuthTokenType.PASSWORD_RESET],
  ] as const)("rejects a token with the %s", async (_label, requestedType) => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      id: "token-1",
      type: AuthTokenType.PASSWORD_RESET,
      usedAt: _label === "used token" ? new Date() : null,
      userId: "user-1",
    });

    await expect(service.consume("raw-token", requestedType)).resolves.toBeNull();
    expect(authToken.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an expired token", async () => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() - 1),
      id: "token-1",
      type: AuthTokenType.PASSWORD_RESET,
      usedAt: null,
      userId: "user-1",
    });

    await expect(service.consume("raw-token", AuthTokenType.PASSWORD_RESET)).resolves.toBeNull();
  });

  it("marks a verified account in the same transaction that consumes its token", async () => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      id: "token-1",
      type: AuthTokenType.EMAIL_VERIFICATION,
      usedAt: null,
      userId: "user-1",
    });

    await expect(service.consumeEmailVerification("raw-token")).resolves.toBe("user-1");
    expect(authToken.updateMany).toHaveBeenCalledWith({
      where: { id: "token-1", usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(user.updateMany).toHaveBeenCalledWith({
      where: { emailVerifiedAt: null, id: "user-1" },
      data: { emailVerifiedAt: expect.any(Date) },
    });
  });

  it("does not verify an account if token consumption loses the race", async () => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      id: "token-1",
      type: AuthTokenType.EMAIL_VERIFICATION,
      usedAt: null,
      userId: "user-1",
    });
    authToken.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.consumeEmailVerification("raw-token")).resolves.toBeNull();
    expect(user.updateMany).not.toHaveBeenCalled();
  });

  it("does not return a user when another request consumed the token first", async () => {
    authToken.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      id: "token-1",
      type: AuthTokenType.PASSWORD_RESET,
      usedAt: null,
      userId: "user-1",
    });
    authToken.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.consume("raw-token", AuthTokenType.PASSWORD_RESET)).resolves.toBeNull();
  });
});
