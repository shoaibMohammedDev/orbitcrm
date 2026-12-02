import Link from "next/link";
import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@orbitcrm/ui";

export type RecordField = {
  label: string;
  value: ReactNode;
};

export type RecordLink = {
  href: string;
  label: string;
};

export function RecordFields({
  fields,
  title = "Details",
}: {
  fields: RecordField[];
  title?: string;
}) {
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label}>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {field.label}
              </dt>
              <dd className="mt-1 text-sm text-foreground">{field.value || "—"}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

export function RelatedRecords({
  links,
  title = "Related records",
}: {
  links: RecordLink[];
  title?: string;
}) {
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <p className="text-sm text-muted-foreground">No linked records yet.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {links.map((link) => (
              <li key={`${link.href}-${link.label}`}>
                <Link
                  className="inline-flex rounded-lg border border-border px-3 py-1.5 text-sm text-primary hover:bg-surface-muted hover:underline"
                  href={link.href}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
