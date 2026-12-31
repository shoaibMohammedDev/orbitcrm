import { CustomFieldsSettingsPage } from "@/features/custom-fields/components/custom-fields-settings-page";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CustomFieldsRoute() {
  const session = await requireActiveSession();
  return (
    <CustomFieldsSettingsPage
      canManage={can(session.activeWorkspace.role, "custom_fields:manage")}
    />
  );
}
