import { PipelinePage } from "@/features/pipeline/components/pipeline-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PipelineRoute() {
  const session = await requireActiveSession();
  const role = session.activeWorkspace.role;

  return (
    <PipelinePage canDrag={can(role, "deals:update")} canManage={can(role, "pipelines:manage")} />
  );
}
