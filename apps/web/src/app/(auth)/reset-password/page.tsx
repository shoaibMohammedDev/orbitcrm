import Link from "next/link";

import { Alert, Button, FormField, Input } from "@orbitcrm/ui";

import { PreviewForm } from "@/components/shared/preview-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading
        description="Choose a new password for the account linked to this reset request."
        title="Set a new password"
      />
      <Alert className="mt-5" title="Reset token required" variant="warning">
        In the connected product this page will validate a single-use reset token from the email
        link. This preview does not accept or verify tokens.
      </Alert>

      <PreviewForm className="mt-6 space-y-4">
        <FormField htmlFor="reset-password" label="New password" required>
          <Input
            autoComplete="new-password"
            id="reset-password"
            name="password"
            placeholder="Create a new password"
            type="password"
          />
        </FormField>
        <FormField htmlFor="reset-confirm" label="Confirm new password" required>
          <Input
            autoComplete="new-password"
            id="reset-confirm"
            name="confirmPassword"
            placeholder="Repeat the new password"
            type="password"
          />
        </FormField>
        <Button
          className="w-full"
          disabled
          title="Password reset is not connected yet"
          type="submit"
        >
          Update password
        </Button>
      </PreviewForm>

      <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600">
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
