import { Card } from "@orbitcrm/ui";

import { marketingFeatures } from "../content";

export function FeatureGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {marketingFeatures.map((feature) => (
        <li key={feature.title}>
          <Card className="h-full p-6 transition-colors hover:border-primary/30 hover:shadow-card-hover">
            <span className="flex size-10 items-center justify-center rounded-lg bg-brand-soft text-primary">
              {feature.icon}
            </span>
            <h3 className="mt-4 text-base font-semibold text-foreground">{feature.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
