"use client";

import { useState, type FormEvent } from "react";

import { TASK_PRIORITIES, TASK_STATUSES, type TaskDto } from "@orbitcrm/contracts";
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

type TasksPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
  initialStatus?: string;
};

export function TasksPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
  initialStatus = "",
}: TasksPageProps) {
  const list = usePaginatedList<TaskDto>("/tasks", {
    initialPage,
    initialQ,
    initialSort,
    initialStatus,
  });
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [formError, setFormError] = useState<string | null>(null);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const response = await fetch(`${API_BASE_URL}/tasks`, {
      body: JSON.stringify({ priority, title: title.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });

    if (response.ok) {
      setTitle("");
      list.refresh();
    } else {
      setFormError("Could not create the task.");
    }
  }

  async function changeStatus(id: string, status: string) {
    const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
      body: JSON.stringify({ status }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });

    if (response.ok) {
      list.refresh();
    } else {
      setFormError("Could not update the task.");
    }
  }

  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (item) =>
      (!list.status || item.status === list.status) &&
      (!term ||
        item.title.toLowerCase().includes(term) ||
        (item.description ?? "").toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHeader description="Track work for this workspace." eyebrow="Operations" title="Tasks" />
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
            <form className="flex flex-wrap items-end gap-3" onSubmit={create}>
              <FormField htmlFor="task-title" label="Task" required>
                <Input
                  id="task-title"
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  value={title}
                />
              </FormField>
              <FormField htmlFor="task-priority" label="Priority">
                <Select
                  id="task-priority"
                  onChange={(e) => setPriority(e.target.value)}
                  value={priority}
                >
                  {TASK_PRIORITIES.map((item) => (
                    <option key={item} value={item}>
                      {item.toLowerCase()}
                    </option>
                  ))}
                </Select>
              </FormField>
              <Button disabled={!title.trim()} type="submit">
                Add task
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search tasks"
          className="max-w-xs"
          onChange={(event) => {
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search tasks…"
          type="search"
          value={list.q}
        />
        <Select
          aria-label="Filter by status"
          onChange={(event) => {
            list.setStatus(event.target.value);
            list.setPage(1);
          }}
          value={list.status}
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.toLowerCase()}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort tasks"
          onChange={(event) => {
            list.setSort(event.target.value);
            list.setPage(1);
          }}
          value={list.sort}
        >
          <option value="">Default order</option>
          <option value="title:asc">Title A–Z</option>
          <option value="updatedAt:desc">Recently updated</option>
        </Select>
      </div>

      <div className="mt-6">
        {list.loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            action={
              canManage && !term && !list.status ? (
                <Button onClick={() => document.getElementById("task-title")?.focus()}>
                  Create your first task
                </Button>
              ) : undefined
            }
            description={term || list.status ? "No tasks match your filters." : "No tasks yet."}
            title={term || list.status ? "No matching tasks" : "No tasks"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.title}</TableCell>
                      <TableCell>
                        <Badge variant="neutral">{item.priority.toLowerCase()}</Badge>
                      </TableCell>
                      <TableCell>
                        {canManage ? (
                          <Select
                            aria-label={`Status for ${item.title}`}
                            onChange={(e) => void changeStatus(item.id, e.target.value)}
                            value={item.status}
                          >
                            {TASK_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status.toLowerCase()}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Badge variant="neutral">{item.status.toLowerCase()}</Badge>
                        )}
                      </TableCell>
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
