import { scryptSync } from "node:crypto";

import { PasswordService } from "./password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("hashes with a random salt so identical passwords produce different hashes", async () => {
    const first = await service.hash("correct horse battery staple");
    const second = await service.hash("correct horse battery staple");

    expect(first).toMatch(/^scrypt\$32768\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
  });

  it("verifies the matching password", async () => {
    const hash = await service.hash("correct horse battery staple");

    await expect(service.verify("correct horse battery staple", hash)).resolves.toBe(true);
  });

  it("rejects a non-matching password", async () => {
    const hash = await service.hash("correct horse battery staple");

    await expect(service.verify("wrong password", hash)).resolves.toBe(false);
  });

  it("rejects malformed or unsupported hashes", async () => {
    await expect(service.verify("password", "not-a-hash")).resolves.toBe(false);
    await expect(service.verify("password", "bcrypt$salt$hash")).resolves.toBe(false);
    await expect(service.verify("password", "scrypt$00$00")).resolves.toBe(false);
    await expect(service.verify("password", "scrypt$1$1$1$zz$00")).resolves.toBe(false);
  });

  it("verifies legacy three-part hashes and flags them for rehash", async () => {
    const salt = "00112233445566778899aabbccddeeff";
    const derived = scryptSync("legacy password", Buffer.from(salt, "hex"), 64).toString("hex");
    const legacy = `scrypt$${salt}$${derived}`;

    await expect(service.verify("legacy password", legacy)).resolves.toBe(true);
    await expect(service.verify("wrong password", legacy)).resolves.toBe(false);
    expect(service.needsRehash(legacy)).toBe(true);
    expect(service.needsRehash(await service.hash("legacy password"))).toBe(false);
  });
});
