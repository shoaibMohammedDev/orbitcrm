import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@orbitcrm/ui";

import { CtaSection } from "@/features/marketing/components/cta-section";
import { FeatureCatalog } from "@/features/marketing/components/feature-catalog";
import { PageHero } from "@/features/marketing/components/page-hero";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore OrbitCRM's platform, CRM, operations, reporting and governance capabilities.",
  alternates: { canonical: "/features" },
};

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        description="The platform, CRM records, daily operations, reporting, and governance capabilities available in an OrbitCRM workspace."
        eyebrow="Features"
        title="What you can do with OrbitCRM"
      >
        <Link className={buttonVariants()} href="/register">
          Get started
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <FeatureCatalog />
      </section>

      <div className="pb-20">
        <CtaSection
          description="Every new account includes a personal workspace with the core CRM modules ready to use."
          primaryHref="/register"
          primaryLabel="Create your account"
          secondaryHref="/pricing"
          secondaryLabel="Pricing information"
          title="Put the workspace to work"
        />
      </div>
    </>
  );
}
