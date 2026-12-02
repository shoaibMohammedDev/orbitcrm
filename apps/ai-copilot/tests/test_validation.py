from __future__ import annotations

import unittest

from pydantic import ValidationError

from main import IngestRequest, QueryRequest


class ValidationTests(unittest.TestCase):
    def test_query_requires_a_non_empty_question_within_limit(self) -> None:
        with self.assertRaises(ValidationError):
            QueryRequest(workspace_id="workspace", question="")

        with self.assertRaises(ValidationError):
            QueryRequest(workspace_id="workspace", question="x" * 4001)

    def test_ingest_accepts_alias_and_bounds_text(self) -> None:
        request = IngestRequest(workspaceId="workspace", text="x" * 10, source="note")
        self.assertEqual(request.workspace_id, "workspace")

        with self.assertRaises(ValidationError):
            IngestRequest(workspaceId="workspace", text="x" * 200_001, source="note")

        with self.assertRaises(ValidationError):
            IngestRequest(workspaceId="workspace", text="short", source="note")

    def test_ingest_source_is_bounded(self) -> None:
        with self.assertRaises(ValidationError):
            IngestRequest(workspaceId="workspace", text="x" * 10, source="s" * 256)


if __name__ == "__main__":
    unittest.main()
