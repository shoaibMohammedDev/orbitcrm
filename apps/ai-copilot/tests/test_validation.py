from __future__ import annotations

import unittest

from pydantic import ValidationError

from main import IngestRequest, QueryRequest


class ValidationTests(unittest.TestCase):
    def test_query_requires_a_non_empty_question_within_limit(self) -> None:
        with self.assertRaises(ValidationError):
            QueryRequest(question="")

        with self.assertRaises(ValidationError):
            QueryRequest(question="x" * 4001)

    def test_query_accepts_question_and_optional_context(self) -> None:
        request = QueryRequest(question="Summarize my high-value deals", context="CRM snapshot")

        self.assertEqual(request.question, "Summarize my high-value deals")
        self.assertEqual(request.context, "CRM snapshot")

    def test_query_rejects_a_client_supplied_workspace_id(self) -> None:
        with self.assertRaises(ValidationError):
            QueryRequest(question="ok", workspace_id="11111111-1111-4111-8111-111111111111")

    def test_ingest_bounds_text_and_source(self) -> None:
        request = IngestRequest(text="x" * 10, source="note")
        self.assertEqual(request.text, "x" * 10)

        with self.assertRaises(ValidationError):
            IngestRequest(text="x" * 200_001, source="note")

        with self.assertRaises(ValidationError):
            IngestRequest(text="short", source="note")

    def test_ingest_rejects_a_client_supplied_workspace_id(self) -> None:
        with self.assertRaises(ValidationError):
            IngestRequest(
                workspaceId="11111111-1111-4111-8111-111111111111",
                text="x" * 10,
                source="note",
            )

    def test_ingest_source_is_bounded(self) -> None:
        with self.assertRaises(ValidationError):
            IngestRequest(text="x" * 10, source="s" * 256)


if __name__ == "__main__":
    unittest.main()
