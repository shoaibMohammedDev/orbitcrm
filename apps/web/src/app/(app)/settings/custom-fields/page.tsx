import { CustomFieldsSettingsPage } from "@/features/custom-fields/components/custom-fields-settings-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CustomFieldsRoute() {
  const session = await requireActiveSession();
  return <CustomFieldsSettingsPage canManage={session.activeWorkspace.role !== "VIEWER"} />;
}
