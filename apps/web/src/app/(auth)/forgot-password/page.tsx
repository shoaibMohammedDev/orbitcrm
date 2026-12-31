import Link from "next/link";

// Import components for the forgot password page
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";

// Define the default export for the forgot password page
export default function ForgotPasswordPage() {
  return (
    <>
      {/* Display the heading for the forgot password page */}
      <AuthHeading
        description="Enter the email address associated with your account to request a reset link."
        title="Forgot your password?"
      />

      {/* Display the forgot password form */}
      <ForgotPasswordForm />

      {/* Display a reminder to return to the sign in page */}
      <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/login">
          Return to sign in
        </Link>
      </p>
    </>
  );
}
