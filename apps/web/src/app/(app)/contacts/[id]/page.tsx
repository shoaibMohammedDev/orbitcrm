import { ContactDetail } from "@/features/crm/components/contact-detail";
import { can } from "@/lib/permissions";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ContactRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireActiveSession();

  return (
    <ContactDetail canManage={can(session.activeWorkspace.role, "activities:create")} id={id} />
  );
}
