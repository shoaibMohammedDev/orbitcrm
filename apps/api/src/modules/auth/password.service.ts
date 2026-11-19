import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { Injectable } from "@nestjs/common";

const deriveKey = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const HASH_PREFIX = "scrypt";

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const derived = await deriveKey(password, salt, KEY_LENGTH);

    return `${HASH_PREFIX}$${salt.toString("hex")}$${derived.toString("hex")}`;
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    const parts = encoded.split("$");

    if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
      return false;
    }

    const salt = Buffer.from(parts[1] ?? "", "hex");
    const expected = Buffer.from(parts[2] ?? "", "hex");

    if (salt.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) {
      return false;
    }

    const actual = await deriveKey(password, salt, KEY_LENGTH);

    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
