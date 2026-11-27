"use client";

import { useState, type FormEvent } from "react";

import { Alert, Button, FormField, Input, Textarea } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type Topic = "contact" | "pricing";

export function ContactForm({
  topic,
  buttonLabel = "Send message",
}: {
  topic: Topic;
  buttonLabel?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`${API_BASE_URL}/contact`, {
        body: JSON.stringify({
          company: company.trim() || undefined,
          email: email.trim(),
          message: message.trim(),
          name: name.trim(),
          topic,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const body = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setError(
          body?.message ??
            (response.status === 503
              ? "Email delivery is not configured yet. Please try again later."
              : "Could not send your message. Please try again."),
        );
        return;
      }

      setSuccess("Thanks — your message was sent. We will get back to you soon.");
      setName("");
      setEmail("");
      setCompany("");
      setMessage("");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {error ? (
        <Alert role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert aria-live="polite" variant="success">
          {success}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="contact-name" label="Name" required>
          <Input
            autoComplete="name"
            id="contact-name"
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </FormField>
        <FormField htmlFor="contact-email" label="Work email" required>
          <Input
            autoComplete="email"
            id="contact-email"
            maxLength={320}
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </FormField>
      </div>

      <FormField htmlFor="contact-company" label="Company">
        <Input
          autoComplete="organization"
          id="contact-company"
          maxLength={200}
          onChange={(event) => setCompany(event.target.value)}
          value={company}
        />
      </FormField>

      <FormField htmlFor="contact-message" label="How can we help?" required>
        <Textarea
          id="contact-message"
          maxLength={4000}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={
            topic === "pricing"
              ? "Tell us about your team size, workspaces and modules of interest."
              : "Describe the workflow you want to improve."
          }
          required
          rows={5}
          value={message}
        />
      </FormField>

      <Button disabled={pending || !name.trim() || !email.trim() || !message.trim()} type="submit">
        {pending ? "Sending…" : buttonLabel}
      </Button>
    </form>
  );
}
