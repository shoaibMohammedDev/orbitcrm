import { DealsPage } from "@/features/deals/components/deals-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DealsRoute({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const session = await requireActiveSession();
  const params = await searchParams;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;

  return <DealsPage canManage={session.activeWorkspace.role !== "VIEWER"} q={q ?? ""} />;
}
