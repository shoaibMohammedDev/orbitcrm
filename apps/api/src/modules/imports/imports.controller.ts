import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { ImportJobDto } from "@orbitcrm/contracts";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { ImportsService } from "./imports.service";

@Controller("imports")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ImportsController {
  constructor(@Inject(ImportsService) private readonly imports: ImportsService) {}

  @Get()
  @RequirePermissions("imports:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<ImportJobDto[]> {
    return this.imports.list(ctx.workspace.id);
  }

  @Post()
  @RequirePermissions("imports:manage")
  async process(
    @Body() body: { commit?: boolean; csv: string; entityType: string; fileName: string },
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ) {
    if (!body?.csv || !body?.fileName || !body?.entityType) {
      throw new BadRequestException("Invalid import request");
    }
    return this.imports.preview(
      ctx.workspace.id,
      session.user.id,
      body.entityType,
      body.fileName,
      body.csv,
      body.commit === true,
    );
  }
}
