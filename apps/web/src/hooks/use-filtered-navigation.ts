"use client";

import type { WorkspaceRole } from "@orbitcrm/contracts";
import { useMemo } from "react";

import { filterNavigationByRole, type NavGroup } from "@/lib/navigation";

export function useFilteredNavigation(role: WorkspaceRole | null | undefined): NavGroup[] {
  return useMemo(() => filterNavigationByRole(role), [role]);
}
