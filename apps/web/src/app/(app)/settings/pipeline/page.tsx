import { PipelineSettingsPage } from "@/features/pipeline/components/pipeline-settings-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PipelineSettingsRoute() {
  const session = await requireActiveSession();
  return <PipelineSettingsPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
