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
  UseGuards,
} from "@nestjs/common";
import type {
  AccountSessionDto,
  AuthUser,
  UpdateUserPreferenceInput,
  UserPreferenceDto,
} from "@orbitcrm/contracts";
import { updateProfileSchema } from "@orbitcrm/validation";
import { Throttle } from "@nestjs/throttler";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { SessionService } from "../auth/session.service";
import { AccountService } from "./account.service";

@SkipPermissions()
@Controller("account")
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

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
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Patch("password")
  async changePassword(
    @Body() body: { currentPassword: string; newPassword: string },
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    if (!body?.currentPassword || !body?.newPassword || body.newPassword.length < 8) {
      throw new BadRequestException("Invalid password data");
    }
    await this.account.changePassword(session.user.id, body.currentPassword, body.newPassword);
  }

  @UseGuards(SessionAuthGuard)
  @Get("sessions")
  async listSessions(
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<AccountSessionDto[]> {
    return this.sessions.listForUser(session.user.id, session.sessionId);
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
