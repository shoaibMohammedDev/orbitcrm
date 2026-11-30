from __future__ import annotations

from functools import lru_cache

from providers.base import ChatProvider, EmbeddingProvider
from providers.openai_compatible import OpenAICompatibleProvider


@lru_cache(maxsize=1)
def _provider() -> OpenAICompatibleProvider:
    return OpenAICompatibleProvider.from_env()


def get_embedding_provider() -> EmbeddingProvider:
    return _provider()


def get_chat_provider() -> ChatProvider:
    return _provider()
