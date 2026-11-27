import { scopedCreate, scopedWhere } from "./workspace-scope";

describe("workspace scoping helpers", () => {
  it("adds the trusted workspace id to a where clause", () => {
    expect(scopedWhere("workspace-1", { status: "PENDING" })).toEqual({
      status: "PENDING",
      workspaceId: "workspace-1",
    });
  });

  it("overrides a caller-supplied workspace id in a where clause", () => {
    expect(
      scopedWhere("workspace-1", { workspaceId: "attacker-workspace", status: "PENDING" }),
    ).toEqual({ status: "PENDING", workspaceId: "workspace-1" });
  });

  it("overrides a caller-supplied workspace id in create data", () => {
    expect(
      scopedCreate("workspace-1", { workspaceId: "attacker-workspace", name: "Lead" }),
    ).toEqual({ name: "Lead", workspaceId: "workspace-1" });
  });
});
