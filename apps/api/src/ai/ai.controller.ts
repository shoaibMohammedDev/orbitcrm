import { BadRequestException, Body, Controller, Inject, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";

import { SessionAuthGuard } from "../common/auth/session-auth.guard";
import { RequirePermissions } from "../common/authorization/decorators/require-permissions.decorator";
import { CurrentWorkspace, type ActiveWorkspaceContext } from "../common/tenancy/workspace-context";
import { AiService, type AiQueryResponse } from "./ai.service";

const aiQuerySchema = z.object({
  question: z.string().trim().min(1).max(4000),
});

@RequirePermissions("workspace:read")
@Controller("ai")
@UseGuards(SessionAuthGuard)
export class AiController {
  constructor(@Inject(AiService) private readonly ai: AiService) {}

  @Post("query")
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
}
