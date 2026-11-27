import { ActivitiesPage } from "@/features/activities/components/activities-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ActivitiesRoute() {
  const session = await requireActiveSession();
  return <ActivitiesPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
