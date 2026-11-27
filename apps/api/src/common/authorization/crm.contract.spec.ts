import {
  ROLE_PERMISSIONS,
  WORKSPACE_PERMISSIONS,
  hasWorkspacePermission,
} from "@orbitcrm/contracts";
import { createDealSchema, createLeadSchema, updateLeadSchema } from "@orbitcrm/validation";

describe("CRM contracts and permissions", () => {
  const crmRead = ["leads:read", "companies:read", "contacts:read", "deals:read", "pipelines:read"];
  const crmWrite = [
    "leads:create",
    "leads:update",
    "companies:create",
    "companies:update",
    "contacts:create",
    "contacts:update",
    "deals:create",
    "deals:update",
    "pipelines:manage",
  ];

  it("declares every CRM permission", () => {
    for (const permission of [...crmRead, ...crmWrite]) {
      expect(WORKSPACE_PERMISSIONS).toContain(permission);
    }
  });

  it("grants read-only CRM access to VIEWER", () => {
    for (const permission of crmRead) {
      expect(hasWorkspacePermission("VIEWER", permission as never)).toBe(true);
    }
    for (const permission of crmWrite) {
      expect(hasWorkspacePermission("VIEWER", permission as never)).toBe(false);
    }
  });

  it("does not grant pipeline management to SALES_REP", () => {
    expect(hasWorkspacePermission("SALES_REP", "pipelines:manage")).toBe(false);
    expect(hasWorkspacePermission("SALES_REP", "leads:create")).toBe(true);
  });

  it("grants all CRM permissions to OWNER", () => {
    for (const permission of [...crmRead, ...crmWrite]) {
      expect(ROLE_PERMISSIONS.OWNER).toContain(permission);
    }
  });

  it("validates lead input", () => {
    expect(createLeadSchema.safeParse({ name: "Lead", email: "a@example.com" }).success).toBe(true);
    expect(createLeadSchema.safeParse({ name: "", email: "a@example.com" }).success).toBe(false);
    expect(createLeadSchema.safeParse({ name: "Lead", email: "bad" }).success).toBe(false);
    expect(updateLeadSchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
  });

  it("validates deal money and normalizes currency", () => {
    expect(
      createDealSchema.safeParse({ title: "Deal", amount: "12.50", currency: "usd" }),
    ).toMatchObject({ success: true, data: { currency: "USD", amount: "12.50" } });
    expect(
      createDealSchema.safeParse({ title: "Deal", amount: "12.345", currency: "USD" }).success,
    ).toBe(false);
    expect(
      createDealSchema.safeParse({ title: "Deal", amount: "10", currency: "dollars" }).success,
    ).toBe(false);
  });
});
