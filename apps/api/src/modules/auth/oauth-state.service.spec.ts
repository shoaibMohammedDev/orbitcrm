import { OAuthStateService } from "./oauth-state.service";

describe("OAuthStateService", () => {
  const client = { set: jest.fn() };
  const service = new OAuthStateService({ getClient: () => client } as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("consumes a state only once", async () => {
    client.set.mockResolvedValueOnce("OK").mockResolvedValueOnce(null);

    await expect(service.consume("state-token")).resolves.toBe(true);
    await expect(service.consume("state-token")).resolves.toBe(false);
    expect(client.set).toHaveBeenCalledTimes(2);
  });

  it("stores only a hash of the state with the transaction TTL", async () => {
    client.set.mockResolvedValue("OK");

    await service.consume("state-token");

    const [key, value, options] = client.set.mock.calls[0] as [string, number, unknown];
    expect(key).toMatch(/^orbitcrm:oauth-state:[0-9a-f]{64}$/);
    expect(key).not.toContain("state-token");
    expect(value).toBe(1);
    expect(options).toMatchObject({ nx: true, ex: 600 });
  });
});
