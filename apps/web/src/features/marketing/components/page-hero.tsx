import type { ReactNode } from "react";

type PageHeroProps = {
  children?: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
};

export function PageHero({ children, description, eyebrow, title }: PageHeroProps) {
  return (
    <section className="border-b border-border bg-linear-to-b from-brand-soft via-background to-background">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            {description}
          </p>
          {children ? (
            <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
