import type { WorkspaceRole } from "@orbitcrm/contracts";
import { describe, expect, it } from "vitest";

import { filterNavigationByRole } from "./navigation";

function visibleHrefs(role: WorkspaceRole): string[] {
  return filterNavigationByRole(role).flatMap((group) => group.items.map((item) => item.href));
}

describe("filterNavigationByRole", () => {
  it("hides Settings > Teams from VIEWER but shows it to ADMIN", () => {
    expect(visibleHrefs("VIEWER")).not.toContain("/settings/teams");
    expect(visibleHrefs("ADMIN")).toContain("/settings/teams");
  });
});
