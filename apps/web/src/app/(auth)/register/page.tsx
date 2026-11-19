import Link from "next/link";

import { AuthDivider } from "@/features/auth/components/auth-divider";
import { AuthErrorNotice } from "@/features/auth/components/auth-error-notice";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { CredentialsForm } from "@/features/auth/components/credentials-form";
import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";

type RegisterPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;

  return (
    <>
      <AuthHeading
        description="Create your account and your first workspace with Google or email."
        title="Create your account"
      />
      <AuthErrorNotice code={params.error} />

      <div className="mt-6">
        <GoogleSignInButton />
      </div>

      <AuthDivider />

      <CredentialsForm mode="register" />

      <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          className="font-medium text-brand-700 underline-offset-4 hover:underline"
          href="/login"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
