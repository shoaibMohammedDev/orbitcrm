import { TasksPage } from "@/features/tasks/components/tasks-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TasksRoute() {
  const session = await requireActiveSession();
  return <TasksPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
