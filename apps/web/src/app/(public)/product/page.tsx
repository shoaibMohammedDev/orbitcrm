import type { Metadata } from "next";
import { Check } from "lucide-react";
import Link from "next/link";

import { buttonVariants, Card } from "@orbitcrm/ui";

import { CtaSection } from "@/features/marketing/components/cta-section";
import { PageHero } from "@/features/marketing/components/page-hero";
import {
  availableCapabilities,
  inProgressCapabilities,
  product,
} from "@/features/marketing/offers";

export const metadata: Metadata = {
  title: "Product",
  description:
    "A shared customer workspace with leads, companies, contacts, deals, pipeline, tasks, activities and reporting.",
  alternates: { canonical: "/product" },
};

const pillars = [
  {
    title: "Sell with context",
    description:
      "Leads, companies, contacts, and deals sit together, so the next conversation starts from shared history.",
  },
  {
    title: "Operate with clarity",
    description:
      "Tasks and activities stay attached to their records, giving each person a dependable queue and each manager a shared view.",
  },
  {
    title: "Improve with evidence",
    description:
      "Dashboards and reports turn day-to-day activity into trends, so process changes are based on what actually happened.",
  },
];

const audience = [
  "Software teams moving beyond founder-led sales",
  "Sales and customer success groups that share accounts",
  "Operations leads who need one reliable customer record",
  "Teams that need workspace roles and permissions",
];

export default function ProductPage() {
  return (
    <>
      <PageHero
        description={product.description}
        eyebrow="Product"
        title="A CRM shaped around how customer work actually happens"
      >
        <Link className={buttonVariants()} href="/register">
          Get started
        </Link>
        <Link className={buttonVariants({ variant: "secondary" })} href="/features">
          Browse features
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {pillars.map((pillar) => (
            <Card className="h-full p-6" key={pillar.title}>
              <h2 className="text-base font-semibold text-foreground">{pillar.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{pillar.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-surface-muted">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              Who it serves
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Built for teams that have outgrown informal systems
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              OrbitCRM is built for {product.audience}. When customer knowledge is spread across
              inboxes, spreadsheets, and chat, the team spends more time reconstructing context than
              acting on it.
            </p>
            <ul className="mt-6 space-y-3">
              {audience.map((item) => (
                <li
                  className="flex items-start gap-2.5 text-sm leading-6 text-foreground"
                  key={item}
                >
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Card className="p-6">
            <h2 className="text-base font-semibold text-foreground">Available in a workspace</h2>
            <ul className="mt-4 grid gap-2.5 text-sm text-foreground">
              {availableCapabilities.map((item) => (
                <li className="flex items-start gap-2.5" key={item}>
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
              Still in progress: {inProgressCapabilities.join(", ").toLowerCase()}.
            </p>
          </Card>
        </div>
      </section>

      <div className="py-16 sm:py-20">
        <CtaSection
          description="See the full capability breakdown or request pricing information."
          primaryHref="/features"
          primaryLabel="View all features"
          secondaryHref="/pricing"
          secondaryLabel="Pricing information"
          title="See how the pieces fit together"
        />
      </div>
    </>
  );
}
