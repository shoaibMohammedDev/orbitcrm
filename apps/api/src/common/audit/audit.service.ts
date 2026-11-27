import { Inject, Injectable } from "@nestjs/common";
import type { AuditClassification } from "@orbitcrm/contracts";
import type { Prisma } from "@orbitcrm/database";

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
    await this.prisma.auditEvent.create({
      data: {
        action: input.action,
        actorId: input.actorId,
        classification: input.classification ?? "BUSINESS",
        correlationId: input.correlationId ?? null,
        ...(input.metadata ? { metadata: redact(input.metadata) as Prisma.InputJsonValue } : {}),
        resourceId: input.resourceId ?? null,
        resourceType: input.resourceType,
        workspaceId: input.workspaceId,
      },
    });
  }
}

/*
 * Metadata is scrubbed with a substring blocklist on key names: any key containing a listed term
 * has its value replaced. This is a single-level check, so nested objects and arrays are not
 * inspected and must not be used to carry secrets in audit metadata.
 */
function redact(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE_KEYS.some((sensitive) => key.toLowerCase().includes(sensitive))
        ? "[REDACTED]"
        : item,
    ]),
  );
}
