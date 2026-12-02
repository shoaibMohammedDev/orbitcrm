import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type { DuplicateCandidateDto, MergeRequestInput } from "@orbitcrm/contracts";
import { duplicateCandidatesQuerySchema, mergeRequestSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseOrBadRequest } from "../../common/validation/parse";
import { DuplicatesService } from "./duplicates.service";

@Controller("duplicates")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class DuplicatesController {
  constructor(@Inject(DuplicatesService) private readonly duplicates: DuplicatesService) {}

  @Get()
  @RequirePermissions("duplicates:read")
  candidates(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<DuplicateCandidateDto[]> {
    const parsed = parseOrBadRequest(
      duplicateCandidatesQuerySchema,
      query,
      "Invalid duplicate query",
    );

    return this.duplicates.candidates(ctx.workspace.id, parsed.entityType);
  }

  @Post("merge")
  @RequirePermissions("duplicates:manage")
  async merge(
    @Body() body: MergeRequestInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    const parsed = mergeRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid merge request");
    await this.duplicates.merge(ctx.workspace.id, session.user.id, parsed.data);
  }
}
