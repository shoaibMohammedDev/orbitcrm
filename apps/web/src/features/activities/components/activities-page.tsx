"use client";

import { useState, type FormEvent } from "react";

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

import { PaginationControls } from "@/components/shared/pagination-controls";
import { API_BASE_URL } from "@/lib/api-base-url";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { usePaginatedList } from "@/lib/use-paginated-list";

type ActivitiesPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
  initialStatus?: string;
};

export function ActivitiesPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
  initialStatus = "",
}: ActivitiesPageProps) {
  const list = usePaginatedList<ActivityDto>("/activities", {
    initialPage,
    initialQ,
    initialSort,
    initialStatus,
  });
  const [subject, setSubject] = useState("");
  const [type, setType] = useState<string>("CALL");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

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
      list.refresh();
    } else {
      setFormError("Could not create the activity.");
    }
  }

  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (item) =>
      (!list.status || item.type === list.status) &&
      (!term ||
        item.subject.toLowerCase().includes(term) ||
        (item.description ?? "").toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHeader
        description="Calls, meetings, emails and notes for this workspace."
        eyebrow="Operations"
        title="Activities"
      />
      {list.error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {list.error}
        </Alert>
      ) : null}
      {formError ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {formError}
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

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search activities"
          className="max-w-xs"
          onChange={(event) => {
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search activities…"
          type="search"
          value={list.q}
        />
        <Select
          aria-label="Filter by type"
          onChange={(event) => {
            list.setStatus(event.target.value);
            list.setPage(1);
          }}
          value={list.status}
        >
          <option value="">All types</option>
          {ACTIVITY_TYPES.map((item) => (
            <option key={item} value={item}>
              {item.toLowerCase()}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort activities"
          onChange={(event) => {
            list.setSort(event.target.value);
            list.setPage(1);
          }}
          value={list.sort}
        >
          <option value="">Default order</option>
          <option value="createdAt:desc">Newest first</option>
          <option value="createdAt:asc">Oldest first</option>
        </Select>
      </div>

      <div className="mt-6">
        {list.loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            action={
              canManage && !term && !list.status ? (
                <Button onClick={() => document.getElementById("activity-subject")?.focus()}>
                  Create your first activity
                </Button>
              ) : undefined
            }
            description={
              term || list.status
                ? "No activities match your filters."
                : "No activities recorded yet."
            }
            title={term || list.status ? "No matching activities" : "No activities"}
          />
        ) : (
          <>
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
                  {visible.map((item) => (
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
            <PaginationControls
              onPageChange={list.setPage}
              page={list.page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={list.total}
            />
          </>
        )}
      </div>
    </>
  );
}
