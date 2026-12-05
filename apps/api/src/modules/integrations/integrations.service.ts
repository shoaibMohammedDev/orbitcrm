import { Inject, Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import type {
  CreateIntegrationInput,
  IntegrationDto,
  WebhookDeliveryDto,
} from "@orbitcrm/contracts";
import type { Integration, WebhookDelivery } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { TokenCipher } from "../../common/security/token-cipher";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";
import { WebhookDeliveryQueue } from "../../infrastructure/queue/webhook-delivery.queue";
import {
  WEBHOOK_SIGNATURE_HEADER,
  verifyWebhookSignature,
  webhookSignatureHeaders,
} from "./webhook-signature";

@Injectable()
export class IntegrationsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(TokenCipher) private readonly cipher: TokenCipher,
    @Inject(WebhookDeliveryQueue) private readonly deliveryQueue: WebhookDeliveryQueue,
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

    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ event, integrationId: id, timestamp });
    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        event,
        integrationId: id,
        payload: JSON.parse(body) as never,
        status: "PENDING",
      },
    });

    try {
      const secret = integration.tokenCipher ? this.cipher.decrypt(integration.tokenCipher) : "";
      const signatureHeaders = webhookSignatureHeaders(secret, timestamp, body);
      if (
        !verifyWebhookSignature({
          secret,
          signature: signatureHeaders[WEBHOOK_SIGNATURE_HEADER],
          timestamp,
          rawBody: body,
        })
      ) {
        throw new Error("Webhook signature could not be verified");
      }
      await this.deliveryQueue.enqueue({
        attempt: 1,
        body,
        deliveryId: delivery.id,
        event,
        headers: {
          "Content-Type": "application/json",
          ...signatureHeaders,
        },
        integrationId: id,
        url: integration.webhookUrl,
      });
    } catch (cause) {
      const failed = await this.prisma.webhookDelivery.update({
        data: {
          error: cause instanceof Error ? cause.message : "Delivery could not be queued",
          status: "FAILED",
        },
        where: { id: delivery.id },
      });
      return toDeliveryDto(failed);
    }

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
