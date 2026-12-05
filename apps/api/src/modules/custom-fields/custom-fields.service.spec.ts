import type { AuditService } from "../../common/audit/audit.service";
import type { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import type { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { CustomFieldsService } from "./custom-fields.service";

const DEFINITION_ID = "11111111-1111-4111-8111-111111111111";
const ENTITY_ID = "22222222-2222-4222-8222-222222222222";

function createPrismaMock() {
  return {
    customFieldDefinition: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    customFieldValue: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
}

describe("CustomFieldsService", () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let audit: { emit: jest.Mock };
  let relations: { assertAll: jest.Mock };
  let service: CustomFieldsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    audit = { emit: jest.fn() };
    relations = { assertAll: jest.fn() };
    service = new CustomFieldsService(
      prisma as unknown as TenantPrisma,
      audit as unknown as AuditService,
      relations as unknown as WorkspaceRelationChecks,
    );
  });

  it("rejects values that do not match the stored field type", async () => {
    prisma.customFieldDefinition.findFirst.mockResolvedValue({
      id: DEFINITION_ID,
      options: null,
      type: "NUMBER",
    });

    await expect(
      service.upsertValue("workspace-1", DEFINITION_ID, "lead", ENTITY_ID, {
        value: "not-a-number",
      }),
    ).rejects.toThrow("Invalid custom field value");

    expect(relations.assertAll).not.toHaveBeenCalled();
    expect(prisma.customFieldValue.create).not.toHaveBeenCalled();
  });

  it("enforces configured select options", async () => {
    prisma.customFieldDefinition.findFirst.mockResolvedValue({
      id: DEFINITION_ID,
      options: ["LOW", "HIGH"],
      type: "SELECT",
    });

    await expect(
      service.upsertValue("workspace-1", DEFINITION_ID, "lead", ENTITY_ID, { value: "MEDIUM" }),
    ).rejects.toThrow("Invalid custom field value");
  });

  it("persists a valid value after checking entity tenancy", async () => {
    prisma.customFieldDefinition.findFirst.mockResolvedValue({
      id: DEFINITION_ID,
      options: ["LOW", "HIGH"],
      type: "SELECT",
    });
    prisma.customFieldValue.findFirst.mockResolvedValue(null);
    prisma.customFieldValue.create.mockResolvedValue({
      definitionId: DEFINITION_ID,
      entityId: ENTITY_ID,
      entityType: "lead",
      id: "value-1",
      value: "LOW",
    });

    await expect(
      service.upsertValue("workspace-1", DEFINITION_ID, "lead", ENTITY_ID, { value: "LOW" }),
    ).resolves.toMatchObject({ value: "LOW" });

    expect(relations.assertAll).toHaveBeenCalledWith("workspace-1", { lead: ENTITY_ID });
    expect(prisma.customFieldValue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ value: "LOW" }),
      }),
    );
  });

  it("rejects options on non-selectable fields during update", async () => {
    prisma.customFieldDefinition.findFirst.mockResolvedValue({
      id: DEFINITION_ID,
      type: "TEXT",
    });

    await expect(
      service.updateDefinition("workspace-1", DEFINITION_ID, "user-1", {
        options: ["A", "B"],
      }),
    ).rejects.toThrow("Options are only supported for select field types");

    expect(prisma.customFieldDefinition.update).not.toHaveBeenCalled();
  });
});
