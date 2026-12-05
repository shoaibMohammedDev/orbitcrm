"use client";

import { Send, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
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

  return (
    <>
      <PageHeader
        description="Ask questions grounded in live CRM data and workspace notes."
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
                  onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => setQuestion(event.target.value)}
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
              description="The copilot answers using live CRM data and workspace notes. Ask a question to get started."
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
    </>
  );
}
