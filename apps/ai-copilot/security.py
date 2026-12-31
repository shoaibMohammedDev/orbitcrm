from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
import uuid
from dataclasses import dataclass

TOKEN_VERSION = "v1"
TOKEN_DEFAULT_TTL_SECONDS = 60
TOKEN_MAX_TTL_SECONDS = 300
TOKEN_CLOCK_SKEW_SECONDS = 5
TOKEN_MAX_LENGTH = 4096
_B64URL_ALPHABET = frozenset(
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
)


class TokenError(Exception):
    """Raised when an internal AI token is missing, malformed, or invalid."""


@dataclass(frozen=True)
class VerifiedToken:
    workspace_id: str
    scope: str


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    if not encoded or any(char not in _B64URL_ALPHABET for char in encoded):
        raise TokenError("Token contains invalid characters")

    try:
        return base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
    except (TypeError, ValueError) as error:
        raise TokenError("Token encoding is malformed") from error


def _sign(secret: str, signing_input: str) -> str:
    digest = hmac.new(
        secret.encode("utf-8"), signing_input.encode("ascii"), hashlib.sha256
    ).digest()
    return _b64url_encode(digest)


def sign_token(
    secret: str,
    workspace_id: str,
    scope: str,
    *,
    now: float | None = None,
    ttl_seconds: int = TOKEN_DEFAULT_TTL_SECONDS,
    jti: str | None = None,
) -> str:
    """Issues a short-lived HMAC token bound to a workspace and a single AI operation."""

    issued_at = int(time.time() if now is None else now)
    claims = {
        "exp": issued_at + ttl_seconds,
        "iat": issued_at,
        "jti": jti or secrets.token_urlsafe(16),
        "scope": scope,
        "workspace_id": str(uuid.UUID(workspace_id)),
    }
    payload = _b64url_encode(
        json.dumps(claims, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    signing_input = f"{TOKEN_VERSION}.{payload}"
    return f"{signing_input}.{_sign(secret, signing_input)}"


def verify_signed_token(
    token: str,
    secret: str,
    expected_scope: str,
    *,
    now: float | None = None,
) -> VerifiedToken:
    """Verifies signature, scope, and lifetime, returning the workspace bound to the token."""

    if not isinstance(token, str) or not token or len(token) > TOKEN_MAX_LENGTH:
        raise TokenError("Token is missing or too large")

    parts = token.split(".")
    if len(parts) != 3:
        raise TokenError("Token has an invalid format")

    version, payload, signature = parts
    if version != TOKEN_VERSION:
        raise TokenError("Unsupported token version")

    expected_signature = _sign(secret, f"{version}.{payload}")
    if not hmac.compare_digest(signature, expected_signature):
        raise TokenError("Token signature is invalid")

    claims = _decode_claims(payload)
    workspace_id = _validate_claims(claims, expected_scope, now)
    return VerifiedToken(workspace_id=workspace_id, scope=expected_scope)


def _decode_claims(payload: str) -> dict[str, object]:
    try:
        decoded = json.loads(_b64url_decode(payload).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
        raise TokenError("Token payload is malformed") from error

    if not isinstance(decoded, dict):
        raise TokenError("Token payload must be an object")

    return decoded


def _validate_claims(
    claims: dict[str, object], expected_scope: str, now: float | None
) -> str:
    current_time = time.time() if now is None else now

    workspace_raw = claims.get("workspace_id")
    if not isinstance(workspace_raw, str):
        raise TokenError("Token workspace claim is missing")

    try:
        workspace_id = str(uuid.UUID(workspace_raw))
    except ValueError as error:
        raise TokenError("Token workspace claim is invalid") from error

    scope = claims.get("scope")
    if not isinstance(scope, str) or not hmac.compare_digest(scope, expected_scope):
        raise TokenError("Token scope is invalid")

    issued_at = claims.get("iat")
    expires_at = claims.get("exp")
    if type(issued_at) is not int or type(expires_at) is not int:
        raise TokenError("Token timestamps are invalid")

    if issued_at > current_time + TOKEN_CLOCK_SKEW_SECONDS:
        raise TokenError("Token was issued in the future")
    if expires_at + TOKEN_CLOCK_SKEW_SECONDS < current_time:
        raise TokenError("Token has expired")
    if expires_at <= issued_at or expires_at - issued_at > TOKEN_MAX_TTL_SECONDS:
        raise TokenError("Token lifetime is invalid")

    jti = claims.get("jti")
    if not isinstance(jti, str) or not 1 <= len(jti) <= 128:
        raise TokenError("Token nonce is invalid")

    return workspace_id
