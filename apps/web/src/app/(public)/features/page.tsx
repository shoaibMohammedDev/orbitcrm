import Link from "next/link";

import { Alert, buttonVariants } from "@orbitcrm/ui";

import { CtaSection } from "@/features/marketing/components/cta-section";
import { PageHero } from "@/features/marketing/components/page-hero";
import { FeatureCatalog } from "@/features/marketing/components/feature-catalog";

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        description="A breakdown of the platform, CRM records, daily operations, reporting, and the engineering work required to run OrbitCRM reliably."
        eyebrow="Features"
        title="The product scope, without the marketing gloss"
      >
        <Link className={buttonVariants()} href="/product">
          Read the product overview
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Alert className="mb-8" title="Implementation status" variant="info">
          This catalogue describes the intended product. Capabilities are added in staged
          increments; the current build includes this marketing site, the authentication
          layouts, and a dashboard preview with sample data.
        </Alert>
        <FeatureCatalog />
      </section>

      <div className="pb-20">
        <CtaSection
          description="Pricing and onboarding are not open yet. The dashboard preview shows the intended information architecture with clearly labelled sample records."
          primaryHref="/dashboard"
          primaryLabel="Open dashboard preview"
          secondaryHref="/pricing"
          secondaryLabel="Pricing status"
          title="Explore what exists today"
        />
      </div>
    </>
  );
}
