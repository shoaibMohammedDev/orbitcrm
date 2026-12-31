import { ImportsPage } from "@/features/imports/components/imports-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ImportsRoute() {
  const session = await requireActiveSession();
  return <ImportsPage canManage={can(session.activeWorkspace.role, "imports:manage")} />;
}
