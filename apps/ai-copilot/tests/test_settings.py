from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from main import Settings

VALID_ENV = {
    "AI_INTERNAL_TOKEN": "x" * 32,
    "DATABASE_URL": "postgresql://user:pass@localhost:5432/db",
}


class SettingsTests(unittest.TestCase):
    def test_defaults_match_the_database_schema(self) -> None:
        with patch.dict(os.environ, VALID_ENV, clear=True):
            settings = Settings.from_env()

        self.assertEqual(settings.embedding_dimension, 768)
        self.assertEqual(settings.chunk_size, 500)
        self.assertEqual(settings.chunk_overlap, 50)
        self.assertEqual(settings.top_k, 3)

    def test_short_internal_token_is_rejected(self) -> None:
        env = {**VALID_ENV, "AI_INTERNAL_TOKEN": "too-short"}

        with patch.dict(os.environ, env, clear=True), self.assertRaises(RuntimeError):
            Settings.from_env()

    def test_invalid_top_k_is_rejected(self) -> None:
        for value in ("0", "11"):
            with self.subTest(value=value):
                env = {**VALID_ENV, "AI_TOP_K": value}
                with patch.dict(os.environ, env, clear=True), self.assertRaises(RuntimeError):
                    Settings.from_env()

    def test_invalid_chunk_overlap_is_rejected(self) -> None:
        env = {**VALID_ENV, "CHUNK_SIZE": "100", "CHUNK_OVERLAP": "100"}

        with patch.dict(os.environ, env, clear=True), self.assertRaises(RuntimeError):
            Settings.from_env()


if __name__ == "__main__":
    unittest.main()
