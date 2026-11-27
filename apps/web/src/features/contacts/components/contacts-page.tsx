"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

import { API_BASE_URL } from "@/lib/api-base-url";

export function ContactsPage({ canManage, q = "" }: { canManage: boolean; q?: string }) {
  const [items, setItems] = useState<ContactDto[]>([]);
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [contactsResponse, companiesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/contacts`, { credentials: "include" }),
        fetch(`${API_BASE_URL}/companies`, { credentials: "include" }),
      ]);

      if (!contactsResponse.ok || !companiesResponse.ok) {
        throw new Error("Could not load CRM data");
      }

      setItems((await contactsResponse.json()) as ContactDto[]);
      setCompanies((await companiesResponse.json()) as CompanyDto[]);
      setError(null);
    } catch {
      setError("Could not load contacts. Refresh the page to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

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
      await load();
    } catch {
      setError("Could not create the contact. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  const companyName = (id: string | null) =>
    companies.find((company) => company.id === id)?.name ?? "—";

  const term = q.trim().toLowerCase();
  const visible = term
    ? items.filter(
        (contact) =>
          contact.name.toLowerCase().includes(term) ||
          contact.email.toLowerCase().includes(term) ||
          (contact.phone ?? "").toLowerCase().includes(term),
      )
    : items;

  return (
    <>
      <PageHeader
        description="People connected to your workspace companies."
        eyebrow="CRM"
        title="Contacts"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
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

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            description={
              term ? "No contacts match your search." : "Add your first contact to get started."
            }
            title={term ? "No matching contacts" : "No contacts"}
          />
        ) : (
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
                    <TableCell className="font-medium">{contact.name}</TableCell>
                    <TableCell>{contact.email}</TableCell>
                    <TableCell>{companyName(contact.companyId)}</TableCell>
                    <TableCell>{contact.phone ?? "—"}</TableCell>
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
