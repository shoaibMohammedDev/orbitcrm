import { createHash } from "node:crypto";

import type { PrismaService } from "../../infrastructure/database/prisma.service";
import { SessionService } from "./session.service";

const now = new Date("2026-11-19T12:00:00.000Z");
const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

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

function createPrismaMock() {
  return {
    session: {
      create: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    workspaceMembership: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };
}

describe("SessionService", () => {
  let mocks: ReturnType<typeof createPrismaMock>;
  let service: SessionService;

  beforeEach(() => {
    mocks = createPrismaMock();
    service = new SessionService(mocks as unknown as PrismaService);
  });

  it("stores only a hash of a high-entropy session token", async () => {
    mocks.workspaceMembership.findMany.mockResolvedValue([{ workspaceId: "workspace-1" }]);
    mocks.session.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve(
        buildRecord({
          activeWorkspaceId: data.activeWorkspaceId,
          expiresAt: data.expiresAt,
          tokenHash: data.tokenHash,
        }),
      ),
    );

    const created = await service.create("user-1");
    const createArgs = mocks.session.create.mock.calls[0]?.[0] as {
      data: { activeWorkspaceId: string | null; expiresAt: Date; tokenHash: string };
    };

    expect(created.token.length).toBeGreaterThanOrEqual(32);
    expect(createArgs.data.tokenHash).toHaveLength(64);
    expect(createArgs.data.tokenHash).not.toBe(created.token);
    expect(createArgs.data.tokenHash).toBe(
      createHash("sha256").update(created.token).digest("hex"),
    );
    expect(createArgs.data.activeWorkspaceId).toBe("workspace-1");
    expect(createArgs.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("leaves the active workspace unset when the user has multiple memberships", async () => {
    mocks.workspaceMembership.findMany.mockResolvedValue([
      { workspaceId: "workspace-1" },
      { workspaceId: "workspace-2" },
    ]);
    mocks.session.create.mockResolvedValue(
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
  });

  it("accepts a valid session and maps its active workspace", async () => {
    mocks.session.findUnique.mockResolvedValue(buildRecord());

    const session = await service.validateToken("raw-token");

    expect(session).toMatchObject({
      activeWorkspace: { id: "workspace-1", role: "OWNER" },
      sessionId: "session-1",
      user: { email: "person@example.com" },
    });
  });

  it("rejects sessions that have been idle beyond the idle timeout", async () => {
    mocks.session.findUnique.mockResolvedValue(
      buildRecord({ lastUsedAt: new Date(Date.now() - 13 * 60 * 60 * 1000) }),
    );

    await expect(service.validateToken("raw-token")).resolves.toBeNull();
    expect(mocks.session.updateMany).not.toHaveBeenCalled();
  });

  it("refreshes lastUsedAt for sessions idle beyond the write interval", async () => {
    mocks.session.findUnique.mockResolvedValue(
      buildRecord({ lastUsedAt: new Date(Date.now() - 10 * 60 * 1000) }),
    );

    await service.validateToken("raw-token");

    expect(mocks.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastUsedAt: expect.any(Date) } }),
    );
  });

  it("rejects expired and revoked sessions", async () => {
    mocks.session.findUnique.mockResolvedValueOnce(
      buildRecord({ expiresAt: new Date("2020-01-01T00:00:00.000Z") }),
    );
    await expect(service.validateToken("raw-token")).resolves.toBeNull();

    mocks.session.findUnique.mockResolvedValueOnce(buildRecord({ revokedAt: now }));
    await expect(service.validateToken("raw-token")).resolves.toBeNull();
  });

  it("does not expose an active workspace the user no longer belongs to", async () => {
    mocks.session.findUnique.mockResolvedValue(
      buildRecord({ activeWorkspaceId: "workspace-removed" }),
    );

    const session = await service.validateToken("raw-token");

    expect(session?.activeWorkspace).toBeNull();
  });

  it("hashes cookies before lookup and ignores oversized tokens", async () => {
    mocks.session.findUnique.mockResolvedValue(buildRecord());

    await service.validateCookieHeader("other=1; orbitcrm_session=raw-token");
    const lookup = mocks.session.findUnique.mock.calls[0]?.[0] as {
      where: { tokenHash: string };
    };

    expect(lookup.where.tokenHash).toBe(createHash("sha256").update("raw-token").digest("hex"));
    await expect(service.validateToken("x".repeat(513))).resolves.toBeNull();
  });

  it("rejects selecting a workspace without membership", async () => {
    mocks.workspaceMembership.findUnique.mockResolvedValue(null);

    await expect(
      service.setActiveWorkspace("session-1", "user-1", "workspace-other"),
    ).rejects.toMatchObject({ code: "workspace_forbidden" });
    expect(mocks.session.updateMany).not.toHaveBeenCalled();
  });

  it("rejects workspace selection when the session is no longer active", async () => {
    mocks.workspaceMembership.findUnique.mockResolvedValue({ id: "membership-1" });
    mocks.session.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.setActiveWorkspace("session-1", "user-1", "workspace-1"),
    ).rejects.toMatchObject({ code: "session_expired" });
  });

  it("updates the active workspace only after verifying membership", async () => {
    mocks.workspaceMembership.findUnique.mockResolvedValue({ id: "membership-2" });
    mocks.session.updateMany.mockResolvedValue({ count: 1 });
    mocks.session.findUnique.mockResolvedValue(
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

    const updated = await service.setActiveWorkspace("session-1", "user-1", "workspace-2");

    expect(updated.activeWorkspace).toMatchObject({ id: "workspace-2", role: "VIEWER" });
    expect(mocks.session.updateMany).toHaveBeenCalledWith({
      data: { activeWorkspaceId: "workspace-2" },
      where: expect.objectContaining({ id: "session-1", userId: "user-1" }),
    });
  });

  it("revokes sessions by token hash", async () => {
    await service.revokeToken("raw-token");

    expect(mocks.session.updateMany).toHaveBeenCalledWith({
      data: { revokedAt: expect.any(Date) },
      where: {
        revokedAt: null,
        tokenHash: createHash("sha256").update("raw-token").digest("hex"),
      },
    });
  });
});
