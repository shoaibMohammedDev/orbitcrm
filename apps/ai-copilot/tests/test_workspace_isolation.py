from __future__ import annotations

import os
import unittest
import uuid

from main import RagService, Settings

WORKSPACE_A = "11111111-1111-4111-8111-111111111111"
WORKSPACE_B = "22222222-2222-4222-8222-222222222222"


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


class WorkspaceFilterTests(unittest.TestCase):
    def test_retrieval_always_filters_by_the_requested_workspace(self) -> None:
        connection = FakeConnection()
        rag = rag_with(connection)

        rag.retrieve(WORKSPACE_A, [0.0] * 768)
        rag.retrieve(WORKSPACE_B, [0.0] * 768)

        self.assertEqual(len(connection.recording_cursor.calls), 2)
        first_sql, first_params = connection.recording_cursor.calls[0]
        second_sql, second_params = connection.recording_cursor.calls[1]

        self.assertIn('"workspaceId" = %s::uuid', first_sql)
        self.assertEqual(first_params[0], WORKSPACE_A)
        self.assertEqual(first_params[2], 3)
        self.assertEqual(second_params[0], WORKSPACE_B)


@unittest.skipUnless(
    os.environ.get("AI_COPILOT_INTEGRATION_DATABASE_URL"),
    "Set AI_COPILOT_INTEGRATION_DATABASE_URL to run PostgreSQL isolation tests",
)
class WorkspaceIsolationIntegrationTests(unittest.TestCase):
    def test_retrieval_never_returns_another_workspaces_chunks(self) -> None:
        import psycopg2
        from pgvector import Vector
        from pgvector.psycopg2 import register_vector

        database_url = os.environ["AI_COPILOT_INTEGRATION_DATABASE_URL"]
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
                cursor.execute(
                    """
                    INSERT INTO ai_knowledge_base
                        (id, "workspaceId", content, embedding, source, "updatedAt")
                    VALUES
                        (%s, %s, 'A-only secret', %s, 'isolation-test', now()),
                        (%s, %s, 'B-only secret', %s, 'isolation-test', now())
                    """,
                    (str(uuid.uuid4()), workspace_a, vector_a, str(uuid.uuid4()), workspace_b, vector_b),
                )

            settings = Settings(
                database_url=database_url,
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
        finally:
            with connection.cursor() as cursor:
                cursor.execute(
                    'DELETE FROM workspaces WHERE id IN (%s, %s)',
                    (workspace_a, workspace_b),
                )
            connection.close()


if __name__ == "__main__":
    unittest.main()
