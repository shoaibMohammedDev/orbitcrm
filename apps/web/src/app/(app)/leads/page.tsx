import { LeadsPage } from "@/features/leads/components/leads-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LeadsRoute({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const session = await requireActiveSession();
  const params = await searchParams;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;

  /*
   * canManage is a coarse UI proxy for hiding management controls; it does not
   * mirror the server's ROLE_PERMISSIONS, which remain authoritative on every
   * mutation. Other route wrappers pass the same role-based proxy.
   */
  return <LeadsPage canManage={session.activeWorkspace.role !== "VIEWER"} q={q ?? ""} />;
}
