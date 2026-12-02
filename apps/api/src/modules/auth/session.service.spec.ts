import { createHash } from "node:crypto";

import {
  SESSION_ACTIVITY_WRITE_INTERVAL_MS,
  SESSION_IDLE_TTL_MS,
} from "../../common/auth/auth.constants";
import type { PrismaService } from "../../infrastructure/database/prisma.service";
import type { RedisService } from "../../infrastructure/redis/redis.service";
import type { SessionCachePayload } from "./session.service";
import { SessionService } from "./session.service";

const now = new Date("2026-11-19T12:00:00.000Z");
const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
const SESSION_TTL_SECONDS = 604800;

const workspaceOne = {
  createdAt: now,
  description: null,
  id: "workspace-1",
  logoUrl: null,
  name: "Acme",
  slug: "acme",
  updatedAt: now,
};
const workspaceTwo = {
  createdAt: now,
  description: null,
  id: "workspace-2",
  logoUrl: null,
  name: "Beta",
  slug: "beta",
  updatedAt: now,
};

function buildRecord(overrides: Record<string, unknown> = {}) {
  return {
    activeWorkspaceId: "workspace-1" as string | null,
    createdAt: now,
    expiresAt: future,
    id: "session-1",
    ipAddress: null,
    lastUsedAt: new Date(),
    revokedAt: null,
    tokenHash: "hash",
    updatedAt: now,
    userAgent: null,
    userId: "user-1",
    user: {
      avatarUrl: null,
      createdAt: now,
      email: "person@example.com",
      emailVerifiedAt: now,
      id: "user-1",
      name: "Person",
      passwordHash: null,
      updatedAt: now,
      memberships: [
        {
          createdAt: now,
          id: "membership-1",
          role: "OWNER",
          updatedAt: now,
          userId: "user-1",
          workspace: workspaceOne,
          workspaceId: "workspace-1",
        },
      ],
    },
    ...overrides,
  };
}

function buildPayload(overrides: Partial<SessionCachePayload> = {}): SessionCachePayload {
  return {
    userId: "user-1",
    workspaceId: "workspace-1",
    createdAt: now.getTime(),
    deviceId: "device-1",
    ...overrides,
  };
}

