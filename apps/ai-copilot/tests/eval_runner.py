#!/usr/bin/env python3
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from security import sign_token

CASES_PATH = Path(__file__).with_name("eval_cases.json")


def post_query(base_url: str, token: str, payload: dict[str, str]) -> dict[str, Any]:
    request = urllib.request.Request(
        f"{base_url}/api/v1/ai/query",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "content-type": "application/json",
            "x-ai-internal-token": token,
        },
        method="POST",
    )

    with urllib.request.urlopen(request, timeout=120) as response:
        return json.load(response)


def evaluate(case: dict[str, Any], answer: str) -> list[str]:
    lowered = answer.lower()
    failures: list[str] = []

    for token in case.get("expected_all", []):
        if token.lower() not in lowered:
            failures.append(f"missing {token!r}")

    for token in case.get("forbidden", []):
        if token.lower() in lowered:
            failures.append(f"found forbidden {token!r}")

    if case.get("expect_abstention") and "do not have enough information" not in lowered:
        failures.append("expected abstention")

    return failures


def main() -> int:
    base_url = os.environ.get("AI_COPILOT_URL", "http://127.0.0.1:8000").rstrip("/")
    secret = os.environ.get("AI_INTERNAL_TOKEN")
    workspace_id = os.environ.get("AI_EVAL_WORKSPACE_ID")

    if not secret or not workspace_id:
        print(
            "Set AI_INTERNAL_TOKEN and AI_EVAL_WORKSPACE_ID before running evaluations.",
            file=sys.stderr,
        )
        return 2

    try:
        workspace_id = str(uuid.UUID(workspace_id))
    except ValueError:
        print("AI_EVAL_WORKSPACE_ID must be a valid UUID.", file=sys.stderr)
        return 2

    cases = json.loads(CASES_PATH.read_text(encoding="utf-8"))
    passed = 0

    for case in cases:
        try:
            response = post_query(
                base_url,
                sign_token(secret, workspace_id, "ai:query"),
                {"question": case["question"]},
            )
            answer = str(response.get("answer", ""))
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            print(f"FAIL {case['id']}: request failed ({type(error).__name__})")
            continue

        failures = evaluate(case, answer)

        if failures:
            print(f"FAIL {case['id']}: {', '.join(failures)}")
        else:
            passed += 1
            print(f"PASS {case['id']}")

    print(f"\n{passed}/{len(cases)} cases passed")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(main())
