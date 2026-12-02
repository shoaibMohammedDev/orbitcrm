import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "@orbitcrm/contracts";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { AccountController } from "./account.controller";
import type { AccountService } from "./account.service";
import type { SessionService } from "../auth/session.service";

const user: AuthUser = {
  avatarUrl: null,
  email: "person@example.com",
  id: "user-1",
  name: "Person",
};

const session: AuthenticatedSession = {
  activeWorkspace: null,
  expiresAt: new Date(),
  memberships: [],
  sessionId: "session-1",
  user,
};

describe("AccountController", () => {
  let controller: AccountController;
  let account: { updateName: jest.Mock };
  let sessions: { listForUser: jest.Mock; revokeById: jest.Mock };

  beforeEach(() => {
    account = { updateName: jest.fn().mockResolvedValue(user) };
    sessions = {
      listForUser: jest.fn().mockResolvedValue([]),
      revokeById: jest.fn().mockResolvedValue(true),
    };
    controller = new AccountController(
      account as unknown as AccountService,
      sessions as unknown as SessionService,
      { get: jest.fn(), getOrThrow: jest.fn() } as never,
    );
  });

  it("returns the authenticated user as the profile", () => {
    expect(controller.getProfile(session)).toEqual(user);
  });

  it("updates the profile with the authenticated user id", async () => {
    await expect(controller.updateProfile({ name: "New Name" }, session)).resolves.toEqual(user);
    expect(account.updateName).toHaveBeenCalledWith("user-1", "New Name");
  });

  it("rejects invalid profile data", async () => {
    await expect(controller.updateProfile({ name: "" }, session)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(account.updateName).not.toHaveBeenCalled();
  });

  it("lists sessions from the trusted session identity", async () => {
    await controller.listSessions(session);
    expect(sessions.listForUser).toHaveBeenCalledWith("user-1", "session-1");
  });

  it("revokes a session owned by the authenticated user", async () => {
    const sessionId = "22222222-2222-4222-8222-222222222222";
    await expect(controller.revokeSession(sessionId, session)).resolves.toBeUndefined();
    expect(sessions.revokeById).toHaveBeenCalledWith(sessionId, "user-1");
  });

  it("rejects revocation of a session that is not revocable", async () => {
    sessions.revokeById.mockResolvedValue(false);
    await expect(
      controller.revokeSession("22222222-2222-4222-8222-222222222222", session),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects malformed session ids", async () => {
    await expect(controller.revokeSession("session-2", session)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(sessions.revokeById).not.toHaveBeenCalled();
  });
});
