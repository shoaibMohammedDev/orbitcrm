import { Card } from "@orbitcrm/ui";

import { marketingFeatures } from "../content";

export function FeatureGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {marketingFeatures.map((feature) => (
        <li key={feature.title}>
          <Card className="h-full p-6 transition-colors hover:border-brand-200">
            <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              {feature.icon}
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">{feature.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{feature.description}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
