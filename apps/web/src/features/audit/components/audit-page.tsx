"use client";

import { useEffect, useState } from "react";

import {
  AUDIT_CLASSIFICATIONS,
  type AuditClassification,
  type AuditEventPageDto,
} from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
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

export function AuditPage() {
  const [result, setResult] = useState<AuditEventPageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [classification, setClassification] = useState<"" | AuditClassification>("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(DEFAULT_PAGE_SIZE),
    });
    if (action.trim()) params.set("action", action.trim());
    if (classification) params.set("classification", classification);

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_BASE_URL}/audit?${params.toString()}`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error("load failed");
        if (active) {
          setResult((await response.json()) as AuditEventPageDto);
        }
      } catch {
        if (active) {
          setError("Could not load audit events.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [action, classification, page, revision]);

  return (
    <>
      <PageHeader
        description="Business and administrative events in this workspace."
        eyebrow="Reporting"
        title="Audit history"
      />

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="audit-action">
            Action
          </label>
          <Input
            id="audit-action"
            onChange={(event) => {
              setPage(1);
              setAction(event.target.value);
            }}
            placeholder="e.g. lead.created"
            value={action}
          />
        </div>
        <div className="w-full max-w-[220px]">
          <label
            className="text-xs font-medium text-muted-foreground"
            htmlFor="audit-classification"
          >
            Classification
          </label>
          <Select
            id="audit-classification"
            onChange={(event) => {
              setPage(1);
              setClassification(event.target.value as "" | AuditClassification);
            }}
            value={classification}
          >
            <option value="">All classifications</option>
            {AUDIT_CLASSIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {value.toLowerCase()}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button onClick={() => setRevision((value) => value + 1)} size="sm" variant="secondary">
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : !result || result.items.length === 0 ? (
          <EmptyState description="No audit events match these filters." title="No events" />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.action}</TableCell>
                      <TableCell>{item.resourceType}</TableCell>
                      <TableCell>
                        <Badge variant="neutral">{item.classification.toLowerCase()}</Badge>
                      </TableCell>
                      <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <PaginationControls
              onPageChange={setPage}
              page={result.page}
              pageSize={result.pageSize}
              total={result.total}
            />
          </>
        )}
      </div>
    </>
  );
}
