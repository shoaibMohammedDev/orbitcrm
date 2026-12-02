import type { Metadata } from "next";
import { Check } from "lucide-react";
import Link from "next/link";

import { buttonVariants, Card } from "@orbitcrm/ui";

import { CtaSection } from "@/features/marketing/components/cta-section";
import { FeatureGrid } from "@/features/marketing/components/feature-grid";
import { MarketingShell } from "@/features/marketing/components/marketing-shell";
import { marketingPrinciples, marketingSteps } from "@/features/marketing/content";

export const metadata: Metadata = {
  title: "CRM for software teams",
  description:
    "Keep leads, companies, contacts, deals, and daily work connected in one workspace built for software teams.",
  alternates: { canonical: "/" },
};

const heroHighlights = [
  "Shared customer context",
  "Roles that scale with the team",
  "Reporting built into the workflow",
];

export default function HomePage() {
  return (
    <MarketingShell>
      <section className="relative overflow-hidden border-b border-border bg-linear-to-b from-brand-soft via-background to-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-brand-soft opacity-70 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <p className="inline-flex items-center rounded-full border border-primary/20 bg-surface px-3 py-1 text-xs font-medium text-primary">
            A CRM workspace for software teams
          </p>
          <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl lg:text-6xl">
            One workspace for every customer relationship.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
            OrbitCRM brings leads, companies, contacts, deals, and daily work into a single focused
            system — built for teams that need clarity, not another spreadsheet.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className={buttonVariants({ size: "lg" })} href="/register">
              Get started
            </Link>
            <Link className={buttonVariants({ size: "lg", variant: "secondary" })} href="/features">
              Explore features
            </Link>
          </div>
          <ul className="mt-10 grid gap-3 text-sm text-foreground sm:grid-cols-3">
            {heroHighlights.map((highlight) => (
              <li className="flex items-center gap-2" key={highlight}>
                <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            The workspace
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Everything the team needs to keep customer work in one place
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            Records, pipeline, and daily activity are connected by default, so handoffs keep their
            context and nothing important lives only in someone&apos;s memory.
          </p>
        </div>
        <div className="mt-10">
          <FeatureGrid />
        </div>
      </section>

      <section className="border-y border-border bg-surface-muted">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              How it works
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              From empty workspace to a working rhythm
            </h2>
          </div>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {marketingSteps.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full p-6">
                  <span className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            Principles
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Designed for everyday operating, not demo day
          </h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {marketingPrinciples.map((principle) => (
            <Card className="h-full p-6" key={principle.title}>
              <h3 className="text-base font-semibold text-foreground">{principle.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {principle.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <div className="pb-20">
        <CtaSection
          description="Create your account and a workspace in a few steps. Your first workspace is ready with the core CRM modules."
          primaryHref="/register"
          primaryLabel="Get started"
          secondaryHref="/contact"
          secondaryLabel="Talk to the team"
          title="Start with one workspace"
        />
      </div>
    </MarketingShell>
  );
}
