"use client";

import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import type {
  MfaChallengeResponse,
  PasswordAuthFailure,
  PasswordAuthResponse,
} from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";
import { loginSchema, passwordScore, registerSchema } from "@orbitcrm/validation";

import { API_BASE_URL } from "@/lib/api-base-url";

type CredentialsFormProps = {
  mode: "login" | "register";
};

type FieldErrors = {
  confirmPassword?: string;
  email?: string;
  name?: string;
  password?: string;
};

/*
 * A Render free instance spins down after 15 idle minutes and takes about a minute to boot.
 * The first request of a session can therefore be answered by the proxy or platform with a
 * 5xx and no JSON body (or by a network error). Those look identical to real failures on the
 * client, so retry a few times before surfacing an error.
 */
const WAKE_UP_RETRY_ATTEMPTS = 3;
const WAKE_UP_RETRY_DELAY_MS = 25000;
const WAKE_UP_REQUEST_TIMEOUT_MS = 30000;
const WAKE_UP_STATUS_CODES = new Set([408, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isWakeUpResponse(response: Response, data: unknown): boolean {
  return !response.ok && (WAKE_UP_STATUS_CODES.has(response.status) || data === null);
}

export function CredentialsForm({ mode }: CredentialsFormProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");

  const isRegister = mode === "register";
  const strengthLabels = ["very weak", "weak", "fair", "strong", "very strong"] as const;
  const passwordHint =
    isRegister && passwordValue
      ? `Password strength: ${strengthLabels[passwordScore(passwordValue)] ?? "very weak"}.`
      : isRegister
        ? "Use at least 8 characters."
        : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const candidate = {
      email: String(formData.get("email") ?? ""),
      name: isRegister ? String(formData.get("name") ?? "") : undefined,
      password: String(formData.get("password") ?? ""),
    };
    const parsed = isRegister
      ? registerSchema.safeParse(candidate)
      : loginSchema.safeParse(candidate);

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};

      for (const issue of parsed.error.issues) {
        const field = issue.path[0];

        if (
          typeof field === "string" &&
          (field === "email" || field === "name" || field === "password")
        ) {
          nextErrors[field] ??= issue.message;
        }
      }

      setFieldErrors(nextErrors);
      return;
    }

    if (isRegister && String(formData.get("confirmPassword") ?? "") !== candidate.password) {
      setFieldErrors({ confirmPassword: "The passwords do not match." });
      return;
    }

    setFieldErrors({});
    setPending(true);
    setError(null);

    try {
      const payload = JSON.stringify(parsed.data);
      let response: Response | null = null;
      let data: unknown = null;

      for (let attempt = 1; attempt <= WAKE_UP_RETRY_ATTEMPTS; attempt += 1) {
        try {
          response = await fetch(`${API_BASE_URL}/auth/${mode}`, {
            body: payload,
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            method: "POST",
            signal: AbortSignal.timeout(WAKE_UP_REQUEST_TIMEOUT_MS),
          });
          data = await response.json().catch(() => null);
        } catch {
          response = null;
          data = null;
        }

        if (response && !isWakeUpResponse(response, data)) {
          break;
        }

        if (attempt < WAKE_UP_RETRY_ATTEMPTS) {
          setError("The server is waking up from idle; retrying automatically…");
          await sleep(WAKE_UP_RETRY_DELAY_MS);
        }
      }

      if (!response) {
        setError("Could not reach the server. Check your connection and try again.");
        return;
      }

      if (!response.ok) {
        if (isWakeUpResponse(response, data)) {
          setError("The server is still waking up. Please try again in a minute.");
          return;
        }

        setError(
          (data as PasswordAuthFailure | null)?.message ??
            "Something went wrong. Please try again.",
        );
        return;
      }

      if (
        data &&
        typeof data === "object" &&
        "mfaRequired" in data &&
        (data as MfaChallengeResponse).mfaRequired === true
      ) {
        const challenge = (data as MfaChallengeResponse).challenge;
        router.replace(`/mfa?challenge=${encodeURIComponent(challenge)}`);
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
    <form className="space-y-4" noValidate onSubmit={handleSubmit}>
      {error ? (
        <Alert className="mb-4" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {isRegister ? (
        <FormField error={fieldErrors.name} htmlFor="register-name" label="Full name" required>
          <Input
            aria-invalid={Boolean(fieldErrors.name)}
            autoComplete="name"
            id="register-name"
            maxLength={200}
            name="name"
            placeholder="Alex Morgan"
            required
          />
        </FormField>
      ) : null}

      <FormField error={fieldErrors.email} htmlFor={`${mode}-email`} label="Work email" required>
        <Input
          aria-invalid={Boolean(fieldErrors.email)}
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
        error={fieldErrors.password}
        hint={passwordHint}
        htmlFor={`${mode}-password`}
        label="Password"
        required
      >
        <div className="relative">
          <Input
            aria-describedby={
              [
                passwordHint ? `${mode}-password-hint` : undefined,
                fieldErrors.password ? `${mode}-password-error` : undefined,
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            aria-invalid={Boolean(fieldErrors.password)}
            autoComplete={isRegister ? "new-password" : "current-password"}
            className="pr-10"
            id={`${mode}-password`}
            maxLength={128}
            minLength={isRegister ? 8 : undefined}
            name="password"
            onChange={(event) => setPasswordValue(event.target.value)}
            placeholder={isRegister ? "Create a password" : "Your password"}
            required
            type={showPassword ? "text" : "password"}
          />
          <button
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      </FormField>

      {isRegister ? (
        <FormField
          error={fieldErrors.confirmPassword}
          htmlFor="register-confirm-password"
          label="Confirm password"
          required
        >
          <Input
            aria-describedby={
              fieldErrors.confirmPassword ? "register-confirm-password-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            autoComplete="new-password"
            id="register-confirm-password"
            maxLength={128}
            name="confirmPassword"
            placeholder="Repeat your password"
            required
            type={showPassword ? "text" : "password"}
          />
        </FormField>
      ) : null}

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
