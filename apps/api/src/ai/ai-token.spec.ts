import { signAiToken, verifyAiToken } from "./ai-token";

const SECRET = "internal-token-for-tests-0123456789abcdef";
const WORKSPACE_A = "11111111-1111-4111-8111-111111111111";
const WORKSPACE_B = "22222222-2222-4222-8222-222222222222";

describe("AI internal tokens", () => {
  it("signs and verifies workspace- and scope-bound claims", () => {
    const token = signAiToken(SECRET, WORKSPACE_A, "ai:query", {
      jti: "nonce-1",
      now: 1_000,
      ttlSeconds: 60,
    });

    expect(verifyAiToken(SECRET, token, "ai:query", { now: 1_030 })).toEqual({
      exp: 1_060,
      iat: 1_000,
      jti: "nonce-1",
      scope: "ai:query",
      workspace_id: WORKSPACE_A,
    });
  });

  it("rejects a token presented for the wrong scope or another workspace's secret", () => {
    const token = signAiToken(SECRET, WORKSPACE_A, "ai:query", { now: 1_000 });

    expect(verifyAiToken(SECRET, token, "ai:ingest", { now: 1_010 })).toBeNull();
    expect(
      verifyAiToken("another-secret-that-is-long-enough-123456", token, "ai:query"),
    ).toBeNull();
  });

  it("rejects reused tokens once they expire beyond the clock-skew window", () => {
    const token = signAiToken(SECRET, WORKSPACE_B, "ai:ingest", { now: 1_000, ttlSeconds: 60 });

    expect(verifyAiToken(SECRET, token, "ai:ingest", { now: 1_065 })).not.toBeNull();
    expect(verifyAiToken(SECRET, token, "ai:ingest", { now: 1_066 })).toBeNull();
  });

  it("rejects tokens issued in the future or with an excessive lifetime", () => {
    const future = signAiToken(SECRET, WORKSPACE_A, "ai:query", { now: 2_000 });
    expect(verifyAiToken(SECRET, future, "ai:query", { now: 1_900 })).toBeNull();

    const longLived = signAiToken(SECRET, WORKSPACE_A, "ai:query", {
      now: 1_000,
      ttlSeconds: 600,
    });
    expect(verifyAiToken(SECRET, longLived, "ai:query", { now: 1_010 })).toBeNull();
  });

  it("rejects tampered payloads and malformed tokens", () => {
    const token = signAiToken(SECRET, WORKSPACE_A, "ai:query", { now: 1_000 });
    const [version, payload, signature] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({
        exp: 1_060,
        iat: 1_000,
        jti: "forged",
        scope: "ai:query",
        workspace_id: WORKSPACE_B,
      }),
      "utf8",
    ).toString("base64url");

    expect(
      verifyAiToken(SECRET, `${version}.${forgedPayload}.${signature}`, "ai:query", { now: 1_010 }),
    ).toBeNull();
    expect(verifyAiToken(SECRET, `${version}.${payload}`, "ai:query", { now: 1_010 })).toBeNull();
    expect(verifyAiToken(SECRET, "not-a-token", "ai:query", { now: 1_010 })).toBeNull();
    expect(
      verifyAiToken(SECRET, `v2.${payload}.${signature}`, "ai:query", { now: 1_010 }),
    ).toBeNull();
  });
});
