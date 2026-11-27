import { ROLE_PERMISSIONS, WORKSPACE_ROLES, hasWorkspacePermission } from "@orbitcrm/contracts";
import { inviteMemberSchema, updateMemberRoleSchema } from "@orbitcrm/validation";

import { toApplicationRole } from "./roles";

const canonicalRoles = ["OWNER", "ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"];

describe("canonical workspace roles", () => {
  it("defines exactly the five canonical application roles", () => {
    expect([...WORKSPACE_ROLES]).toEqual(canonicalRoles);
  });

  it("defines permissions for exactly the canonical roles", () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([...canonicalRoles].sort());
  });

  it("accepts every canonical role in role-bearing schemas", () => {
    for (const role of canonicalRoles) {
      expect(updateMemberRoleSchema.safeParse({ role }).success).toBe(true);
      expect(inviteMemberSchema.safeParse({ email: "person@example.com", role }).success).toBe(
        true,
      );
    }
  });

  it("rejects the legacy MEMBER role in role-bearing schemas", () => {
    expect(updateMemberRoleSchema.safeParse({ role: "MEMBER" }).success).toBe(false);
    expect(
      inviteMemberSchema.safeParse({ email: "person@example.com", role: "MEMBER" }).success,
    ).toBe(false);
  });

  it("fails closed for a role outside the canonical set", () => {
    expect(hasWorkspacePermission("MEMBER" as never, "workspace:read")).toBe(false);
  });

  it("maps the legacy MEMBER database value to VIEWER", () => {
    expect(toApplicationRole("MEMBER")).toBe("VIEWER");
    expect(toApplicationRole("OWNER")).toBe("OWNER");
  });
});
