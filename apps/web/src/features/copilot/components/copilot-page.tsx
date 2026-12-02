"use client";

import { Send, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  PageHeader,
  Textarea,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type CopilotResponse = {
  answer: string;
  sources: string[];
};

const SUGGESTIONS = [
  "What is the Q4 Enterprise sales target?",
  "Who is the main contact for the Enterprise account?",
  "Summarize what you know about this workspace.",
];

export function CopilotPage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<CopilotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [knowledgeSource, setKnowledgeSource] = useState("Workspace note");
  const [knowledgeText, setKnowledgeText] = useState("");
  const [ingestMessage, setIngestMessage] = useState<string | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  async function ask(nextQuestion: string) {
    const trimmed = nextQuestion.trim();

    if (!trimmed || loading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/query`, {
        body: JSON.stringify({ question: trimmed }),
        credentials: "include",
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`AI query failed with status ${response.status}`);
      }

      setAnswer((await response.json()) as CopilotResponse);
    } catch {
      setAnswer(null);
      setError(
        "The copilot could not answer right now. Check that the AI service is running and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  async function handleSync() {
    if (syncing) {
      return;
    }

    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/sync`, {
        credentials: "include",
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`AI sync failed with status ${response.status}`);
      }

      const data = (await response.json()) as { chunks_created: number; records: number };
      setSyncMessage(
        `Synced ${data.records} CRM record(s) into ${data.chunks_created} knowledge chunk(s). Ask a question above.`,
      );
    } catch {
      setSyncError(
        "Could not sync CRM records. Check that the AI service is running and that you have permission to update this workspace.",
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleIngest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (ingesting) {
      return;
    }

    setIngesting(true);
    setIngestError(null);
    setIngestMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/ingest`, {
        body: JSON.stringify({ source: knowledgeSource.trim(), text: knowledgeText }),
        credentials: "include",
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`AI ingest failed with status ${response.status}`);
      }

      const data = (await response.json()) as { chunks_created: number };
      setIngestMessage(
        `Added ${data.chunks_created} chunk(s) to the knowledge base. Ask a question above.`,
      );
      setKnowledgeText("");
    } catch {
      setIngestError(
        "Could not add this content. Check that the AI service is running and that you have permission to update this workspace.",
      );
    } finally {
      setIngesting(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Ask questions grounded in this workspace's knowledge base."
        eyebrow="AI"
        title="Copilot"
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <form className="space-y-3" onSubmit={handleSubmit}>
                <label
                  className="block text-sm font-medium text-foreground"
                  htmlFor="copilot-question"
                >
                  Question
                </label>
                <Textarea
                  id="copilot-question"
                  maxLength={4000}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Ask about leads, deals, contacts, or anything in this workspace..."
                  rows={3}
                  value={question}
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">{question.length}/4000</p>
                  <Button disabled={loading || !question.trim()} type="submit">
                    <Send aria-hidden="true" className="size-4" />
                    {loading ? "Thinking..." : "Ask copilot"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {error ? (
            <Alert role="alert" variant="danger">
              {error}
            </Alert>
          ) : null}

          {answer ? (
            <Card aria-live="polite">
              <CardHeader>
                <CardTitle>Answer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <p className="text-sm leading-6 whitespace-pre-wrap text-foreground">
                  {answer.answer}
                </p>
                {answer.sources.length > 0 ? (
                  <div>
                    <h3 className="text-xs font-semibold tracking-[0.16em] text-subtle-foreground uppercase">
                      Sources
                    </h3>
                    <ol className="mt-2 space-y-2">
                      {answer.sources.map((source, index) => (
                        <li
                          className="rounded-lg bg-surface-muted p-3 text-xs leading-5 text-muted-foreground"
                          key={`${index}-${source}`}
                        >
                          <span className="font-semibold text-foreground">[{index + 1}]</span>{" "}
                          {source}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : loading ? (
            <Card>
              <CardContent className="p-5 text-sm text-muted-foreground">
                Thinking about your question...
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              description="The copilot answers using the workspace knowledge base. Ask a question to get started."
              icon={<Sparkles aria-hidden="true" className="size-5" />}
              title="No answer yet"
            />
          )}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Try asking</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                className="w-full rounded-lg border border-border px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-border hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-50"
                disabled={loading}
                key={suggestion}
                onClick={() => {
                  setQuestion(suggestion);
                  void ask(suggestion);
                }}
                type="button"
              >
                {suggestion}
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Sync from your database</CardTitle>
          <CardDescription>
            Copy up to 50 recent leads, companies, contacts, and deals from this workspace into the
            knowledge base. Re-syncing replaces the previous CRM snapshot.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <Button disabled={syncing} onClick={() => void handleSync()}>
            {syncing ? "Syncing..." : "Sync CRM records"}
          </Button>
          {syncError ? (
            <Alert className="mt-3" role="alert" variant="danger">
              {syncError}
            </Alert>
          ) : null}
          {syncMessage ? (
            <Alert className="mt-3" variant="success">
              {syncMessage}
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Teach the copilot</CardTitle>
          <CardDescription>
            Paste workspace knowledge, notes, or policies. The copilot can only answer from what has
            been added here.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <form className="space-y-3" onSubmit={handleIngest}>
            <div>
              <label className="block text-sm font-medium text-foreground" htmlFor="copilot-source">
                Source
              </label>
              <Input
                id="copilot-source"
                maxLength={255}
                onChange={(event) => setKnowledgeSource(event.target.value)}
                placeholder="e.g. Sales playbook or Refund policy"
                value={knowledgeSource}
              />
            </div>
            <div>
              <label
                className="block text-sm font-medium text-foreground"
                htmlFor="copilot-knowledge"
              >
                Content
              </label>
              <Textarea
                id="copilot-knowledge"
                maxLength={50_000}
                minLength={10}
                onChange={(event) => setKnowledgeText(event.target.value)}
                placeholder="Paste the information the copilot should know..."
                rows={5}
                value={knowledgeText}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{knowledgeText.length}/50000</p>
              <Button
                disabled={ingesting || knowledgeText.trim().length < 10 || !knowledgeSource.trim()}
                type="submit"
              >
                {ingesting ? "Adding..." : "Add to knowledge base"}
              </Button>
            </div>
          </form>

          {ingestError ? (
            <Alert className="mt-3" role="alert" variant="danger">
              {ingestError}
            </Alert>
          ) : null}
          {ingestMessage ? (
            <Alert className="mt-3" variant="success">
              {ingestMessage}
            </Alert>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
