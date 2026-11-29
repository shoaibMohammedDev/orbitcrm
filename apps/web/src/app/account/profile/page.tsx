import { PrivacySettings } from "@/features/account/components/privacy-settings";
import { ProfileForm } from "@/features/account/components/profile-form";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireSession();

  return (
    <>
      <ProfileForm user={session.user} />
      <PrivacySettings />
    </>
  );
}
