import type { IncomingMessage, ServerResponse } from "node:http";

import type { AuthSession } from "@orbitcrm/contracts";

import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { AuthController } from "./auth.controller";
import type { AuthService } from "./auth.service";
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
  };
  let sessions: {
    revokeToken: jest.Mock;
    setActiveWorkspace: jest.Mock;
    toContract: jest.Mock;
    validateCookieHeader: jest.Mock;
  };
  let transactions: { parseIntent: jest.Mock };
  let controller: AuthController;

  beforeEach(() => {
    auth = {
      beginGoogle: jest.fn(),
      completeGoogle: jest.fn(),
      loginWithPassword: jest.fn(),
      registerWithPassword: jest.fn(),
    };
    sessions = {
      revokeToken: jest.fn().mockResolvedValue(undefined),
      setActiveWorkspace: jest.fn().mockResolvedValue(session),
      toContract: jest.fn().mockReturnValue(authSession),
      validateCookieHeader: jest.fn().mockResolvedValue(null),
    };
    transactions = { parseIntent: jest.fn().mockReturnValue("login") };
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
    );
  });

  it("sets a scoped, secure OAuth transaction cookie and redirects to Google", async () => {
    auth.beginGoogle.mockReturnValue({
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=state",
      transactionCookie: "transaction",
    });
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.startGoogle(request, response, "login", "/dashboard");

    const cookies = headers["Set-Cookie"] as string[];
    expect(response.statusCode).toBe(302);
    expect(headers.Location).toBe("https://accounts.google.com/o/oauth2/v2/auth?state=state");
    expect(cookies[0]).toContain("orbitcrm_oauth=transaction");
    expect(cookies[0]).toContain("Path=/api/v1/auth/google");
    expect(cookies[0]).toContain("HttpOnly");
    expect(cookies[0]).toContain("SameSite=Lax");
    expect(cookies[0]).toContain("Secure");
    expect(cookies[0]).toContain("Max-Age=600");
  });

  it("does not start a link flow without an authenticated session", async () => {
    const request = createRequest();
    const { headers, response } = createResponse();

    await controller.startGoogle(request, response, "link", "/dashboard");

    expect(auth.beginGoogle).not.toHaveBeenCalled();
    expect(headers.Location).toBe(
      "https://app.example.com/login?error=link_requires_sign_in",
    );
  });

  it("sets the session cookie and clears the OAuth cookie after a successful login", async () => {
    transactions.parseIntent.mockReturnValue("login");
    auth.completeGoogle.mockResolvedValue({
      expiresAt: new Date(),
      intent: "login",
      redirectPath: "/dashboard",
      requiresWorkspaceSelection: false,
      sessionToken: "session-token",
    });
    const request = createRequest("orbitcrm_oauth=transaction");
    const { headers, response } = createResponse();

    await controller.googleCallback(request, response, "code", "state", undefined);

    const cookies = headers["Set-Cookie"] as string[];
    expect(headers.Location).toBe("https://app.example.com/dashboard");
    expect(cookies.some((cookie) => cookie.includes("orbitcrm_session=session-token"))).toBe(
      true,
    );
    expect(cookies.some((cookie) => cookie.includes("orbitcrm_oauth="))).toBe(true);
    expect(cookies.some((cookie) => cookie.includes("Max-Age=0"))).toBe(true);
  });

  it("does not set a session cookie when the callback fails", async () => {
    transactions.parseIntent.mockReturnValue("login");
    auth.completeGoogle.mockRejectedValue(
      new AuthError("account_link_required", "Link required", 409),
    );
    const request = createRequest("orbitcrm_oauth=transaction");
    const { headers, response } = createResponse();

    await controller.googleCallback(request, response, "code", "state", undefined);

    const cookies = headers["Set-Cookie"] as string[];
    expect(headers.Location).toBe(
      "https://app.example.com/login?error=account_link_required",
    );
    expect(cookies.some((cookie) => cookie.includes("orbitcrm_session="))).toBe(false);
  });

  it("handles Google denial without exchanging a code", async () => {
    const request = createRequest("orbitcrm_oauth=transaction");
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
    expect(headers["Set-Cookie"]).toEqual([
      expect.stringContaining("orbitcrm_session="),
    ]);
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

    expect(sessions.setActiveWorkspace).toHaveBeenCalledWith(
      "session-1",
      "user-1",
      workspaceId,
    );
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

    await controller.register(
      request,
      response,
      { email: "Person@Example.com", name: "Person", password: "correct horse" },
    );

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

    await controller.register(request, response, { email: "not-an-email", name: "", password: "x" });

    expect(response.statusCode).toBe(400);
    expect(auth.registerWithPassword).not.toHaveBeenCalled();
    expect(headers["Set-Cookie"]).toBeUndefined();
    expect(JSON.parse((responseObject.end as jest.Mock).mock.calls[0][0])).toMatchObject({
      code: "invalid_registration",
    });
  });

  it("returns auth error codes as JSON for duplicate email registration", async () => {
    auth.registerWithPassword.mockRejectedValue(
      new AuthError("email_already_registered", "Already registered", 409),
    );
    const request = createRequest();
    const { response, responseObject } = createResponse();

    await controller.register(
      request,
      response,
      { email: "person@example.com", name: "Person", password: "correct horse" },
    );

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

    await controller.login(
      request,
      response,
      { email: "PERSON@example.com", password: "correct horse" },
    );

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
});
