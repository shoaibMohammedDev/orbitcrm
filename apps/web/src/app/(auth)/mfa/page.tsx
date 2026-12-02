import Link from "next/link";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { MfaForm } from "@/features/auth/components/mfa-form";

type MfaPageProps = {
  searchParams: Promise<{ challenge?: string | string[] }>;
};

export default async function MfaPage({ searchParams }: MfaPageProps) {
  const params = await searchParams;
  const challenge = Array.isArray(params.challenge) ? params.challenge[0] : params.challenge;

  return (
    <>
      <AuthHeading
        description="Enter a code from your authenticator app, or a recovery code, to finish signing in."
        title="Two-factor verification"
      />

      <MfaForm challenge={challenge} />

      <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/login">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
