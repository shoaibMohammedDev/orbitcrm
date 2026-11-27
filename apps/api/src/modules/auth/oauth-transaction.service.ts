import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { OAUTH_TRANSACTION_TTL_MS } from "../../common/auth/auth.constants";
import { sanitizeRedirectPath } from "@orbitcrm/validation";

export type OAuthIntent = "link" | "login";

export interface OAuthTransaction {
  codeVerifier: string;
  intent: OAuthIntent;
  issuedAt: number;
  linkUserId?: string;
  nonce: string;
  redirectPath: string;
  state: string;
}

export interface CreateOAuthTransactionInput {
  intent: OAuthIntent;
  linkUserId?: string;
  now?: number;
  redirectPath: string;
}

export function createCodeVerifier(): string {
  return randomBytes(32).toString("base64url");
}

// PKCE S256: the challenge is the base64url-encoded SHA-256 digest of the verifier.
export function createCodeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

// Constant-time comparison for state and nonce; timingSafeEqual requires equal-length inputs,
// so a length mismatch is rejected first.
export function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

@Injectable()
export class OAuthTransactionService {
  create(input: CreateOAuthTransactionInput): OAuthTransaction {
    const transaction: OAuthTransaction = {
      codeVerifier: createCodeVerifier(),
      intent: input.intent,
      issuedAt: input.now ?? Date.now(),
      nonce: randomBytes(32).toString("base64url"),
      redirectPath: sanitizeRedirectPath(input.redirectPath),
      state: randomBytes(32).toString("base64url"),
    };

    if (input.intent === "link" && input.linkUserId) {
      transaction.linkUserId = input.linkUserId;
    }

    return transaction;
  }

  serialize(transaction: OAuthTransaction): string {
    return Buffer.from(JSON.stringify(transaction), "utf8").toString("base64url");
  }

  parse(value: string | undefined, now = Date.now()): OAuthTransaction | null {
    if (!value) {
      return null;
    }

    try {
      const decoded = Buffer.from(value, "base64url").toString("utf8");
      const parsed: unknown = JSON.parse(decoded);

      if (!isOAuthTransaction(parsed)) {
        return null;
      }

      // Transactions expire after ten minutes; a small future tolerance absorbs client clock skew.
      if (now - parsed.issuedAt > OAUTH_TRANSACTION_TTL_MS || parsed.issuedAt > now + 60_000) {
        return null;
      }

      if (parsed.intent === "link" && !parsed.linkUserId) {
        return null;
      }

      return {
        codeVerifier: parsed.codeVerifier,
        intent: parsed.intent,
        issuedAt: parsed.issuedAt,
        ...(parsed.linkUserId ? { linkUserId: parsed.linkUserId } : {}),
        nonce: parsed.nonce,
        redirectPath: sanitizeRedirectPath(parsed.redirectPath),
        state: parsed.state,
      };
    } catch {
      return null;
    }
  }

  parseIntent(value: string | undefined): OAuthIntent {
    return this.parse(value)?.intent ?? "login";
  }
}

// The transaction travels in a client-held cookie, so its structure is validated before use.
function isOAuthTransaction(value: unknown): value is OAuthTransaction {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const intent = record.intent;

  return (
    typeof record.codeVerifier === "string" &&
    record.codeVerifier.length >= 32 &&
    (intent === "login" || intent === "link") &&
    typeof record.issuedAt === "number" &&
    Number.isFinite(record.issuedAt) &&
    (record.linkUserId === undefined || typeof record.linkUserId === "string") &&
    typeof record.nonce === "string" &&
    record.nonce.length >= 32 &&
    typeof record.redirectPath === "string" &&
    typeof record.state === "string" &&
    record.state.length >= 32
  );
}
