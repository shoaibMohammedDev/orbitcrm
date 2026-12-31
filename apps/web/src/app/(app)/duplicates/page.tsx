import { DuplicatesPage } from "@/features/duplicates/components/duplicates-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DuplicatesRoute() {
  const session = await requireActiveSession();

  return <DuplicatesPage canManage={can(session.activeWorkspace.role, "duplicates:manage")} />;
}
