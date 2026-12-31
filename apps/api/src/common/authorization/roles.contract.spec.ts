import {
  ROLE_PERMISSIONS,
  ROLE_TIER,
  WORKSPACE_ROLE_TIERS,
  WORKSPACE_ROLES,
  hasWorkspacePermission,
  roleTier,
} from "@orbitcrm/contracts";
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

describe("role tiers", () => {
  it("collapses the canonical roles into Admin, Member, and Viewer", () => {
    expect(ROLE_TIER).toEqual({
      ADMIN: "ADMIN",
      OWNER: "ADMIN",
      SALES_MANAGER: "MEMBER",
      SALES_REP: "MEMBER",
      VIEWER: "VIEWER",
    });
  });

  it("agrees with the permission matrix for each tier", () => {
    expect(roleTier("OWNER")).toBe("ADMIN");
    expect(roleTier("ADMIN")).toBe("ADMIN");
    expect(roleTier("SALES_MANAGER")).toBe("MEMBER");
    expect(roleTier("SALES_REP")).toBe("MEMBER");
    expect(roleTier("VIEWER")).toBe("VIEWER");

    for (const role of WORKSPACE_ROLES) {
      expect(WORKSPACE_ROLE_TIERS).toContain(roleTier(role));
    }
  });

  it("keeps Member roles able to edit deals and Viewer roles read-only", () => {
    for (const role of WORKSPACE_ROLES) {
      const tier = roleTier(role);
      expect(hasWorkspacePermission(role, "deals:update")).toBe(tier !== "VIEWER");
      expect(hasWorkspacePermission(role, "members:read")).toBe(tier !== "VIEWER");
    }

    expect(hasWorkspacePermission("OWNER", "members:manage")).toBe(true);
    expect(hasWorkspacePermission("ADMIN", "members:manage")).toBe(true);
    expect(hasWorkspacePermission("VIEWER", "deals:update")).toBe(false);
    expect(hasWorkspacePermission("OWNER", "workspace:delete")).toBe(true);
    expect(hasWorkspacePermission("ADMIN", "workspace:delete")).toBe(false);
  });
});
