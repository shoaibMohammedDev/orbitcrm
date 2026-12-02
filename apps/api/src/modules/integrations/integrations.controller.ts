import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type {
  CreateIntegrationInput,
  IntegrationDto,
  WebhookDeliveryDto,
} from "@orbitcrm/contracts";
import { createIntegrationSchema, webhookTestSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseOrBadRequest, parseUuidParam } from "../../common/validation/parse";
import { IntegrationsService } from "./integrations.service";

@Controller("integrations")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class IntegrationsController {
  constructor(@Inject(IntegrationsService) private readonly integrations: IntegrationsService) {}

  @Get()
  @RequirePermissions("integrations:read")
  list(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<IntegrationDto[]> {
    return this.integrations.list(ctx.workspace.id);
  }

  @Post()
  @RequirePermissions("integrations:manage")
  async create(
    @Body() body: CreateIntegrationInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<IntegrationDto> {
    const parsed = createIntegrationSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid integration data");
    return this.integrations.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Post(":id/test")
  @RequirePermissions("integrations:manage")
  test(
    @Param("id") id: string,
    @Body() body: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<WebhookDeliveryDto> {
    const parsed = parseOrBadRequest(webhookTestSchema, body ?? {}, "Invalid webhook test data");
    const event = parsed.event ?? "test.event";

    return this.integrations.test(ctx.workspace.id, parseUuidParam(id, "integration id"), event);
  }

  @Get(":id/deliveries")
  @RequirePermissions("integrations:read")
  deliveries(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<WebhookDeliveryDto[]> {
    return this.integrations.deliveries(ctx.workspace.id, parseUuidParam(id, "integration id"));
  }
}
