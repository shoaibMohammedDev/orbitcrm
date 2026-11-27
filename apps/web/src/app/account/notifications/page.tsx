import Link from "next/link";

import { Alert, Card, CardContent, PageHeader } from "@orbitcrm/ui";

export default function AccountNotificationsRoute() {
  return (
    <>
      <PageHeader
        description="Control how you are notified about workspace activity."
        eyebrow="Account"
        title="Notifications"
      />
      <Card className="mt-6 max-w-xl">
        <CardContent className="p-5">
          <Alert variant="info">
            Email notification preferences are managed in{" "}
            <Link className="font-medium underline" href="/account/preferences">
              Preferences
            </Link>
            . In-app notifications are available from the Operations navigation.
          </Alert>
        </CardContent>
      </Card>
    </>
  );
}
