"use client";

import { useEffect, useState } from "react";

import type { ReportResult } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  EmptyState,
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

export function ReportsPage() {
  const [reports, setReports] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState("leads");
  const [result, setResult] = useState<ReportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/reports`, { credentials: "include" });
        if (!response.ok) throw new Error("load failed");
        setReports((await response.json()) as { id: string; name: string }[]);
      } catch {
        setError("Could not load reports.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const response = await fetch(`${API_BASE_URL}/reports/${selected}`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error("load failed");
        setResult((await response.json()) as ReportResult);
      } catch {
        setError("Could not load the report.");
      } finally {
        setLoading(false);
      }
    })();
  }, [reloadToken, selected]);

  return (
    <>
      <PageHeader
        description="Workspace reports built from live CRM data."
        eyebrow="Reporting"
        title="Reports"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              onClick={() => setReloadToken((value) => value + 1)}
              size="sm"
              variant="secondary"
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}
      <div className="mt-6 max-w-xs">
        <Select aria-label="Report" onChange={(e) => setSelected(e.target.value)} value={selected}>
          {reports.map((report) => (
            <option key={report.id} value={report.id}>
              {report.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : !result ? (
          <EmptyState
            action={
              <Button onClick={() => setReloadToken((value) => value + 1)} variant="secondary">
                Try again
              </Button>
            }
            description="The report could not be loaded. Retry, or choose another report."
            title="Report unavailable"
          />
        ) : (
          <Card>
            <CardContent className="p-5">
              <h2 className="text-base font-semibold text-foreground">{result.title}</h2>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Metric</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.rows.map((row) => (
                    <TableRow key={row.label}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell className="text-right font-semibold">{row.value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
