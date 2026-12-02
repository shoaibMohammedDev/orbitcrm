"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { ImportJobDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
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
  Textarea,
  useToast,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type ImportResponse = {
  job: ImportJobDto;
  rows: Record<string, string>[];
};

type ImportError = { message: string; row: number };

export function ImportsPage({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [items, setItems] = useState<ImportJobDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("lead");
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("paste.csv");
  const [commit, setCommit] = useState(false);
  const [result, setResult] = useState<ImportResponse | null>(null);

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
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${API_BASE_URL}/imports`, {
        body: JSON.stringify({ commit, csv, entityType, fileName }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not process the import.");
      }

      const payload = (await response.json()) as ImportResponse;
      setResult(payload);
      setCsv("");
      await load();

      const errors = Array.isArray(payload.job.errorReport)
        ? (payload.job.errorReport as ImportError[]).length
        : 0;
      if (commit) {
        toast(
          errors > 0
            ? `Imported ${payload.job.processedRows} of ${payload.job.totalRows} rows; ${errors} failed.`
            : `Imported ${payload.job.processedRows} rows.`,
          errors > 0 ? "info" : "success",
        );
      } else {
        toast(`Previewed ${payload.rows.length} rows. Nothing was imported.`, "info");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not process the import.";
      setError(message);
      toast(message, "error");
    }
  }

  async function selectFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setFileName(file.name);
    setCsv(await file.text());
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
                hint="Upload a CSV file or paste its contents below. Quoted fields, embedded commas, and newlines are supported."
                htmlFor="import-file"
                label="CSV file"
              >
                <Input
                  accept=".csv,text/csv"
                  id="import-file"
                  onChange={(e) => void selectFile(e.target.files?.[0])}
                  type="file"
                />
              </FormField>
              <FormField
                hint="First line must contain column headers, e.g. name,email"
                htmlFor="import-csv"
                label="CSV data"
                required
              >
                <Textarea
                  id="import-csv"
                  maxLength={2_000_000}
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
      {result ? (
        <Card className="mt-6">
          <CardContent className="space-y-4 p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {commit ? "Import result" : "Preview"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {result.job.processedRows} of {result.job.totalRows} rows processed.
              </p>
            </div>
            {result.rows.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(result.rows[0] ?? {}).map((header) => (
                      <TableHead key={header}>{header}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.rows.map((row, index) => (
                    <TableRow key={index}>
                      {Object.keys(result.rows[0] ?? {}).map((header) => (
                        <TableCell key={header}>{row[header] ?? ""}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
            {Array.isArray(result.job.errorReport) && result.job.errorReport.length > 0 ? (
              <div>
                <p className="text-sm font-semibold text-danger">Skipped rows</p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {(result.job.errorReport as ImportError[]).map((item) => (
                    <li key={`${item.row}-${item.message}`}>
                      Row {item.row}: {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
