import { createHash } from "node:crypto";

import { OAUTH_TRANSACTION_TTL_MS } from "../../common/auth/auth.constants";
import { TokenCipher } from "../../common/security/token-cipher";
import {
  createCodeChallenge,
  OAuthTransactionService,
  safeEqual,
} from "./oauth-transaction.service";

describe("OAuthTransactionService", () => {
  const service = new OAuthTransactionService(
    new TokenCipher("oauth-transaction-test-encryption-key"),
  );

  it("round-trips a login transaction and creates high-entropy values", () => {
    const transaction = service.create({
      intent: "login",
      redirectPath: "/pipeline?view=board",
    });
    const parsed = service.parse(service.serialize(transaction));

    expect(parsed).toEqual(transaction);
    expect(transaction.state.length).toBeGreaterThanOrEqual(32);
    expect(transaction.codeVerifier.length).toBeGreaterThanOrEqual(32);
    expect(transaction.nonce.length).toBeGreaterThanOrEqual(32);
    expect(transaction.linkUserId).toBeUndefined();
  });

  it("round-trips a transaction through an authenticated, URL-safe state token", () => {
    const transaction = service.create({
      intent: "login",
      redirectPath: "/pipeline?view=board",
    });
    const state = service.createState(transaction);

    expect(state).not.toMatch(/[+/=]/);
    expect(service.parseState(state)).toEqual(transaction);
    expect(service.parseIntentFromState(state)).toBe("login");
  });

  it("rejects tampered state tokens", () => {
    const transaction = service.create({ intent: "login", redirectPath: "/dashboard" });
    const state = service.createState(transaction);
    const tampered = `${state[0] === "A" ? "B" : "A"}${state.slice(1)}`;

    expect(service.parseState(tampered)).toBeNull();
  });

  it("rejects expired state tokens", () => {
    const now = Date.now();
    const transaction = service.create({
      intent: "login",
      now: now - OAUTH_TRANSACTION_TTL_MS - 1,
      redirectPath: "/dashboard",
    });

    expect(service.parseState(service.createState(transaction), now)).toBeNull();
  });

  it("rejects expired transactions and transactions from the future", () => {
    const now = Date.now();
    const expired = service.create({
      intent: "login",
      now: now - OAUTH_TRANSACTION_TTL_MS - 1,
      redirectPath: "/dashboard",
    });

    expect(service.parse(service.serialize(expired), now)).toBeNull();
    expect(
      service.parse(
        service.serialize(
          service.create({ intent: "login", now: now + 120_000, redirectPath: "/dashboard" }),
        ),
        now,
      ),
    ).toBeNull();
  });

  it("rejects malformed, forged, and link transactions without a user", () => {
    expect(service.parse("not-a-transaction")).toBeNull();

    const link = service.create({
      intent: "link",
      linkUserId: "user-1",
      redirectPath: "/dashboard",
    });
    const withoutUser = { ...link };
    delete withoutUser.linkUserId;
    const forged = Buffer.from(JSON.stringify(withoutUser), "utf8").toString("base64url");

    expect(service.parse(forged)).toBeNull();
  });

  it("sanitizes untrusted redirect paths", () => {
    const unsafePaths = [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/dashboard\r\nLocation: https://evil.example",
      "",
    ];

    for (const redirectPath of unsafePaths) {
      expect(service.create({ intent: "login", redirectPath }).redirectPath).toBe("/dashboard");
    }
  });

  it("computes S256 PKCE challenges and compares values safely", () => {
    const verifier = "a".repeat(64);
    const expected = createHash("sha256").update(verifier).digest("base64url");

    expect(createCodeChallenge(verifier)).toBe(expected);
    expect(safeEqual("same-value", "same-value")).toBe(true);
    expect(safeEqual("same-value", "different-value")).toBe(false);
    expect(safeEqual("short", "longer-value")).toBe(false);
  });
});
