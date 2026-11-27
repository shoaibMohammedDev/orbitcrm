import { MembersSettingsPage } from "@/features/workspace/components/members-settings-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MembersSettingsRoute() {
  const session = await requireActiveSession();

  return <MembersSettingsPage session={session} />;
}
