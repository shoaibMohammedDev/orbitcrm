import type { ServerResponse } from "node:http";

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type {
  AccountExport,
  AccountSessionDto,
  AuthUser,
  UpdateUserPreferenceInput,
  UserPreferenceDto,
} from "@orbitcrm/contracts";
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from "@orbitcrm/validation";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";

import { SESSION_COOKIE_NAME } from "../../common/auth/auth.constants";
import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { appendCookies, clearCookie } from "../../common/http/cookies";
import { SessionService } from "../auth/session.service";
import { AccountService } from "./account.service";

@SkipPermissions()
@Controller("account")
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  private isProduction(): boolean {
    return this.config.get<string>("NODE_ENV") === "production";
  }

  private cookieDomain(): string | undefined {
    return this.config.get<string>("COOKIE_DOMAIN") || undefined;
  }

  @UseGuards(SessionAuthGuard)
  @Get("profile")
  getProfile(@CurrentSession() session: AuthenticatedSession): AuthUser {
    return session.user;
  }

  @UseGuards(SessionAuthGuard)
  @Patch("profile")
  async updateProfile(
    @Body() body: unknown,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<AuthUser> {
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid profile data");
    }

    return this.account.updateName(session.user.id, parsed.data.name);
  }

  @UseGuards(SessionAuthGuard)
  @Get("preferences")
  getPreferences(@CurrentSession() session: AuthenticatedSession): Promise<UserPreferenceDto> {
    return this.account.getPreferences(session.user.id);
  }

  @UseGuards(SessionAuthGuard)
  @Patch("preferences")
  updatePreferences(
    @Body() body: UpdateUserPreferenceInput,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<UserPreferenceDto> {
    return this.account.updatePreferences(session.user.id, body);
  }

  @UseGuards(SessionAuthGuard)
  @Get("export")
  exportAccount(@CurrentSession() session: AuthenticatedSession): Promise<AccountExport> {
    return this.account.exportAccount(session.user.id);
  }

  @UseGuards(SessionAuthGuard)
  @Throttle({ auth: { limit: 3, ttl: 60_000 } })
  @Delete()
  async deleteAccount(
    @Body() body: unknown,
    @Query("confirm") confirm: unknown,
    @Res() response: ServerResponse,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const parsed = deleteAccountSchema.safeParse(body ?? {});

    if (!parsed.success) {
      throw new BadRequestException("Invalid deletion request");
    }

    await this.account.deleteAccount(session.user.id, parsed.data.password, confirm === "true");

    appendCookies(
      response,
      clearCookie(SESSION_COOKIE_NAME, "/", this.isProduction(), this.cookieDomain()),
    );
    response.statusCode = 204;
    response.end();
  }

  @UseGuards(SessionAuthGuard)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Patch("password")
  async changePassword(
    @Body() body: unknown,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid password data");
    }

    await this.account.changePassword(
      session.user.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
  }

  @UseGuards(SessionAuthGuard)
  @Get("sessions")
  async listSessions(
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<AccountSessionDto[]> {
    return this.sessions.listForUser(session.user.id, session.sessionId);
  }

  @UseGuards(SessionAuthGuard)
  @Delete("sessions")
  async revokeOtherSessions(
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<{ revoked: number }> {
    return { revoked: await this.sessions.revokeAllExcept(session.user.id, session.sessionId) };
  }

  @UseGuards(SessionAuthGuard)
  @Delete("sessions/:id")
  async revokeSession(
    @Param("id") id: string,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const revoked = await this.sessions.revokeById(id, session.user.id);

    if (!revoked) {
      throw new NotFoundException("Session not found");
    }
  }
}
