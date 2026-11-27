import type { IncomingMessage, ServerResponse } from "node:http";

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Logger,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { AuthErrorCode, AuthSession } from "@orbitcrm/contracts";
import {
  loginSchema,
  registerSchema,
  sanitizeRedirectPath,
  workspaceSelectionSchema,
} from "@orbitcrm/validation";

import {
  OAUTH_COOKIE_NAME,
  OAUTH_COOKIE_PATH,
  OAUTH_TRANSACTION_TTL_MS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "../../common/auth/auth.constants";
import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { Public } from "../../common/auth/public.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { appendCookies, clearCookie, getCookie, serializeCookie } from "../../common/http/cookies";
import type { PasswordAuthResult } from "./auth.service";
import { AuthService } from "./auth.service";
import type { OAuthIntent } from "./oauth-transaction.service";
import { OAuthTransactionService } from "./oauth-transaction.service";
import { SessionService } from "./session.service";

@SkipPermissions()
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(OAuthTransactionService) private readonly transactions: OAuthTransactionService,
  ) {}

  @Public()
  @Throttle({ auth: { limit: 20, ttl: 60_000 } })
  @Get("google")
  async startGoogle(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Query("intent") intentQuery?: string,
    @Query("redirect") redirect?: unknown,
  ): Promise<void> {
    const intent: OAuthIntent = intentQuery === "link" ? "link" : "login";
    const redirectPath = sanitizeRedirectPath(redirect);
    let linkUserId: string | undefined;

    if (intent === "link") {
      const session = await this.sessions.validateCookieHeader(request.headers.cookie);

      if (!session) {
        this.redirectWithError(response, intent, "link_requires_sign_in");
        return;
      }

      linkUserId = session.user.id;
    }

    try {
      const result = this.auth.beginGoogle({
        intent,
        redirectPath,
        ...(linkUserId ? { linkUserId } : {}),
      });

      appendCookies(
        response,
        serializeCookie(OAUTH_COOKIE_NAME, result.transactionCookie, {
          httpOnly: true,
          maxAge: OAUTH_TRANSACTION_TTL_MS / 1000,
          path: OAUTH_COOKIE_PATH,
          sameSite: "Lax",
          secure: this.isProduction(),
        }),
      );

      this.redirect(response, result.authorizationUrl);
    } catch (error) {
      this.handleAuthError(response, intent, error);
    }
  }

  @Public()
  @Throttle({ auth: { limit: 20, ttl: 60_000 } })
  @Get("google/callback")
  async googleCallback(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Query("code") code?: string,
    @Query("state") state?: string,
    @Query("error") googleError?: string,
  ): Promise<void> {
    const transactionCookie = getCookie(request.headers.cookie, OAUTH_COOKIE_NAME);
    const intent = this.transactions.parseIntent(transactionCookie);

    if (googleError) {
      this.clearOAuthCookie(response);
      this.redirectWithError(response, intent, "oauth_failed");
      return;
    }

    if (!code || !state) {
      this.clearOAuthCookie(response);
      this.redirectWithError(response, intent, "oauth_failed");
      return;
    }

    const session =
      intent === "link" ? await this.sessions.validateCookieHeader(request.headers.cookie) : null;
    const ipAddress = request.socket.remoteAddress;
    const userAgent = request.headers["user-agent"];

    try {
      const result = await this.auth.completeGoogle({
        code,
        state,
        ...(transactionCookie ? { transactionCookie } : {}),
        ...(session ? { sessionUserId: session.user.id } : {}),
        ...(ipAddress ? { ipAddress } : {}),
        ...(userAgent ? { userAgent } : {}),
      });

      const cookies = [clearCookie(OAUTH_COOKIE_NAME, OAUTH_COOKIE_PATH, this.isProduction())];

      if (result.intent === "login") {
        this.setSessionCookie(response, result.sessionToken);
      }

      appendCookies(response, ...cookies);
      this.redirect(response, `${this.webOrigin()}${result.redirectPath}`);
    } catch (error) {
      this.clearOAuthCookie(response);
      this.handleAuthError(response, intent, error);
    }
  }

  // Registration and login override the global auth limit with tighter per-endpoint buckets.
  @Public()
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Post("register")
  async register(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Body() body: unknown,
  ): Promise<void> {
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_registration",
        message: "Enter a name, a valid email address, and a password of at least 8 characters.",
      });
      return;
    }

    try {
      const result = await this.auth.registerWithPassword({
        ...parsed.data,
        ...this.requestContext(request),
      });
      this.writePasswordAuthResult(response, result);
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post("login")
  async login(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Body() body: unknown,
  ): Promise<void> {
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_credentials",
        message: "Enter a valid email address and password.",
      });
      return;
    }

    try {
      const result = await this.auth.loginWithPassword({
        ...parsed.data,
        ...this.requestContext(request),
      });
      this.writePasswordAuthResult(response, result);
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Get("session")
  @UseGuards(SessionAuthGuard)
  getSession(@CurrentSession() session: AuthenticatedSession): AuthSession {
    return this.sessions.toContract(session);
  }

  @Post("workspace")
  @UseGuards(SessionAuthGuard)
  async selectWorkspace(
    @Body() body: unknown,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<AuthSession> {
    const parsed = workspaceSelectionSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid workspace selection");
    }

    const updated = await this.sessions.setActiveWorkspace(
      session.sessionId,
      session.user.id,
      parsed.data.workspaceId,
    );

    return this.sessions.toContract(updated);
  }

  @Public()
  @Post("logout")
  async logout(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    await this.sessions.revokeToken(getCookie(request.headers.cookie, SESSION_COOKIE_NAME));

    appendCookies(
      response,
      clearCookie(SESSION_COOKIE_NAME, "/", this.isProduction(), this.cookieDomain()),
    );
    response.statusCode = 204;
    response.end();
  }

  private requestContext(request: IncomingMessage): { ipAddress?: string; userAgent?: string } {
    const ipAddress = request.socket.remoteAddress;
    const userAgent = request.headers["user-agent"];

    return {
      ...(ipAddress ? { ipAddress } : {}),
      ...(userAgent ? { userAgent } : {}),
    };
  }

  private writePasswordAuthResult(response: ServerResponse, result: PasswordAuthResult): void {
    // The token is set only as a cookie; it is never serialised into the JSON body.
    const { sessionToken, ...payload } = result;

    this.setSessionCookie(response, sessionToken);
    this.writeJson(response, 200, payload);
  }

  private setSessionCookie(response: ServerResponse, token: string): void {
    const cookieDomain = this.cookieDomain();

    // HttpOnly, SameSite=Lax, and Secure in production keep the token out of scripts and
    // cross-site requests.
    appendCookies(
      response,
      serializeCookie(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        maxAge: SESSION_TTL_MS / 1000,
        path: "/",
        sameSite: "Lax",
        secure: this.isProduction(),
        ...(cookieDomain ? { domain: cookieDomain } : {}),
      }),
    );
  }

  private writeJson(response: ServerResponse, status: number, body: unknown): void {
    response.statusCode = status;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(body));
  }

  private handlePasswordError(response: ServerResponse, error: unknown): void {
    if (error instanceof AuthError) {
      this.writeJson(response, error.status, { code: error.code, message: error.message });
      return;
    }

    this.logger.error(
      `Password authentication failed: ${error instanceof Error ? error.name : "unknown error"}`,
    );
    this.writeJson(response, 500, {
      code: "password_auth_failed",
      message: "Authentication is temporarily unavailable. Please try again.",
    });
  }

  private cookieDomain(): string | undefined {
    return this.config.get<string>("COOKIE_DOMAIN") || undefined;
  }

  private clearOAuthCookie(response: ServerResponse): void {
    appendCookies(response, clearCookie(OAUTH_COOKIE_NAME, OAUTH_COOKIE_PATH, this.isProduction()));
  }

  private handleAuthError(response: ServerResponse, intent: OAuthIntent, error: unknown): void {
    if (!(error instanceof AuthError)) {
      this.logger.error(
        `Google OAuth failed: ${error instanceof Error ? error.name : "unknown error"}`,
      );
    }

    const code = error instanceof AuthError ? error.code : "oauth_failed";
    this.redirectWithError(response, intent, code);
  }

  private isProduction(): boolean {
    return this.config.get<string>("NODE_ENV") === "production";
  }

  private redirectWithError(
    response: ServerResponse,
    intent: OAuthIntent,
    code: AuthErrorCode,
  ): void {
    const requiresSignIn =
      intent === "login" ||
      code === "link_requires_sign_in" ||
      code === "session_expired" ||
      code === "google_not_configured";
    // Link-intent failures return to the dashboard; login-intent failures go to /login. Each
    // carries only the error code, never provider detail.
    const path = requiresSignIn ? `/login?error=${code}` : `/dashboard?error=${code}`;
    this.redirect(response, `${this.webOrigin()}${path}`);
  }

  private redirect(response: ServerResponse, url: string): void {
    response.statusCode = 302;
    response.setHeader("Location", url);
    response.end();
  }

  private webOrigin(): string {
    return this.config.getOrThrow<string>("WEB_ORIGIN").replace(/\/+$/, "");
  }
}
