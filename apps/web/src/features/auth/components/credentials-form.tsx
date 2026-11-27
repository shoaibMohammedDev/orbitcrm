"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import type { PasswordAuthFailure, PasswordAuthResponse } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type CredentialsFormProps = {
  mode: "login" | "register";
};

export function CredentialsForm({ mode }: CredentialsFormProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const payload: Record<string, string> = {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    if (isRegister) {
      payload.name = String(formData.get("name") ?? "");
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/${mode}`, {
        body: JSON.stringify(payload),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const failure = data as PasswordAuthFailure | null;
        setError(failure?.message ?? "Something went wrong. Please try again.");
        return;
      }

      const result = data as PasswordAuthResponse;
      router.replace(result.redirectPath);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {error ? (
        <Alert className="mb-4" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {isRegister ? (
        <FormField htmlFor="register-name" label="Full name" required>
          <Input
            autoComplete="name"
            id="register-name"
            maxLength={200}
            name="name"
            placeholder="Alex Morgan"
            required
          />
        </FormField>
      ) : null}

      <FormField htmlFor={`${mode}-email`} label="Work email" required>
        <Input
          autoComplete="email"
          id={`${mode}-email`}
          maxLength={320}
          name="email"
          placeholder="you@company.com"
          required
          type="email"
        />
      </FormField>

      <FormField
        {...(isRegister ? { hint: "Use at least 8 characters." } : {})}
        htmlFor={`${mode}-password`}
        label="Password"
        required
      >
        <Input
          {...(isRegister ? { "aria-describedby": `${mode}-password-hint` } : {})}
          autoComplete={isRegister ? "new-password" : "current-password"}
          id={`${mode}-password`}
          maxLength={128}
          minLength={isRegister ? 8 : undefined}
          name="password"
          placeholder={isRegister ? "Create a password" : "Your password"}
          required
          type="password"
        />
      </FormField>

      <Button className="w-full" disabled={pending} size="lg" type="submit">
        {pending
          ? isRegister
            ? "Creating account…"
            : "Signing in…"
          : isRegister
            ? "Create account"
            : "Sign in"}
      </Button>
    </form>
  );
}
