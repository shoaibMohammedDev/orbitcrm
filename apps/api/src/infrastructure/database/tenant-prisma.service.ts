import { Inject, Injectable, InternalServerErrorException } from "@nestjs/common";
import type { Prisma } from "@orbitcrm/database";

import { RlsContext } from "../../common/tenancy/rls-context";
import { PrismaService } from "./prisma.service";

/**
 * Defense-in-depth for tenant isolation.
 *
 * scopedWhere/scopedCreate remain the primary application guard. Every operation on a
 * tenant-owned model additionally runs inside a short transaction whose first statement sets
 * app.current_workspace_id with is_local=true. The tenant_isolation_policy on each tenant table
 * then independently enforces the workspace boundary at the database level.
 *
 * The GUC is transaction-scoped and is set on the same connection that runs the query, which is
 * safe with Prisma's pg pool and Neon's transaction-mode pooler.
 *
 * Only models whose rows are always accessed inside an active workspace context are exposed here.
 * Tables written before a workspace exists (users, sessions, workspace_memberships,
 * workspace_invitations, audit_events) and the AI knowledge base (written by the Python copilot
 * over raw SQL) deliberately stay on PrismaService and are not covered by RLS.
 */
@Injectable()
export class TenantPrisma {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RlsContext) private readonly rls: RlsContext,
  ) {}

  get lead(): PrismaService["lead"] {
    return this.delegate("lead");
  }

  get company(): PrismaService["company"] {
    return this.delegate("company");
  }

  get contact(): PrismaService["contact"] {
    return this.delegate("contact");
  }

  get deal(): PrismaService["deal"] {
    return this.delegate("deal");
  }

  get pipeline(): PrismaService["pipeline"] {
    return this.delegate("pipeline");
  }

  get pipelineStage(): PrismaService["pipelineStage"] {
    return this.delegate("pipelineStage");
  }

  get dealStageTransition(): PrismaService["dealStageTransition"] {
    return this.delegate("dealStageTransition");
  }

  get task(): PrismaService["task"] {
    return this.delegate("task");
  }

  get activity(): PrismaService["activity"] {
    return this.delegate("activity");
  }

  get notification(): PrismaService["notification"] {
    return this.delegate("notification");
  }

  get team(): PrismaService["team"] {
    return this.delegate("team");
  }

  get teamMembership(): PrismaService["teamMembership"] {
    return this.delegate("teamMembership");
  }

  get customFieldDefinition(): PrismaService["customFieldDefinition"] {
    return this.delegate("customFieldDefinition");
  }

  get customFieldValue(): PrismaService["customFieldValue"] {
    return this.delegate("customFieldValue");
  }

  get integration(): PrismaService["integration"] {
    return this.delegate("integration");
  }

  get webhookDelivery(): PrismaService["webhookDelivery"] {
    return this.delegate("webhookDelivery");
  }

  get importJob(): PrismaService["importJob"] {
    return this.delegate("importJob");
  }

  /**
   * Non-tenant models are still reachable through the tenant gateway so a single injected
   * dependency can serve a whole service. They run inside the GUC transaction but are not
   * themselves protected by RLS.
   */
  get user(): PrismaService["user"] {
    return this.delegate("user");
  }

  get userPreference(): PrismaService["userPreference"] {
    return this.delegate("userPreference");
  }

  get workspaceMembership(): PrismaService["workspaceMembership"] {
    return this.delegate("workspaceMembership");
  }

  get aiKnowledgeBase(): PrismaService["aiKnowledgeBase"] {
    return this.delegate("aiKnowledgeBase");
  }

  $transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>;
  $transaction(args: readonly Prisma.PrismaPromise<unknown>[]): Promise<unknown>;
  $transaction(
    arg:
      | ((tx: Prisma.TransactionClient) => Promise<unknown>)
      | readonly Prisma.PrismaPromise<unknown>[],
  ): Promise<unknown> {
    const workspaceId = this.requireWorkspaceId();

    if (Array.isArray(arg)) {
      // Prepend the GUC statement so every operation in the batch shares one transaction.
      return this.prisma.$transaction([
        this.prisma
          .$executeRaw`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`,
        ...(arg as readonly Prisma.PrismaPromise<unknown>[]),
      ]);
    }

    return this.withTenant(workspaceId, arg as (tx: Prisma.TransactionClient) => Promise<unknown>);
  }

  private delegate<T>(model: string): T {
    const workspaceId = this.requireWorkspaceId();
    const target = (this.prisma as unknown as Record<string, unknown>)[model] as Record<
      PropertyKey,
      unknown
    >;

    return new Proxy(target, {
      get: (delegateTarget, property) => {
        const value = Reflect.get(delegateTarget, property, delegateTarget);
        if (typeof value !== "function") {
          return value;
        }

        return (...args: unknown[]) =>
          this.withTenant(workspaceId, async (tx) => {
            const txDelegate = (tx as unknown as Record<string, Record<PropertyKey, unknown>>)[
              model
            ];
            const method = txDelegate?.[property];
            if (typeof method !== "function") {
              throw new InternalServerErrorException(`Unsupported ${model} operation`);
            }
            return Reflect.apply(method, txDelegate, args);
          });
      },
    }) as T;
  }

  private requireWorkspaceId(): string {
    const workspaceId = this.rls.workspaceId;
    if (!workspaceId) {
      throw new InternalServerErrorException("Tenant context is required for database access");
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
