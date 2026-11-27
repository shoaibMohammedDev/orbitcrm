"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { ImportJobDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  FormField,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function ImportsPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<ImportJobDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("lead");
  const [csv, setCsv] = useState("");
  const [commit, setCommit] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/imports`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as ImportJobDto[]);
    } catch {
      setError("Could not load imports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/imports`, {
      body: JSON.stringify({ commit, csv, entityType, fileName: "paste.csv" }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setCsv("");
      await load();
    } else setError("Could not process the import.");
  }

  return (
    <>
      <PageHeader description="Import CRM records from CSV." eyebrow="Operations" title="Imports" />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={submit}>
              <FormField htmlFor="import-entity" label="Record type" required>
                <Select
                  id="import-entity"
                  onChange={(e) => setEntityType(e.target.value)}
                  value={entityType}
                >
                  <option value="lead">Leads</option>
                  <option value="company">Companies</option>
                  <option value="contact">Contacts</option>
                </Select>
              </FormField>
              <FormField
                hint="First line must contain column headers, e.g. name,email"
                htmlFor="import-csv"
                label="CSV data"
                required
              >
                <Textarea
                  id="import-csv"
                  onChange={(e) => setCsv(e.target.value)}
                  required
                  rows={6}
                  value={csv}
                />
              </FormField>
              <div className="flex items-center gap-2">
                <input
                  checked={commit}
                  id="import-commit"
                  onChange={(e) => setCommit(e.target.checked)}
                  type="checkbox"
                />
                <label htmlFor="import-commit">Commit rows (unchecked previews only)</label>
              </div>
              <Button disabled={!csv.trim()} type="submit">
                {commit ? "Import rows" : "Preview rows"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : items.length === 0 ? (
          <Alert variant="info">No imports yet.</Alert>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Rows</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell>{job.fileName}</TableCell>
                    <TableCell>{job.entityType}</TableCell>
                    <TableCell>{job.status.toLowerCase()}</TableCell>
                    <TableCell>
                      {job.processedRows}/{job.totalRows}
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
