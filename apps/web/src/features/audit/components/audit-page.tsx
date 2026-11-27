"use client";

import { useEffect, useState } from "react";

import type { AuditEventDto } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function AuditPage() {
  const [items, setItems] = useState<AuditEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/audit`, { credentials: "include" });
        if (!response.ok) throw new Error("load failed");
        setItems((await response.json()) as AuditEventDto[]);
      } catch {
        setError("Could not load audit events.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <>
      <PageHeader
        description="Business and administrative events in this workspace."
        eyebrow="Reporting"
        title="Audit history"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No audit events recorded yet." title="No events" />
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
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
        )}
      </div>
    </>
  );
}
