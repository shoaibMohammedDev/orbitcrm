import Link from "next/link";

import { Button, FormField, Input } from "@orbitcrm/ui";

import { PreviewForm } from "@/components/shared/preview-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { AuthPreviewNotice } from "@/features/auth/components/auth-preview-notice";

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        description="Enter the email address associated with your account to request a reset link."
        title="Forgot your password?"
      />
      <AuthPreviewNotice />

      <PreviewForm className="mt-6 space-y-4">
        <FormField htmlFor="forgot-email" label="Email" required>
          <Input
            autoComplete="email"
            id="forgot-email"
            name="email"
            placeholder="you@company.com"
            type="email"
          />
        </FormField>
        <Button
          className="w-full"
          disabled
          title="Password reset is not connected yet"
          type="submit"
        >
          Send reset link
        </Button>
      </PreviewForm>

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
