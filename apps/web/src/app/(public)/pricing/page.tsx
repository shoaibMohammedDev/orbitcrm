import type { Metadata } from "next";
import { Check } from "lucide-react";

import { Alert, Card } from "@orbitcrm/ui";

import { ContactForm } from "@/features/marketing/components/contact-form";
import { PageHero } from "@/features/marketing/components/page-hero";
import { pricing } from "@/features/marketing/offers";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "OrbitCRM pricing is not published yet. Request information about plans for your team.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <>
      <PageHero
        description="Pricing is not published yet. Tell us about your team and we will follow up with details when plans are available."
        eyebrow="Pricing"
        title="Contact us for pricing"
      />

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6 sm:p-8">
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              Current stage
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              No plan has been offered or sold
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{pricing.statement}</p>

            <Alert className="mt-6" title="What affects pricing" variant="neutral">
              <ul className="space-y-1.5">
                {pricing.factors.map((factor) => (
                  <li className="flex items-start gap-2" key={factor}>
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {factor}
                  </li>
                ))}
              </ul>
            </Alert>
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-foreground">Request pricing information</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your message is delivered to the OrbitCRM team. We only use it to answer your enquiry.
            </p>
            <div className="mt-6">
              <ContactForm buttonLabel="Request pricing" topic="pricing" />
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
