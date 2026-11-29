"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import type { CompanyDto, ContactDto } from "@orbitcrm/contracts";
import {
  Alert,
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
import { DEFAULT_PAGE_SIZE, fetchList } from "@/lib/pagination";
import { usePaginatedList } from "@/lib/use-paginated-list";

type ContactsPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
};

export function ContactsPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
}: ContactsPageProps) {
  const list = usePaginatedList<ContactDto>("/contacts", {
    initialPage,
    initialQ,
    initialSort,
  });
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const result = await fetchList<CompanyDto>("/companies", { pageSize: 100 });
        if (active) {
          setCompanies(result.items);
        }
      } catch {
        if (active) {
          setCompanies([]);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/contacts`, {
        body: JSON.stringify({
          companyId: companyId || undefined,
          email: email.trim(),
          name: name.trim(),
          phone: phone.trim() || undefined,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not create contact");
      }

      setName("");
      setEmail("");
      setPhone("");
      setCompanyId("");
      list.refresh();
    } catch {
      setFormError("Could not create the contact. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  const companyName = (id: string | null) =>
    companies.find((company) => company.id === id)?.name ?? "—";

  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (contact) =>
      !term ||
      contact.name.toLowerCase().includes(term) ||
      contact.email.toLowerCase().includes(term) ||
      (contact.phone ?? "").toLowerCase().includes(term) ||
      companyName(contact.companyId).toLowerCase().includes(term),
  );

  return (
    <>
      <PageHeader
        description="People connected to your workspace companies."
        eyebrow="CRM"
        title="Contacts"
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
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleCreate}>
              <FormField htmlFor="contact-name" label="Name" required>
                <Input
                  id="contact-name"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <FormField htmlFor="contact-email" label="Email" required>
                <Input
                  id="contact-email"
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </FormField>
              <FormField htmlFor="contact-phone" label="Phone">
                <Input
                  id="contact-phone"
                  onChange={(e) => setPhone(e.target.value)}
                  value={phone}
                />
              </FormField>
              <FormField htmlFor="contact-company" label="Company">
                <Select
                  id="contact-company"
                  onChange={(e) => setCompanyId(e.target.value)}
                  value={companyId}
                >
                  <option value="">No company</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="sm:col-span-2">
                <Button disabled={saving || !name.trim() || !email.trim()} type="submit">
                  {saving ? "Adding…" : "Add contact"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search contacts"
          className="max-w-xs"
          onChange={(event) => {
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search contacts…"
          type="search"
          value={list.q}
        />
        <Select
          aria-label="Sort contacts"
          onChange={(event) => {
            list.setSort(event.target.value);
            list.setPage(1);
          }}
          value={list.sort}
        >
          <option value="">Default order</option>
          <option value="name:asc">Name A–Z</option>
          <option value="updatedAt:desc">Recently updated</option>
        </Select>
      </div>

      <div className="mt-6">
        {list.loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            action={
              canManage && !term ? (
                <Button onClick={() => document.getElementById("contact-name")?.focus()}>
                  Create your first contact
                </Button>
              ) : undefined
            }
            description={
              term ? "No contacts match your search." : "Add your first contact to get started."
            }
            title={term ? "No matching contacts" : "No contacts"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Phone</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((contact) => (
                    <TableRow key={contact.id}>
                      <TableCell className="font-medium">
                        <Link
                          className="text-brand-700 hover:underline"
                          href={`/contacts/${contact.id}`}
                        >
                          {contact.name}
                        </Link>
                      </TableCell>
                      <TableCell>{contact.email}</TableCell>
                      <TableCell>
                        {contact.companyId ? (
                          <Link
                            className="text-brand-700 hover:underline"
                            href={`/companies/${contact.companyId}`}
                          >
                            {companyName(contact.companyId)}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>{contact.phone ?? "—"}</TableCell>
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
