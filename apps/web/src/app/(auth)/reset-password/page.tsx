import Link from "next/link";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  return (
    <>
      <AuthHeading
        description="Choose a new password for the account linked to this reset request."
        title="Set a new password"
      />

      <ResetPasswordForm token={token} />

      <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/login">
          Return to sign in
        </Link>
      </p>
    </>
  );
}
