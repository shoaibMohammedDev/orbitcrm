import { redirect } from "next/navigation";

// Notification preferences live in the account preferences form; keep the old URL working.
export default function AccountNotificationsRoute() {
  redirect("/account/preferences");
}
