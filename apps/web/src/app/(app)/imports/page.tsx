import { ImportsPage } from "@/features/imports/components/imports-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ImportsRoute() {
  const session = await requireActiveSession();
  return <ImportsPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
