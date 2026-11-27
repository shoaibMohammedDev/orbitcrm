"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

import { API_BASE_URL } from "@/lib/api-base-url";

export function TasksPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<TaskDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as TaskDto[]);
    } catch {
      setError("Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/tasks`, {
      body: JSON.stringify({ priority, title: title.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setTitle("");
      await load();
    } else setError("Could not create the task.");
  }

  async function changeStatus(id: string, status: string) {
    const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
      body: JSON.stringify({ status }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });
    if (response.ok) await load();
    else setError("Could not update the task.");
  }

  return (
    <>
      <PageHeader description="Track work for this workspace." eyebrow="Operations" title="Tasks" />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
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
      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No tasks yet." title="No tasks" />
        ) : (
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
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{item.priority.toLowerCase()}</Badge>
                    </TableCell>
                    <TableCell>
                      {canManage ? (
                        <Select
                          aria-label={`Status for ${item.title}`}
                          onChange={(e) => changeStatus(item.id, e.target.value)}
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
        )}
      </div>
    </>
  );
}
