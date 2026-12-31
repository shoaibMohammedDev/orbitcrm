from __future__ import annotations

import logging
import os
import sys
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Annotated

import psycopg2
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Security, status
from fastapi.security import APIKeyHeader
from pgvector import Vector
from pgvector.psycopg2 import register_vector
from psycopg2.extras import execute_values
from pydantic import BaseModel, ConfigDict, Field

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from providers.base import ChatProvider, EmbeddingProvider, ProviderError
from providers.factory import get_chat_provider, get_embedding_provider
from security import TokenError, VerifiedToken, verify_signed_token
from utils.chunker import chunk_text

load_dotenv()

logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO").upper())
logger = logging.getLogger("ai-copilot")

MIN_INTERNAL_TOKEN_LENGTH = 32


@dataclass(frozen=True)
class Settings:
    database_url: str
    internal_token: str
    embedding_dimension: int
    chunk_size: int
    chunk_overlap: int
    top_k: int

    @classmethod
    def from_env(cls) -> Settings:
        required = ("DATABASE_URL", "AI_INTERNAL_TOKEN")
        missing = [name for name in required if not os.environ.get(name)]

        if missing:
            raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")

        internal_token = os.environ["AI_INTERNAL_TOKEN"]
        chunk_size = int(os.environ.get("CHUNK_SIZE", "500"))
        chunk_overlap = int(os.environ.get("CHUNK_OVERLAP", "50"))
        embedding_dimension = int(os.environ.get("AI_EMBEDDING_DIMENSION", "768"))
        top_k = int(os.environ.get("AI_TOP_K", "3"))

        if len(internal_token) < MIN_INTERNAL_TOKEN_LENGTH:
            raise RuntimeError(
                f"AI_INTERNAL_TOKEN must be at least {MIN_INTERNAL_TOKEN_LENGTH} characters"
            )
        if chunk_size <= 0:
            raise RuntimeError("CHUNK_SIZE must be a positive integer")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise RuntimeError("CHUNK_OVERLAP must be >= 0 and smaller than CHUNK_SIZE")
        if embedding_dimension <= 0:
            raise RuntimeError("AI_EMBEDDING_DIMENSION must be a positive integer")
        if not 1 <= top_k <= 10:
            raise RuntimeError("AI_TOP_K must be an integer between 1 and 10")

        return cls(
            database_url=os.environ["DATABASE_URL"],
            internal_token=internal_token,
            embedding_dimension=embedding_dimension,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            top_k=top_k,
        )


class QueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=4000)
    context: str | None = Field(default=None, max_length=200_000)


class QueryResponse(BaseModel):
    answer: str
    sources: list[str]


class IngestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=10, max_length=200_000)
    source: str = Field(min_length=1, max_length=255)


class IngestResponse(BaseModel):
    workspace_id: str
    source: str
    chunks_created: int
    chunk_size: int
    chunk_overlap: int


class RagService:
    def __init__(
        self,
        settings: Settings,
        embedding_provider: EmbeddingProvider,
        chat_provider: ChatProvider,
    ) -> None:
        self.settings = settings
        self.embedding_provider = embedding_provider
        self.chat_provider = chat_provider

    def close(self) -> None:
        pass

    def _connect(self) -> psycopg2.extensions.connection:
        connection = psycopg2.connect(self.settings.database_url, connect_timeout=15)
        register_vector(connection)
        return connection

    @staticmethod
    def build_context(sources: list[str]) -> str:
        unique: list[str] = []
        seen: set[str] = set()

        for source in sources:
            normalized = source.strip()
            if not normalized or normalized in seen:
                continue
            seen.add(normalized)
            unique.append(normalized)

        if not unique:
            return "No relevant context was found for this workspace."

        return "\n\n".join(
            f"[{index}] {source}" for index, source in enumerate(unique, start=1)
        )

    def check_database(self) -> None:
        connection = self._connect()

        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    @staticmethod
    def _set_workspace_context(cursor: object, workspace_id: str) -> str:
        normalized_workspace_id = str(uuid.UUID(workspace_id))
        cursor.execute(
            "SELECT set_config('app.current_workspace_id', %s, true)",
            (normalized_workspace_id,),
        )
        return normalized_workspace_id

    def retrieve(self, workspace_id: str, embedding: list[float]) -> list[str]:
        connection = self._connect()

        try:
            with connection.cursor() as cursor:
                workspace_id = self._set_workspace_context(cursor, workspace_id)
                cursor.execute(
                    """
                    SELECT content
                    FROM ai_knowledge_base
                    WHERE "workspaceId" = %s::uuid
                      AND embedding IS NOT NULL
                    ORDER BY embedding <=> %s::vector
                    LIMIT %s
                    """,
                    (workspace_id, Vector(embedding), self.settings.top_k),
                )
                result = [row[0] for row in cursor.fetchall()]
            connection.commit()
            return result
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def store_chunks(
        self,
        workspace_id: str,
        chunks: list[str],
        embeddings: list[list[float]],
        source: str,
    ) -> int:
        if len(chunks) != len(embeddings):
            raise ValueError("Chunk and embedding counts do not match")
        if not chunks:
            return 0

        rows = [
            (
                str(uuid.uuid4()),
                workspace_id,
                chunk,
                Vector(embedding),
                source,
            )
            for chunk, embedding in zip(chunks, embeddings, strict=True)
        ]

        connection = self._connect()

        try:
            with connection.cursor() as cursor:
                workspace_id = self._set_workspace_context(cursor, workspace_id)
                rows = [
                    (row_id, workspace_id, content, embedding, row_source)
                    for row_id, _workspace_id, content, embedding, row_source in rows
                ]
                execute_values(
                    cursor,
                    """
                    INSERT INTO "ai_knowledge_base"
                        ("id", "workspaceId", "content", "embedding", "source", "updatedAt")
                    VALUES %s
                    """,
                    rows,
                    template="(%s::uuid, %s::uuid, %s, %s, %s, now())",
                    page_size=100,
                )

            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

        return len(rows)


