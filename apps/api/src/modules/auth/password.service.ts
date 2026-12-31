import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { promisify } from "node:util";

import { Injectable } from "@nestjs/common";

const scryptAsync = promisify(scrypt) as {
  (password: string, salt: Buffer, keylen: number): Promise<Buffer>;
  (password: string, salt: Buffer, keylen: number, options: ScryptOptions): Promise<Buffer>;
};

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const HASH_PREFIX = "scrypt";
const COST = 32_768;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 1;
const MAX_MEMORY = 64 * 1024 * 1024;

const CURRENT_OPTIONS: ScryptOptions = {
  N: COST,
  r: BLOCK_SIZE,
  p: PARALLELIZATION,
  maxmem: MAX_MEMORY,
};

interface ParsedHash {
  salt: Buffer;
  expected: Buffer;
  options: ScryptOptions | undefined;
  current: boolean;
}

function parse(encoded: string): ParsedHash | null {
  const parts = encoded.split("$");

  if (parts[0] !== HASH_PREFIX) {
    return null;
  }

  let saltHex: string | undefined;
  let keyHex: string | undefined;
  let options: ScryptOptions | undefined;
  let current = false;

  if (parts.length === 3) {
    [saltHex, keyHex] = [parts[1], parts[2]];
  } else if (parts.length === 6) {
    const [cost, blockSize, parallelization] = parts.slice(1, 4).map(Number);
    if (
      !Number.isSafeInteger(cost) ||
      !Number.isSafeInteger(blockSize) ||
      !Number.isSafeInteger(parallelization) ||
      cost === undefined ||
      blockSize === undefined ||
      parallelization === undefined ||
      cost < 1024 ||
      blockSize < 1 ||
      parallelization < 1
    ) {
      return null;
    }
    options = { N: cost, r: blockSize, p: parallelization, maxmem: MAX_MEMORY };
    current = cost === COST && blockSize === BLOCK_SIZE && parallelization === PARALLELIZATION;
    [saltHex, keyHex] = [parts[4], parts[5]];
  } else {
    return null;
  }

  const salt = Buffer.from(saltHex ?? "", "hex");
  const expected = Buffer.from(keyHex ?? "", "hex");

  if (
    salt.length !== SALT_LENGTH ||
    expected.length !== KEY_LENGTH ||
    salt.toString("hex") !== saltHex ||
    expected.toString("hex") !== keyHex
  ) {
    return null;
  }

  return { salt, expected, options, current };
}

/*
 * Password hashes are self-describing: scrypt$N$r$p$salt$derived, all numeric parameters and
 * hex. Legacy three-part hashes remain verifiable so existing accounts keep working, but are
 * rehashed at the next successful sign-in. Verification rejects malformed encodings before
 * deriving a key.
 */
@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const derived = await scryptAsync(password, salt, KEY_LENGTH, CURRENT_OPTIONS);

    return `${HASH_PREFIX}$${COST}$${BLOCK_SIZE}$${PARALLELIZATION}$${salt.toString(
      "hex",
    )}$${derived.toString("hex")}`;
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    const parsed = parse(encoded);
    if (!parsed) {
      return false;
    }

    const actual = parsed.options
      ? await scryptAsync(password, parsed.salt, KEY_LENGTH, parsed.options)
      : await scryptAsync(password, parsed.salt, KEY_LENGTH);

    return actual.length === parsed.expected.length && timingSafeEqual(actual, parsed.expected);
  }

  needsRehash(encoded: string): boolean {
    return parse(encoded)?.current !== true;
  }
}
