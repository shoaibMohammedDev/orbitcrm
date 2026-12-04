import { AuthError } from "../../common/auth/auth.error";
import type { PrismaService } from "../../infrastructure/database/prisma.service";
import { AccountService } from "./account.service";
import type { GoogleIdentityProfile } from "./google/google-profile";

const profile: GoogleIdentityProfile = {
  avatarUrl: "https://example.com/avatar.png",
  email: "person@example.com",
  emailVerified: true,
  name: "Person Example",
  nonce: "nonce",
  providerAccountId: "google-1",
};

function createPrismaMock() {
  const transaction = {
    oAuthIdentity: {
      create: jest.fn().mockResolvedValue({ id: "identity-1" }),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    user: {
      create: jest.fn().mockResolvedValue({ id: "user-1" }),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({}),
    },
    workspace: {
      upsert: jest.fn().mockResolvedValue({ id: "workspace-1" }),
    },
    workspaceMembership: {
      upsert: jest.fn().mockResolvedValue({ id: "membership-1" }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
    ),
    oAuthIdentity: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    workspaceMembership: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };

  return { prisma, prismaObject: prisma, transaction };
}

describe("AccountService", () => {
  let mocks: ReturnType<typeof createPrismaMock>;
  let service: AccountService;

  beforeEach(() => {
    mocks = createPrismaMock();
    service = new AccountService(mocks.prisma as unknown as PrismaService);
  });

  it("returns the existing user for a known Google identity", async () => {
    mocks.transaction.oAuthIdentity.findUnique.mockResolvedValue({ userId: "user-existing" });

    await expect(service.resolveGoogleLogin(profile)).resolves.toEqual({
      created: false,
      userId: "user-existing",
    });
    expect(mocks.transaction.user.create).not.toHaveBeenCalled();
  });

  it("refuses to auto-link a Google email to an existing account", async () => {
    mocks.transaction.user.findUnique.mockResolvedValue({ id: "user-existing" });

    await expect(service.resolveGoogleLogin(profile)).rejects.toMatchObject({
      code: "account_link_required",
    });
    expect(mocks.transaction.user.create).not.toHaveBeenCalled();
  });

  it("creates a user, Google identity, and owned personal workspace atomically", async () => {
    await expect(service.resolveGoogleLogin(profile)).resolves.toEqual({
      created: true,
      userId: "user-1",
    });

    expect(mocks.transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "person@example.com",
          emailVerifiedAt: expect.any(Date),
          identities: {
            create: expect.objectContaining({
              provider: "GOOGLE",
              providerAccountId: "google-1",
            }),
          },
          memberships: {
            create: expect.objectContaining({
              role: "OWNER",
              workspace: {
                create: expect.objectContaining({ name: "Person Example's workspace" }),
              },
            }),
          },
        }),
      }),
    );
  });

  it("rejects linking a Google identity already owned by another user", async () => {
    mocks.prismaObject.oAuthIdentity.findUnique.mockResolvedValue({ userId: "other-user" });

    await expect(service.linkGoogleIdentity("user-1", profile)).rejects.toMatchObject({
      code: "link_conflict",
    });
  });

  it("rejects linking when the verified Google email differs from the account email", async () => {
    mocks.prismaObject.user.findUnique.mockResolvedValue({
      email: "different@example.com",
      emailVerifiedAt: new Date(),
    });

    await expect(service.linkGoogleIdentity("user-1", profile)).rejects.toMatchObject({
      code: "link_email_mismatch",
    });
    expect(mocks.transaction.oAuthIdentity.create).not.toHaveBeenCalled();
  });

  it("links an identity only for the authenticated matching user", async () => {
    mocks.prismaObject.user.findUnique.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
    });

    await expect(service.linkGoogleIdentity("user-1", profile)).resolves.toBeUndefined();
    expect(mocks.transaction.oAuthIdentity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        linkedEmail: "person@example.com",
        provider: "GOOGLE",
        providerAccountId: "google-1",
        userId: "user-1",
      }),
    });
  });

  it("is idempotent when the same identity is already linked", async () => {
    mocks.prismaObject.oAuthIdentity.findUnique.mockResolvedValue({ userId: "user-1" });

    await expect(service.linkGoogleIdentity("user-1", profile)).resolves.toBeUndefined();
    expect(mocks.prismaObject.$transaction).not.toHaveBeenCalled();
  });

  it("does not create a workspace when a membership already exists", async () => {
    mocks.prisma.workspaceMembership.findFirst.mockResolvedValue({ id: "membership-1" });

    await expect(service.ensurePersonalWorkspace("user-1", profile)).resolves.toBeUndefined();
    expect(mocks.prismaObject.$transaction).not.toHaveBeenCalled();
  });

  it("creates an idempotent personal workspace for a user without memberships", async () => {
    await expect(service.ensurePersonalWorkspace("user-1", profile)).resolves.toBeUndefined();

    expect(mocks.transaction.workspace.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "personal-user-1" },
      }),
    );
    expect(mocks.transaction.workspaceMembership.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          role: "OWNER",
          userId: "user-1",
          workspaceId: "workspace-1",
        },
      }),
    );
  });

  it("propagates auth errors from the transaction unchanged", async () => {
    mocks.transaction.user.findUnique.mockResolvedValue({ id: "user-existing" });

    try {
      await service.resolveGoogleLogin(profile);
      throw new Error("Expected resolveGoogleLogin to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthError);
      expect((error as AuthError).code).toBe("account_link_required");
    }
  });

  it("creates a password account with an owned personal workspace", async () => {
    await expect(
      service.registerWithPassword({
        email: "new@example.com",
        name: "New Person",
        passwordHash: "hash",
      }),
    ).resolves.toEqual({ userId: "user-1" });

    expect(mocks.transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "new@example.com",
          name: "New Person",
          passwordHash: "hash",
          memberships: {
            create: expect.objectContaining({
              role: "OWNER",
              workspace: {
                create: expect.objectContaining({ name: "New Person's workspace" }),
              },
            }),
          },
        }),
      }),
    );
  });

  it("refuses to register an email that is already in use", async () => {
    mocks.transaction.user.findUnique.mockResolvedValue({ id: "user-existing" });

    await expect(
      service.registerWithPassword({
        email: "person@example.com",
        name: "Person Example",
        passwordHash: "hash",
      }),
    ).rejects.toMatchObject({ code: "email_already_registered" });
    expect(mocks.transaction.user.create).not.toHaveBeenCalled();
  });

  it("looks up a password user by email without selecting unrelated fields", async () => {
    const record = {
      email: "person@example.com",
      emailVerifiedAt: null,
      id: "user-1",
      name: "Person",
      passwordHash: "hash",
    };
    mocks.prismaObject.user.findUnique.mockResolvedValue(record);

    await expect(service.findPasswordUser("person@example.com")).resolves.toEqual(record);
    expect(mocks.prismaObject.user.findUnique).toHaveBeenCalledWith({
      where: { email: "person@example.com" },
      select: { email: true, emailVerifiedAt: true, id: true, name: true, passwordHash: true },
    });
  });
});
