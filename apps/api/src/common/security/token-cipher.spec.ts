import { TokenCipher } from "./token-cipher";

describe("TokenCipher", () => {
  it("round-trips a value with a key identifier", () => {
    const cipher = new TokenCipher("primary-key-longer-than-32-bytes-0001");
    const encoded = cipher.encrypt("secret");

    expect(encoded.split(":")[0]).toBe("v2");
    expect(cipher.decrypt(encoded)).toBe("secret");
  });

  it("decrypts values written before the key identifier existed", () => {
    const current = new TokenCipher("primary-key-longer-than-32-bytes-0001");
    const legacyParts = current.encrypt("secret").split(":");
    const legacy = [legacyParts[2], legacyParts[3], legacyParts[4]].join(":");

    expect(current.decrypt(legacy)).toBe("secret");
    expect(current.decrypt(`v1:${legacy}`)).toBe("secret");
  });

  it("reads tokens encrypted with a previous key during rotation", () => {
    const oldCipher = new TokenCipher("old-key-longer-than-32-bytes-0000001");
    const encoded = oldCipher.encrypt("secret");
    const rotated = new TokenCipher("new-key-longer-than-32-bytes-0000001", [
      "old-key-longer-than-32-bytes-0000001",
    ]);

    expect(rotated.decrypt(encoded)).toBe("secret");
    expect(rotated.encrypt("fresh").split(":")[1]).not.toBe(encoded.split(":")[1]);
  });

  it("rejects tokens it cannot authenticate", () => {
    const cipher = new TokenCipher("primary-key-longer-than-32-bytes-0001");

    expect(() => cipher.decrypt("garbage")).toThrow("Invalid encrypted token");
    expect(() => cipher.decrypt("v2:unknownkid:a:b:c")).toThrow("Invalid encrypted token");
  });
});
