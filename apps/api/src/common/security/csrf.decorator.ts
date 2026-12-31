import { SetMetadata } from "@nestjs/common";

export const REQUIRE_BROWSER_ORIGIN_KEY = "orbitcrm:require-browser-origin";

/*
 * Marks a public state-changing endpoint as requiring proof that the request came
 * from the configured web origin. Public auth endpoints have no session cookie for
 * CsrfGuard's default Origin check to key on, so they opt in explicitly here.
 */
export function RequireBrowserOrigin(): MethodDecorator & ClassDecorator {
  return SetMetadata(REQUIRE_BROWSER_ORIGIN_KEY, true);
}
