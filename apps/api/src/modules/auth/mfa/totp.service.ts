import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { Injectable } from "@nestjs/common";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_MS = 30_000;

@Injectable()
export class TotpService {
  generateSecret(): string {
    return base32Encode(randomBytes(20));
  }

  otpauthUri(email: string, secret: string): string {
    const label = encodeURIComponent(`OrbitCRM:${email}`);
    const issuer = encodeURIComponent("OrbitCRM");

    return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
  }

  verify(secret: string, token: string, window = 1): boolean {
    if (!/^\d{6}$/.test(token)) {
      return false;
    }

    const counter = Math.floor(Date.now() / STEP_MS);
    const provided = Buffer.from(token, "ascii");

    for (let offset = -window; offset <= window; offset += 1) {
      const candidate = Buffer.from(this.codeFor(secret, counter + offset), "ascii");

      if (timingSafeEqual(candidate, provided)) {
        return true;
      }
    }

    return false;
  }

  private codeFor(secret: string, counter: number): string {
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(counter));
    const digest = createHmac("sha1", base32Decode(secret)).update(buffer).digest();
    const offset = (digest[digest.length - 1] as number) & 0x0f;
    const value =
      (((digest[offset] as number) & 0x7f) << 24) |
      ((digest[offset + 1] as number) << 16) |
      ((digest[offset + 2] as number) << 8) |
      (digest[offset + 3] as number);

    return String(value % 1_000_000).padStart(6, "0");
  }
}

function base32Encode(input: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
      value &= (1 << bits) - 1;
    }
  }

  if (bits > 0) {
    output += ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(input: string): Buffer {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const character of input.toUpperCase().replace(/=+$/, "")) {
    const index = ALPHABET.indexOf(character);

    if (index < 0) {
      throw new Error("Invalid TOTP secret");
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
      value &= (1 << bits) - 1;
    }
  }

  return Buffer.from(bytes);
}
