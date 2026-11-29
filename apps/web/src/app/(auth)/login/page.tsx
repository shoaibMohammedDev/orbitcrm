import Link from "next/link";

import { AuthDivider } from "@/features/auth/components/auth-divider";
import { AuthErrorNotice } from "@/features/auth/components/auth-error-notice";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { CredentialsForm } from "@/features/auth/components/credentials-form";
import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";

type LoginPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <>
      <AuthHeading
        description="Sign in with Google or your email and password to reach your workspace."
        title="Sign in to OrbitCRM"
      />
      <AuthErrorNotice code={params.error} />

      <div className="mt-6">
        <GoogleSignInButton />
      </div>

      <AuthDivider />

      <CredentialsForm mode="login" />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link
          className="font-medium text-brand-700 underline-offset-4 hover:underline"
          href="/forgot-password"
        >
          Forgot your password?
        </Link>
        <Link
          className="font-medium text-brand-700 underline-offset-4 hover:underline"
          href="/verify-email"
        >
          Verify your email
        </Link>
      </div>

      <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        Portfolio demo: <span className="font-medium">demo@orbitcrm.local</span> /{" "}
        <span className="font-medium">Demo1234!</span> — pre-populated sample workspace.
      </p>

      <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600">
        New to OrbitCRM?{" "}
        <Link
          className="font-medium text-brand-700 underline-offset-4 hover:underline"
          href="/register"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
