import { TotpService } from "./totp.service";

describe("TotpService", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("matches the RFC 6238 SHA-1 test vector truncated to six digits", () => {
    jest.setSystemTime(new Date(59_000));
    const service = new TotpService();

    expect(service.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082", 0)).toBe(true);
  });

  it("generates URL-safe secrets and otpauth URIs", () => {
    const service = new TotpService();
    const secret = service.generateSecret();

    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(service.otpauthUri("person@example.com", secret)).toContain("otpauth://totp/");
  });

  it("rejects malformed codes", () => {
    const service = new TotpService();

    expect(service.verify(service.generateSecret(), "12345")).toBe(false);
    expect(service.verify(service.generateSecret(), "abcdef")).toBe(false);
  });
});
