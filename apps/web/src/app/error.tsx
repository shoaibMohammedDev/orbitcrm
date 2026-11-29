"use client";

import Link from "next/link";

import { Button, buttonVariants, ErrorState } from "@orbitcrm/ui";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mt-6">
      <ErrorState
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={reset}>Try again</Button>
            <Link className={buttonVariants({ variant: "secondary" })} href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        }
        description="The page could not be loaded. Try again, or head back to your dashboard."
        title="Something went wrong"
      />
    </div>
  );
}
