from __future__ import annotations

import base64
import hashlib
import hmac
import json
import unittest

from security import TokenError, sign_token, verify_signed_token

SECRET = "test-secret-0123456789abcdef0123456789"
OTHER_SECRET = "other-secret-0123456789abcdef01234567"
WORKSPACE_A = "11111111-1111-4111-8111-111111111111"
WORKSPACE_B = "22222222-2222-4222-8222-222222222222"


def forge_payload(payload: dict[str, object], secret: str) -> str:
    encoded = (
        base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        .rstrip(b"=")
        .decode("ascii")
    )
    signing_input = f"v1.{encoded}"
    signature = (
        base64.urlsafe_b64encode(
            hmac.new(secret.encode(), signing_input.encode(), hashlib.sha256).digest()
        )
        .rstrip(b"=")
        .decode("ascii")
    )
    return f"{signing_input}.{signature}"


class TokenTests(unittest.TestCase):
    def test_round_trip_binds_workspace_and_scope(self) -> None:
        token = sign_token(SECRET, WORKSPACE_A, "ai:query", now=1_000, jti="nonce-1")

        verified = verify_signed_token(token, SECRET, "ai:query", now=1_030)

        self.assertEqual(verified.workspace_id, WORKSPACE_A)
        self.assertEqual(verified.scope, "ai:query")

    def test_rejects_wrong_scope_secret_and_workspace(self) -> None:
        token = sign_token(SECRET, WORKSPACE_A, "ai:query", now=1_000)
        other_workspace_token = sign_token(SECRET, WORKSPACE_B, "ai:query", now=1_000)

        with self.assertRaises(TokenError):
            verify_signed_token(token, SECRET, "ai:ingest", now=1_010)
        with self.assertRaises(TokenError):
            verify_signed_token(token, OTHER_SECRET, "ai:query", now=1_010)
        verified = verify_signed_token(other_workspace_token, SECRET, "ai:query", now=1_010)
        self.assertEqual(verified.workspace_id, WORKSPACE_B)
        self.assertNotEqual(verified.workspace_id, WORKSPACE_A)
        with self.assertRaises(TokenError):
            verify_signed_token(SECRET, SECRET, "ai:query", now=1_010)

    def test_rejects_expired_future_and_overlong_tokens(self) -> None:
        expired = sign_token(SECRET, WORKSPACE_A, "ai:query", now=1_000, ttl_seconds=60)
        future = sign_token(SECRET, WORKSPACE_A, "ai:query", now=2_000)
        overlong = sign_token(SECRET, WORKSPACE_A, "ai:query", now=1_000, ttl_seconds=600)

        with self.assertRaises(TokenError):
            verify_signed_token(expired, SECRET, "ai:query", now=1_066)
        with self.assertRaises(TokenError):
            verify_signed_token(future, SECRET, "ai:query", now=1_900)
        with self.assertRaises(TokenError):
            verify_signed_token(overlong, SECRET, "ai:query", now=1_010)

    def test_rejects_tampered_payloads(self) -> None:
        token = sign_token(SECRET, WORKSPACE_A, "ai:query", now=1_000)
        _, _, signature = token.split(".")
        tampered_payload = forge_payload(
            {
                "exp": 1_060,
                "iat": 1_000,
                "jti": "forged",
                "scope": "ai:query",
                "workspace_id": WORKSPACE_B,
            },
            OTHER_SECRET,
        )

        with self.assertRaises(TokenError):
            verify_signed_token(
                f"{tampered_payload}.{signature}", SECRET, "ai:query", now=1_010
            )
        with self.assertRaises(TokenError):
            verify_signed_token("not-a-token", SECRET, "ai:query", now=1_010)

    def test_rejects_invalid_claim_shapes(self) -> None:
        base_claims: dict[str, object] = {
            "exp": 1_060,
            "iat": 1_000,
            "jti": "nonce",
            "scope": "ai:query",
            "workspace_id": WORKSPACE_A,
        }

        for patch in (
            {"workspace_id": "not-a-uuid"},
            {"jti": ""},
            {"iat": True},
            {"exp": 1_000},
            {"exp": 1_500},
        ):
            claims = {**base_claims, **patch}
            token = forge_payload(claims, SECRET)
            with self.assertRaises(TokenError, msg=f"patch {patch!r} should be rejected"):
                verify_signed_token(token, SECRET, "ai:query", now=1_010)


if __name__ == "__main__":
    unittest.main()
