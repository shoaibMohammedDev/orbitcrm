import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type {
  CreateCustomFieldInput,
  CustomFieldDefinitionDto,
  CustomFieldValueDto,
  UpdateCustomFieldInput,
  UpsertCustomFieldValueInput,
} from "@orbitcrm/contracts";
import {
  createCustomFieldSchema,
  customFieldListQuerySchema,
  customFieldUpsertParamsSchema,
  customFieldValueParamsSchema,
  updateCustomFieldSchema,
  upsertCustomFieldValueSchema,
} from "@orbitcrm/validation";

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
import { CustomFieldsService } from "./custom-fields.service";

@Controller("custom-fields")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class CustomFieldsController {
  constructor(@Inject(CustomFieldsService) private readonly fields: CustomFieldsService) {}

  @Get()
  @RequirePermissions("custom_fields:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CustomFieldDefinitionDto[]> {
    const parsed = parseOrBadRequest(
      customFieldListQuerySchema,
      query,
      "Invalid custom field query",
    );

    return this.fields.listDefinitions(ctx.workspace.id, parsed.entityType);
  }

  @Post()
  @RequirePermissions("custom_fields:manage")
  async create(
    @Body() body: CreateCustomFieldInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CustomFieldDefinitionDto> {
    const parsed = parseOrBadRequest(createCustomFieldSchema, body, "Invalid custom field data");
    return this.fields.createDefinition(ctx.workspace.id, session.user.id, parsed);
  }

  @Patch(":id")
  @RequirePermissions("custom_fields:manage")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateCustomFieldInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CustomFieldDefinitionDto> {
    const parsed = parseOrBadRequest(updateCustomFieldSchema, body, "Invalid custom field data");
    return this.fields.updateDefinition(
      ctx.workspace.id,
      parseUuidParam(id, "custom field id"),
      session.user.id,
      parsed,
    );
  }

  @Get("values/:entityType/:entityId")
  @RequirePermissions("custom_fields:read")
  values(
    @Param("entityType") entityType: string,
    @Param("entityId") entityId: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CustomFieldValueDto[]> {
    const params = parseOrBadRequest(
      customFieldValueParamsSchema,
      { entityId, entityType },
      "Invalid custom field value parameters",
    );

    return this.fields.listValues(ctx.workspace.id, params.entityType, params.entityId);
  }

  @Post("values/:definitionId/:entityType/:entityId")
  @RequirePermissions("custom_fields:manage")
  upsertValue(
    @Param("definitionId") definitionId: string,
    @Param("entityType") entityType: string,
    @Param("entityId") entityId: string,
    @Body() body: UpsertCustomFieldValueInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CustomFieldValueDto> {
    const params = parseOrBadRequest(
      customFieldUpsertParamsSchema,
      { definitionId, entityId, entityType },
      "Invalid custom field value parameters",
    );
    const parsed = parseOrBadRequest(
      upsertCustomFieldValueSchema,
      body,
      "Invalid custom field value",
    );

    return this.fields.upsertValue(
      ctx.workspace.id,
      params.definitionId,
      params.entityType,
      params.entityId,
      parsed,
    );
  }
}
