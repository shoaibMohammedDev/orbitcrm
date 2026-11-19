import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@orbitcrm/ui";

import { dashboardPreviewData } from "../dev-data";

export function RecentActivity() {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest updates in the sample workspace</CardDescription>
          </div>
          <Badge variant="warning">Sample data</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-slate-100">
          {dashboardPreviewData.activities.map((activity) => (
            <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0" key={activity.title}>
              <span
                aria-hidden="true"
                className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900">{activity.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{activity.meta}</p>
              </div>
              <Badge className="shrink-0" variant="outline">
                {activity.type}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
          The activity feed will be backed by the activities endpoint in a later stage.
        </p>
      </CardContent>
    </Card>
  );
}
