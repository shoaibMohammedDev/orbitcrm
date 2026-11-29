import Link from "next/link";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        description="Enter the email address associated with your account to request a reset link."
        title="Forgot your password?"
      />

      <ForgotPasswordForm />

      <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600">
        Remembered it?{" "}
        <Link
          className="font-medium text-brand-700 underline-offset-4 hover:underline"
          href="/login"
        >
          Return to sign in
        </Link>
      </p>
    </>
  );
}
