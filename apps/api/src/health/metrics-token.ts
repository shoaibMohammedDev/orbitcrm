import { timingSafeEqual } from "node:crypto";

import { NotFoundException, UnauthorizedException } from "@nestjs/common";

export function assertMetricsToken(
  expected: string | undefined,
  production: boolean,
  authorization: string | undefined,
): void {
  if (!expected) {
    if (production) {
      throw new NotFoundException();
    }
    return;
  }

  const prefix = "Bearer ";
  if (!authorization?.startsWith(prefix)) {
    throw new UnauthorizedException();
  }

  const provided = Buffer.from(authorization.slice(prefix.length));
  const target = Buffer.from(expected);

  if (provided.length !== target.length || !timingSafeEqual(provided, target)) {
    throw new UnauthorizedException();
  }
}
