import type { ReactNode } from "react";

type PageHeroProps = {
  children?: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
};

export function PageHero({ children, description, eyebrow, title }: PageHeroProps) {
  return (
    <section className="border-b border-slate-200 bg-linear-to-b from-slate-50 to-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-700 uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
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
