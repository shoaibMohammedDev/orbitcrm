"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import type { AuthUser } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input, PageHeader } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function ProfileForm({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await fetch(`${API_BASE_URL}/account/profile`, {
        body: JSON.stringify({ name }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      if (!response.ok) {
        setError("Could not save your profile. Check the name and try again.");
        return;
      }

      setSuccess(true);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Update the name shown across your OrbitCRM workspaces."
        eyebrow="Account"
        title="Profile"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert className="mt-6" variant="success">
          Your profile has been updated.
        </Alert>
      ) : null}

      <form className="mt-6 max-w-lg space-y-5" onSubmit={handleSubmit}>
        <FormField htmlFor="account-email" label="Email">
          <Input disabled id="account-email" value={user.email} />
          <p className="mt-1 text-xs text-muted-foreground">
            {user.emailVerifiedAt ? (
              "Email verified"
            ) : (
              <Link
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="/verify-email"
              >
                Email not verified — send a new link
              </Link>
            )}
          </p>
        </FormField>
        <FormField htmlFor="account-name" label="Full name" required>
          <Input
            autoComplete="name"
            id="account-name"
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </FormField>
        <Button disabled={pending || name.trim().length === 0} type="submit">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </form>
    </>
  );
}