function createPrismaMock() {
  return {
    session: {
      create: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    workspaceMembership: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };
}

function createRedisMock() {
  return {
    setSession: jest.fn().mockResolvedValue(undefined),
    getSession: jest.fn().mockResolvedValue(null),
    deleteSession: jest.fn().mockResolvedValue(undefined),
    addSessionToUserIndex: jest.fn().mockResolvedValue(undefined),
    getUserSessions: jest.fn().mockResolvedValue([]),
    setUserSessions: jest.fn().mockResolvedValue(undefined),
    clearUserSessions: jest.fn().mockResolvedValue(undefined),
    getClient: jest.fn(),
    ping: jest.fn().mockResolvedValue(true),
  };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

describe("SessionService", () => {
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

  describe("create", () => {
    it("writes an audit record and caches a minimal payload with a 7-day TTL", async () => {
      prisma.workspaceMembership.findMany.mockResolvedValue([{ workspaceId: "workspace-1" }]);
      prisma.session.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(
          buildRecord({
            activeWorkspaceId: data.activeWorkspaceId,
            expiresAt: data.expiresAt,
            tokenHash: data.tokenHash,
          }),
        ),
      );

      const created = await service.create("user-1");
      const tokenHash = hashToken(created.token);

      // Audit log (Postgres) is still written.
      expect(prisma.session.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.session.create.mock.calls[0]?.[0] as {
        data: { activeWorkspaceId: string | null; expiresAt: Date; tokenHash: string };
      };
      expect(createArgs.data.tokenHash).toBe(tokenHash);
      expect(createArgs.data.tokenHash).not.toBe(created.token);
      expect(createArgs.data.activeWorkspaceId).toBe("workspace-1");

      // Active session (Redis) is the source of truth: minimal payload, no PII, 604800s TTL.
      expect(redis.setSession).toHaveBeenCalledWith(
        tokenHash,
        {
          userId: "user-1",
          workspaceId: "workspace-1",
          createdAt: expect.any(Number),
          deviceId: expect.any(String),
        },
        SESSION_TTL_SECONDS,
      );
      expect(redis.addSessionToUserIndex).toHaveBeenCalledWith("user-1", tokenHash);
    });

    it("leaves the active workspace unset when the user has multiple memberships", async () => {
      prisma.workspaceMembership.findMany.mockResolvedValue([
        { workspaceId: "workspace-1" },
        { workspaceId: "workspace-2" },
      ]);
      prisma.session.create.mockResolvedValue(
        buildRecord({
          activeWorkspaceId: null,
          user: {
            ...buildRecord().user,
            memberships: [
              ...buildRecord().user.memberships,
              {
                createdAt: now,
                id: "membership-2",
                role: "VIEWER",
                updatedAt: now,
                userId: "user-1",
                workspace: workspaceTwo,
                workspaceId: "workspace-2",
              },
            ],
          },
        }),
      );

      const created = await service.create("user-1");

      expect(created.session.activeWorkspace).toBeNull();
      expect(created.session.memberships).toHaveLength(2);
      expect(redis.setSession).toHaveBeenCalledWith(
        hashToken(created.token),
        expect.objectContaining({ userId: "user-1", workspaceId: "" }),
        SESSION_TTL_SECONDS,
      );
    });
  });

  describe("validateToken", () => {
    it("checks Redis first and hydrates the session from the audit log when found", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(buildRecord());

      const session = await service.validateToken("raw-token");

      expect(redis.getSession).toHaveBeenCalledWith(hashToken("raw-token"));
      expect(prisma.session.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tokenHash: hashToken("raw-token") } }),
      );
      expect(session).toMatchObject({
        activeWorkspace: { id: "workspace-1", role: "OWNER" },
        sessionId: "session-1",
        user: { email: "person@example.com" },
      });
    });

    it("returns null with no database fallback when Redis has no session", async () => {
      redis.getSession.mockResolvedValue(null);

      await expect(service.validateToken("raw-token")).resolves.toBeNull();

      expect(redis.getSession).toHaveBeenCalledWith(hashToken("raw-token"));
      expect(prisma.session.findUnique).not.toHaveBeenCalled();
    });

    it("deletes a stale Redis entry when the audit log shows the session revoked or expired", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(buildRecord({ revokedAt: now }));

      await expect(service.validateToken("raw-token")).resolves.toBeNull();
      expect(redis.deleteSession).toHaveBeenCalledWith(hashToken("raw-token"));

      redis.deleteSession.mockClear();
      prisma.session.findUnique.mockResolvedValue(
        buildRecord({ expiresAt: new Date("2020-01-01T00:00:00.000Z") }),
      );

      await expect(service.validateToken("raw-token")).resolves.toBeNull();
      expect(redis.deleteSession).toHaveBeenCalledWith(hashToken("raw-token"));
    });

    it("deletes a session that has been idle longer than the idle TTL", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(
        buildRecord({ lastUsedAt: new Date(Date.now() - SESSION_IDLE_TTL_MS - 1_000) }),
      );

      await expect(service.validateToken("raw-token")).resolves.toBeNull();
      expect(redis.deleteSession).toHaveBeenCalledWith(hashToken("raw-token"));
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it("does not write lastUsedAt when the activity write interval has not elapsed", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(
        buildRecord({ lastUsedAt: new Date(Date.now() - 1_000) }),
      );

      await expect(service.validateToken("raw-token")).resolves.not.toBeNull();
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it("refreshes lastUsedAt when the activity write interval has elapsed", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(
        buildRecord({
          lastUsedAt: new Date(Date.now() - SESSION_ACTIVITY_WRITE_INTERVAL_MS - 1_000),
        }),
      );

      await expect(service.validateToken("raw-token")).resolves.not.toBeNull();
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        data: { lastUsedAt: expect.any(Date) },
        where: { id: "session-1", revokedAt: null },
      });
    });

    it("hashes cookies before lookup and ignores oversized tokens", async () => {
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.findUnique.mockResolvedValue(buildRecord());

      await service.validateCookieHeader("other=1; orbitcrm_session=raw-token");
      expect(redis.getSession).toHaveBeenCalledWith(hashToken("raw-token"));

      redis.getSession.mockClear();
      await expect(service.validateToken("x".repeat(513))).resolves.toBeNull();
      expect(redis.getSession).not.toHaveBeenCalled();
    });
  });

  describe("revokeToken", () => {
    it("deletes the Redis session for instant invalidation and marks the audit log revoked", async () => {
      await service.revokeToken("raw-token");

      expect(redis.deleteSession).toHaveBeenCalledWith(hashToken("raw-token"));
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        data: { revokedAt: expect.any(Date) },
        where: { revokedAt: null, tokenHash: hashToken("raw-token") },
      });
    });
  });

  describe("revokeAllForUser", () => {
    it("deletes every cached session and clears the user index", async () => {
      redis.getUserSessions.mockResolvedValue(["hash-a", "hash-b"]);

      await service.revokeAllForUser("user-1");

      expect(redis.deleteSession).toHaveBeenCalledWith("hash-a");
      expect(redis.deleteSession).toHaveBeenCalledWith("hash-b");
      expect(redis.clearUserSessions).toHaveBeenCalledWith("user-1");
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        data: { revokedAt: expect.any(Date) },
        where: { revokedAt: null, userId: "user-1" },
      });
    });
  });

  describe("revokeAllExcept", () => {
    it("keeps the current session and revokes the rest", async () => {
      prisma.session.findUnique.mockResolvedValue({ tokenHash: "hash-current" });
      redis.getUserSessions.mockResolvedValue(["hash-current", "hash-other"]);

      const revoked = await service.revokeAllExcept("user-1", "session-1");

      expect(revoked).toBe(1);
      expect(redis.deleteSession).toHaveBeenCalledWith("hash-other");
      expect(redis.deleteSession).not.toHaveBeenCalledWith("hash-current");
      expect(redis.setUserSessions).toHaveBeenCalledWith("user-1", ["hash-current"]);
    });
  });

  describe("listForUser", () => {
    it("reads the device list from the audit log", async () => {
      prisma.session.findMany.mockResolvedValue([buildRecord()]);

      const sessions = await service.listForUser("user-1", "session-1");

      expect(prisma.session.findMany).toHaveBeenCalledTimes(1);
      expect(sessions).toEqual([
        expect.objectContaining({ current: true, id: "session-1", ipAddress: null }),
      ]);
    });
  });

  describe("revokeById", () => {
    it("deletes the cached session and marks the audit row revoked", async () => {
      prisma.session.findFirst.mockResolvedValue({ tokenHash: "hash-x" });
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      const revoked = await service.revokeById("session-1", "user-1");

      expect(revoked).toBe(true);
      expect(redis.deleteSession).toHaveBeenCalledWith("hash-x");
    });
  });

  describe("setActiveWorkspace", () => {
    it("rejects selecting a workspace without membership", async () => {
      prisma.workspaceMembership.findUnique.mockResolvedValue(null);

      await expect(
        service.setActiveWorkspace("session-1", "user-1", "workspace-other"),
      ).rejects.toMatchObject({ code: "workspace_forbidden" });
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it("rejects workspace selection when the session is no longer active", async () => {
      prisma.workspaceMembership.findUnique.mockResolvedValue({ id: "membership-1" });
      prisma.session.findUnique.mockResolvedValue({
        expiresAt: new Date(Date.now() - 1_000),
        lastUsedAt: new Date(),
        revokedAt: null,
        tokenHash: "hash",
      });
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.setActiveWorkspace("session-1", "user-1", "workspace-1"),
      ).rejects.toMatchObject({ code: "session_expired" });
    });

    it("updates the cached workspace and audit log only after verifying membership", async () => {
      prisma.workspaceMembership.findUnique.mockResolvedValue({ id: "membership-2" });
      prisma.session.findUnique
        .mockResolvedValueOnce({
          expiresAt: future,
          lastUsedAt: new Date(),
          revokedAt: null,
          tokenHash: "hash",
        })
        .mockResolvedValueOnce(
          buildRecord({
            activeWorkspaceId: "workspace-2",
            user: {
              ...buildRecord().user,
              memberships: [
                ...buildRecord().user.memberships,
                {
                  createdAt: now,
                  id: "membership-2",
                  role: "VIEWER",
                  updatedAt: now,
                  userId: "user-1",
                  workspace: workspaceTwo,
                  workspaceId: "workspace-2",
                },
              ],
            },
          }),
        );
      redis.getSession.mockResolvedValue(buildPayload());
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      const updated = await service.setActiveWorkspace("session-1", "user-1", "workspace-2");

      expect(updated.activeWorkspace).toMatchObject({ id: "workspace-2", role: "VIEWER" });
      expect(redis.setSession).toHaveBeenCalledWith(
        "hash",
        expect.objectContaining({ workspaceId: "workspace-2" }),
        expect.any(Number),
      );
      const ttl = redis.setSession.mock.calls.at(-1)?.[2] as number;
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(SESSION_TTL_SECONDS);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        data: { activeWorkspaceId: "workspace-2" },
        where: expect.objectContaining({ id: "session-1", userId: "user-1" }),
      });
    });
  });
});
