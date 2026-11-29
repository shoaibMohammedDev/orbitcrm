import { CompaniesPage } from "@/features/companies/components/companies-page";
import { firstParam, parsePage } from "@/lib/list-route-params";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CompaniesRoute({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    sort?: string | string[];
  }>;
}) {
  const session = await requireActiveSession();
  const params = await searchParams;

  return (
    <CompaniesPage
      canManage={session.activeWorkspace.role !== "VIEWER"}
      initialPage={parsePage(params.page)}
      initialQ={firstParam(params.q)}
      initialSort={firstParam(params.sort)}
    />
  );
}
