import { Inject, Injectable, Logger } from "@nestjs/common";

import { DeliveryIdempotencyService } from "../infrastructure/delivery-idempotency.service";
import type { JobEnvelope } from "../jobs/job-envelope";
import {
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  WEBHOOK_DELIVERY_TIMEOUT_MS,
  type WebhookDeliveryJobData,
  type WebhookDeliveryResultData,
  type WebhookDeliveryResultStatus,
} from "../jobs/webhook-delivery-job";
import type { JobProcessor } from "../processors/job-processor";
import { WebhookDeliveryResultQueue } from "../queues/webhook-delivery-result.queue";
import { assertResolvablePublicUrl } from "../security/public-url";

@Injectable()
export class WebhookDeliveryProcessor implements JobProcessor<WebhookDeliveryJobData> {
  private readonly logger = new Logger(WebhookDeliveryProcessor.name);

  constructor(
    @Inject(WebhookDeliveryResultQueue) private readonly results: WebhookDeliveryResultQueue,
    @Inject(DeliveryIdempotencyService) private readonly idempotency: DeliveryIdempotencyService,
  ) {}

  async process(envelope: JobEnvelope<WebhookDeliveryJobData>): Promise<void> {
    const data = envelope.payload;
    const attempt = Math.max(1, Math.floor(data.attempt));
    let status: WebhookDeliveryResultStatus = "FAILED";
    let responseCode: number | null = null;
    let error: string | null = null;

    const claimed = await this.idempotency.claim(data.deliveryId, attempt);
    if (!claimed) {
      const previous = await this.idempotency.outcome(data.deliveryId);
      if (previous) {
        await this.results.publish(previous);
        return;
      }
      await this.idempotency.takeover(data.deliveryId, attempt);
    }

    try {
      await assertResolvablePublicUrl(data.url);
      const response = await fetch(data.url, {
        body: data.body,
        headers: data.headers,
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(WEBHOOK_DELIVERY_TIMEOUT_MS),
      });
      responseCode = response.status;
      status = response.ok ? "DELIVERED" : "FAILED";
      if (!response.ok) error = `Webhook responded with ${response.status}`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Delivery failed";
    }

    const final = status === "DELIVERED" || attempt >= WEBHOOK_DELIVERY_MAX_ATTEMPTS;
    const result: WebhookDeliveryResultData = {
      attempt,
      deliveryId: data.deliveryId,
      error,
      final,
      responseCode,
      status: final ? status : "PENDING",
    };

    await this.idempotency.saveOutcome(result);
    await this.results.publish(result);

    if (!final) {
      throw new Error(error ?? "Delivery failed");
    }

    if (status === "FAILED") {
      this.logger.error(`Webhook delivery ${data.deliveryId} failed: ${error ?? "unknown error"}`);
    }
  }
}
