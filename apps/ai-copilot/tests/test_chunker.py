from __future__ import annotations

import unittest

from utils.chunker import chunk_text


class ChunkerTests(unittest.TestCase):
    def test_empty_text_returns_no_chunks(self) -> None:
        self.assertEqual(chunk_text("", chunk_size=100, overlap=10), [])
        self.assertEqual(chunk_text("   \n\n  ", chunk_size=100, overlap=10), [])

    def test_short_paragraphs_are_kept_whole(self) -> None:
        chunks = chunk_text("First paragraph.\n\nSecond paragraph.", chunk_size=100, overlap=10)
        self.assertEqual(chunks, ["First paragraph.", "Second paragraph."])

    def test_long_text_is_split_with_overlap(self) -> None:
        chunks = chunk_text("a" * 250, chunk_size=100, overlap=20)
        self.assertEqual(len(chunks), 3)
        self.assertTrue(all(len(chunk) <= 100 for chunk in chunks))
        self.assertTrue(chunks[0].endswith("a" * 20))

    def test_invalid_arguments_are_rejected(self) -> None:
        with self.assertRaises(ValueError):
            chunk_text("text", chunk_size=0)
        with self.assertRaises(ValueError):
            chunk_text("text", chunk_size=100, overlap=-1)
        with self.assertRaises(ValueError):
            chunk_text("text", chunk_size=100, overlap=100)


if __name__ == "__main__":
    unittest.main()
