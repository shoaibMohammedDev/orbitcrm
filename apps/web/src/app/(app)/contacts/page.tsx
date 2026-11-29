import { ContactsPage } from "@/features/contacts/components/contacts-page";
import { firstParam, parsePage } from "@/lib/list-route-params";
import { requireActiveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ContactsRoute({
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
    <ContactsPage
      canManage={session.activeWorkspace.role !== "VIEWER"}
      initialPage={parsePage(params.page)}
      initialQ={firstParam(params.q)}
      initialSort={firstParam(params.sort)}
    />
  );
}
