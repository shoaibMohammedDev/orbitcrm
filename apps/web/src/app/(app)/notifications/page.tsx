import { hasWorkspacePermission } from "@orbitcrm/contracts";

import { NotificationsPage } from "@/features/notifications/components/notifications-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NotificationsRoute() {
  const session = await requireActiveSession();
  const role = session.activeWorkspace?.role;
  const canManage = role ? hasWorkspacePermission(role, "notifications:manage") : false;

  return <NotificationsPage canManage={canManage} />;
}
