import { RATE_LIMIT_KEY, RateLimit } from "./rate-limit.decorator";

jest.mock("@nestjs/common", () => ({
  SetMetadata: jest.fn((key: string, value: unknown) => {
    return (target: object) => {
      Reflect.defineMetadata(key, value, target);
    };
  }),
}));

describe("RateLimit decorator", () => {
  it("stores the route IP limit and the recipient limit as separate metadata", () => {
    const decorator = RateLimit(5, "1m", { field: "email", limit: 2, duration: "1h" }) as (
      target: object,
    ) => void;

    const target = () => undefined;
    decorator(target);

    const metadata = Reflect.getMetadata(RATE_LIMIT_KEY, target);

    expect(metadata).toEqual({
      limit: 5,
      duration: "1m",
      recipient: { field: "email", limit: 2, duration: "1h" },
    });
  });

  it("leaves recipient metadata undefined when not configured", () => {
    const decorator = RateLimit(3, "1m") as (target: object) => void;

    const target = () => undefined;
    decorator(target);

    const metadata = Reflect.getMetadata(RATE_LIMIT_KEY, target);

    expect(metadata).toEqual({ limit: 3, duration: "1m", recipient: undefined });
  });
});
