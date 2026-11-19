import { PasswordService } from "./password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("hashes with a random salt so identical passwords produce different hashes", async () => {
    const first = await service.hash("correct horse battery staple");
    const second = await service.hash("correct horse battery staple");

    expect(first).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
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
  });
});
