"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { MfaConfirmationResponse, MfaEnrollmentResponse } from "@orbitcrm/contracts";
import { Alert, Button, Card, CardContent, FormField, Input } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function MfaSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [enrollment, setEnrollment] = useState<MfaEnrollmentResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    fetch(`${API_BASE_URL}/auth/mfa/status`, { credentials: "include" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { enabled?: boolean } | null) => {
        if (active) setEnabled(data?.enabled === true);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  async function post(path: string, body: unknown): Promise<Response> {
    return fetch(`${API_BASE_URL}/auth/mfa/${path}`, {
      body: JSON.stringify(body),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  }

  async function startEnrollment() {
    setPending(true);
    setError(null);

    try {
      const response = await post("enroll", {});
      if (!response.ok) throw new Error("enroll failed");
      setEnrollment((await response.json()) as MfaEnrollmentResponse);
    } catch {
      setError("Could not start two-factor setup. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await post("confirm", { code });
      if (!response.ok) throw new Error("confirm failed");
      const data = (await response.json()) as MfaConfirmationResponse;
      setRecoveryCodes(data.recoveryCodes);
      setEnrollment(null);
      setCode("");
      setEnabled(true);
    } catch {
      setError("That code did not match. Check your app and try again.");
    } finally {
      setPending(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await post("disable", { code });
      if (!response.ok) throw new Error("disable failed");
      setCode("");
      setEnabled(false);
    } catch {
      setError("That code did not match. Check your app and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mt-6 max-w-lg">
      <CardContent className="p-5">
        <h2 className="text-base font-semibold text-foreground">Two-factor authentication</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {enabled
            ? "Your account is protected with an authenticator app."
            : "Add an authenticator app for a second sign-in factor."}
        </p>

        {error ? (
          <Alert className="mt-4" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}

        {recoveryCodes.length > 0 ? (
          <Alert className="mt-4" title="Save these recovery codes" variant="success">
            <div className="mt-2 space-y-1 font-mono text-sm">
              {recoveryCodes.map((value) => (
                <div key={value}>{value}</div>
              ))}
            </div>
          </Alert>
        ) : null}

        {enrollment ? (
          <div className="mt-4 space-y-4">
            <Alert title="Add this secret to your app" variant="info">
              <span className="block font-mono text-sm break-all">{enrollment.secret}</span>
              <span className="mt-1 block text-xs break-all">{enrollment.otpauthUri}</span>
            </Alert>
            <form className="space-y-3" onSubmit={confirm}>
              <FormField htmlFor="mfa-enroll-code" label="Six-digit code" required>
                <Input
                  id="mfa-enroll-code"
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(event) => setCode(event.target.value)}
                  pattern="[0-9]*"
                  required
                  value={code}
                />
              </FormField>
              <Button disabled={pending || code.length !== 6} type="submit">
                {pending ? "Confirming…" : "Confirm setup"}
              </Button>
            </form>
          </div>
        ) : enabled ? (
          <form className="mt-4 space-y-3" onSubmit={disable}>
            <FormField htmlFor="mfa-disable-code" label="Six-digit code to disable" required>
              <Input
                id="mfa-disable-code"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) => setCode(event.target.value)}
                pattern="[0-9]*"
                required
                value={code}
              />
            </FormField>
            <Button disabled={pending || code.length !== 6} type="submit" variant="secondary">
              {pending ? "Disabling…" : "Disable two-factor"}
            </Button>
          </form>
        ) : (
          <Button className="mt-4" disabled={pending || enabled === null} onClick={startEnrollment}>
            {pending ? "Starting…" : "Set up two-factor"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