_rag: RagService | None = None


@asynccontextmanager
async def lifespan(_application: FastAPI) -> AsyncIterator[None]:
    global _rag

    settings = Settings.from_env()
    service = RagService(
        settings,
        embedding_provider=get_embedding_provider(),
        chat_provider=get_chat_provider(),
    )
    _rag = service

    logger.info(
        "AI copilot ready (embedding_provider=%s, chat_provider=%s, embedding_dimension=%s, top_k=%s)",
        type(service.embedding_provider).__name__,
        type(service.chat_provider).__name__,
        settings.embedding_dimension,
        settings.top_k,
    )

    try:
        yield
    finally:
        _rag = None
        service.close()


_docs_enabled = os.environ.get("NODE_ENV", "development") != "production"

# Interactive schema/docs are useful locally but must not be exposed on the internal service.
app = FastAPI(
    lifespan=lifespan,
    title="OrbitCRM AI Copilot",
    docs_url="/docs" if _docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if _docs_enabled else None,
)


def get_rag() -> RagService:
    if _rag is None:
        raise HTTPException(
            detail="AI service is not ready",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return _rag


internal_token_header = APIKeyHeader(name="X-AI-Internal-Token", auto_error=False)


def _verify_request_token(
    rag: RagService, token: str | None, scope: str
) -> VerifiedToken:
    if token is None:
        raise HTTPException(
            detail="Unauthorized", status_code=status.HTTP_401_UNAUTHORIZED
        )

    try:
        return verify_signed_token(token, rag.settings.internal_token, scope)
    except TokenError as error:
        logger.warning("Rejected AI request token (%s)", error)
        raise HTTPException(
            detail="Unauthorized", status_code=status.HTTP_401_UNAUTHORIZED
        ) from error


def require_query_token(
    rag: Annotated[RagService, Depends(get_rag)],
    token: Annotated[str | None, Security(internal_token_header)] = None,
) -> VerifiedToken:
    return _verify_request_token(rag, token, "ai:query")


def require_ingest_token(
    rag: Annotated[RagService, Depends(get_rag)],
    token: Annotated[str | None, Security(internal_token_header)] = None,
) -> VerifiedToken:
    return _verify_request_token(rag, token, "ai:ingest")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}


@app.get("/health/ready")
def readiness(rag: Annotated[RagService, Depends(get_rag)]) -> dict[str, str]:
    try:
        rag.check_database()
    except psycopg2.Error as error:
        logger.error("Readiness check failed (%s): %s", type(error).__name__, error)
        raise HTTPException(
            detail="Database unavailable",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        ) from error

    return {"status": "ok", "database": "ok"}


@app.post("/api/v1/ai/query", response_model=QueryResponse)
def query(
    body: QueryRequest,
    rag: Annotated[RagService, Depends(get_rag)],
    verified: Annotated[VerifiedToken, Depends(require_query_token)],
) -> QueryResponse:
    workspace_id = verified.workspace_id

    try:
        started = time.perf_counter()
        embedding = rag.embedding_provider.embed_text(body.question)
        embedded = time.perf_counter()
        sources = rag.retrieve(workspace_id, embedding)
        retrieved = time.perf_counter()

        # Merge CRM context (from API) with retrieved notes
        crm_context = body.context or ""
        note_context = rag.build_context(sources)

        if crm_context and note_context != "No relevant context was found for this workspace.":
            combined_context = crm_context + "\n\n" + note_context
        elif crm_context:
            combined_context = crm_context
        else:
            combined_context = note_context

        answer = rag.chat_provider.generate_completion(
            prompt=body.question,
            context=combined_context,
        )
        completed = time.perf_counter()
        logger.info(
            "RAG query completed (workspace=%s, retrieved=%d, embed_ms=%.0f, "
            "retrieve_ms=%.0f, generate_ms=%.0f, total_ms=%.0f)",
            workspace_id,
            len(sources),
            (embedded - started) * 1000,
            (retrieved - embedded) * 1000,
            (completed - retrieved) * 1000,
            (completed - started) * 1000,
        )
    except (ProviderError, psycopg2.Error) as error:
        logger.error("RAG query failed (%s): %s", type(error).__name__, error)
        raise HTTPException(
            detail="Upstream service unavailable",
            status_code=status.HTTP_502_BAD_GATEWAY,
        ) from error

    return QueryResponse(answer=answer, sources=sources)


