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
import type { AuthErrorCode, AuthSession } from "@orbitcrm/contracts";
import {
  forgotPasswordSchema,
  loginSchema,
  mfaCodeSchema,
  mfaDisableSchema,
  mfaVerifySchema,
  registerSchema,
  resetPasswordSchema,
  sanitizeRedirectPath,
  verifyEmailSchema,
  verificationTokenSchema,
  workspaceSelectionSchema,
} from "@orbitcrm/validation";

import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from "../../common/auth/auth.constants";
import { AuthError } from "../../common/auth/auth.error";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { Public } from "../../common/auth/public.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { RateLimit } from "../../common/decorators/rate-limit.decorator";
import { appendCookies, clearCookie, getCookie, serializeCookie } from "../../common/http/cookies";
import { clientIp } from "../../common/http/request";
import { RequireBrowserOrigin } from "../../common/security/csrf.decorator";
import type { PasswordAuthResult } from "./auth.service";
import { AuthService } from "./auth.service";
import { MfaService } from "./mfa/mfa.service";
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
    @Inject(MfaService) private readonly mfa: MfaService,
  ) {}

  @Public()
  @RateLimit(20, "1m")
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

      this.redirect(response, result.authorizationUrl);
    } catch (error) {
      this.handleAuthError(response, intent, error);
    }
  }

  @Public()
  @RateLimit(20, "1m")
  @Get("google/callback")
  async googleCallback(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Query("code") code?: string,
    @Query("state") state?: string,
    @Query("error") googleError?: string,
  ): Promise<void> {
    const intent = this.transactions.parseIntentFromState(state);

    if (googleError || !code || !state) {
      this.redirectWithError(response, intent, "oauth_failed");
      return;
    }

    const session =
      intent === "link" ? await this.sessions.validateCookieHeader(request.headers.cookie) : null;
    const ipAddress = clientIp(request);
    const userAgent = request.headers["user-agent"];

    try {
      const result = await this.auth.completeGoogle({
        code,
        state,
        ...(session ? { sessionUserId: session.user.id } : {}),
        ...(ipAddress ? { ipAddress } : {}),
        ...(userAgent ? { userAgent } : {}),
      });

      if (result.intent === "login") {
        this.setSessionCookie(response, result.sessionToken);
      }

      this.redirect(response, `${this.webOrigin()}${result.redirectPath}`);
    } catch (error) {
      this.handleAuthError(response, intent, error);
    }
  }

  // Registration and login override the global auth limit with tighter per-endpoint buckets.
  // Registration also bounds the recipient: at most 2 verification emails per address per hour
  // across all IPs, preventing mailbox flooding from distributed sources.
  @Public()
  @RequireBrowserOrigin()
  @RateLimit(5, "1m", { field: "email", limit: 2, duration: "1h" })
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
      this.writeJson(response, 200, result);
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Public()
  @RequireBrowserOrigin()
  @RateLimit(5, "1m")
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

      if ("mfaRequired" in result) {
        this.writeJson(response, 200, result);
        return;
      }

      this.writePasswordAuthResult(response, result);
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Public()
  @RateLimit(5, "1m")
  @Post("mfa/verify")
  async verifyMfa(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Body() body: unknown,
  ): Promise<void> {
    const parsed = mfaVerifySchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "mfa_invalid_code",
        message: "Provide a valid six-digit code or recovery code.",
      });
      return;
    }

    try {
      const result = await this.auth.completeMfa({
        ...parsed.data,
        ...this.requestContext(request),
      });
      this.writePasswordAuthResult(response, result);
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Get("mfa/status")
  async mfaStatus(@CurrentSession() session: AuthenticatedSession): Promise<{ enabled: boolean }> {
    return { enabled: await this.mfa.isEnabled(session.user.id) };
  }

  @RateLimit(5, "1m")
  @Post("mfa/enroll")
  async enrollMfa(
    @Res() response: ServerResponse,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    this.writeJson(
      response,
      200,
      await this.mfa.beginEnrollment(session.user.id, session.user.email),
    );
  }

  @RateLimit(5, "1m")
  @Post("mfa/confirm")
  async confirmMfa(
    @Res() response: ServerResponse,
    @Body() body: unknown,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const parsed = mfaCodeSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "mfa_invalid_code",
        message: "Enter the six-digit code from your authenticator app.",
      });
      return;
    }

    const recoveryCodes = await this.mfa.confirmEnrollment(session.user.id, parsed.data.code);
    this.writeJson(response, 200, { recoveryCodes });
  }

  @RateLimit(5, "1m")
  @Post("mfa/disable")
  async disableMfa(
    @Res() response: ServerResponse,
    @Body() body: unknown,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const parsed = mfaDisableSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "mfa_invalid_code",
        message: "Enter the six-digit code and your password.",
      });
      return;
    }

    await this.mfa.disable(session.user.id, parsed.data.code, parsed.data.password);
    this.writeJson(response, 200, { message: "Two-factor authentication is disabled." });
  }

  @Public()
  @RateLimit(5, "1m")
  @Post("forgot-password")
  async forgotPassword(@Res() response: ServerResponse, @Body() body: unknown): Promise<void> {
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_registration",
        message: "Enter a valid email address.",
      });
      return;
    }

    const message = "If that address has an account, a reset link is on its way.";

    try {
      await this.auth.requestPasswordReset(parsed.data.email);
      this.writeJson(response, 202, { message });
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Public()
  @RateLimit(5, "1m")
  @Post("reset-password")
  async resetPassword(@Res() response: ServerResponse, @Body() body: unknown): Promise<void> {
    const parsed = resetPasswordSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_reset_token",
        message: "This reset link is invalid. Request a new one.",
      });
      return;
    }

    try {
      await this.auth.resetPassword(parsed.data.token, parsed.data.password);
      this.writeJson(response, 200, { message: "Your password has been updated." });
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  // The per-recipient bucket applies uniformly to submitted addresses (known or not) so the
  // identical response cannot be turned into an existence oracle, and a distributed attacker
  // cannot flood one mailbox by rotating IPs.
  @Public()
  @RateLimit(3, "1m", { field: "email", limit: 3, duration: "1h" })
  @Post("resend-verification")
  async resendVerification(@Res() response: ServerResponse, @Body() body: unknown): Promise<void> {
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_registration",
        message: "Enter a valid email address.",
      });
      return;
    }

    const message = "If verification is needed, a new link is on its way.";

    try {
      await this.auth.requestEmailVerification(parsed.data.email);
      this.writeJson(response, 202, { message });
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  @Public()
  @RateLimit(10, "1m")
  @Post("verify-email")
  async verifyEmail(@Res() response: ServerResponse, @Body() body: unknown): Promise<void> {
    const parsed = verifyEmailSchema.safeParse(body);

    if (!parsed.success) {
      this.writeJson(response, 400, {
        code: "invalid_verification_token",
        message: "The verification link is invalid or has expired.",
      });
      return;
    }

    try {
      await this.auth.verifyEmail(parsed.data.token);
      this.writeJson(response, 200, { message: "Your email address has been verified." });
    } catch (error) {
      this.handlePasswordError(response, error);
    }
  }

  // Deprecated: kept during migration so already-delivered emails keep working. It never
  // consumes the token (consumption happens only via POST) and simply forwards it to the
  // web verification page. Remove once the migration window has passed.
  @Public()
  @RateLimit(10, "1m")
  @Get("verify-email")
  async verifyEmailLegacy(
    @Res() response: ServerResponse,
    @Query("token") token?: unknown,
  ): Promise<void> {
    const parsed = verificationTokenSchema.safeParse(token);

    if (!parsed.success) {
      this.redirect(response, `${this.webOrigin()}/verify-email?error=invalid_verification_token`);
      return;
    }

    this.redirect(
      response,
      `${this.webOrigin()}/verify-email?token=${encodeURIComponent(parsed.data)}`,
    );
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
    const ipAddress = clientIp(request);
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

    // HttpOnly keeps the token out of scripts; SameSite=Lax is the browser-level CSRF
    // barrier for the same-site web/API deployment; Secure is required in production.
    // COOKIE_DOMAIN is validated at startup and is only accepted for a parent of WEB_ORIGIN.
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

  private handleAuthError(response: ServerResponse, intent: OAuthIntent, error: unknown): void {
    const code = error instanceof AuthError ? error.code : "oauth_failed";

    // Only codes and categories are logged: authorization codes, ID tokens, state and
    // cookies must never reach the logs.
    if (error instanceof AuthError) {
      this.logger.warn(`Google OAuth ${intent} failed: ${code}`);
    } else {
      this.logger.error(
        `Google OAuth ${intent} failed: ${error instanceof Error ? error.name : "unknown error"}`,
      );
    }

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
