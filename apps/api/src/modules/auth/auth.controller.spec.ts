import type { IncomingMessage, ServerResponse } from "node:http";

import type { AuthSession } from "@orbitcrm/contracts";

import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { AuthController } from "./auth.controller";
import type { AuthService } from "./auth.service";
import type { MfaService } from "./mfa/mfa.service";
import type { OAuthTransactionService } from "./oauth-transaction.service";
import type { SessionService } from "./session.service";

function createRequest(cookie?: string): IncomingMessage {
  return {
    headers: {
      ...(cookie ? { cookie } : {}),
      "user-agent": "jest",
    },
    socket: { remoteAddress: "127.0.0.1" },
  } as unknown as IncomingMessage;
}

function createResponse() {
  const headers: Record<string, number | string | string[]> = {};
  const response = {
    end: jest.fn(),
    getHeader: jest.fn((name: string) => headers[name]),
    setHeader: jest.fn((name: string, value: number | string | string[]) => {
      headers[name] = value;
    }),
    statusCode: 200,
  };

  return { headers, response: response as unknown as ServerResponse, responseObject: response };
}

const workspace = {
  description: null,
  id: "workspace-1",
  logoUrl: null,
  name: "Acme",
  role: "OWNER" as const,
  slug: "acme",
};
const session: AuthenticatedSession = {
  activeWorkspace: workspace,
  expiresAt: new Date("2026-11-26T12:00:00.000Z"),
  memberships: [workspace],
  sessionId: "session-1",
  user: {
    avatarUrl: null,
    email: "person@example.com",
    id: "user-1",
    name: "Person",
  },
};
const authSession: AuthSession = {
  activeWorkspace: workspace,
  expiresAt: "2026-11-26T12:00:00.000Z",
  memberships: [workspace],
  user: session.user,
};

