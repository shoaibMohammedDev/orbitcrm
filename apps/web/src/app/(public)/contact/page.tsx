import type { Metadata } from "next";
import Link from "next/link";

import { Alert, Card } from "@orbitcrm/ui";

import { ContactForm } from "@/features/marketing/components/contact-form";
import { PageHero } from "@/features/marketing/components/page-hero";

export const metadata: Metadata = {
  title: "Contact",
  description: "Ask the OrbitCRM team about the product, pricing, or a pilot for your team.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        description="Ask about the product, pricing, or a pilot for your team. Your message is delivered to the OrbitCRM team."
        eyebrow="Contact"
        title="Talk to the OrbitCRM team"
      />

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              What happens with your message
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              The form sends your enquiry to the OrbitCRM team using the configured email delivery
              service. We use the details only to respond to your question — no CRM record is
              created and no marketing list is joined.
            </p>

            <Alert className="mt-6" title="Please do not include sensitive data" variant="warning">
              Do not send customer records, credentials, or other sensitive information through this
              form.
            </Alert>

            <div className="mt-8 rounded-xl border border-border bg-surface-muted p-5">
              <h3 className="text-sm font-semibold text-foreground">Useful details to prepare</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
                <li>Your team size and the customer data you manage today.</li>
                <li>The workflow that currently causes the most friction.</li>
                <li>Whether you are exploring a pilot or replacing an existing CRM.</li>
              </ul>
            </div>

            <p className="mt-6 text-sm text-muted-foreground">
              Review{" "}
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/features"
              >
                the feature catalogue
              </Link>{" "}
              for the current product scope.
            </p>
          </div>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-foreground">Send a message</h2>
            <p className="mt-1 text-sm text-muted-foreground">Fields marked * are required.</p>
            <div className="mt-6">
              <ContactForm topic="contact" />
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
