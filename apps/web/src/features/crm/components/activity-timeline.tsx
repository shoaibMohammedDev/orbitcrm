"use client";

import { CalendarDays, Mail, Phone, StickyNote } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { ActivityDto, ActivityType } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  Textarea,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

type ActivityLinkField = "companyId" | "contactId" | "dealId" | "subject";

type ActivityTimelineProps = {
  canManage?: boolean;
  entityId: string;
  entityLabel: string;
  linkField: ActivityLinkField;
};

const quickActions: { label: string; type: ActivityType }[] = [
  { label: "Log call", type: "CALL" },
  { label: "Log email", type: "EMAIL" },
  { label: "Log meeting", type: "MEETING" },
];

export function ActivityTimeline({
  canManage = true,
  entityId,
  entityLabel,
  linkField,
}: ActivityTimelineProps) {
  const [items, setItems] = useState<ActivityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await fetchList<ActivityDto>("/activities", {
        pageSize: 100,
        sort: "createdAt:desc",
      });

      const label = entityLabel.toLowerCase();
      setItems(
        result.items.filter((activity) =>
          linkField === "subject"
            ? activity.subject.toLowerCase().includes(label)
            : activity[linkField] === entityId,
        ),
      );
      setError(null);
    } catch {
      setError("Could not load the activity timeline.");
    } finally {
      setLoading(false);
    }
  }, [entityId, entityLabel, linkField]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createActivity(type: ActivityType, subject: string, description?: string) {
    if (!canManage) {
      return;
    }

    setSaving(true);
    setError(null);

    const payload: Record<string, string> = { subject, type };
    if (description) {
      payload.description = description;
    }
    if (linkField !== "subject") {
      payload[linkField] = entityId;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/activities`, {
        body: JSON.stringify(payload),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not log activity");
      }

      await load();
    } catch {
      setError("Could not save the activity. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) {
      return;
    }

    await createActivity("NOTE", `Note — ${entityLabel}`, note.trim());
    setNote("");
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Activity timeline</CardTitle>
        <CardDescription>Calls, emails, meetings and notes for this record</CardDescription>
      </CardHeader>
      <CardContent>
        {canManage ? (
          <div className="mb-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              {quickActions.map((action) => (
                <Button
                  disabled={saving}
                  key={action.type}
                  onClick={() =>
                    void createActivity(action.type, `${action.label} — ${entityLabel}`)
                  }
                  size="sm"
                  variant="secondary"
                >
                  {action.type === "CALL" ? (
                    <Phone aria-hidden="true" className="size-4" />
                  ) : action.type === "EMAIL" ? (
                    <Mail aria-hidden="true" className="size-4" />
                  ) : (
                    <CalendarDays aria-hidden="true" className="size-4" />
                  )}
                  {action.label}
                </Button>
              ))}
            </div>
            <form className="space-y-3" onSubmit={handleNote}>
              <Textarea
                aria-label={`Add a note about ${entityLabel}`}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Write a note…"
                rows={3}
                value={note}
              />
              <Button disabled={saving || !note.trim()} size="sm" type="submit">
                <StickyNote aria-hidden="true" className="size-4" />
                Add note
              </Button>
            </form>
          </div>
        ) : null}

        {error ? (
          <Alert role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}

        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : items.length === 0 ? (
          <EmptyState
            description="Log a call, email, meeting or note to start the timeline."
            title="No activity yet"
          />
        ) : (
          <ol className="divide-y divide-border border-l border-border pl-4">
            {items.map((activity) => (
              <li className="relative py-3 first:pt-0 last:pb-0" key={activity.id}>
                <span
                  aria-hidden="true"
                  className="absolute top-4 -left-[21px] size-2.5 rounded-full bg-primary ring-4 ring-surface"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{activity.subject}</p>
                  <Badge variant="neutral">{activity.type.toLowerCase()}</Badge>
                </div>
                {activity.description ? (
                  <p className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">
                    {activity.description}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(activity.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
