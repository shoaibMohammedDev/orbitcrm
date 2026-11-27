import { WorkspaceSettingsPage } from "@/features/workspace/components/workspace-settings-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsRoute() {
  const session = await requireActiveSession();

  return <WorkspaceSettingsPage session={session} />;
}
