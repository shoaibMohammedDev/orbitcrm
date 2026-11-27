import { PipelinePage } from "@/features/pipeline/components/pipeline-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PipelineRoute() {
  const session = await requireActiveSession();

  return <PipelinePage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
