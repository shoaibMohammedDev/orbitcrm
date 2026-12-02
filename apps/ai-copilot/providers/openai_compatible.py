from __future__ import annotations

import logging
import os

from openai import OpenAI, OpenAIError, RateLimitError

from providers.base import SYSTEM_PROMPT, ProviderError, build_user_prompt

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 30.0
DEFAULT_EMBEDDING_BATCH_SIZE = 64
DEFAULT_FALLBACK_CHAT_MODEL = "llama3"


def _resolve_model(specific_var: str, default: str) -> str:
    return os.environ.get(specific_var) or os.environ.get("AI_MODEL_NAME") or default


class OpenAICompatibleProvider:
    def __init__(
        self,
        *,
        api_key: str,
        base_url: str | None,
        embedding_model: str,
        chat_model: str,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        max_retries: int = 2,
        embedding_batch_size: int = DEFAULT_EMBEDDING_BATCH_SIZE,
        embedding_dimensions: int | None = None,
        fallback_api_key: str | None = None,
        fallback_base_url: str | None = None,
        fallback_chat_model: str = DEFAULT_FALLBACK_CHAT_MODEL,
    ) -> None:
        self.embedding_model = embedding_model
        self.chat_model = chat_model
        self.embedding_batch_size = embedding_batch_size
        self.embedding_dimensions = embedding_dimensions
        self.fallback_api_key = fallback_api_key
        self.fallback_base_url = fallback_base_url
        self.fallback_chat_model = fallback_chat_model
        self._client = OpenAI(
            api_key=api_key,
            base_url=base_url,
            max_retries=max_retries,
            timeout=timeout,
        )
        self._fallback_client = (
            OpenAI(
                api_key=fallback_api_key or api_key,
                base_url=fallback_base_url,
                max_retries=max_retries,
                timeout=timeout,
            )
            if fallback_base_url
            else None
        )

    @classmethod
    def from_env(cls) -> OpenAICompatibleProvider:
        api_key = os.environ.get("OPENAI_API_KEY")

        if not api_key:
            raise RuntimeError("Missing required environment variable: OPENAI_API_KEY")

        fallback_base_url = os.environ.get("AI_FALLBACK_BASE_URL") or None
        fallback_chat_model = os.environ.get("AI_FALLBACK_MODEL") or DEFAULT_FALLBACK_CHAT_MODEL
        raw_dimension = os.environ.get("AI_EMBEDDING_DIMENSION", "").strip()

        return cls(
            api_key=api_key,
            base_url=os.environ.get("OPENAI_BASE_URL") or None,
            embedding_model=_resolve_model("AI_EMBEDDING_MODEL", "text-embedding-3-small"),
            chat_model=_resolve_model("AI_CHAT_MODEL", "gpt-4o-mini"),
            embedding_dimensions=int(raw_dimension) if raw_dimension else None,
            fallback_api_key=os.environ.get("AI_FALLBACK_API_KEY") or api_key,
            fallback_base_url=fallback_base_url,
            fallback_chat_model=fallback_chat_model,
        )

    def _primary_embedding_kwargs(self) -> dict[str, int]:
        if self.embedding_dimensions is None:
            return {}

        return {"dimensions": self.embedding_dimensions}

    def embed_text(self, text: str) -> list[float]:
        try:
            response = self._client.embeddings.create(
                input=text,
                model=self.embedding_model,
                **self._primary_embedding_kwargs(),
            )
        except RateLimitError as error:
            fallback_client = self._fallback_client
            if fallback_client is None or not self.fallback_base_url:
                raise ProviderError("Embedding request failed") from error

            logger.warning(
                "Primary embedding provider rate limited; falling back to fallback provider "
                "(base_url=%s, model=%s)",
                self.fallback_base_url,
                self.fallback_chat_model,
            )

            try:
                fallback_response = fallback_client.embeddings.create(
                    input=text,
                    model=self.fallback_chat_model,
                )
            except OpenAIError as fallback_error:
                raise ProviderError("Embedding request failed") from fallback_error

            return fallback_response.data[0].embedding
        except OpenAIError as error:
            raise ProviderError("Embedding request failed") from error
        except Exception as error:
            logger.warning("Embedding request failed (%s)", type(error).__name__)
            raise ProviderError("Embedding request failed") from error

        return response.data[0].embedding

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        embeddings: list[list[float]] = []

        for start in range(0, len(texts), self.embedding_batch_size):
            batch = texts[start : start + self.embedding_batch_size]

            try:
                response = self._client.embeddings.create(
                    input=batch,
                    model=self.embedding_model,
                    **self._primary_embedding_kwargs(),
                )
            except RateLimitError as error:
                fallback_client = self._fallback_client
                if fallback_client is None or not self.fallback_base_url:
                    raise ProviderError("Embedding request failed") from error

                logger.warning(
                    "Primary embedding provider rate limited; falling back to fallback provider "
                    "(base_url=%s, model=%s)",
                    self.fallback_base_url,
                    self.fallback_chat_model,
                )

                try:
                    fallback_response = fallback_client.embeddings.create(
                        input=batch,
                        model=self.fallback_chat_model,
                    )
                except OpenAIError as fallback_error:
                    raise ProviderError("Embedding request failed") from fallback_error

                response = fallback_response
            except OpenAIError as error:
                raise ProviderError("Embedding request failed") from error
            except Exception as error:
                logger.warning("Embedding request failed (%s)", type(error).__name__)
                raise ProviderError("Embedding request failed") from error

            ordered = sorted(response.data, key=lambda item: item.index)
            embeddings.extend(item.embedding for item in ordered)

        return embeddings

    def _complete_chat(self, client: OpenAI, model: str, prompt: str, context: str) -> str:
        response = client.chat.completions.create(
            max_tokens=512,
            messages=[
                {"content": SYSTEM_PROMPT, "role": "system"},
                {"content": build_user_prompt(prompt, context), "role": "user"},
            ],
            model=model,
            temperature=0.2,
        )
        return response.choices[0].message.content or ""

    def generate_completion(self, prompt: str, context: str) -> str:
        try:
            return self._complete_chat(self._client, self.chat_model, prompt, context)
        except RateLimitError as error:
            fallback_client = self._fallback_client
            if fallback_client is None or not self.fallback_base_url:
                raise ProviderError("Chat completion request failed") from error

            logger.warning(
                "Primary provider rate limit exceeded (HTTP %s); falling back to fallback provider "
                "(base_url=%s, model=%s)",
                error.status_code,
                self.fallback_base_url,
                self.fallback_chat_model,
            )

            try:
                answer = self._complete_chat(
                    fallback_client,
                    self.fallback_chat_model,
                    prompt,
                    context,
                )
            except OpenAIError as fallback_error:
                raise ProviderError("Chat completion request failed") from fallback_error

            logger.info("AI fallback provider responded (model=%s)", self.fallback_chat_model)
            return answer
        except OpenAIError as error:
            raise ProviderError("Chat completion request failed") from error
        except Exception as error:
            logger.warning("Chat completion request failed (%s)", type(error).__name__)
            raise ProviderError("Chat completion request failed") from error
