import { Alert } from "@orbitcrm/ui";
import { isAuthErrorCode, type AuthErrorCode } from "@orbitcrm/contracts";

const messages: Record<AuthErrorCode, string> = {
  account_link_required:
    "An OrbitCRM account already exists for this email. Sign in to that account and link Google from your account settings.",
  account_locked: "Too many failed sign-in attempts. Try again in 15 minutes.",
  email_already_registered:
    "An account already exists for this email. Sign in instead, or use Google if that is how you created it.",
  email_delivery_failed: "We could not send the email. Please try again shortly.",
  email_not_configured: "Email delivery is not configured for this environment yet.",
  email_not_verified:
    "Verify your email address before signing in. You can request a new link below.",
  google_not_configured:
    "Google sign-in is not configured on this environment yet. Add the Google OAuth settings to the API environment.",
  invalid_credentials: "The email or password is incorrect. Please try again.",
  invalid_google_identity:
    "Google did not return a verified identity. Try again with a Google account that has a verified email address.",
  invalid_oauth_state:
    "The sign-in request expired or could not be verified. Start the Google sign-in flow again.",
  invalid_registration:
    "Check your details and try again. Passwords must be at least 8 characters.",
  invalid_reset_token: "This password reset link is invalid or has expired. Request a new one.",
  invalid_verification_token:
    "This verification link is invalid or has expired. Request a new one.",
  link_conflict: "That Google account is already linked to a different OrbitCRM user.",
  link_email_mismatch:
    "The Google account email must match the email on the signed-in OrbitCRM account.",
  link_requires_sign_in: "Sign in to OrbitCRM before linking a Google account.",
  mfa_invalid_code: "That authenticator or recovery code is invalid. Try again.",
  mfa_required: "Two-factor verification is required. Sign in again to continue.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
  password_auth_failed: "Sign-in is temporarily unavailable. Please try again shortly.",
  session_expired: "Your session has expired. Sign in again to continue.",
  step_up_required: "Confirm your password before changing this security setting.",
  workspace_forbidden: "Your account does not have access to that workspace.",
  workspace_not_found: "That workspace could not be found.",
};

type AuthErrorNoticeProps = {
  code: string | string[] | undefined;
  title?: string;
};

export function AuthErrorNotice({ code, title = "Could not sign you in" }: AuthErrorNoticeProps) {
  const candidate = Array.isArray(code) ? code[0] : code;

  if (!isAuthErrorCode(candidate)) {
    return null;
  }

  return (
    <Alert className="mt-5" role="alert" title={title} variant="danger">
      {messages[candidate]}
    </Alert>
  );
}
