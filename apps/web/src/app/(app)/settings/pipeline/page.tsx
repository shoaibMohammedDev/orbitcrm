import { PipelineSettingsPage } from "@/features/pipeline/components/pipeline-settings-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PipelineSettingsRoute() {
  const session = await requireActiveSession();
  return <PipelineSettingsPage canManage={can(session.activeWorkspace.role, "pipelines:manage")} />;
}
