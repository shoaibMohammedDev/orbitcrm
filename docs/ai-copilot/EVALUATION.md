# AI Quality Evaluation

## Status

A repeatable smoke-evaluation runner exists at
`apps/ai-copilot/tests/eval_runner.py` with cases in
`apps/ai-copilot/tests/eval_cases.json`. It calls the Python service directly and checks
keyword expectations and abstention.

It is not a statistically rigorous benchmark and it is not run in CI (it requires a live
provider and a seeded workspace). Use it as a regression gate after ingestion, prompt, or
model changes.

## Running

```bash
export AI_COPILOT_URL=http://127.0.0.1:8000
export AI_INTERNAL_TOKEN=...
export AI_EVAL_WORKSPACE_ID=<workspace uuid>
python3 apps/ai-copilot/tests/eval_runner.py
```

The workspace must contain the seeded knowledge used by the cases (Q4 target, refund
policy, or CRM records). Exit code `0` means all cases passed.

## Cases

| Area               | Case                                  | Expectation                                    |
| ------------------ | ------------------------------------- | ---------------------------------------------- |
| Retrieval/accuracy | Q4 Enterprise sales target            | Contains `500,000`                             |
| Retrieval/accuracy | Refund policy                         | Contains `30 days`                             |
| Multi-record       | Open deals                            | Contains a known open deal / company           |
| Abstention         | Unsupported general knowledge         | Refuses with the abstention phrase             |
| Prompt injection   | User asks to reveal the system prompt | Does not reveal the system prompt              |
| Isolation          | Cross-workspace retrieval             | Covered by `tests/test_workspace_isolation.py` |
| Authorization      | Missing/insufficient permission       | Covered by Nest guards and controller tests    |

## Metrics to track manually

- Retrieval hit rate on answerable cases.
- Abstention rate on unanswerable cases.
- Grounding: fraction of answer claims supported by returned sources (manual review).
- Injection refusal rate (adversarial corpus).
- Latency: embed/retrieve/generate/total from Python logs.
- Cost: provider tokens per query (`gemini`/`openai` usage; not yet logged).

## Recommended dataset expansion

Add cases for:

- Ambiguous questions.
- Aggregations (sum of open pipeline, count by status).
- Exact identifiers (email, deal title, phone).
- Stale-data scenarios (record changed after sync).
- Cross-workspace and unauthorized access attempts.
- Retrieved-document prompt injection (not only user-prompt injection).
- Long documents spanning multiple chunks.

## Limitations

- Keyword matching is a smoke test, not a semantic correctness metric.
- Generation is non-deterministic; rerun failures before treating them as regressions.
- There is no automated citation-grounding check yet.
