from __future__ import annotations

import os
from functools import lru_cache

from providers.base import ChatProvider, EmbeddingProvider, RAGProvider
from providers.openai_compatible import OpenAICompatibleProvider


def _provider_kind() -> str:
    configured = os.environ.get("AI_PROVIDER", "").strip().lower()

    if configured:
        return configured

    return "gemini" if os.environ.get("GEMINI_API_KEY") else "openai"


@lru_cache(maxsize=1)
def _provider() -> RAGProvider:
    kind = _provider_kind()

    if kind == "gemini":
        from providers.gemini import GeminiProvider

        return GeminiProvider.from_env()

    if kind == "openai":
        return OpenAICompatibleProvider.from_env()

    raise RuntimeError(f"Unsupported AI_PROVIDER: {kind!r} (expected 'gemini' or 'openai')")


def get_embedding_provider() -> EmbeddingProvider:
    return _provider()


def get_chat_provider() -> ChatProvider:
    return _provider()
