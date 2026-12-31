import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const AI_TOKEN_SCOPES = ["ai:query", "ai:ingest"] as const;

export type AiTokenScope = (typeof AI_TOKEN_SCOPES)[number];

export type AiTokenClaims = {
  exp: number;
  iat: number;
  jti: string;
  scope: AiTokenScope;
  workspace_id: string;
};

const TOKEN_VERSION = "v1";
const DEFAULT_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 300;
const CLOCK_SKEW_SECONDS = 5;
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Issues a short-lived HMAC-SHA256 token that binds a workspace id and a single AI operation scope.
 *
 * @remarks The shared `AI_INTERNAL_TOKEN` is used only as the signing key; the Python AI service
 * verifies the signature and derives the tenant from the token claims instead of trusting the
 * request body.
 */
export function signAiToken(
  secret: string,
  workspaceId: string,
  scope: AiTokenScope,
  options: { jti?: string; now?: number; ttlSeconds?: number } = {},
): string {
  const issuedAt = options.now ?? nowSeconds();
  const ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  const claims: AiTokenClaims = {
    exp: issuedAt + ttlSeconds,
    iat: issuedAt,
    jti: options.jti ?? randomBytes(16).toString("base64url"),
    scope,
    workspace_id: workspaceId,
  };

  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signingInput = `${TOKEN_VERSION}.${payload}`;
  const signature = createHmac("sha256", secret).update(signingInput).digest("base64url");

  return `${signingInput}.${signature}`;
}

export function verifyAiToken(
  secret: string,
  token: string,
  expectedScope: AiTokenScope,
  options: { now?: number } = {},
): AiTokenClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [version, payload, signature] = parts;
  if (version !== TOKEN_VERSION || !payload || !signature || !SIGNATURE_PATTERN.test(signature)) {
    return null;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(`${version}.${payload}`)
    .digest("base64url");
  const provided = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);

  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null;
  }

  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (!isAiTokenClaims(claims) || claims.scope !== expectedScope) {
    return null;
  }

  const now = options.now ?? nowSeconds();
  if (claims.iat > now + CLOCK_SKEW_SECONDS) {
    return null;
  }
  if (claims.exp + CLOCK_SKEW_SECONDS < now) {
    return null;
  }
  if (claims.exp <= claims.iat || claims.exp - claims.iat > MAX_TTL_SECONDS) {
    return null;
  }

  return claims;
}

function isAiTokenClaims(value: unknown): value is AiTokenClaims {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.workspace_id === "string" &&
    record.workspace_id.length > 0 &&
    typeof record.scope === "string" &&
    (AI_TOKEN_SCOPES as readonly string[]).includes(record.scope) &&
    typeof record.iat === "number" &&
    Number.isInteger(record.iat) &&
    typeof record.exp === "number" &&
    Number.isInteger(record.exp) &&
    typeof record.jti === "string" &&
    record.jti.length > 0 &&
    record.jti.length <= 128
  );
}
