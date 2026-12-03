"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { AuthMessageResponse, PasswordAuthFailure } from "@orbitcrm/contracts";
import { Alert, Button } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type VerifyEmailFormProps = {
  token: string;
};

export function VerifyEmailForm({ token }: VerifyEmailFormProps) {
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);

    if (url.searchParams.has("token")) {
      url.searchParams.delete("token");
      const query = url.searchParams.toString();
      history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}`);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending || submitted) {
      return;
    }

    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/verify-email`, {
        body: JSON.stringify({ token }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          (data as PasswordAuthFailure | null)?.message ??
            "The verification link is invalid or has expired.",
        );
        return;
      }

      setSubmitted(true);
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

      <Button className="w-full" disabled={pending || submitted} size="lg" type="submit">
        {pending ? "Verifying…" : submitted ? "Email verified" : "Verify email"}
      </Button>
    </form>
  );
}
