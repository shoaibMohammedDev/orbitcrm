"use client";

import { useState, type FormEvent } from "react";

import type { AuthMessageResponse, PasswordAuthFailure } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type ResendVerificationFormProps = {
  initialEmail?: string;
};

export function ResendVerificationForm({ initialEmail = "" }: ResendVerificationFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/resend-verification`, {
        body: JSON.stringify({ email: String(formData.get("email") ?? "") }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError((data as PasswordAuthFailure | null)?.message ?? "Could not send the link.");
        return;
      }

      setMessage((data as AuthMessageResponse).message);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      {error ? (
        <Alert role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {message ? <Alert variant="success">{message}</Alert> : null}

      <FormField htmlFor="verification-email" label="Account email" required>
        <Input
          autoComplete="email"
          defaultValue={initialEmail}
          id="verification-email"
          maxLength={320}
          name="email"
          placeholder="you@company.com"
          required
          type="email"
        />
      </FormField>
      <Button className="w-full" disabled={pending} type="submit">
        {pending ? "Sending link…" : "Resend verification email"}
      </Button>
    </form>
  );
}
