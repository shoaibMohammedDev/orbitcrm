import { Check } from "lucide-react";
import Link from "next/link";

import { Alert, buttonVariants, Card } from "@orbitcrm/ui";

import { PageHero } from "@/features/marketing/components/page-hero";

const included = [
  "Workspace and membership model",
  "Roles and permissions",
  "Leads, companies, contacts, and deals",
  "Pipelines, stages, and record ownership",
  "Activities, tasks, and notifications",
  "Dashboards, reports, and audit history",
];

export default function PricingPage() {
  return (
    <>
      <PageHero
        description="OrbitCRM is preparing for its first customers. Plans, billing terms, and limits will be published before any paid onboarding begins."
        eyebrow="Pricing"
        title="Pricing is not published yet"
      >
        <Link className={buttonVariants()} href="/contact">
          Contact the team
        </Link>
        <Link className={buttonVariants({ variant: "secondary" })} href="/features">
          Review features
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="p-6 sm:p-8">
            <p className="text-xs font-semibold tracking-[0.2em] text-brand-700 uppercase">
              Current stage
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              No plan has been offered or sold
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              The frontend preview exists to validate the product structure and user flows.
              It does not include a checkout, billing integration, or subscription
              management. Nothing on this page is a quote or a commitment to future pricing.
            </p>
            <Alert className="mt-6" title="What will be published first" variant="neutral">
              Plan tiers, per-workspace limits, billing cadence, taxes, and cancellation terms
              will be documented before onboarding real customers. Pricing questions can be
              sent through the contact page once delivery is connected.
            </Alert>
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="text-base font-semibold text-slate-900">
              What every workspace is designed to include
            </h2>
            <ul className="mt-4 grid gap-2.5 text-sm text-slate-700">
              {included.map((item) => (
                <li className="flex items-start gap-2.5" key={item}>
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
              Inclusion in this list reflects the product blueprint, not a current
              entitlement.
            </p>
          </Card>
        </div>
      </section>
    </>
  );
}
