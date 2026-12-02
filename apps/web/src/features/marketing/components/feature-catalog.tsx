import { Check } from "lucide-react";

import { Badge, Card } from "@orbitcrm/ui";

import { featureCatalog } from "../content";

export function FeatureCatalog() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {featureCatalog.map((category, index) => (
        <Card
          className={index === featureCatalog.length - 1 ? "p-6 md:col-span-2" : "p-6"}
          key={category.title}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">{category.title}</h2>
            <Badge variant={category.status === "Available" ? "success" : "warning"}>
              {category.status}
            </Badge>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{category.summary}</p>
          <ul className="mt-4 grid gap-2 text-sm text-foreground sm:grid-cols-2">
            {category.items.map((item) => (
              <li className="flex items-start gap-2" key={item}>
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
