import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireActiveSession();

  return <AppShell session={session}>{children}</AppShell>;
}
