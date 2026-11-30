from __future__ import annotations

from typing import Protocol


class ProviderError(RuntimeError):
    """Raised when an AI provider call fails."""


class EmbeddingProvider(Protocol):
    def embed_text(self, text: str) -> list[float]:
        ...

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        ...


class ChatProvider(Protocol):
    def generate_completion(self, prompt: str, context: str) -> str:
        ...
