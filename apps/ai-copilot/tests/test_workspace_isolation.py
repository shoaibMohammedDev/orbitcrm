from __future__ import annotations

import os
import time
import unittest
import uuid
from typing import Any

from fastapi.testclient import TestClient

import main as copilot
from main import RagService, Settings
from security import sign_token

WORKSPACE_A = "11111111-1111-4111-8111-111111111111"
WORKSPACE_B = "22222222-2222-4222-8222-222222222222"
SECRET = "x" * 32
OTHER_SECRET = "y" * 32


class RecordingCursor:
    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple[object, ...] | None]] = []

    def __enter__(self) -> RecordingCursor:
        return self

    def __exit__(self, *_args: object) -> bool:
        return False

    def execute(self, sql: str, params: tuple[object, ...] | None = None) -> None:
        self.calls.append((sql, params))

    def fetchall(self) -> list[tuple[str]]:
        return []


class FakeConnection:
    def __init__(self) -> None:
        self.recording_cursor = RecordingCursor()

    def cursor(self) -> RecordingCursor:
        return self.recording_cursor

    def commit(self) -> None:
        pass

    def rollback(self) -> None:
        pass

    def close(self) -> None:
        pass


def rag_with(connection: FakeConnection) -> RagService:
    settings = Settings(
        database_url="postgresql://example/db",
        internal_token="x" * 32,
        embedding_dimension=768,
        chunk_size=500,
        chunk_overlap=50,
        top_k=3,
    )
    rag = RagService(settings, embedding_provider=object(), chat_provider=object())
    rag._connect = lambda: connection  # type: ignore[method-assign]
    return rag


class FakeProvider:
    def embed_text(self, _text: str) -> list[float]:
        return [0.0] * 768

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        return [[0.0] * 768 for _ in texts]

    def generate_completion(self, *, prompt: str, context: str) -> str:
        return context


class FakeRag:
    def __init__(self, internal_token: str) -> None:
        self.settings = Settings(
            database_url="postgresql://example/db",
            internal_token=internal_token,
            embedding_dimension=768,
            chunk_size=500,
            chunk_overlap=50,
            top_k=3,
        )
        self.embedding_provider = FakeProvider()
        self.chat_provider = FakeProvider()
        self.chunks: dict[str, list[str]] = {}
        self.retrieve_calls: list[str] = []

    def retrieve(self, workspace_id: str, _embedding: list[float]) -> list[str]:
        self.retrieve_calls.append(workspace_id)
        return list(self.chunks.get(workspace_id, []))

    @staticmethod
    def build_context(sources: list[str]) -> str:
        return RagService.build_context(sources)

    def store_chunks(
        self,
        workspace_id: str,
        chunks: list[str],
        _embeddings: list[list[float]],
        _source: str,
    ) -> int:
        self.chunks.setdefault(workspace_id, []).extend(chunks)
        return len(chunks)


class HttpWorkspaceIsolationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.rag = FakeRag(SECRET)
        copilot.app.dependency_overrides[copilot.get_rag] = lambda: self.rag
        self.addCleanup(copilot.app.dependency_overrides.clear)
        self.client = TestClient(copilot.app)

    @staticmethod
    def token_headers(workspace_id: str, scope: str, **kwargs: Any) -> dict[str, str]:
        return {"x-ai-internal-token": sign_token(SECRET, workspace_id, scope, **kwargs)}

    def test_ingest_and_query_use_only_the_token_workspace(self) -> None:
        ingest_a = self.client.post(
            "/api/v1/ai/ingest",
            headers=self.token_headers(WORKSPACE_A, "ai:ingest"),
            json={"text": "A-only secret knowledge", "source": "note"},
        )
        ingest_b = self.client.post(
            "/api/v1/ai/ingest",
            headers=self.token_headers(WORKSPACE_B, "ai:ingest"),
            json={"text": "B-only secret knowledge", "source": "note"},
        )
        self.assertEqual(ingest_a.status_code, 200)
        self.assertEqual(ingest_b.status_code, 200)
        self.assertEqual(ingest_a.json()["workspace_id"], WORKSPACE_A)
        self.assertEqual(ingest_b.json()["workspace_id"], WORKSPACE_B)

        query_a = self.client.post(
            "/api/v1/ai/query",
            headers=self.token_headers(WORKSPACE_A, "ai:query"),
            json={"question": "What is the secret?"},
        )
        query_b = self.client.post(
            "/api/v1/ai/query",
            headers=self.token_headers(WORKSPACE_B, "ai:query"),
            json={"question": "What is the secret?"},
        )

        self.assertEqual(query_a.status_code, 200)
        self.assertEqual(query_b.status_code, 200)
        answer_a = query_a.json()["answer"] + " ".join(query_a.json()["sources"])
        answer_b = query_b.json()["answer"] + " ".join(query_b.json()["sources"])
        self.assertIn("A-only secret", answer_a)
        self.assertNotIn("B-only secret", answer_a)
        self.assertIn("B-only secret", answer_b)
        self.assertNotIn("A-only secret", answer_b)
        self.assertEqual(self.rag.retrieve_calls, [WORKSPACE_A, WORKSPACE_B])

    def test_request_bodies_cannot_select_a_workspace(self) -> None:
        query = self.client.post(
            "/api/v1/ai/query",
            headers=self.token_headers(WORKSPACE_A, "ai:query"),
            json={
                "question": "What is the secret?",
                "workspace_id": WORKSPACE_B,
            },
        )
        ingest = self.client.post(
            "/api/v1/ai/ingest",
            headers=self.token_headers(WORKSPACE_A, "ai:ingest"),
            json={
                "workspaceId": WORKSPACE_B,
                "text": "Some workspace knowledge",
                "source": "note",
            },
        )

        self.assertEqual(query.status_code, 422)
        self.assertEqual(ingest.status_code, 422)
        self.assertEqual(self.rag.chunks, {})

    def test_missing_forged_mismatched_and_expired_tokens_are_rejected(self) -> None:
        expired = sign_token(
            SECRET, WORKSPACE_A, "ai:query", now=time.time() - 120, ttl_seconds=60
        )
        cases = [
            {},
            {"x-ai-internal-token": "not-a-token"},
            {"x-ai-internal-token": SECRET},
            {"x-ai-internal-token": sign_token(OTHER_SECRET, WORKSPACE_A, "ai:query")},
            {"x-ai-internal-token": sign_token(SECRET, WORKSPACE_A, "ai:ingest")},
            {"x-ai-internal-token": expired},
        ]

        for headers in cases:
            with self.subTest(headers=headers):
                response = self.client.post(
                    "/api/v1/ai/query",
                    headers=headers,
                    json={"question": "What is the secret?"},
                )
                self.assertEqual(response.status_code, 401)

        self.assertEqual(self.rag.retrieve_calls, [])

    def test_query_tokens_cannot_ingest_knowledge(self) -> None:
        response = self.client.post(
            "/api/v1/ai/ingest",
            headers=self.token_headers(WORKSPACE_A, "ai:query"),
            json={"text": "Some workspace knowledge", "source": "note"},
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(self.rag.chunks, {})


class WorkspaceFilterTests(unittest.TestCase):
    def test_retrieval_always_filters_by_the_requested_workspace(self) -> None:
        connection = FakeConnection()
        rag = rag_with(connection)

        rag.retrieve(WORKSPACE_A, [0.0] * 768)
        rag.retrieve(WORKSPACE_B, [0.0] * 768)

        self.assertEqual(len(connection.recording_cursor.calls), 4)
        first_context_sql, first_context_params = connection.recording_cursor.calls[0]
        first_sql, first_params = connection.recording_cursor.calls[1]
        second_context_sql, second_context_params = connection.recording_cursor.calls[2]
        second_sql, second_params = connection.recording_cursor.calls[3]

        self.assertIn("set_config('app.current_workspace_id'", first_context_sql)
        self.assertEqual(first_context_params, (WORKSPACE_A,))
        self.assertIn('"workspaceId" = %s::uuid', first_sql)
        self.assertEqual(first_params[0], WORKSPACE_A)
        self.assertEqual(first_params[2], 3)
        self.assertEqual(second_context_params, (WORKSPACE_B,))
        self.assertEqual(second_params[0], WORKSPACE_B)


@unittest.skipUnless(
    os.environ.get("AI_COPILOT_INTEGRATION_DATABASE_URL")
    and os.environ.get("AI_COPILOT_RLS_DATABASE_URL"),
    "Set admin and non-owner AI_COPILOT_RLS_DATABASE_URL to run PostgreSQL isolation tests",
)
class WorkspaceIsolationIntegrationTests(unittest.TestCase):
    def test_retrieval_never_returns_another_workspaces_chunks(self) -> None:
        import psycopg2
        from pgvector import Vector
        from pgvector.psycopg2 import register_vector

        database_url = os.environ["AI_COPILOT_INTEGRATION_DATABASE_URL"]
        app_database_url = os.environ.get("AI_COPILOT_RLS_DATABASE_URL", database_url)
        workspace_a = str(uuid.uuid4())
        workspace_b = str(uuid.uuid4())
        embedding_a = [1.0] + [0.0] * 767
        embedding_b = [0.0, 1.0] + [0.0] * 766
        vector_a = Vector(embedding_a)
        vector_b = Vector(embedding_b)
        connection = psycopg2.connect(database_url, connect_timeout=15)
        connection.autocommit = True
        register_vector(connection)

        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO workspaces (id, name, slug, "updatedAt")
                    VALUES (%s, 'Isolation A', %s, now()), (%s, 'Isolation B', %s, now())
                    """,
                    (workspace_a, f"isolation-a-{workspace_a}", workspace_b, f"isolation-b-{workspace_b}"),
                )
                for workspace_id, content, vector in (
                    (workspace_a, "A-only secret", vector_a),
                    (workspace_b, "B-only secret", vector_b),
                ):
                    cursor.execute(
                        "SELECT set_config('app.current_workspace_id', %s, false)",
                        (workspace_id,),
                    )
                    cursor.execute(
                        """
                        INSERT INTO ai_knowledge_base
                            (id, "workspaceId", content, embedding, source, "updatedAt")
                        VALUES (%s, %s, %s, %s, 'isolation-test', now())
                        """,
                        (str(uuid.uuid4()), workspace_id, content, vector),
                    )
                cursor.execute("SELECT set_config('app.current_workspace_id', '', false)")

            settings = Settings(
                database_url=app_database_url,
                internal_token="x" * 32,
                embedding_dimension=768,
                chunk_size=500,
                chunk_overlap=50,
                top_k=3,
            )
            rag = RagService(settings, embedding_provider=object(), chat_provider=object())

            self.assertEqual(rag.retrieve(workspace_a, embedding_a), ["A-only secret"])
            self.assertEqual(rag.retrieve(workspace_b, embedding_b), ["B-only secret"])
            self.assertNotIn("B-only secret", rag.retrieve(workspace_a, embedding_b))

            app_connection = psycopg2.connect(app_database_url, connect_timeout=15)
            try:
                with app_connection.cursor() as cursor:
                    cursor.execute('SELECT content FROM ai_knowledge_base')
                    self.assertEqual(cursor.fetchall(), [])
                    cursor.execute(
                        "SELECT set_config('app.current_workspace_id', %s, true)",
                        (workspace_a,),
                    )
                    cursor.execute('SELECT content FROM ai_knowledge_base')
                    self.assertEqual(cursor.fetchall(), [("A-only secret",)])
                    with self.assertRaises(psycopg2.errors.InsufficientPrivilege):
                        cursor.execute(
                            """
                            INSERT INTO ai_knowledge_base
                                (id, "workspaceId", content, embedding, source, "updatedAt")
                            VALUES (%s, %s, 'forbidden', %s, 'isolation-test', now())
                            """,
                            (str(uuid.uuid4()), workspace_b, vector_b),
                        )
                app_connection.rollback()
            finally:
                app_connection.close()
        finally:
            with connection.cursor() as cursor:
                for workspace_id in (workspace_a, workspace_b):
                    cursor.execute(
                        "SELECT set_config('app.current_workspace_id', %s, false)",
                        (workspace_id,),
                    )
                    cursor.execute('DELETE FROM workspaces WHERE id = %s', (workspace_id,))
            connection.close()


if __name__ == "__main__":
    unittest.main()
