import { DealDetail } from "@/features/crm/components/deal-detail";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DealRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireActiveSession();

  return <DealDetail canManage={session.activeWorkspace.role !== "VIEWER"} id={id} />;
}
