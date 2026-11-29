import { TasksPage } from "@/features/tasks/components/tasks-page";
import { firstParam, parsePage } from "@/lib/list-route-params";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TasksRoute({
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
    <TasksPage
      canManage={session.activeWorkspace.role !== "VIEWER"}
      initialPage={parsePage(params.page)}
      initialQ={firstParam(params.q)}
      initialSort={firstParam(params.sort)}
      initialStatus={firstParam(params.status)}
    />
  );
}
