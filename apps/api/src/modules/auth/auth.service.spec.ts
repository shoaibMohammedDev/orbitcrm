import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";

import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import type { AccountService } from "./account.service";
import { AuthService } from "./auth.service";
import type { GoogleIdentityProfile } from "./google/google-profile";
import type { GoogleOAuthClient } from "./google/google-oauth.client";
import { OAuthTransactionService } from "./oauth-transaction.service";
import type { CreatedSession, SessionService } from "./session.service";

const workspace: AuthWorkspace = {
  description: null,
  id: "workspace-1",
  logoUrl: null,
  name: "Acme",
  role: "OWNER",
  slug: "acme",
};

const contract: AuthSession = {
  activeWorkspace: workspace,
  expiresAt: "2026-11-26T12:00:00.000Z",
  memberships: [workspace],
  user: {
    avatarUrl: null,
    email: "person@example.com",
    id: "user-1",
    name: "Person",
  },
};

function buildProfile(nonce: string): GoogleIdentityProfile {
  return {
    avatarUrl: null,
    email: "person@example.com",
    emailVerified: true,
    name: "Person",
    nonce,
    providerAccountId: "google-1",
  };
}

function buildSession(memberships: AuthWorkspace[] = [workspace]): CreatedSession {
  const session: AuthenticatedSession = {
    activeWorkspace: memberships.length === 1 ? (memberships[0] ?? null) : null,
    expiresAt: new Date(Date.now() + 60_000),
    memberships,
    sessionId: "session-1",
    user: {
      avatarUrl: null,
      email: "person@example.com",
      id: "user-1",
      name: "Person",
    },
  };

  return { expiresAt: session.expiresAt, session, token: "session-token" };
}

