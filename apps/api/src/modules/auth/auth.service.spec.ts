import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";
import { AuthTokenType } from "@orbitcrm/database";

import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { TokenCipher } from "../../common/security/token-cipher";
import type { AccountService } from "./account.service";
import { AuthService } from "./auth.service";
import type { GoogleIdentityProfile } from "./google/google-profile";
import type { GoogleOAuthClient } from "./google/google-oauth.client";
import { LOGIN_ATTEMPT_LIMIT } from "./login-attempt.service";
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
  const transactions = new OAuthTransactionService(
    new TokenCipher("auth-service-test-encryption-key"),
  );
  let account: {
    ensurePersonalWorkspace: jest.Mock;
    findPasswordUser: jest.Mock;
    findUserForVerification: jest.Mock;
    linkGoogleIdentity: jest.Mock;
    registerWithPassword: jest.Mock;
    resolveGoogleLogin: jest.Mock;
    setPasswordHash: jest.Mock;
  };
  let emails: {
    configured: boolean;
    sendEmailVerification: jest.Mock;
    sendPasswordReset: jest.Mock;
  };
  let tokens: { consume: jest.Mock; consumeEmailVerification: jest.Mock; issue: jest.Mock };
  let google: {
    createAuthorizationUrl: jest.Mock;
    exchangeCode: jest.Mock;
    isConfigured: boolean;
  };
  let loginAttempts: { assertNotLocked: jest.Mock; clear: jest.Mock; recordFailure: jest.Mock };
  let mfa: { isEnabled: jest.Mock; useRecoveryCode: jest.Mock; verify: jest.Mock };
  let oauthStates: { consume: jest.Mock };
  let passwords: { hash: jest.Mock; needsRehash: jest.Mock; verify: jest.Mock };
  let sessions: { create: jest.Mock; revokeAllForUser: jest.Mock; toContract: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    account = {
      ensurePersonalWorkspace: jest.fn().mockResolvedValue(undefined),
      findPasswordUser: jest.fn().mockResolvedValue(null),
      findUserForVerification: jest.fn().mockResolvedValue(null),
      linkGoogleIdentity: jest.fn().mockResolvedValue(undefined),
      registerWithPassword: jest.fn().mockResolvedValue({ userId: "user-1" }),
      resolveGoogleLogin: jest.fn().mockResolvedValue({ created: true, userId: "user-1" }),
      setPasswordHash: jest.fn().mockResolvedValue(undefined),
    };
    emails = {
      configured: false,
      sendEmailVerification: jest.fn().mockResolvedValue(undefined),
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };
    tokens = {
      consume: jest.fn().mockResolvedValue(null),
      consumeEmailVerification: jest.fn().mockResolvedValue(null),
      issue: jest.fn().mockResolvedValue("raw-token"),
    };
    google = {
      createAuthorizationUrl: jest
        .fn()
        .mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth"),
      exchangeCode: jest.fn(),
      isConfigured: true,
    };
    loginAttempts = {
      assertNotLocked: jest.fn().mockResolvedValue(undefined),
      clear: jest.fn().mockResolvedValue(undefined),
      recordFailure: jest.fn().mockResolvedValue(1),
    };
    mfa = {
      isEnabled: jest.fn().mockResolvedValue(false),
      useRecoveryCode: jest.fn().mockResolvedValue(undefined),
      verify: jest.fn().mockResolvedValue(undefined),
    };
    oauthStates = { consume: jest.fn().mockResolvedValue(true) };
    passwords = {
      hash: jest.fn().mockResolvedValue("hashed-password"),
      needsRehash: jest.fn().mockReturnValue(false),
      verify: jest.fn().mockResolvedValue(true),
    };
    sessions = {
      create: jest.fn().mockResolvedValue(buildSession()),
      revokeAllForUser: jest.fn().mockResolvedValue(undefined),
      toContract: jest.fn().mockReturnValue(contract),
    };
    service = new AuthService(
      account as unknown as AccountService,
      { security: jest.fn().mockResolvedValue(undefined) } as never,
      emails as never,
      tokens as never,
      google as unknown as GoogleOAuthClient,
      loginAttempts as never,
      mfa as never,
      oauthStates as never,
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

  it("creates an authorization URL with an encrypted PKCE state", () => {
    const result = service.beginGoogle({
      intent: "login",
      redirectPath: "/pipeline",
    });
    const transaction = transactions.parseState(result.stateToken);

    expect(transaction?.redirectPath).toBe("/pipeline");
    expect(transaction?.intent).toBe("login");
    expect(google.createAuthorizationUrl).toHaveBeenCalledWith({
      codeChallenge: expect.any(String),
      nonce: transaction?.nonce,
      state: result.stateToken,
    });
    expect(result.authorizationUrl).toContain("accounts.google.com");
  });

  it("rejects a mismatched state before exchanging the authorization code", async () => {
    await expect(
      service.completeGoogle({
        code: "code",
        state: "attacker-state",
      }),
    ).rejects.toMatchObject({ code: "invalid_oauth_state" });

    expect(google.exchangeCode).not.toHaveBeenCalled();
  });

  it("rejects a mismatched nonce after code exchange", async () => {
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/dashboard" });
    google.exchangeCode.mockResolvedValue(buildProfile("different-nonce"));

    await expect(
      service.completeGoogle({
        code: "code",
        state: begin.stateToken,
      }),
    ).rejects.toMatchObject({ code: "invalid_google_identity" });

    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("creates a workspace and session for a new Google user", async () => {
    const begin = service.beginGoogle({ intent: "login", redirectPath: "/pipeline" });
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      ipAddress: "127.0.0.1",
      state: begin.stateToken,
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
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      state: begin.stateToken,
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
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    await expect(
      service.completeGoogle({
        code: "code",
        state: begin.stateToken,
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
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    await expect(
      service.completeGoogle({
        code: "code",
        state: begin.stateToken,
      }),
    ).rejects.toMatchObject({ code: "link_requires_sign_in" });
  });

  it("links a verified Google identity to the authenticated user without a new session", async () => {
    const begin = service.beginGoogle({
      intent: "link",
      linkUserId: "user-1",
      redirectPath: "/dashboard",
    });
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      sessionUserId: "user-1",
      state: begin.stateToken,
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
    const transaction = transactions.parseState(begin.stateToken);
    google.exchangeCode.mockResolvedValue(buildProfile(transaction?.nonce ?? ""));

    const result = await service.completeGoogle({
      code: "code",
      state: begin.stateToken,
    });

    expect(result).toMatchObject({ redirectPath: "/dashboard" });
  });

  it("hashes the password and directs registration to email verification without a session", async () => {
    emails.configured = true;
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
    expect(sessions.create).not.toHaveBeenCalled();
    expect(result).toEqual({ redirectPath: "/verify-email?email=person%40example.com" });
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
      emailVerifiedAt: new Date(),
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

  it("blocks a locked account before checking the password", async () => {
    loginAttempts.assertNotLocked.mockRejectedValue(new AuthError("account_locked", "Locked", 423));

    await expect(
      service.loginWithPassword({ email: "person@example.com", password: "wrong" }),
    ).rejects.toMatchObject({ code: "account_locked", status: 423 });
    expect(account.findPasswordUser).not.toHaveBeenCalled();
  });

  it("records a failed password attempt", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    passwords.verify.mockResolvedValue(false);

    await expect(
      service.loginWithPassword({ email: "person@example.com", password: "wrong" }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(loginAttempts.recordFailure).toHaveBeenCalledWith("person@example.com");
  });

  it("locks the account based on the atomic failure counter", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    passwords.verify.mockResolvedValue(false);
    loginAttempts.recordFailure.mockResolvedValue(LOGIN_ATTEMPT_LIMIT);

    await expect(
      service.loginWithPassword({ email: "person@example.com", password: "wrong" }),
    ).rejects.toMatchObject({ code: "account_locked", status: 423 });
    expect(loginAttempts.recordFailure).toHaveBeenCalledWith("person@example.com");
  });

  it("rehashes a legacy password on successful sign-in", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
      id: "user-1",
      name: "Person",
      passwordHash: "legacy-hash",
    });
    passwords.needsRehash.mockReturnValue(true);

    await service.loginWithPassword({
      email: "person@example.com",
      password: "correct horse battery staple",
    });

    expect(account.setPasswordHash).toHaveBeenCalledWith("user-1", "hashed-password");
    expect(loginAttempts.clear).toHaveBeenCalledWith("person@example.com");
  });

  it("rejects password login for an unverified account after checking the password", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: null,
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });

    await expect(
      service.loginWithPassword({
        email: "person@example.com",
        password: "correct horse battery staple",
      }),
    ).rejects.toMatchObject({ code: "email_not_verified", status: 403 });

    expect(sessions.create).not.toHaveBeenCalled();
    expect(mfa.isEnabled).not.toHaveBeenCalled();
  });

  it("verifies the password and reuses the workspace setup when signing in", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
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
      emailVerifiedAt: expect.any(Date),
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
      emailVerifiedAt: new Date(),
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

    expect("redirectPath" in result && result.redirectPath).toBe("/select-workspace");
  });

  it("does not send a reset email for an unknown address", async () => {
    emails.configured = true;

    await service.requestPasswordReset("missing@example.com");

    expect(tokens.issue).not.toHaveBeenCalled();
    expect(emails.sendPasswordReset).not.toHaveBeenCalled();
  });

  it("issues and emails a single-use password reset token", async () => {
    emails.configured = true;
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });

    await service.requestPasswordReset("PERSON@example.com");

    expect(tokens.issue).toHaveBeenCalledWith("user-1", AuthTokenType.PASSWORD_RESET, 1_800_000);
    expect(emails.sendPasswordReset).toHaveBeenCalledWith("person@example.com", "raw-token");
  });

  it("rejects email flows when SMTP is not configured", async () => {
    await expect(service.requestPasswordReset("person@example.com")).rejects.toMatchObject({
      code: "email_not_configured",
    });
  });

  it("rejects an invalid reset token before hashing a new password", async () => {
    await expect(
      service.resetPassword("invalid-token", "new-password-value"),
    ).rejects.toMatchObject({ code: "invalid_reset_token" });

    expect(passwords.hash).not.toHaveBeenCalled();
  });

  it("saves the new password hash and revokes existing sessions after a reset", async () => {
    tokens.consume.mockResolvedValue("user-1");

    await service.resetPassword("raw-token", "new-password-value");

    expect(passwords.hash).toHaveBeenCalledWith("new-password-value");
    expect(account.setPasswordHash).toHaveBeenCalledWith("user-1", "hashed-password");
    expect(sessions.revokeAllForUser).toHaveBeenCalledWith("user-1");
  });

  it("marks an email verified only when the verification token is valid", async () => {
    await expect(service.verifyEmail("invalid-token")).rejects.toMatchObject({
      code: "invalid_verification_token",
    });

    tokens.consumeEmailVerification.mockResolvedValue("user-1");
    await service.verifyEmail("raw-token");

    expect(tokens.consumeEmailVerification).toHaveBeenCalledWith("raw-token");
  });

  it("returns an MFA challenge instead of a session when a factor is enrolled", async () => {
    account.findPasswordUser.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: new Date(),
      id: "user-1",
      name: "Person",
      passwordHash: "hashed-password",
    });
    mfa.isEnabled.mockResolvedValue(true);

    const result = await service.loginWithPassword({
      email: "person@example.com",
      password: "correct horse battery staple",
    });

    expect(result).toEqual({ challenge: "raw-token", mfaRequired: true });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("creates a session only after the MFA challenge is consumed and verified", async () => {
    tokens.consume.mockResolvedValue("user-1");

    const result = await service.completeMfa({ challenge: "raw-token", code: "123456" });

    expect(mfa.verify).toHaveBeenCalledWith("user-1", "123456");
    expect(result).toMatchObject({ redirectPath: "/dashboard", sessionToken: "session-token" });
  });

  it("rejects MFA completion with an expired challenge", async () => {
    await expect(
      service.completeMfa({ challenge: "expired", code: "123456" }),
    ).rejects.toMatchObject({ code: "mfa_required" });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("sends a verification email when a password account registers", async () => {
    emails.configured = true;
    account.findUserForVerification.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: null,
      id: "user-1",
    });

    await service.registerWithPassword({
      email: "person@example.com",
      name: "Person",
      password: "correct horse battery staple",
    });

    expect(tokens.issue).toHaveBeenCalledWith(
      "user-1",
      AuthTokenType.EMAIL_VERIFICATION,
      86_400_000,
    );
    expect(emails.sendEmailVerification).toHaveBeenCalled();
  });

  it("rejects registration when the verification email cannot be sent", async () => {
    emails.configured = true;
    account.findUserForVerification.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: null,
      id: "user-1",
    });
    emails.sendEmailVerification.mockRejectedValue(new Error("smtp unavailable"));

    await expect(
      service.registerWithPassword({
        email: "person@example.com",
        name: "Person",
        password: "correct horse battery staple",
      }),
    ).rejects.toMatchObject({
      code: "email_delivery_failed",
      message: "The verification email could not be sent",
    });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("returns a delivery failure when the verification email cannot be sent", async () => {
    emails.configured = true;
    account.findUserForVerification.mockResolvedValue({
      email: "person@example.com",
      emailVerifiedAt: null,
      id: "user-1",
    });
    emails.sendEmailVerification.mockRejectedValue(new Error("smtp unavailable"));

    await expect(service.requestEmailVerification("person@example.com")).rejects.toMatchObject({
      code: "email_delivery_failed",
      message: "The verification email could not be sent",
    });
  });
});
