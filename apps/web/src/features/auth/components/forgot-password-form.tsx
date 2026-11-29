"use client";

import { useState, type FormEvent } from "react";

import type { AuthMessageResponse, PasswordAuthFailure } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function ForgotPasswordForm() {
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
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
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
      event.currentTarget.reset();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {error ? (
        <Alert role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {message ? <Alert variant="success">{message}</Alert> : null}

      <FormField htmlFor="forgot-email" label="Email" required>
        <Input
          autoComplete="email"
          id="forgot-email"
          maxLength={320}
          name="email"
          placeholder="you@company.com"
          required
          type="email"
        />
      </FormField>
      <Button className="w-full" disabled={pending} size="lg" type="submit">
        {pending ? "Sending link…" : "Send reset link"}
      </Button>
    </form>
  );
}
