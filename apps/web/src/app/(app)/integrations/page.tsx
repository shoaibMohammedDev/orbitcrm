import { IntegrationsPage } from "@/features/integrations/components/integrations-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function IntegrationsRoute() {
  const session = await requireActiveSession();
  return <IntegrationsPage canManage={can(session.activeWorkspace.role, "integrations:manage")} />;
}
