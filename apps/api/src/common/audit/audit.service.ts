import { Inject, Injectable } from "@nestjs/common";
import type { AuditClassification } from "@orbitcrm/contracts";
import type { Prisma } from "@orbitcrm/database";

import { currentRequestId } from "../context/request-context";
import { PrismaService } from "../../infrastructure/database/prisma.service";

const SENSITIVE_KEYS = ["password", "token", "secret", "authorization", "cookie", "apikey"];

@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async emit(input: {
    action: string;
    actorId: string;
    classification?: AuditClassification;
    correlationId?: string;
    metadata?: Record<string, unknown>;
    resourceId?: string;
    resourceType: string;
    workspaceId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // audit_events is RLS-protected (see the add_audit_events_rls migration). Set the
      // workspace GUC on this transaction so the policy evaluates against the audit row's
      // workspace; the insert and the GUC share one transaction-local scope.
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${input.workspaceId}, true)`;

      await tx.auditEvent.create({
        data: {
          action: input.action,
          actorId: input.actorId,
          classification: input.classification ?? "BUSINESS",
          correlationId: input.correlationId ?? currentRequestId() ?? null,
          ...(input.metadata ? { metadata: redact(input.metadata) as Prisma.InputJsonValue } : {}),
          resourceId: input.resourceId ?? null,
          resourceType: input.resourceType,
          workspaceId: input.workspaceId,
        },
      });
    });
  }
}

/* Metadata is scrubbed recursively with a substring blocklist on key names. */
function redact(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redact);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_KEYS.some((sensitive) => key.toLowerCase().includes(sensitive))
          ? "[REDACTED]"
          : redact(item),
      ]),
    );
  }

  return value;
}
