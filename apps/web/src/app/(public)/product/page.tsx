import { Check } from "lucide-react";
import Link from "next/link";

import { buttonVariants, Card } from "@orbitcrm/ui";

import { CtaSection } from "@/features/marketing/components/cta-section";
import { PageHero } from "@/features/marketing/components/page-hero";

const pillars = [
  {
    title: "Sell with context",
    description:
      "Leads, companies, contacts, and deals sit together, so the next conversation starts from the history instead of a cold start.",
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
  "Growing organisations that need roles and permissions",
];

const capabilities = [
  "A pipeline with clear stages and ownership",
  "Company and contact records with linked deals",
  "Activities and tasks attached to customers",
  "Workspace roles that separate access",
  "Dashboards for pipeline and team activity",
  "Import and duplicate-management workflows",
];

export default function ProductPage() {
  return (
    <>
      <PageHero
        description="OrbitCRM is a shared customer workspace: a place to keep records accurate, move deals deliberately, and see what the team is working on."
        eyebrow="Product"
        title="A CRM shaped around how customer work actually happens"
      >
        <Link className={buttonVariants()} href="/features">
          Browse features
        </Link>
        <Link className={buttonVariants({ variant: "secondary" })} href="/contact">
          Contact the team
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {pillars.map((pillar) => (
            <Card className="h-full p-6" key={pillar.title}>
              <h2 className="text-base font-semibold text-slate-900">{pillar.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{pillar.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-brand-700 uppercase">
              Who it serves
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Built for teams that have outgrown informal systems
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
              When customer knowledge is spread across inboxes, spreadsheets, and chat, the
              team spends more time reconstructing context than acting on it. OrbitCRM gives
              that context a durable home.
            </p>
            <ul className="mt-6 space-y-3">
              {audience.map((item) => (
                <li className="flex items-start gap-2.5 text-sm leading-6 text-slate-700" key={item}>
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900">
              What the workspace is designed to include
            </h2>
            <ul className="mt-4 grid gap-2.5 text-sm text-slate-700">
              {capabilities.map((item) => (
                <li className="flex items-start gap-2.5" key={item}>
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
              The application is being delivered in implementation stages. This page
              describes intended product scope, not a claim that every capability is already
              available.
            </p>
          </Card>
        </div>
      </section>

      <div className="py-16 sm:py-20">
        <CtaSection
          description="The feature catalogue breaks down the platform, CRM core, operations, reporting, and production-readiness work."
          primaryHref="/features"
          primaryLabel="View the catalogue"
          secondaryHref="/pricing"
          secondaryLabel="Check pricing status"
          title="See how the pieces fit together"
        />
      </div>
    </>
  );
}
