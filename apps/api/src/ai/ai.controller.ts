import { BadRequestException, Body, Controller, Inject, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";

import { SessionAuthGuard } from "../common/auth/session-auth.guard";
import { RequirePermissions } from "../common/authorization/decorators/require-permissions.decorator";
import { RateLimit } from "../common/decorators/rate-limit.decorator";
import { CurrentWorkspace, type ActiveWorkspaceContext } from "../common/tenancy/workspace-context";
import {
  AiService,
  type AiIngestResponse,
  type AiQueryResponse,
  type AiSyncResponse,
} from "./ai.service";

const aiQuerySchema = z.object({
  question: z.string().trim().min(1).max(4000),
});

const aiIngestSchema = z.object({
  source: z.string().trim().min(1).max(255),
  text: z.string().trim().min(10).max(50_000),
});

@RequirePermissions("workspace:read")
@Controller("ai")
@UseGuards(SessionAuthGuard)
export class AiController {
  constructor(@Inject(AiService) private readonly ai: AiService) {}

  @Post("query")
  @RateLimit(30, "1m")
  async query(
    @Body() body: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<AiQueryResponse> {
    const parsed = aiQuerySchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("A non-empty question is required");
    }

    return this.ai.query(ctx.workspace.id, parsed.data.question);
  }

  @Post("ingest")
  @RateLimit(5, "1m")
  @RequirePermissions("workspace:update")
  async ingest(
    @Body() body: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<AiIngestResponse> {
    const parsed = aiIngestSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Provide a source name and at least 10 characters of text");
    }

    return this.ai.ingest(ctx.workspace.id, parsed.data.text, parsed.data.source);
  }

  @Post("sync")
  @RateLimit(5, "1m")
  @RequirePermissions("workspace:update")
  async sync(@CurrentWorkspace() ctx: ActiveWorkspaceContext): Promise<AiSyncResponse> {
    return this.ai.syncCrm(ctx.workspace.id);
  }
}
