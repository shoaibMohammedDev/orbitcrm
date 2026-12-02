import { Inject, Injectable, InternalServerErrorException } from "@nestjs/common";
import type { Prisma } from "@orbitcrm/database";

import { RlsContext } from "../../common/tenancy/rls-context";
import { PrismaService } from "./prisma.service";

/**
 * Defense-in-depth for tenant isolation.
 *
 * scopedWhere/scopedCreate remain the primary application guard. Every Lead operation
 * additionally runs inside a short transaction whose first statement sets
 * app.current_workspace_id with is_local=true. The tenant_isolation_policy on "leads"
 * then independently enforces the workspace boundary at the database level.
 *
 * The GUC is transaction-scoped and is set on the same connection that runs the query,
 * which is safe with Prisma's pg pool and Neon's transaction-mode pooler.
 */
@Injectable()
export class TenantPrisma {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RlsContext) private readonly rls: RlsContext,
  ) {}

  get lead(): PrismaService["lead"] {
    const workspaceId = this.requireWorkspaceId();
    const delegate = this.prisma.lead;

    return new Proxy(delegate, {
      get: (target, property) => {
        const value = Reflect.get(target, property, target);
        if (typeof value !== "function") {
          return value;
        }

        return (...args: unknown[]) =>
          this.withTenant(workspaceId, async (tx) => {
            const txDelegate = tx.lead as unknown as Record<
              PropertyKey,
              (...a: unknown[]) => unknown
            >;
            const method = txDelegate[property];
            if (!method) {
              throw new InternalServerErrorException("Unsupported Lead operation");
            }
            return method.apply(tx.lead, args);
          });
      },
    }) as PrismaService["lead"];
  }

  $transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.withTenant(this.requireWorkspaceId(), fn);
  }

  private requireWorkspaceId(): string {
    const workspaceId = this.rls.workspaceId;
    if (!workspaceId) {
      throw new InternalServerErrorException("Tenant context is required for Lead database access");
    }
    return workspaceId;
  }

  private async withTenant<T>(
    workspaceId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        // Parameterized; transaction-local; never leaks across pooled connections.
        await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`;
        return fn(tx);
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
  }
}
