import {
  auditQuerySchema,
  createCustomFieldSchema,
  customFieldOptionsSchema,
  deleteAccountQuerySchema,
  duplicateCandidatesQuerySchema,
  paginationSchema,
  parseCustomFieldValue,
  reportIdSchema,
  upsertCustomFieldValueSchema,
  uuidParamSchema,
  webhookTestSchema,
} from "@orbitcrm/validation";

describe("shared validation schemas", () => {
  it("bounds pagination and rejects oversized pages", () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationSchema.parse({ page: "2", pageSize: "100" })).toEqual({
      page: 2,
      pageSize: 100,
    });
    expect(paginationSchema.safeParse({ page: 10_001 }).success).toBe(false);
    expect(paginationSchema.safeParse({ pageSize: 101 }).success).toBe(false);
  });

  it("validates UUID path parameters", () => {
    expect(uuidParamSchema.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(uuidParamSchema.safeParse("not-a-uuid").success).toBe(false);
  });

  it("validates audit classifications and duplicate/report identifiers", () => {
    expect(auditQuerySchema.safeParse({ classification: "SECURITY" }).success).toBe(true);
    expect(auditQuerySchema.safeParse({ classification: "UNKNOWN" }).success).toBe(false);
    expect(duplicateCandidatesQuerySchema.parse({})).toEqual({ entityType: "lead" });
    expect(duplicateCandidatesQuerySchema.safeParse({ entityType: "deal" }).success).toBe(false);
    expect(reportIdSchema.safeParse("pipeline").success).toBe(true);
    expect(reportIdSchema.safeParse("billing").success).toBe(false);
  });

  it("validates account deletion confirmation and webhook test bodies", () => {
    expect(deleteAccountQuerySchema.safeParse({ confirm: "true" }).success).toBe(true);
    expect(deleteAccountQuerySchema.safeParse({ confirm: "yes" }).success).toBe(false);
    expect(webhookTestSchema.safeParse({ event: "test.event" }).success).toBe(true);
    expect(webhookTestSchema.safeParse({ event: "test.event", extra: true }).success).toBe(false);
  });

  it("validates custom-field options and values per type", () => {
    expect(
      createCustomFieldSchema.safeParse({
        entityType: "lead",
        key: "priority",
        label: "Priority",
        options: ["LOW", "HIGH"],
        type: "SELECT",
      }).success,
    ).toBe(true);

    expect(
      createCustomFieldSchema.safeParse({
        entityType: "lead",
        key: "notes",
        label: "Notes",
        options: ["unexpected"],
        type: "TEXT",
      }).success,
    ).toBe(false);

    expect(customFieldOptionsSchema.safeParse(["A", "A"]).success).toBe(false);
    expect(parseCustomFieldValue("TEXT", undefined, "hello").success).toBe(true);
    expect(parseCustomFieldValue("TEXT", undefined, "x".repeat(2_001)).success).toBe(false);
    expect(parseCustomFieldValue("NUMBER", undefined, 1.5).success).toBe(false);
    expect(parseCustomFieldValue("NUMBER", undefined, 2).success).toBe(true);
    expect(parseCustomFieldValue("BOOLEAN", undefined, true).success).toBe(true);
    expect(parseCustomFieldValue("DATE", undefined, "2026-02-30").success).toBe(false);
    expect(parseCustomFieldValue("DATE", undefined, "2026-02-28").success).toBe(true);
    expect(parseCustomFieldValue("DATETIME", undefined, "2026-02-28T12:00:00.000Z").success).toBe(
      true,
    );
    expect(parseCustomFieldValue("SELECT", ["LOW", "HIGH"], "LOW").success).toBe(true);
    expect(parseCustomFieldValue("SELECT", ["LOW", "HIGH"], "MEDIUM").success).toBe(false);
    expect(parseCustomFieldValue("MULTI_SELECT", ["A", "B"], ["A", "B"]).success).toBe(true);
    expect(parseCustomFieldValue("MULTI_SELECT", ["A", "B"], ["A", "A"]).success).toBe(false);
    expect(parseCustomFieldValue("MULTI_SELECT", ["A", "B"], ["C"]).success).toBe(false);
    expect(parseCustomFieldValue("TEXT", undefined, null).success).toBe(true);
  });

  it("requires an explicit custom-field value", () => {
    expect(upsertCustomFieldValueSchema.safeParse({ value: null }).success).toBe(true);
    expect(upsertCustomFieldValueSchema.safeParse({}).success).toBe(false);
    expect(upsertCustomFieldValueSchema.safeParse({ value: "x", extra: true }).success).toBe(false);
  });
});
