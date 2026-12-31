import type { IncomingMessage } from "node:http";

import { ForbiddenException, type ExecutionContext } from "@nestjs/common";

import { CsrfGuard } from "./csrf.guard";

function context(
  method: string,
  cookie?: string,
  origin?: string,
  fetchSite?: string,
): ExecutionContext {
  const request = {
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(origin ? { origin } : {}),
      ...(fetchSite ? { "sec-fetch-site": fetchSite } : {}),
    },
    method,
  } as unknown as IncomingMessage;

  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe("CsrfGuard", () => {
  const config = { getOrThrow: () => "https://app.example.com" };

  function guard(requireBrowserOrigin: boolean): CsrfGuard {
    const reflector = {
      getAllAndOverride: () => (requireBrowserOrigin ? true : undefined),
    };
    return new CsrfGuard(config as never, reflector as never);
  }

  const unmarked = guard(false);
  const marked = guard(true);

  it("allows safe methods without an Origin", () => {
    expect(unmarked.canActivate(context("GET", "orbitcrm_session=token"))).toBe(true);
  });

  it("allows unauthenticated mutations from non-browser clients", () => {
    expect(unmarked.canActivate(context("POST"))).toBe(true);
  });

  it("accepts a cookie-authenticated mutation from the configured origin", () => {
    expect(
      unmarked.canActivate(context("POST", "orbitcrm_session=token", "https://app.example.com")),
    ).toBe(true);
  });

  it("rejects a cookie-authenticated mutation from another or missing origin", () => {
    expect(() => unmarked.canActivate(context("DELETE", "orbitcrm_session=token"))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      unmarked.canActivate(context("PATCH", "orbitcrm_session=token", "https://evil.example")),
    ).toThrow(ForbiddenException);
  });

  it("accepts opted-in public mutations with a matching Origin or safe Fetch-Site", () => {
    expect(marked.canActivate(context("POST", undefined, "https://app.example.com"))).toBe(true);
    expect(marked.canActivate(context("POST", undefined, undefined, "same-origin"))).toBe(true);
    expect(marked.canActivate(context("POST", undefined, undefined, "same-site"))).toBe(true);
    expect(marked.canActivate(context("POST", undefined, undefined, "none"))).toBe(true);
  });

  it("rejects opted-in public mutations with cross-site or absent browser signals", () => {
    expect(() => marked.canActivate(context("POST"))).toThrow(ForbiddenException);
    expect(() => marked.canActivate(context("POST", undefined, "https://evil.example"))).toThrow(
      ForbiddenException,
    );
    expect(() => marked.canActivate(context("POST", undefined, undefined, "cross-site"))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      marked.canActivate(context("POST", undefined, "https://evil.example", "same-origin")),
    ).toThrow(ForbiddenException);
  });
});
