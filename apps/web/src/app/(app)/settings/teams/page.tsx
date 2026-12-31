import { TeamsSettingsPage } from "@/features/teams/components/teams-settings-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TeamsRoute() {
  const session = await requireActiveSession();
  return <TeamsSettingsPage canManage={can(session.activeWorkspace.role, "teams:manage")} />;
}
