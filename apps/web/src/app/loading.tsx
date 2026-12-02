import { Card, CardContent, Skeleton, Spinner } from "@orbitcrm/ui";

export default function Loading() {
  return (
    <div aria-busy="true" className="mt-6 space-y-6" role="status">
      <div className="flex items-center gap-3">
        <Spinner />
        <span className="text-sm text-muted-foreground">Loading workspace…</span>
      </div>
      <Card>
        <CardContent className="space-y-4 p-5">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
