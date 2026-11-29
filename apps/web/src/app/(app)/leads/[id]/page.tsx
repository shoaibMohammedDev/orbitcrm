import { LeadDetail } from "@/features/crm/components/lead-detail";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LeadRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireActiveSession();

  return <LeadDetail canManage={session.activeWorkspace.role !== "VIEWER"} id={id} />;
}
