import { TeamsSettingsPage } from "@/features/teams/components/teams-settings-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TeamsRoute() {
  const session = await requireActiveSession();
  return <TeamsSettingsPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
