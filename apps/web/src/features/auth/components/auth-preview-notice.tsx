import { Alert } from "@orbitcrm/ui";

export function AuthPreviewNotice() {
  return (
    <Alert className="mt-5" title="Password reset preview" variant="info">
      Password reset is not connected yet. You can still sign in with Google or your email
      and password.
    </Alert>
  );
}
