import { CheckCircle2, Inbox, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { Alert } from "@orbitcrm/ui";

import { AuthErrorNotice } from "@/features/auth/components/auth-error-notice";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { ResendVerificationForm } from "@/features/auth/components/resend-verification-form";
import { VerifyEmailForm } from "@/features/auth/components/verify-email-form";

type VerifyEmailPageProps = {
  searchParams: Promise<{
    token?: string | string[];
    email?: string | string[];
    error?: string | string[];
    verified?: string | string[];
  }>;
};

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const params = await searchParams;
  const email = Array.isArray(params.email) ? params.email[0] : params.email;
  const verified = Array.isArray(params.verified) ? params.verified[0] : params.verified;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  if (token) {
    return (
      <>
        <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-primary">
          <ShieldCheck aria-hidden="true" className="size-5" />
        </span>
        <div className="mt-4">
          <AuthHeading
            description="Confirm that this address belongs to you to finish setting up your account."
            title="Verify your email"
          />
        </div>

        <div className="mt-5">
          <VerifyEmailForm token={token} />
        </div>

        <div className="mt-6">
          <ResendVerificationForm initialEmail={email ?? ""} />
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/login"
          >
            Sign in
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-primary">
        {verified === "1" ? (
          <CheckCircle2 aria-hidden="true" className="size-5" />
        ) : (
          <Inbox aria-hidden="true" className="size-5" />
        )}
      </span>
      <div className="mt-4">
        <AuthHeading
          description="Email verification confirms that the address belongs to the person creating the account."
          title={verified === "1" ? "Email verified" : "Check your email"}
        />
      </div>

      <AuthErrorNotice code={params.error} title="Could not verify your email" />

      {verified === "1" ? (
        <Alert className="mt-5" title="All set" variant="success">
          Your email address is verified. You can continue to your workspace.
        </Alert>
      ) : (
        <Alert className="mt-5" title="Verify your address" variant="info">
          Open the verification link we sent you. Need a new one? Enter your account email below.
        </Alert>
      )}

      <div className="mt-6">
        <ResendVerificationForm initialEmail={email ?? ""} />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link
          className="font-medium text-primary underline-offset-4 hover:underline"
          href={verified === "1" ? "/dashboard" : "/login"}
        >
          {verified === "1" ? "Go to your workspace" : "Sign in"}
        </Link>
      </p>
    </>
  );
}
