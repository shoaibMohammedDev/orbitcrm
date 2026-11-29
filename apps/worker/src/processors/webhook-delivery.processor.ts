import { Inject, Injectable, Logger } from "@nestjs/common";

import type { JobEnvelope } from "../jobs/job-envelope";
import {
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  WEBHOOK_DELIVERY_TIMEOUT_MS,
  type WebhookDeliveryJobData,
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
  ) {}

  async process(envelope: JobEnvelope<WebhookDeliveryJobData>): Promise<void> {
    const data = envelope.payload;
    const attempt = Math.max(1, Math.floor(data.attempt));
    let status: WebhookDeliveryResultStatus = "FAILED";
    let responseCode: number | null = null;
    let error: string | null = null;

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
    await this.results.publish({
      attempt,
      deliveryId: data.deliveryId,
      error,
      final,
      responseCode,
      status: final ? status : "PENDING",
    });

    if (!final) {
      throw new Error(error ?? "Delivery failed");
    }

    if (status === "FAILED") {
      this.logger.error(`Webhook delivery ${data.deliveryId} failed: ${error ?? "unknown error"}`);
    }
  }
}
