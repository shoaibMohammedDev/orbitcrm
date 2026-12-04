import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  CreateCustomFieldInput,
  CustomFieldDefinitionDto,
  CustomFieldType,
  CustomFieldValueDto,
  UpdateCustomFieldInput,
  UpsertCustomFieldValueInput,
} from "@orbitcrm/contracts";
import type { CustomFieldDefinition, Prisma } from "@orbitcrm/database";
import {
  customFieldOptionsSchema,
  isSelectableCustomFieldType,
  parseCustomFieldValue,
} from "@orbitcrm/validation";

import { AuditService } from "../../common/audit/audit.service";
import {
  WorkspaceRelationChecks,
  type WorkspaceRelation,
} from "../../common/tenancy/workspace-relation-checks";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class CustomFieldsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async listDefinitions(
    workspaceId: string,
    entityType?: string,
  ): Promise<CustomFieldDefinitionDto[]> {
    const records = await this.prisma.customFieldDefinition.findMany({
      orderBy: { position: "asc" },
      where: scopedWhere(workspaceId, {
        ...(entityType ? { entityType } : {}),
        archived: false,
      }),
    });
    return records.map(toDefinitionDto);
  }

  async createDefinition(
    workspaceId: string,
    actorId: string,
    input: CreateCustomFieldInput,
  ): Promise<CustomFieldDefinitionDto> {
    const record = await this.prisma.customFieldDefinition.create({
      data: scopedCreate(workspaceId, {
        entityType: input.entityType,
        key: input.key,
        label: input.label,
        options: (input.options ?? null) as Prisma.InputJsonValue,
        required: input.required ?? false,
        type: input.type,
      }),
    });
    await this.audit.emit({
      action: "custom_field.created",
      actorId,
      resourceId: record.id,
      resourceType: "custom_field",
      workspaceId,
    });
    return toDefinitionDto(record);
  }

  async updateDefinition(
    workspaceId: string,
    id: string,
    actorId: string,
    input: UpdateCustomFieldInput,
  ): Promise<CustomFieldDefinitionDto> {
    const existing = await this.prisma.customFieldDefinition.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true, type: true },
    });
    if (!existing) throw new NotFoundException("Custom field not found");

    if (input.options !== undefined && input.options !== null) {
      if (!isSelectableCustomFieldType(existing.type)) {
        throw new BadRequestException("Options are only supported for select field types");
      }

      const options = customFieldOptionsSchema.safeParse(input.options);
      if (!options.success) {
        throw new BadRequestException("Invalid custom field options");
      }
    }

    const record = await this.prisma.customFieldDefinition.update({
      data: {
        ...(input.archived !== undefined ? { archived: input.archived } : {}),
        ...(input.label != null ? { label: input.label } : {}),
        ...(input.options !== undefined
          ? { options: (input.options ?? null) as Prisma.InputJsonValue }
          : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.required !== undefined ? { required: input.required } : {}),
      },
      where: { id },
    });
    await this.audit.emit({
      action: "custom_field.updated",
      actorId,
      resourceId: id,
      resourceType: "custom_field",
      workspaceId,
    });
    return toDefinitionDto(record);
  }

  async listValues(
    workspaceId: string,
    entityType: string,
    entityId: string,
  ): Promise<CustomFieldValueDto[]> {
    const records = await this.prisma.customFieldValue.findMany({
      where: scopedWhere(workspaceId, { entityId, entityType }),
    });
    return records.map((record) => ({
      definitionId: record.definitionId,
      entityId: record.entityId,
      entityType: record.entityType,
      id: record.id,
      value: record.value,
    }));
  }

  async upsertValue(
    workspaceId: string,
    definitionId: string,
    entityType: string,
    entityId: string,
    input: UpsertCustomFieldValueInput,
  ): Promise<CustomFieldValueDto> {
    const definition = await this.prisma.customFieldDefinition.findFirst({
      where: scopedWhere(workspaceId, { id: definitionId, entityType }),
      select: { id: true, options: true, type: true },
    });
    if (!definition) throw new NotFoundException("Custom field definition not found");

    const parsedValue = parseCustomFieldValue(
      definition.type as CustomFieldType,
      definition.options,
      input.value,
    );
    if (!parsedValue.success) {
      throw new BadRequestException("Invalid custom field value");
    }

    const relation = entityType as WorkspaceRelation;

    if (["lead", "company", "contact", "deal"].includes(entityType)) {
      await this.relations.assertAll(workspaceId, { [relation]: entityId });
    } else {
      throw new NotFoundException("Unsupported custom field entity type");
    }

    const existing = await this.prisma.customFieldValue.findFirst({
      where: scopedWhere(workspaceId, { definitionId, entityId, entityType }),
      select: { id: true },
    });

    const record = existing
      ? await this.prisma.customFieldValue.update({
          data: { value: (parsedValue.data ?? null) as Prisma.InputJsonValue },
          where: { id: existing.id },
        })
      : await this.prisma.customFieldValue.create({
          data: scopedCreate(workspaceId, {
            definitionId,
            entityId,
            entityType,
            value: (parsedValue.data ?? null) as Prisma.InputJsonValue,
          }),
        });

    return {
      definitionId: record.definitionId,
      entityId: record.entityId,
      entityType: record.entityType,
      id: record.id,
      value: record.value,
    };
  }
}

function toDefinitionDto(record: CustomFieldDefinition): CustomFieldDefinitionDto {
  return {
    archived: record.archived,
    entityType: record.entityType,
    id: record.id,
    key: record.key,
    label: record.label,
    options: record.options,
    position: record.position,
    required: record.required,
    type: record.type,
  };
}
