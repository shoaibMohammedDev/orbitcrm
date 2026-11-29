import type { ServerResponse } from "node:http";

import { Controller, Get, Res } from "@nestjs/common";

import { Public } from "../common/auth/public.decorator";
import { metricsRegistry } from "./metrics";

@Controller()
export class MetricsController {
  @Public()
  @Get("metrics")
  async metrics(@Res() response: ServerResponse): Promise<void> {
    response.setHeader("Content-Type", metricsRegistry.contentType);
    response.end(await metricsRegistry.metrics());
  }
}
