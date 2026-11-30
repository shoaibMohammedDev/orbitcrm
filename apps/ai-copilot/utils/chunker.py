from __future__ import annotations

import re

_PARAGRAPH_SEPARATOR = re.compile(r"\n\s*\n")


def _split_long_text(text: str, chunk_size: int, overlap: int) -> list[str]:
    step = chunk_size - overlap
    chunks: list[str] = []
    start = 0
    length = len(text)

    while start < length:
        end = min(start + chunk_size, length)
        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= length:
            break

        start += step

    return chunks


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    if chunk_size <= 0:
        raise ValueError("chunk_size must be a positive integer")
    if overlap < 0:
        raise ValueError("overlap must be zero or a positive integer")
    if overlap >= chunk_size:
        raise ValueError("overlap must be smaller than chunk_size")

    if not text or not text.strip():
        return []

    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    paragraphs = [
        paragraph.strip()
        for paragraph in _PARAGRAPH_SEPARATOR.split(normalized)
        if paragraph.strip()
    ]

    chunks: list[str] = []

    for paragraph in paragraphs:
        if len(paragraph) <= chunk_size:
            chunks.append(paragraph)
        else:
            chunks.extend(_split_long_text(paragraph, chunk_size, overlap))

    return chunks
