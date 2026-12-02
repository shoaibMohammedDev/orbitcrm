from __future__ import annotations

import unittest

from providers.base import ProviderError
from providers.gemini import GeminiProvider


class FailingModels:
    def embed_content(self, **_kwargs: object) -> object:
        raise TimeoutError("provider timeout")

    def generate_content(self, **_kwargs: object) -> object:
        raise TimeoutError("provider timeout")


class FailingClient:
    models = FailingModels()


def failing_provider() -> GeminiProvider:
    provider = GeminiProvider.__new__(GeminiProvider)
    provider.embedding_model = "gemini-embedding-001"
    provider.chat_model = "gemini-3.5-flash-lite"
    provider.embedding_dimension = 768
    provider.embedding_batch_size = 64
    provider.temperature = 0.2
    provider.max_output_tokens = 128
    provider._client = FailingClient()
    return provider


class ProviderErrorTests(unittest.TestCase):
    def test_embedding_transport_errors_are_wrapped(self) -> None:
        with self.assertRaises(ProviderError):
            failing_provider().embed_text("question")

    def test_chat_transport_errors_are_wrapped(self) -> None:
        with self.assertRaises(ProviderError):
            failing_provider().generate_completion("question", "context")


if __name__ == "__main__":
    unittest.main()