describe("AuthService", () => {
  const transactions = new OAuthTransactionService();
  let account: {
    ensurePersonalWorkspace: jest.Mock;
    findPasswordUser: jest.Mock;
    linkGoogleIdentity: jest.Mock;
    registerWithPassword: jest.Mock;
    resolveGoogleLogin: jest.Mock;
  };
  let google: {
    createAuthorizationUrl: jest.Mock;
    exchangeCode: jest.Mock;
    isConfigured: boolean;
  };
  let passwords: { hash: jest.Mock; verify: jest.Mock };
  let sessions: { create: jest.Mock; toContract: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    account = {
      ensurePersonalWorkspace: jest.fn().mockResolvedValue(undefined),
      findPasswordUser: jest.fn().mockResolvedValue(null),
      linkGoogleIdentity: jest.fn().mockResolvedValue(undefined),
      registerWithPassword: jest.fn().mockResolvedValue({ userId: "user-1" }),
      resolveGoogleLogin: jest.fn().mockResolvedValue({ created: true, userId: "user-1" }),
    };
    google = {
      createAuthorizationUrl: jest
        .fn()
        .mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth"),
      exchangeCode: jest.fn(),
      isConfigured: true,
    };
    passwords = {
      hash: jest.fn().mockResolvedValue("hashed-password"),
      verify: jest.fn().mockResolvedValue(true),
    };
    sessions = {
      create: jest.fn().mockResolvedValue(buildSession()),
      toContract: jest.fn().mockReturnValue(contract),
    };
    service = new AuthService(
      account as unknown as AccountService,
      google as unknown as GoogleOAuthClient,
      passwords as never,
      sessions as unknown as SessionService,
      transactions,
    );
  });

  it("refuses to begin when Google is not configured", () => {
    google.isConfigured = false;

    try {
      service.beginGoogle({ intent: "login", redirectPath: "/dashboard" });
      throw new Error("Expected beginGoogle to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthError);
      expect((error as AuthError).code).toBe("google_not_configured");
    }
  });

  it("creates an authorization URL with a serialized PKCE transaction", () => {
    const result = service.beginGoogle({
      intent: "login",
      redirectPath: "/pipeline",
    });
    const transaction = transactions.parse(result.transactionCookie);

    expect(transaction?.redirectPath).toBe("/pipeline");
    expect(transaction?.intent).toBe("login");
    expect(google.createAuthorizationUrl).toHaveBeenCalledWith({
      codeChallenge: expect.any(String),
      nonce: transaction?.nonce,
      state: transaction?.state,
    });
    expect(result.authorizationUrl).toContain("accounts.google.com");
  });

  it("rejects a mismatched state before exchanging the authorization code", async () => {
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/dashboard" });

    await expect(
      service.completeGoogle({
        code: "code",
        state: "attacker-state",
        transactionCookie: begin.transactionCookie,
      }),
    ).rejects.toMatchObject({ code: "invalid_oauth_state" });

    expect(google.exchangeCode).not.toHaveBeenCalled();
  });

  it("rejects a mismatched nonce after code exchange", async () => {
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/dashboard" });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile("different-nonce"));

    await expect(
      service.completeGoogle({
        code: "code",
        state: transaction?.state ?? "",
        transactionCookie: begin.transactionCookie,
      }),
    ).rejects.toMatchObject({ code: "invalid_google_identity" });

    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("creates a workspace and session for a new Google user", async () => {
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/pipeline" });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      ipAddress: "127.0.0.1",
      state: transaction?.state ?? "",
      transactionCookie: begin.transactionCookie,
      userAgent: "jest",
    });

    expect(account.resolveGoogleLogin).toHaveBeenCalledWith(
      expect.objectContaining({ email: "person@example.com", providerAccountId: "google-1" }),
    );
    expect(account.ensurePersonalWorkspace).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ email: "person@example.com" }),
    );
    expect(sessions.create).toHaveBeenCalledWith("user-1", {
      ipAddress: "127.0.0.1",
      userAgent: "jest",
    });
    expect(result).toMatchObject({
      intent: "login",
      redirectPath: "/pipeline",
      sessionToken: "session-token",
    });
  });

  it("requires workspace selection for users with multiple memberships", async () => {
    const otherWorkspace: AuthWorkspace = {
      description: null,
      id: "workspace-2",
      logoUrl: null,
      name: "Beta",
      role: "VIEWER",
      slug: "beta",
    };
    sessions.create.mockResolvedValue(buildSession([workspace, otherWorkspace]));
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/pipeline" });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      state: transaction?.state ?? "",
      transactionCookie: begin.transactionCookie,
    });

    expect(result).toMatchObject({
      redirectPath: "/select-workspace",
      requiresWorkspaceSelection: true,
    });
  });

  it("surfaces account link requirements instead of auto-linking by email", async () => {
    account.resolveGoogleLogin.mockRejectedValue(
      new AuthError("account_link_required", "Link required", 409),
    );
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/dashboard" });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    await expect(
      service.completeGoogle({
        code: "code",
        state: transaction?.state ?? "",
        transactionCookie: begin.transactionCookie,
      }),
    ).rejects.toMatchObject({ code: "account_link_required" });

    expect(account.ensurePersonalWorkspace).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("requires the initiating session for account linking", async () => {
    const begin = service.beginGoogle({
      intent: "link",
      linkUserId: "user-1",
      redirectPath: "/dashboard",
    });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    await expect(
      service.completeGoogle({
        code: "code",
        state: transaction?.state ?? "",
        transactionCookie: begin.transactionCookie,
      }),
    ).rejects.toMatchObject({ code: "link_requires_sign_in" });
  });

  it("links a verified Google identity to the authenticated user without a new session", async () => {
    const begin = service.beginGoogle({
      intent: "link",
      linkUserId: "user-1",
      redirectPath: "/dashboard",
    });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      sessionUserId: "user-1",
      state: transaction?.state ?? "",
      transactionCookie: begin.transactionCookie,
    });

    expect(account.linkGoogleIdentity).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ providerAccountId: "google-1" }),
    );
    expect(sessions.create).not.toHaveBeenCalled();
    expect(result).toEqual({ intent: "link", redirectPath: "/dashboard" });
  });

  it("sanitizes the requested redirect path", async () => {
    const begin = service.beginGoogle({
      intent: "login",
      redirectPath: "https://evil.example/phish",
    });
    const transaction = transactions.parse(begin.transactionCookie);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      state: transaction?.state ?? "",
      transactionCookie: begin.transactionCookie,
    });

    expect(result).toMatchObject({ redirectPath: "/dashboard" });
  });

  it("hashes the password and creates a session when registering with email", async () => {
    const result = await service.registerWithPassword({
      email: "person@example.com",
      name: "Person",
      password: "correct horse battery staple",
    });

    expect(passwords.hash).toHaveBeenCalledWith("correct horse battery staple");
    expect(account.registerWithPassword).toHaveBeenCalledWith({
      email: "person@example.com",
      name: "Person",
      passwordHash: "hashed-password",
    });
    expect(sessions.create).toHaveBeenCalledWith("user-1", {});
    expect(result).toMatchObject({ redirectPath: "/dashboard", sessionToken: "session-token" });
  });

  it("propagates duplicate email errors from registration", async () => {
    account.registerWithPassword.mockRejectedValue(
      new AuthError("email_already_registered", "Already registered", 409),
    );

    await expect(
      service.registerWithPassword({
        email: "person@example.com",
        name: "Person",
        password: "correct horse battery staple",
      }),
    ).rejects.toMatchObject({ code: "email_already_registered" });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("rejects password login when the account does not exist", async () => {
    await expect(
      service.loginWithPassword({ email: "person@example.com", password: "wrong" }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });

    expect(passwords.verify).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("rejects password login when the password does not match", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    passwords.verify.mockResolvedValue(false);

    await expect(
      service.loginWithPassword({ email: "person@example.com", password: "wrong" }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("verifies the password and reuses the workspace setup when signing in", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });

    const result = await service.loginWithPassword({
      email: "person@example.com",
      ipAddress: "127.0.0.1",
      password: "correct horse battery staple",
      userAgent: "jest",
    });

    expect(passwords.verify).toHaveBeenCalledWith(
      "correct horse battery staple",
      "hashed-password",
    );
    expect(account.ensurePersonalWorkspace).toHaveBeenCalledWith("user-1", {
      email: "person@example.com",
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    expect(sessions.create).toHaveBeenCalledWith("user-1", {
      ipAddress: "127.0.0.1",
      userAgent: "jest",
    });
    expect(result).toMatchObject({ redirectPath: "/dashboard", sessionToken: "session-token" });
  });

  it("requires workspace selection for password users with multiple memberships", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    const otherWorkspace: AuthWorkspace = {
      description: null,
      id: "workspace-2",
      logoUrl: null,
      name: "Beta",
      role: "VIEWER",
      slug: "beta",
    };
    sessions.create.mockResolvedValue(buildSession([workspace, otherWorkspace]));

    const result = await service.loginWithPassword({
      email: "person@example.com",
      password: "correct horse battery staple",
    });

    expect(result.redirectPath).toBe("/select-workspace");
  });
});
