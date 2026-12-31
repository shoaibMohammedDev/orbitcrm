import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

const header = Buffer.from("ORBITCRM-AEAD-v1\n");
const saltLength = 16;
const nonceLength = 12;
const tagLength = 16;
const keyLength = 32;
const iterations = 600000;

function getKey(salt) {
  const passphrase = process.env.BACKUP_PASSPHRASE;
  if (!passphrase) {
    throw new Error("BACKUP_PASSPHRASE is required");
  }
  return pbkdf2Sync(passphrase, salt, iterations, keyLength, "sha256");
}

async function writeChunk(chunk) {
  if (!process.stdout.write(chunk)) {
    await once(process.stdout, "drain");
  }
}

async function encrypt() {
  const salt = randomBytes(saltLength);
  const nonce = randomBytes(nonceLength);
  const cipher = createCipheriv("aes-256-gcm", getKey(salt), nonce);
  cipher.setAAD(Buffer.concat([header, salt, nonce]));
  await writeChunk(header);
  await writeChunk(salt);
  await writeChunk(nonce);
  for await (const chunk of process.stdin) {
    await writeChunk(cipher.update(chunk));
  }
  await writeChunk(cipher.final());
  await writeChunk(cipher.getAuthTag());
}

async function decrypt() {
  const directory = await mkdtemp(join(tmpdir(), "orbitcrm-restore-"));
  const plaintextPath = join(directory, "archive");
  try {
    const input = process.stdin;
    const prefixLength = header.length + saltLength + nonceLength;
    let prefix = Buffer.alloc(0);
    let pending = Buffer.alloc(0);
    let decipher;
    const output = createWriteStream(plaintextPath, { mode: 0o600 });

    for await (const chunk of input) {
      let remaining = chunk;
      if (!decipher) {
        const needed = prefixLength - prefix.length;
        prefix = Buffer.concat([prefix, remaining.subarray(0, needed)]);
        remaining = remaining.subarray(Math.min(needed, remaining.length));
        if (prefix.length < prefixLength) {
          continue;
        }
        if (!prefix.subarray(0, header.length).equals(header)) {
          throw new Error("Unsupported backup format");
        }
        const salt = prefix.subarray(header.length, header.length + saltLength);
        const nonce = prefix.subarray(header.length + saltLength);
        decipher = createDecipheriv("aes-256-gcm", getKey(salt), nonce);
        decipher.setAAD(prefix);
      }
      pending = Buffer.concat([pending, remaining]);
      if (pending.length > tagLength) {
        const ciphertextLength = pending.length - tagLength;
        const plaintext = decipher.update(pending.subarray(0, ciphertextLength));
        if (plaintext.length && !output.write(plaintext)) {
          await once(output, "drain");
        }
        pending = pending.subarray(ciphertextLength);
      }
    }

    if (!decipher || pending.length !== tagLength) {
      throw new Error("Invalid or incomplete authenticated backup");
    }
    decipher.setAuthTag(pending);
    const final = decipher.final();
    if (final.length && !output.write(final)) {
      await once(output, "drain");
    }
    output.end();
    await once(output, "finish");
    for await (const chunk of createReadStream(plaintextPath)) {
      await writeChunk(chunk);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

try {
  if (process.argv[2] === "encrypt") {
    await encrypt();
  } else if (process.argv[2] === "decrypt") {
    await decrypt();
  } else {
    throw new Error("Expected encrypt or decrypt mode");
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