@app.post("/api/v1/ai/ingest", response_model=IngestResponse)
@app.post("/ingest", response_model=IngestResponse, include_in_schema=False)
def ingest(
    body: IngestRequest,
    rag: Annotated[RagService, Depends(get_rag)],
    verified: Annotated[VerifiedToken, Depends(require_ingest_token)],
) -> IngestResponse:
    workspace_id = verified.workspace_id

    chunks = chunk_text(
        body.text,
        chunk_size=rag.settings.chunk_size,
        overlap=rag.settings.chunk_overlap,
    )

    if not chunks:
        raise HTTPException(
            detail="No content to ingest after chunking",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    embed_started = time.perf_counter()

    try:
        embeddings = rag.embedding_provider.embed_texts(chunks)
    except (ProviderError, ValueError) as error:
        logger.error("Embedding generation failed (%s): %s", type(error).__name__, error)
        raise HTTPException(
            detail="Failed to generate embeddings for the supplied text",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        ) from error

    expected_dimension = rag.settings.embedding_dimension
    mismatched = [len(item) for item in embeddings if len(item) != expected_dimension]

    if mismatched:
        logger.error(
            "Embedding dimension mismatch (expected=%s, got=%s)",
            expected_dimension,
            mismatched[0],
        )
        raise HTTPException(
            detail=(
                f"Embedding dimension mismatch: expected {expected_dimension}, "
                f"got {mismatched[0]}"
            ),
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    embed_elapsed = time.perf_counter() - embed_started
    store_started = time.perf_counter()

    try:
        created = rag.store_chunks(workspace_id, chunks, embeddings, body.source)
    except Exception as error:
        logger.error("Knowledge base insert failed (%s): %s", type(error).__name__, error)
        raise HTTPException(
            detail="Failed to store knowledge base chunks",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        ) from error

    logger.info(
        "Knowledge ingested (workspace=%s, chunks=%d, embed_ms=%.0f, store_ms=%.0f)",
        workspace_id,
        created,
        embed_elapsed * 1000,
        (time.perf_counter() - store_started) * 1000,
    )

    return IngestResponse(
        workspace_id=workspace_id,
        source=body.source,
        chunks_created=created,
        chunk_size=rag.settings.chunk_size,
        chunk_overlap=rag.settings.chunk_overlap,
    )


# ---------------------------------------------------------------------------
# MVP copilot chat endpoint (workspace-isolated via forced RLS)
# ---------------------------------------------------------------------------


class CopilotChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class CopilotChatResponse(BaseModel):
    reply: str
    sources: list[str] = Field(default_factory=list)


def get_groq_completion(context: str, message: str) -> str:
    """Mock Groq (Llama 3) call: the retrieved, workspace-isolated pgvector
    context is passed to the model as the system/grounding context."""
    # In production: groq_client.chat.completions.create(model="llama3-...", ...)
    return f"[groq/llama-3 mock] {message} (grounded in {len(context)} chars of context)"


def retrieve_isolated_context(workspace_id: str, embedding: list[float]) -> list[str]:
    """Run a vector similarity search scoped to the active workspace.

    SET LOCAL (transaction-scoped) pins app.current_workspace_id so the
    ai_knowledge_base RLS policy mathematically excludes other tenants.
    """
    conn = psycopg2.connect(os.environ["DATABASE_URL"])
    register_vector(conn)
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT set_config('app.current_workspace_id', %s, true)",
                (workspace_id,),
            )
            cursor.execute(
                """
                SELECT content
                FROM ai_knowledge_base
                WHERE "workspaceId" = current_setting('app.current_workspace_id')::uuid
                  AND embedding IS NOT NULL
                ORDER BY embedding <=> %s::vector
                LIMIT %s
                """,
                (Vector(embedding), 5),
            )
            rows = [row[0] for row in cursor.fetchall()]
        conn.commit()
        return rows
    finally:
        conn.close()


@app.post("/api/v1/copilot/chat", response_model=CopilotChatResponse)
def copilot_chat(
    payload: CopilotChatRequest,
    x_workspace_id: Annotated[str, Header(alias="X-Workspace-Id")],
    x_user_role: Annotated[str, Header(alias="X-User-Role")],
) -> CopilotChatResponse:
    if x_user_role not in {"ADMIN", "MEMBER", "VIEWER"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid role")

    # Placeholder embedding; production uses the configured embedding provider.
    embedding = [0.0] * 768
    context_sources = retrieve_isolated_context(x_workspace_id, embedding)
    context = "\n\n".join(context_sources)
    reply = get_groq_completion(context, payload.message)
    return CopilotChatResponse(reply=reply, sources=context_sources)
