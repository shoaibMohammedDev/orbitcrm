import { Alert } from "@orbitcrm/ui";

import { PageHero } from "./page-hero";

type LegalSection = {
  body: string[];
  title: string;
};

type LegalPageProps = {
  description: string;
  effectiveDate?: string;
  eyebrow: string;
  sections: LegalSection[];
  title: string;
};

export function LegalPage({
  description,
  effectiveDate,
  eyebrow,
  sections,
  title,
}: LegalPageProps) {
  return (
    <>
      <PageHero description={description} eyebrow={eyebrow} title={title} />
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        {effectiveDate ? null : (
          <Alert title="Draft placeholder" variant="warning">
            This document is an outline, not a published legal agreement. It grants no rights and
            creates no obligations. A reviewed version will replace it before the product is offered
            to customers.
          </Alert>
        )}
        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p className="mt-2 text-sm leading-7 text-muted-foreground" key={paragraph}>
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
        <p className="mt-10 border-t border-border pt-6 text-xs leading-5 text-subtle-foreground">
          {effectiveDate
            ? `Effective date: ${effectiveDate}`
            : "Last reviewed: not yet. This placeholder has no effective date."}
        </p>
      </section>
    </>
  );
}
