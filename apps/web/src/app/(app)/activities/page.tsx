import { ActivitiesPage } from "@/features/activities/components/activities-page"; import { firstParam, parsePage } from "@/lib/list-route-params"; import { can } from "@/lib/permissions"; import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export default async function ActivitiesRoute({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    sort?: string | string[];
    status?: string | string[];
  }>;
}) {
  const session = await requireActiveSession();
  const params = await searchParams;
  return (
    <ActivitiesPage
      canManage={can(session.activeWorkspace.role, "activities:update")}
      initialPage={parsePage(params.page)}
      initialQ={firstParam(params.q)}
      initialSort={firstParam(params.sort)}
      initialStatus={firstParam(params.status)}
    />
  );
}
