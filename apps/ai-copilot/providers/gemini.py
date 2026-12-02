from __future__ import annotations

import logging
import os

from google import genai
from google.genai import errors, types

from providers.base import SYSTEM_PROMPT, ProviderError, build_user_prompt

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 30.0
DEFAULT_EMBEDDING_BATCH_SIZE = 64
DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001"
DEFAULT_CHAT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_EMBEDDING_DIMENSION = 768
DEFAULT_TEMPERATURE = 0.2
DEFAULT_MAX_OUTPUT_TOKENS = 512
RETRYABLE_STATUS_CODES = [429, 500, 502, 503, 504]


def _positive_int(name: str, default: int) -> int:
    raw = os.environ.get(name)

    if raw is None or not raw.strip():
        return default

    try:
        value = int(raw)
    except ValueError as error:
        raise RuntimeError(f"{name} must be an integer") from error

    if value <= 0:
        raise RuntimeError(f"{name} must be a positive integer")

    return value


class GeminiProvider:
    """Google Gemini provider backed by the official google-genai SDK.

    Embeds with ``gemini-embedding-001`` (truncated to the configured dimension) and
    generates answers with a Gemini Flash model. Google AI Studio keys are free-tier
    friendly, so the same key powers both retrieval and generation.
    """

    def __init__(
        self,
        *,
        api_key: str,
        embedding_model: str,
        chat_model: str,
        embedding_dimension: int,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        embedding_batch_size: int = DEFAULT_EMBEDDING_BATCH_SIZE,
        temperature: float = DEFAULT_TEMPERATURE,
        max_output_tokens: int = DEFAULT_MAX_OUTPUT_TOKENS,
    ) -> None:
        self.embedding_model = embedding_model
        self.chat_model = chat_model
        self.embedding_dimension = embedding_dimension
        self.embedding_batch_size = embedding_batch_size
        self.temperature = temperature
        self.max_output_tokens = max_output_tokens
        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=int(timeout * 1000),
                retry_options=types.HttpRetryOptions(
                    attempts=3,
                    initial_delay=1.0,
                    max_delay=8.0,
                    http_status_codes=RETRYABLE_STATUS_CODES,
                ),
            ),
        )

    @classmethod
    def from_env(cls) -> GeminiProvider:
        api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")

        if not api_key:
            raise RuntimeError("Missing required environment variable: GEMINI_API_KEY")

        return cls(
            api_key=api_key,
            embedding_model=os.environ.get("AI_EMBEDDING_MODEL") or DEFAULT_EMBEDDING_MODEL,
            chat_model=os.environ.get("AI_CHAT_MODEL") or DEFAULT_CHAT_MODEL,
            embedding_dimension=_positive_int(
                "AI_EMBEDDING_DIMENSION", DEFAULT_EMBEDDING_DIMENSION
            ),
        )

    def _validate_dimension(self, embedding: list[float]) -> list[float]:
        if len(embedding) != self.embedding_dimension:
            raise ProviderError(
                f"Embedding dimension mismatch: expected {self.embedding_dimension}, "
                f"got {len(embedding)}"
            )

        return embedding

    def _embed(self, contents: list[str], task_type: str) -> list[list[float]]:
        try:
            response = self._client.models.embed_content(
                model=self.embedding_model,
                contents=contents,
                config=types.EmbedContentConfig(
                    output_dimensionality=self.embedding_dimension,
                    task_type=task_type,
                ),
            )
        except errors.APIError as error:
            logger.warning("Gemini embedding request failed (HTTP %s)", error.code)
            raise ProviderError("Embedding request failed") from error
        except Exception as error:
            logger.warning("Gemini embedding request failed (%s)", type(error).__name__)
            raise ProviderError("Embedding request failed") from error

        embeddings = response.embeddings or []

        if len(embeddings) != len(contents):
            raise ProviderError(
                f"Embedding response returned {len(embeddings)} vectors for {len(contents)} inputs"
            )

        return [self._validate_dimension(list(item.values or [])) for item in embeddings]

    def embed_text(self, text: str) -> list[float]:
        return self._embed([text], task_type="RETRIEVAL_QUERY")[0]

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        embeddings: list[list[float]] = []

        for start in range(0, len(texts), self.embedding_batch_size):
            batch = texts[start : start + self.embedding_batch_size]
            embeddings.extend(self._embed(batch, task_type="RETRIEVAL_DOCUMENT"))

        return embeddings

    def generate_completion(self, prompt: str, context: str) -> str:
        try:
            response = self._client.models.generate_content(
                model=self.chat_model,
                contents=build_user_prompt(prompt, context),
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=self.temperature,
                    max_output_tokens=self.max_output_tokens,
                ),
            )
        except errors.APIError as error:
            logger.warning("Gemini chat request failed (HTTP %s)", error.code)
            raise ProviderError("Chat completion request failed") from error
        except Exception as error:
            logger.warning("Gemini chat request failed (%s)", type(error).__name__)
            raise ProviderError("Chat completion request failed") from error

        try:
            answer = response.text
        except ValueError as error:
            raise ProviderError("Chat completion returned no text") from error

        if not answer or not answer.strip():
            raise ProviderError("Chat completion returned an empty response")

        return answer.strip()
