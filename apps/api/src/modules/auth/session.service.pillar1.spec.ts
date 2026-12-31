import { createHash } from "node:crypto";

import { SessionService } from "./session.service";
import type { PrismaService } from "../../infrastructure/database/prisma.service";
import type { RedisService } from "../../infrastructure/redis/redis.service";
import { serializeCookie } from "../../common/http/cookies";

function createPrismaMock() {
  return {
    session: {
      create: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    workspaceMembership: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
}

function createRedisMock() {
  return {
    setSession: jest.fn().mockResolvedValue(undefined),
    deleteSession: jest.fn().mockResolvedValue(undefined),
    addSessionToUserIndex: jest.fn().mockResolvedValue(undefined),
  };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

describe("SessionService (Pillar 1 security)", () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let redis: ReturnType<typeof createRedisMock>;
  let service: SessionService;

  beforeEach(() => {
    prisma = createPrismaMock();
    redis = createRedisMock();
    service = new SessionService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    );
  });

  it("create issues an opaque token and caches the minimal Redis payload", async () => {
    prisma.workspaceMembership.findMany.mockResolvedValue([{ workspaceId: "workspace-1" }]);
    prisma.session.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        activeWorkspaceId: data.activeWorkspaceId,
        createdAt: new Date(),
        expiresAt: data.expiresAt,
        id: "session-1",
        tokenHash: data.tokenHash,
        user: { id: "user-1", memberships: [] },
      }),
    );

    const result = await service.create("user-1", { ipAddress: "127.0.0.1" });

    expect(result.token).toBeTruthy();
    expect(result.token).not.toMatch(/^eyJ/); // opaque, not a JWT
    expect(redis.setSession).toHaveBeenCalledWith(
      hashToken(result.token),
      expect.objectContaining({ userId: "user-1" }),
      expect.any(Number),
    );
  });

  it("revokeToken deletes the Redis key for instant invalidation", async () => {
    prisma.session.updateMany.mockResolvedValue({ count: 1 });

    await service.revokeToken("raw-token");

    expect(redis.deleteSession).toHaveBeenCalledWith(hashToken("raw-token"));
  });

  it("serializeCookie emits HttpOnly (and Secure when requested)", () => {
    const cookie = serializeCookie("orbit_session", "token-value", {
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
    });

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("orbit_session=");
  });
});