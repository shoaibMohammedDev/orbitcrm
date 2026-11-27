import { ContactsPage } from "@/features/contacts/components/contacts-page";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ContactsRoute({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const session = await requireActiveSession();
  const params = await searchParams;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;

  return <ContactsPage canManage={session.activeWorkspace.role !== "VIEWER"} q={q ?? ""} />;
}
