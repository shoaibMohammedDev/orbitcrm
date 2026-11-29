import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const CURRENT_VERSION = "v2";
const LEGACY_VERSION = "v1";

function digest(key: string): Buffer {
  return createHash("sha256").update(key).digest();
}

function keyId(key: string): string {
  return digest(key).toString("hex").slice(0, 12);
}

/*
 * Tokens are encrypted with AES-256-GCM. Each key has a short identifier so keys can be
 * rotated without invalidating stored ciphertext. v1 tokens (with or without the version
 * prefix) remain decryptable and are tried against every configured key.
 */
export class TokenCipher {
  private readonly keys: Map<string, Buffer>;
  private readonly currentKid: string;

  constructor(primaryKey: string, previousKeys: string[] = []) {
    this.keys = new Map();

    for (const key of [primaryKey, ...previousKeys]) {
      this.keys.set(keyId(key), digest(key));
    }

    this.currentKid = keyId(primaryKey);
  }

  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.keys.get(this.currentKid) as Buffer, iv);
    const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);

    return [
      CURRENT_VERSION,
      this.currentKid,
      iv.toString("base64"),
      cipher.getAuthTag().toString("base64"),
      encrypted.toString("base64"),
    ].join(":");
  }

  decrypt(encoded: string): string {
    const parts = encoded.split(":");
    let ivPart: string | undefined;
    let tagPart: string | undefined;
    let dataPart: string | undefined;
    let candidates: Buffer[];

    if (parts[0] === CURRENT_VERSION && parts.length === 5) {
      const known = this.keys.get(parts[1] ?? "");
      candidates = known ? [known] : [...this.keys.values()];
      [, , ivPart, tagPart, dataPart] = parts;
    } else {
      const legacy = parts.length === 3;
      const version = legacy ? LEGACY_VERSION : parts[0];

      if (version !== LEGACY_VERSION) {
        throw new Error("Invalid encrypted token");
      }

      ivPart = legacy ? parts[0] : parts[1];
      tagPart = legacy ? parts[1] : parts[2];
      dataPart = legacy ? parts[2] : parts[3];
      candidates = [...this.keys.values()];
    }

    if (!ivPart || !tagPart || !dataPart) {
      throw new Error("Invalid encrypted token");
    }

    for (const key of candidates) {
      try {
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivPart, "base64"));
        decipher.setAuthTag(Buffer.from(tagPart, "base64"));

        return Buffer.concat([
          decipher.update(Buffer.from(dataPart, "base64")),
          decipher.final(),
        ]).toString("utf8");
      } catch {
        // Try the next key in the ring.
      }
    }

    throw new Error("Invalid encrypted token");
  }
}
