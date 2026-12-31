import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";

import type { PrismaService } from "../../infrastructure/database/prisma.service";

@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      tenantContext?: unknown;
    }>();

    const raw = request.headers["x-workspace-id"];
    const workspaceId = Array.isArray(raw) ? raw[0] : raw;
    if (!workspaceId) {
      throw new BadRequestException("Missing x-workspace-id header");
    }

    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new ForbiddenException("Invalid workspace");
    }

    request.tenantContext = { workspaceId, workspace };
    return true;
  }
}