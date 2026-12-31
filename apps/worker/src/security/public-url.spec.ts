import { lookup } from "node:dns/promises";
import { resolvePublicUrl } from "./public-url";

jest.mock("node:dns/promises", () => ({
  lookup: jest.fn(),
}));

const lookupMock = jest.mocked(lookup);

describe("resolvePublicUrl", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("rejects private literal IPv4 and IPv6 addresses", async () => {
    await expect(resolvePublicUrl("https://127.0.0.1/hook")).rejects.toThrow("private address");
    await expect(resolvePublicUrl("https://[::1]/hook")).rejects.toThrow("private address");
    expect(lookupMock).not.toHaveBeenCalled();
  });

  it("rejects a hostname resolving to any private address in a mixed DNS response", async () => {
    lookupMock.mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "10.0.0.8", family: 4 },
    ] as never);

    await expect(resolvePublicUrl("https://hooks.example.com/hook")).rejects.toThrow(
      "private address",
    );
  });

  it("returns the selected address and original host for a public DNS answer", async () => {
    lookupMock.mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
    ] as never);

    await expect(resolvePublicUrl("https://hooks.example.com/hook")).resolves.toMatchObject({
      address: "93.184.216.34",
      family: 4,
      hostname: "hooks.example.com",
    });
  });

  it("rejects non-public special-purpose ranges", async () => {
    for (const address of ["192.0.2.1", "198.51.100.2", "203.0.113.3", "[2001:db8::1]"]) {
      await expect(resolvePublicUrl(`https://${address}/hook`)).rejects.toThrow("private address");
    }
  });

  it("fails closed when DNS cannot resolve", async () => {
    lookupMock.mockRejectedValue(new Error("DNS failure"));

    await expect(resolvePublicUrl("https://hooks.example.com/hook")).rejects.toThrow(
      "could not be resolved",
    );
  });
});
