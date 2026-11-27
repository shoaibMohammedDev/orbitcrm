import {
  BadRequestException,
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
import { createCustomFieldSchema, updateCustomFieldSchema } from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { CustomFieldsService } from "./custom-fields.service";

@Controller("custom-fields")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class CustomFieldsController {
  constructor(@Inject(CustomFieldsService) private readonly fields: CustomFieldsService) {}

  @Get()
  @RequirePermissions("custom_fields:read")
  list(
    @Query("entityType") entityType: string | undefined,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CustomFieldDefinitionDto[]> {
    return this.fields.listDefinitions(ctx.workspace.id, entityType);
  }

  @Post()
  @RequirePermissions("custom_fields:manage")
  async create(
    @Body() body: CreateCustomFieldInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CustomFieldDefinitionDto> {
    const parsed = createCustomFieldSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid custom field data");
    return this.fields.createDefinition(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("custom_fields:manage")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateCustomFieldInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<CustomFieldDefinitionDto> {
    const parsed = updateCustomFieldSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid custom field data");
    return this.fields.updateDefinition(ctx.workspace.id, id, session.user.id, parsed.data);
  }

  @Get("values/:entityType/:entityId")
  @RequirePermissions("custom_fields:read")
  values(
    @Param("entityType") entityType: string,
    @Param("entityId") entityId: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<CustomFieldValueDto[]> {
    return this.fields.listValues(ctx.workspace.id, entityType, entityId);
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
    return this.fields.upsertValue(
      ctx.workspace.id,
      definitionId,
      entityType,
      entityId,
      body ?? { value: null },
    );
  }
}
