import Link from "next/link";

import { buttonVariants, EmptyState, PageHeader } from "@orbitcrm/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader
        description="The page you requested is unavailable."
        eyebrow="404"
        title="Not found"
      />
      <EmptyState
        action={
          <Link className={buttonVariants()} href="/dashboard">
            Back to dashboard
          </Link>
        }
        description="The record may have been removed, moved, or you may not have access to it."
        title="We couldn't find that page"
      />
    </>
  );
}
