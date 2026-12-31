import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./backup-crypto.mjs", import.meta.url));
const plaintext = Buffer.from("database dump contents\n");

function run(mode, input, passphrase = "correct horse battery staple") {
  return spawnSync(process.execPath, [helper, mode], {
    input,
    encoding: null,
    env: { ...process.env, BACKUP_PASSPHRASE: passphrase },
  });
}

test("authenticated encryption round-trips backup contents", () => {
  const encrypted = run("encrypt", plaintext);
  assert.equal(encrypted.status, 0, encrypted.stderr.toString());
  assert.notDeepEqual(encrypted.stdout, plaintext);

  const restored = run("decrypt", encrypted.stdout);
  assert.equal(restored.status, 0, restored.stderr.toString());
  assert.deepEqual(restored.stdout, plaintext);
});

test("decryption rejects a wrong passphrase without releasing plaintext", () => {
  const encrypted = run("encrypt", plaintext);
  assert.equal(encrypted.status, 0);

  const restored = run("decrypt", encrypted.stdout, "wrong passphrase");
  assert.notEqual(restored.status, 0);
  assert.deepEqual(restored.stdout, Buffer.alloc(0));
});

test("decryption rejects tampered ciphertext without releasing plaintext", () => {
  const encrypted = run("encrypt", plaintext);
  assert.equal(encrypted.status, 0);
  const tampered = Buffer.from(encrypted.stdout);
  tampered[tampered.length - 17] ^= 1;

  const restored = run("decrypt", tampered);
  assert.notEqual(restored.status, 0);
  assert.deepEqual(restored.stdout, Buffer.alloc(0));
});

test("decryption rejects legacy unauthenticated CBC backups", async () => {
  const passphrase = "legacy backup passphrase";
  const legacy = spawnSync(
    "openssl",
    ["enc", "-aes-256-cbc", "-pbkdf2", "-pass", `pass:${passphrase}`],
    { input: plaintext, encoding: null },
  );
  assert.equal(legacy.status, 0, legacy.stderr.toString());

  const restored = run("decrypt", legacy.stdout, passphrase);
  assert.notEqual(restored.status, 0);
  assert.deepEqual(restored.stdout, Buffer.alloc(0));
});
