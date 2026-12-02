import { timingSafeEqual } from "node:crypto";
import type { ServerResponse } from "node:http";

import {
  Controller,
  Get,
  Headers,
  Inject,
  NotFoundException,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { Public } from "../common/auth/public.decorator";
import { SkipPermissions } from "../common/authorization/decorators/skip-permissions.decorator";
import { metricsRegistry } from "./metrics";

@Controller()
export class MetricsController {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  @Public()
  @SkipPermissions()
  @Get("metrics")
  async metrics(
    @Headers("authorization") authorization: string | undefined,
    @Res() response: ServerResponse,
  ): Promise<void> {
    this.assertAuthorized(authorization);

    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", metricsRegistry.contentType);
    response.end(await metricsRegistry.metrics());
  }

  private assertAuthorized(authorization: string | undefined): void {
    const expected = this.config.get<string>("METRICS_TOKEN");
    const production = this.config.get<string>("NODE_ENV") === "production";

    // Production never exposes process metrics without an explicit secret.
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
}
