import { describe, expect, it } from "vitest";

import { can } from "./permissions";

describe("can", () => {
  it("fails closed when no role is selected", () => {
    expect(can(undefined, "deals:update")).toBe(false);
    expect(can(null, "workspace:read")).toBe(false);
  });

  it("allows admins to manage members and viewers only to read", () => {
    expect(can("ADMIN", "members:manage")).toBe(true);
    expect(can("VIEWER", "members:manage")).toBe(false);
    expect(can("VIEWER", "deals:read")).toBe(true);
    expect(can("VIEWER", "deals:update")).toBe(false);
  });

  it("allows sales reps to move deals but not manage pipelines", () => {
    expect(can("SALES_REP", "deals:update")).toBe(true);
    expect(can("SALES_REP", "pipelines:manage")).toBe(false);
    expect(can("SALES_MANAGER", "pipelines:manage")).toBe(true);
  });
});
