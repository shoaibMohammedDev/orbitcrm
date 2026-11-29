import type { IncomingMessage } from "node:http";

import { ForbiddenException, type ExecutionContext } from "@nestjs/common";

import { CsrfGuard } from "./csrf.guard";

function context(method: string, cookie?: string, origin?: string): ExecutionContext {
  const request = {
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(origin ? { origin } : {}),
    },
    method,
  } as unknown as IncomingMessage;

  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe("CsrfGuard", () => {
  const config = { getOrThrow: () => "https://app.example.com" };
  const guard = new CsrfGuard(config as never);

  it("allows safe methods without an Origin", () => {
    expect(guard.canActivate(context("GET", "orbitcrm_session=token"))).toBe(true);
  });

  it("allows unauthenticated mutations from non-browser clients", () => {
    expect(guard.canActivate(context("POST"))).toBe(true);
  });

  it("accepts a cookie-authenticated mutation from the configured origin", () => {
    expect(
      guard.canActivate(context("POST", "orbitcrm_session=token", "https://app.example.com")),
    ).toBe(true);
  });

  it("rejects a cookie-authenticated mutation from another or missing origin", () => {
    expect(() => guard.canActivate(context("DELETE", "orbitcrm_session=token"))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      guard.canActivate(context("PATCH", "orbitcrm_session=token", "https://evil.example")),
    ).toThrow(ForbiddenException);
  });
});
