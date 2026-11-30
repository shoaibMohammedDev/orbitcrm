from __future__ import annotations

import hmac
import logging
import os
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Annotated

import psycopg2
import psycopg2.pool
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pgvector import Vector
from pgvector.psycopg2 import register_vector
from psycopg2.extras import execute_values
from pydantic import BaseModel, ConfigDict, Field

from providers.base import ChatProvider, EmbeddingProvider, ProviderError
from providers.factory import get_chat_provider, get_embedding_provider
from utils.chunker import chunk_text

load_dotenv()

logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO").upper())
logger = logging.getLogger("ai-copilot")

TOP_K = 3
MAX_DB_CONNECTIONS = 10


@dataclass(frozen=True)
class Settings:
    database_url: str
    internal_token: str
    embedding_dimension: int
    chunk_size: int
    chunk_overlap: int

    @classmethod
    def from_env(cls) -> Settings:
        required = ("DATABASE_URL", "AI_INTERNAL_TOKEN")
        missing = [name for name in required if not os.environ.get(name)]

        if missing:
            raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")

        chunk_size = int(os.environ.get("CHUNK_SIZE", "500"))
        chunk_overlap = int(os.environ.get("CHUNK_OVERLAP", "50"))
        embedding_dimension = int(os.environ.get("AI_EMBEDDING_DIMENSION", "1536"))

        if chunk_size <= 0:
            raise RuntimeError("CHUNK_SIZE must be a positive integer")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise RuntimeError("CHUNK_OVERLAP must be >= 0 and smaller than CHUNK_SIZE")
        if embedding_dimension <= 0:
            raise RuntimeError("AI_EMBEDDING_DIMENSION must be a positive integer")

        return cls(
            database_url=os.environ["DATABASE_URL"],
            internal_token=os.environ["AI_INTERNAL_TOKEN"],
            embedding_dimension=embedding_dimension,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
        )


class QueryRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    workspace_id: str = Field(min_length=1)


class QueryResponse(BaseModel):
    answer: str
    sources: list[str]


class IngestRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    workspace_id: str = Field(alias="workspaceId", min_length=1)
    text: str = Field(min_length=10)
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
        self._pool = psycopg2.pool.ThreadedConnectionPool(
            minconn=1,
            maxconn=MAX_DB_CONNECTIONS,
            dsn=settings.database_url,
        )

    def close(self) -> None:
        self._pool.closeall()

    @staticmethod
    def build_context(sources: list[str]) -> str:
        return (
            "\n\n".join(f"[{index}] {source}" for index, source in enumerate(sources, start=1))
            or "No relevant context was found for this workspace."
        )

    def retrieve(self, workspace_id: str, embedding: list[float]) -> list[str]:
        connection = self._pool.getconn()

        try:
            register_vector(connection)

            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT content
                    FROM ai_knowledge_base
                    WHERE "workspaceId" = %s::uuid
                      AND embedding IS NOT NULL
                    ORDER BY embedding <=> %s::vector
                    LIMIT %s
                    """,
                    (workspace_id, Vector(embedding), TOP_K),
                )
                return [row[0] for row in cursor.fetchall()]
        finally:
            self._pool.putconn(connection)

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

        connection = self._pool.getconn()

        try:
            register_vector(connection)

            with connection.cursor() as cursor:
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
            self._pool.putconn(connection)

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
        "AI copilot ready (embedding_provider=%s, chat_provider=%s, embedding_dimension=%s)",
        type(service.embedding_provider).__name__,
        type(service.chat_provider).__name__,
        settings.embedding_dimension,
    )

    try:
        yield
    finally:
        _rag = None
        service.close()


app = FastAPI(lifespan=lifespan, title="OrbitCRM AI Copilot")


def get_rag() -> RagService:
    if _rag is None:
        raise HTTPException(
            detail="AI service is not ready",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return _rag


def require_internal_token(
    rag: Annotated[RagService, Depends(get_rag)],
    token: Annotated[str | None, Header(alias="X-AI-Internal-Token")] = None,
) -> None:
    if token is None or not hmac.compare_digest(token, rag.settings.internal_token):
        raise HTTPException(detail="Unauthorized", status_code=status.HTTP_401_UNAUTHORIZED)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}


@app.post("/api/v1/ai/query", response_model=QueryResponse)
def query(
    body: QueryRequest,
    rag: Annotated[RagService, Depends(get_rag)],
    _token: Annotated[None, Depends(require_internal_token)],
) -> QueryResponse:
    try:
        workspace_id = str(uuid.UUID(body.workspace_id))
    except ValueError as error:
        raise HTTPException(
            detail="Invalid workspace_id",
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from error

    try:
        embedding = rag.embedding_provider.embed_text(body.question)
        sources = rag.retrieve(workspace_id, embedding)
        answer = rag.chat_provider.generate_completion(
            prompt=body.question,
            context=rag.build_context(sources),
        )
    except (ProviderError, psycopg2.Error) as error:
        logger.error("RAG query failed (%s)", type(error).__name__)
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
    _token: Annotated[None, Depends(require_internal_token)],
) -> IngestResponse:
    try:
        workspace_id = str(uuid.UUID(body.workspace_id))
    except ValueError as error:
        raise HTTPException(
            detail="Invalid workspaceId",
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from error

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

    try:
        embeddings = rag.embedding_provider.embed_texts(chunks)
    except (ProviderError, ValueError) as error:
        logger.error("Embedding generation failed (%s)", type(error).__name__)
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

    try:
        created = rag.store_chunks(workspace_id, chunks, embeddings, body.source)
    except Exception as error:
        logger.error("Knowledge base insert failed (%s)", type(error).__name__)
        raise HTTPException(
            detail="Failed to store knowledge base chunks",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        ) from error

    return IngestResponse(
        workspace_id=workspace_id,
        source=body.source,
        chunks_created=created,
        chunk_size=rag.settings.chunk_size,
        chunk_overlap=rag.settings.chunk_overlap,
    )
