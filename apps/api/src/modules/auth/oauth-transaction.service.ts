import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";

import { OAUTH_TRANSACTION_TTL_MS } from "../../common/auth/auth.constants";
import { TokenCipher } from "../../common/security/token-cipher";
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
  constructor(@Inject(TokenCipher) private readonly cipher: TokenCipher) {}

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
      return this.normalize(JSON.parse(Buffer.from(value, "base64url").toString("utf8")), now);
    } catch {
      return null;
    }
  }

  createState(transaction: OAuthTransaction): string {
    return Buffer.from(this.cipher.encrypt(JSON.stringify(transaction)), "utf8").toString(
      "base64url",
    );
  }

  parseState(value: string | undefined, now = Date.now()): OAuthTransaction | null {
    if (!value) {
      return null;
    }

    try {
      const encoded = Buffer.from(value, "base64url").toString("utf8");
      return this.normalize(JSON.parse(this.cipher.decrypt(encoded)), now);
    } catch {
      return null;
    }
  }

  parseIntentFromState(value: string | undefined): OAuthIntent {
    return this.parseState(value)?.intent ?? "login";
  }

  private normalize(value: unknown, now: number): OAuthTransaction | null {
    if (!isOAuthTransaction(value)) {
      return null;
    }

    if (now - value.issuedAt > OAUTH_TRANSACTION_TTL_MS || value.issuedAt > now + 60_000) {
      return null;
    }

    if (value.intent === "link" && !value.linkUserId) {
      return null;
    }

    return {
      codeVerifier: value.codeVerifier,
      intent: value.intent,
      issuedAt: value.issuedAt,
      ...(value.linkUserId ? { linkUserId: value.linkUserId } : {}),
      nonce: value.nonce,
      redirectPath: sanitizeRedirectPath(value.redirectPath),
      state: value.state,
    };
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