describe("AuthController", () => {
  let auth: {
    beginGoogle: jest.Mock;
    completeGoogle: jest.Mock;
    loginWithPassword: jest.Mock;
    registerWithPassword: jest.Mock;
    requestPasswordReset: jest.Mock;
    resetPassword: jest.Mock;
    requestEmailVerification: jest.Mock;
    verifyEmail: jest.Mock;
  };
  let sessions: {
    revokeToken: jest.Mock;
    setActiveWorkspace: jest.Mock;
    toContract: jest.Mock;
    validateCookieHeader: jest.Mock;
  };
  let transactions: { parseIntentFromState: jest.Mock };
  let mfa: {
    beginEnrollment: jest.Mock;
    confirmEnrollment: jest.Mock;
    disable: jest.Mock;
    isEnabled: jest.Mock;
  };
  let controller: AuthController;

  beforeEach(() => {
    auth = {
      beginGoogle: jest.fn(),
      completeGoogle: jest.fn(),
      loginWithPassword: jest.fn(),
      registerWithPassword: jest.fn(),
      requestPasswordReset: jest.fn().mockResolvedValue(undefined),
      resetPassword: jest.fn().mockResolvedValue(undefined),
      requestEmailVerification: jest.fn().mockResolvedValue(undefined),
      verifyEmail: jest.fn().mockResolvedValue(undefined),
    };
    sessions = {
      revokeToken: jest.fn().mockResolvedValue(undefined),
      setActiveWorkspace: jest.fn().mockResolvedValue(session),
      toContract: jest.fn().mockReturnValue(authSession),
      validateCookieHeader: jest.fn().mockResolvedValue(null),
    };
    transactions = { parseIntentFromState: jest.fn().mockReturnValue("login") };
    mfa = {
      beginEnrollment: jest.fn().mockResolvedValue({ otpauthUri: "otpauth://", secret: "SECRET" }),
      confirmEnrollment: jest.fn().mockResolvedValue(["code1"]),
      disable: jest.fn().mockResolvedValue(undefined),
      isEnabled: jest.fn().mockResolvedValue(false),
    };
    const config = {
      get: jest.fn((key: string) => (key === "NODE_ENV" ? "production" : undefined)),
      getOrThrow: jest.fn((key: string) => {
        if (key === "WEB_ORIGIN") {
          return "https://app.example.com";
        }
        throw new Error(`Missing ${key}`);
      }),
    };

    controller = new AuthController(
      auth as unknown as AuthService,
      config as never,
      sessions as unknown as SessionService,
      transactions as unknown as OAuthTransactionService,
      mfa as unknown as MfaService,
    );
  });

  it("redirects to Google without setting an OAuth cookie", async () => {
    auth.beginGoogle.mockReturnValue({
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=state",
      stateToken: "state",
    });
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.startGoogle(request, response, "login", "/dashboard");

    expect(response.statusCode).toBe(302);
    expect(headers.Location).toBe("https://accounts.google.com/o/oauth2/v2/auth?state=state");
    expect(headers["Set-Cookie"]).toBeUndefined();
  });

  it("does not start a link flow without an authenticated session", async () => {
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.startGoogle(request, response, "link", "/dashboard");

    expect(auth.beginGoogle).not.toHaveBeenCalled();
    expect(headers.Location).toBe("https://app.example.com/login?error=link_requires_sign_in");
  });

  it("sets the session cookie after a successful login", async () => {
    transactions.parseIntentFromState.mockReturnValue("login");
    auth.completeGoogle.mockResolvedValue({
      expiresAt: new Date(),
      intent: "login",
      redirectPath: "/dashboard",
      requiresWorkspaceSelection: false,
      sessionToken: "session-token",
    });
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.googleCallback(request, response, "code", "state", undefined);

    const cookies = headers["Set-Cookie"] as string[];
    expect(headers.Location).toBe("https://app.example.com/dashboard");
    expect(cookies).toEqual([expect.stringContaining("orbitcrm_session=session-token")]);
  });

  it("does not set a session cookie when the callback fails", async () => {
    transactions.parseIntentFromState.mockReturnValue("login");
    auth.completeGoogle.mockRejectedValue(
      new AuthError("account_link_required", "Link required", 409),
    );
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.googleCallback(request, response, "code", "state", undefined);

    expect(headers.Location).toBe("https://app.example.com/login?error=account_link_required");
    expect(headers["Set-Cookie"]).toBeUndefined();
  });

  it("handles Google denial without exchanging a code", async () => {
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.googleCallback(request, response, undefined, undefined, "access_denied");

    expect(auth.completeGoogle).not.toHaveBeenCalled();
    expect(headers.Location).toBe("https://app.example.com/login?error=oauth_failed");
  });

  it("revokes the session and clears the cookie on logout", async () => {
    const request = createRequest("orbitcrm_session=raw-token");
    const { headers, response } = createResponse();

    await controller.logout(request, response);

    expect(sessions.revokeToken).toHaveBeenCalledWith("raw-token");
    expect(headers["Set-Cookie"]).toEqual([expect.stringContaining("orbitcrm_session=")]);
    expect((headers["Set-Cookie"] as string[])[0]).toContain("Max-Age=0");
    expect(response.statusCode).toBe(204);
  });

  it("rejects invalid workspace selection bodies", async () => {
    await expect(
      controller.selectWorkspace({ workspaceId: "not-a-uuid" }, session),
    ).rejects.toBeInstanceOf(Error);
    expect(sessions.setActiveWorkspace).not.toHaveBeenCalled();
  });

  it("selects a workspace only after the guard-provided session is available", async () => {
    const workspaceId = "11111111-1111-4111-8111-111111111111";
    const result = await controller.selectWorkspace({ workspaceId }, session);

    expect(sessions.setActiveWorkspace).toHaveBeenCalledWith("session-1", "user-1", workspaceId);
    expect(result).toEqual(authSession);
  });

  it("registers with email and password, setting a session cookie without exposing the token", async () => {
    auth.registerWithPassword.mockResolvedValue({
      ...authSession,
      redirectPath: "/dashboard",
      sessionToken: "session-token",
    });
    const request = createRequest();
    const { headers, response, responseObject } = createResponse();

    await controller.register(request, response, {
      email: "Person@Example.com",
      name: "Person",
      password: "correct horse",
    });

    expect(auth.registerWithPassword).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "person@example.com",
        name: "Person",
        password: "correct horse",
      }),
    );
    expect(response.statusCode).toBe(200);
    expect(headers["Content-Type"]).toBe("application/json");
    expect((headers["Set-Cookie"] as string[])[0]).toContain("orbitcrm_session=session-token");

    const body = JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0]);
    expect(body).toMatchObject({ redirectPath: "/dashboard", user: authSession.user });
    expect(body.sessionToken).toBeUndefined();
  });

  it("rejects an invalid registration body before touching the service", async () => {
    const request = createRequest();
    const { headers, response, responseObject } = createResponse();

    await controller.register(request, response, {
      email: "not-an-email",
      name: "",
      password: "x",
    });

    expect(response.statusCode).toBe(400);
    expect(auth.registerWithPassword).not.toHaveBeenCalled();
    expect(headers["Set-Cookie"]).toBeUndefined();
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_registration",
    });
  });

  it("rejects a weak password before touching the service", async () => {
    const { response } = createResponse();

    await controller.register(createRequest(), response, {
      email: "person@example.com",
      name: "Person",
      password: "password123",
    });

    expect(response.statusCode).toBe(400);
    expect(auth.registerWithPassword).not.toHaveBeenCalled();
  });

  it("returns auth error codes as JSON for duplicate email registration", async () => {
    auth.registerWithPassword.mockRejectedValue(
      new AuthError("email_already_registered", "Already registered", 409),
    );
    const request = createRequest();
    const { response, responseObject } = createResponse();

    await controller.register(request, response, {
      email: "person@example.com",
      name: "Person",
      password: "correct horse",
    });

    expect(response.statusCode).toBe(409);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "email_already_registered",
      message: "Already registered",
    });
  });

  it("signs in with email and password and returns the redirect path", async () => {
    auth.loginWithPassword.mockResolvedValue({
      ...authSession,
      redirectPath: "/select-workspace",
      sessionToken: "session-token",
    });
    const request = createRequest();
    const { response, responseObject } = createResponse();

    await controller.login(request, response, {
      email: "PERSON@example.com",
      password: "correct horse",
    });

    expect(auth.loginWithPassword).toHaveBeenCalledWith(
      expect.objectContaining({ email: "person@example.com", password: "correct horse" }),
    );
    expect(response.statusCode).toBe(200);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      redirectPath: "/select-workspace",
    });
  });

  it("returns invalid credentials as JSON", async () => {
    auth.loginWithPassword.mockRejectedValue(
      new AuthError("invalid_credentials", "The email or password is incorrect", 401),
    );
    const request = createRequest();
    const { headers, response, responseObject } = createResponse();

    await controller.login(request, response, {
      email: "person@example.com",
      password: "wrong-password",
    });

    expect(response.statusCode).toBe(401);
    expect(headers["Set-Cookie"]).toBeUndefined();
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_credentials",
    });
  });

  it("always accepts a forgot-password request with the same response", async () => {
    const { response, responseObject } = createResponse();

    await controller.forgotPassword(response, { email: "PERSON@example.com" });

    expect(auth.requestPasswordReset).toHaveBeenCalledWith("person@example.com");
    expect(response.statusCode).toBe(202);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toHaveProperty(
      "message",
    );
  });

  it("rejects a malformed forgot-password body", async () => {
    const { response } = createResponse();

    await controller.forgotPassword(response, { email: "not-an-email" });

    expect(auth.requestPasswordReset).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(400);
  });

  it("returns reset errors with their auth error code", async () => {
    auth.resetPassword.mockRejectedValue(
      new AuthError("invalid_reset_token", "The reset link is invalid or has expired", 400),
    );
    const { response, responseObject } = createResponse();

    await controller.resetPassword(response, {
      password: "new-password-value",
      token: "a-valid-looking-token-value",
    });

    expect(response.statusCode).toBe(400);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_reset_token",
    });
  });

  it("does not consume a verification token on the legacy GET endpoint", async () => {
    const { headers, response } = createResponse();

    await controller.verifyEmailLegacy(response, "a-valid-looking-token-value");

    expect(auth.verifyEmail).not.toHaveBeenCalled();
    expect(headers.Location).toBe(
      "https://app.example.com/verify-email?token=a-valid-looking-token-value",
    );
  });

  it("redirects malformed legacy GET tokens to the error page without consuming them", async () => {
    const { headers, response } = createResponse();

    await controller.verifyEmailLegacy(response, "short");

    expect(auth.verifyEmail).not.toHaveBeenCalled();
    expect(headers.Location).toBe(
      "https://app.example.com/verify-email?error=invalid_verification_token",
    );
  });

  it("verifies an email through the POST endpoint", async () => {
    const { response, responseObject } = createResponse();

    await controller.verifyEmail(response, { token: "a-valid-looking-token-value" });

    expect(auth.verifyEmail).toHaveBeenCalledWith("a-valid-looking-token-value");
    expect(response.statusCode).toBe(200);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toHaveProperty(
      "message",
    );
  });

  it("rejects a malformed POST verification body without consuming a token", async () => {
    const { response, responseObject } = createResponse();

    await controller.verifyEmail(response, {});

    expect(auth.verifyEmail).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(400);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_verification_token",
    });
  });

  it("returns verification failures with their auth error code", async () => {
    auth.verifyEmail.mockRejectedValue(
      new AuthError("invalid_verification_token", "Invalid link", 400),
    );
    const { response, responseObject } = createResponse();

    await controller.verifyEmail(response, { token: "expired-token-value" });

    expect(response.statusCode).toBe(400);
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_verification_token",
    });
  });
});
