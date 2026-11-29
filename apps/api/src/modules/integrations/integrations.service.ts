import { Inject, Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import type {
  CreateIntegrationInput,
  IntegrationDto,
  WebhookDeliveryDto,
} from "@orbitcrm/contracts";
import type { Integration, WebhookDelivery } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { TokenCipher } from "../../common/security/token-cipher";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class IntegrationsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TokenCipher) private readonly cipher: TokenCipher,
  ) {}

  async list(workspaceId: string): Promise<IntegrationDto[]> {
    const records = await this.prisma.integration.findMany({
      orderBy: { name: "asc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });
    return records.map(toDto);
  }

  async create(
    workspaceId: string,
    actorId: string,
    input: CreateIntegrationInput,
  ): Promise<IntegrationDto> {
    this.assertPublicUrl(input.webhookUrl);
    const record = await this.prisma.integration.create({
      data: scopedCreate(workspaceId, {
        createdById: actorId,
        name: input.name,
        tokenCipher: input.token ? this.cipher.encrypt(input.token) : null,
        webhookUrl: input.webhookUrl,
      }),
    });
    return toDto(record);
  }

  async test(workspaceId: string, id: string, event: string): Promise<WebhookDeliveryDto> {
    const integration = await this.prisma.integration.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });
    if (!integration) throw new NotFoundException("Integration not found");

    this.assertPublicUrl(integration.webhookUrl);
    const payload = { event, integrationId: id, timestamp: new Date().toISOString() };
    let status: "DELIVERED" | "FAILED" = "FAILED";
    let responseCode: number | null = null;
    let error: string | null = null;

    // A five-second timeout bounds the request; any thrown error is recorded as a FAILED delivery.
    try {
      const response = await fetch(integration.webhookUrl, {
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: AbortSignal.timeout(5000),
      });
      responseCode = response.status;
      status = response.ok ? "DELIVERED" : "FAILED";
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Delivery failed";
    }

    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        error,
        event,
        integrationId: id,
        payload: payload as never,
        responseCode,
        status,
      },
    });
    return toDeliveryDto(delivery);
  }

  async deliveries(workspaceId: string, id: string): Promise<WebhookDeliveryDto[]> {
    const integration = await this.prisma.integration.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });
    if (!integration) throw new NotFoundException("Integration not found");
    const records = await this.prisma.webhookDelivery.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      where: { integrationId: id },
    });
    return records.map(toDeliveryDto);
  }

  /*
   * SSRF guard for caller-supplied webhook URLs: HTTPS is required in production (HTTP is allowed
   * only in development), and loopback, private, and link-local hosts are rejected.
   */
  private assertPublicUrl(value: string): void {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new BadRequestException("Invalid webhook URL");
    }
    if (
      url.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && url.protocol === "http:")
    ) {
      throw new BadRequestException("Webhook URL must use HTTPS");
    }
    // WARNING: The hostname is checked before DNS resolution; a public name resolving to a
    // private address is not detected here.
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      throw new BadRequestException("Webhook URL must not target a private address");
    }
  }
}

// The encrypted token is deliberately omitted; ciphertext never leaves the service.
function toDto(record: Integration): IntegrationDto {
  return {
    createdAt: record.createdAt.toISOString(),
    id: record.id,
    name: record.name,
    status: record.status,
    webhookUrl: record.webhookUrl,
  };
}

function toDeliveryDto(record: WebhookDelivery): WebhookDeliveryDto {
  return {
    createdAt: record.createdAt.toISOString(),
    error: record.error,
    event: record.event,
    id: record.id,
    responseCode: record.responseCode,
    status: record.status,
  };
}
