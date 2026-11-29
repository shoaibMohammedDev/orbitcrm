"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import type { AuthMessageResponse, PasswordAuthFailure } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";
import { passwordScore } from "@orbitcrm/validation";

import { API_BASE_URL } from "@/lib/api-base-url";

type ResetPasswordFormProps = {
  token: string | undefined;
};

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [passwordValue, setPasswordValue] = useState("");
  const strengthLabels = ["very weak", "weak", "fair", "strong", "very strong"] as const;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        body: JSON.stringify({ password, token }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError((data as PasswordAuthFailure | null)?.message ?? "Could not reset your password.");
        return;
      }

      setMessage((data as AuthMessageResponse).message);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <Alert className="mt-6" title="Reset token required" variant="warning">
        This link has no reset token.{" "}
        <Link className="font-medium underline" href="/forgot-password">
          Request a new reset link
        </Link>
        .
      </Alert>
    );
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {error ? (
        <Alert role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {message ? (
        <Alert variant="success">
          {message}{" "}
          <Link className="font-medium underline" href="/login">
            Sign in
          </Link>
        </Alert>
      ) : null}

      <FormField
        hint={
          passwordValue
            ? `Password strength: ${strengthLabels[passwordScore(passwordValue)] ?? "very weak"}.`
            : "Use at least 8 characters."
        }
        htmlFor="reset-password"
        label="New password"
        required
      >
        <Input
          autoComplete="new-password"
          id="reset-password"
          maxLength={128}
          minLength={8}
          name="password"
          onChange={(event) => setPasswordValue(event.target.value)}
          placeholder="Create a new password"
          required
          type="password"
        />
      </FormField>
      <FormField htmlFor="reset-confirm" label="Confirm new password" required>
        <Input
          autoComplete="new-password"
          id="reset-confirm"
          maxLength={128}
          minLength={8}
          name="confirmPassword"
          placeholder="Repeat the new password"
          required
          type="password"
        />
      </FormField>
      <Button className="w-full" disabled={pending} size="lg" type="submit">
        {pending ? "Updating password…" : "Update password"}
      </Button>
    </form>
  );
}
