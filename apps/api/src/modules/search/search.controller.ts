import { Controller, Get, Inject, Query, UseGuards } from "@nestjs/common";
import type { SearchResponse } from "@orbitcrm/contracts";
import { searchQuerySchema } from "@orbitcrm/validation";

import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { SearchService } from "./search.service";

@SkipPermissions()
@Controller("search")
@UseGuards(SessionAuthGuard)
export class SearchController {
  constructor(@Inject(SearchService) private readonly search: SearchService) {}

  @Get()
  async find(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<SearchResponse> {
    const parsed = searchQuerySchema.safeParse(query);

    if (!parsed.success) {
      return { query: "", results: [] };
    }

    return this.search.search(ctx.workspace.id, ctx.role, parsed.data.q);
  }
}
