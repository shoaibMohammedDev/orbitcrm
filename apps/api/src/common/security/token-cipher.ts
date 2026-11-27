import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION = "v1";

/*
 * Tokens are encrypted with AES-256-GCM. The configured key string is reduced to 32 bytes with
 * SHA-256, and each ciphertext carries a fresh IV and auth tag, which final() verifies on
 * decryption. Three-part ciphertext written before the version prefix was introduced is still
 * accepted so stored tokens survive deployment.
 */
export class TokenCipher {
  constructor(private readonly key: string) {}

  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.digest(), iv);
    const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [
      VERSION,
      iv.toString("base64"),
      tag.toString("base64"),
      encrypted.toString("base64"),
    ].join(":");
  }

  decrypt(encoded: string): string {
    const parts = encoded.split(":");
    const legacy = parts.length === 3;
    const version = legacy ? VERSION : parts[0];
    const ivPart = legacy ? parts[0] : parts[1];
    const tagPart = legacy ? parts[1] : parts[2];
    const dataPart = legacy ? parts[2] : parts[3];

    if (version !== VERSION || !ivPart || !tagPart || !dataPart) {
      throw new Error("Invalid encrypted token");
    }

    const decipher = createDecipheriv("aes-256-gcm", this.digest(), Buffer.from(ivPart, "base64"));
    decipher.setAuthTag(Buffer.from(tagPart, "base64"));

    return Buffer.concat([
      decipher.update(Buffer.from(dataPart, "base64")),
      decipher.final(),
    ]).toString("utf8");
  }

  // WARNING: Ciphertext carries no key identifier, so rotating the configured key makes every
  // previously stored token undecryptable.
  private digest(): Buffer {
    return createHash("sha256").update(this.key).digest();
  }
}
