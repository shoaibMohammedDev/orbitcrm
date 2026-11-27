import { checkRoleChange } from "@orbitcrm/contracts";

describe("role ceiling", () => {
  it("lets an Owner manage any role, including other Owners", () => {
    expect(checkRoleChange("OWNER", "OWNER", "OWNER")).toBeNull();
    expect(checkRoleChange("OWNER", "VIEWER", "ADMIN")).toBeNull();
    expect(checkRoleChange("OWNER", "ADMIN", undefined, true)).toBeNull();
  });

  it("blocks assigning a role above the actor", () => {
    expect(checkRoleChange("VIEWER", "VIEWER", "SALES_REP")).toBe("ABOVE_OWN_ROLE");
    expect(checkRoleChange("SALES_REP", "VIEWER", "SALES_MANAGER")).toBe("ABOVE_OWN_ROLE");
  });

  it("restricts granting Owner to Owners", () => {
    expect(checkRoleChange("SALES_REP", "VIEWER", "OWNER")).toBe("OWNER_ONLY");
    expect(checkRoleChange("SALES_MANAGER", "VIEWER", "OWNER")).toBe("OWNER_ONLY");
  });

  it("blocks managing peers or higher roles", () => {
    expect(checkRoleChange("SALES_MANAGER", "ADMIN", undefined)).toBe("PEER_OR_HIGHER");
    expect(checkRoleChange("SALES_REP", "SALES_REP", undefined)).toBe("PEER_OR_HIGHER");
  });

  it("blocks self-modification for non-Owners", () => {
    expect(checkRoleChange("SALES_REP", "SALES_REP", "VIEWER", true)).toBe("SELF_MODIFICATION");
  });

  it("allows legitimate lower-role assignment", () => {
    expect(checkRoleChange("SALES_MANAGER", "VIEWER", "SALES_REP")).toBeNull();
    expect(checkRoleChange("ADMIN", "VIEWER", "VIEWER")).toBeNull();
  });
});
