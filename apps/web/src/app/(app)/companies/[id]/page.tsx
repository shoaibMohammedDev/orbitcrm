import { CompanyDetail } from "@/features/companies/components/company-detail";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CompanyRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireActiveSession();

  return (
    <CompanyDetail canManage={can(session.activeWorkspace.role, "companies:update")} id={id} />
  );
}
