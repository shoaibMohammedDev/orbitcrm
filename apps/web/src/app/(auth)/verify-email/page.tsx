import { Inbox } from "lucide-react";
import Link from "next/link";

import { Alert, Button } from "@orbitcrm/ui";

import { AuthHeading } from "@/features/auth/components/auth-heading";

export default function VerifyEmailPage() {
  return (
    <>
      <span className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Inbox aria-hidden="true" className="size-5" />
      </span>
      <div className="mt-4">
        <AuthHeading
          description="Email verification confirms that the address belongs to the person creating the account."
          title="Check your email"
        />
      </div>
      <Alert className="mt-5" title="Preview only" variant="info">
        Verification emails are not sent in this build. Once connected, the link in the email will
        confirm the account and allow you to continue.
      </Alert>

      <div className="mt-6 space-y-3">
        <Button
          className="w-full"
          disabled
          title="Email delivery is not connected yet"
          type="button"
        >
          Resend verification email
        </Button>
        <p className="text-center text-sm text-slate-600">
          Already verified?{" "}
          <Link
            className="font-medium text-brand-700 underline-offset-4 hover:underline"
            href="/login"
          >
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
