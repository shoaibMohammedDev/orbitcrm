"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ACTIVITY_TYPES, type ActivityDto } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function ActivitiesPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<ActivityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [type, setType] = useState<string>("CALL");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/activities`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as ActivityDto[]);
    } catch {
      setError("Could not load activities.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/activities`, {
      body: JSON.stringify({
        description: description.trim() || undefined,
        subject: subject.trim(),
        type,
      }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setSubject("");
      setDescription("");
      await load();
    } else {
      setError("Could not create the activity.");
    }
  }

  return (
    <>
      <PageHeader
        description="Calls, meetings, emails and notes for this workspace."
        eyebrow="Operations"
        title="Activities"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-3" onSubmit={create}>
              <FormField htmlFor="activity-subject" label="Subject" required>
                <Input
                  id="activity-subject"
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  value={subject}
                />
              </FormField>
              <FormField htmlFor="activity-type" label="Type" required>
                <Select id="activity-type" onChange={(e) => setType(e.target.value)} value={type}>
                  {ACTIVITY_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item.toLowerCase()}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField htmlFor="activity-description" label="Description">
                <Input
                  id="activity-description"
                  onChange={(e) => setDescription(e.target.value)}
                  value={description}
                />
              </FormField>
              <div className="sm:col-span-3">
                <Button disabled={!subject.trim()} type="submit">
                  Add activity
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No activities recorded yet." title="No activities" />
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.subject}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{item.type.toLowerCase()}</Badge>
                    </TableCell>
                    <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}
