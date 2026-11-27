import { DuplicatesPage } from "@/features/duplicates/components/duplicates-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DuplicatesRoute() {
  const session = await requireActiveSession();

  return <DuplicatesPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
