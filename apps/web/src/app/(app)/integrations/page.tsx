import { IntegrationsPage } from "@/features/integrations/components/integrations-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function IntegrationsRoute() {
  const session = await requireActiveSession();
  return <IntegrationsPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
