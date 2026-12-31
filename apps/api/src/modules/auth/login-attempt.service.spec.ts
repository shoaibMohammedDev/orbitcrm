import type { AuthError } from "../../common/auth/auth.error";
import { LOGIN_ATTEMPT_LIMIT, LoginAttemptService } from "./login-attempt.service";

describe("LoginAttemptService", () => {
  const client = {
    del: jest.fn(),
    expire: jest.fn(),
    get: jest.fn(),
    incr: jest.fn(),
    set: jest.fn(),
  };
  const config = { get: jest.fn().mockReturnValue("a-32-byte-cryptographic-secret-material!!") };
  const service = new LoginAttemptService({ getClient: () => client } as never, config as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("locks an account after the failure threshold and hides the raw email in keys", async () => {
    client.get.mockResolvedValue(LOGIN_ATTEMPT_LIMIT);

    await expect(service.assertNotLocked(" Person@Example.com ")).rejects.toMatchObject({
      code: "account_locked",
      status: 423,
    } satisfies Partial<AuthError>);
    expect(client.get).toHaveBeenCalledWith(
      expect.stringMatching(/^orbitcrm:login-attempts:[0-9a-f]{64}$/),
    );
    expect(client.get.mock.calls[0]?.[0]).not.toContain("person@example.com");
  });

  it("sets an expiry only on the first failure and returns the atomic counter", async () => {
    client.incr.mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    await expect(service.recordFailure("person@example.com")).resolves.toBe(1);
    expect(client.expire).toHaveBeenCalledWith(expect.any(String), 900);

    await expect(service.recordFailure("person@example.com")).resolves.toBe(2);
    expect(client.expire).toHaveBeenCalledTimes(1);
  });

  it("gives concurrent failures distinct counters so the threshold cannot be bypassed", async () => {
    let counter = 0;
    client.incr.mockImplementation(async () => ++counter);

    const attempts = await Promise.all(
      Array.from({ length: LOGIN_ATTEMPT_LIMIT + 1 }, () =>
        service.recordFailure("person@example.com"),
      ),
    );

    expect(attempts).toEqual([1, 2, 3, 4, 5, 6]);
    expect(client.expire).toHaveBeenCalledTimes(1);
  });

  it("clears the counter after a successful login", async () => {
    await service.clear("person@example.com");
    expect(client.del).toHaveBeenCalledWith(expect.any(String));
  });
});
