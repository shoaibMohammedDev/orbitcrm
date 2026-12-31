import { Injectable } from "@nestjs/common";

import type { PrismaService } from "./prisma.service";

@Injectable()
export class RlsService {
  constructor(private readonly prisma: PrismaService) {}

  async withTenantContext<T>(
    workspaceId: string,
    callback: (tx: unknown) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await (tx as { $executeRaw: (...args: unknown[]) => Promise<unknown> }).$executeRaw`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`;
      return callback(tx);
    });
  }
}