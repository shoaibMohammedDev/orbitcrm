import { request as httpRequest } from "node:http";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { checkServerIdentity } from "node:tls";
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
import { resolvePublicUrl } from "../security/public-url";

@Injectable()
export class WebhookDeliveryProcessor implements JobProcessor<WebhookDeliveryJobData> {
  private readonly logger = new Logger(WebhookDeliveryProcessor.name);

  constructor(
    @Inject(WebhookDeliveryResultQueue) private readonly results: WebhookDeliveryResultQueue,
    @Inject(DeliveryIdempotencyService) private readonly idempotency: DeliveryIdempotencyService,
  ) {}

  private postToResolvedUrl(
    resolved: Awaited<ReturnType<typeof resolvePublicUrl>>,
    body: string,
    headers: Record<string, string>,
    signal: AbortSignal,
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      const { address, family, hostname, url } = resolved;
      const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
        url,
        {
          family,
          headers: { ...headers, host: url.host },
          hostname: address,
          method: "POST",
          servername: isIP(hostname) ? undefined : hostname,
          timeout: WEBHOOK_DELIVERY_TIMEOUT_MS,
          checkServerIdentity: (_serverName, certificate) =>
            checkServerIdentity(hostname, certificate),
        },
        (response: IncomingMessage) => {
          response.resume();
          response.once("end", () => resolve(response.statusCode ?? 0));
          response.once("error", reject);
        },
      );
      const abort = () => request.destroy(new Error("The operation was aborted"));
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });
      request.once("close", () => signal.removeEventListener("abort", abort));
      request.once("timeout", () => request.destroy(new Error("The operation was aborted")));
      request.once("error", reject);
      request.end(body);
    });
  }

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
      const resolved = await resolvePublicUrl(data.url);
      const signal = AbortSignal.timeout(WEBHOOK_DELIVERY_TIMEOUT_MS);
      responseCode = await this.postToResolvedUrl(resolved, data.body, data.headers, signal);
      status = responseCode >= 200 && responseCode < 300 ? "DELIVERED" : "FAILED";
      if (status === "FAILED") error = `Webhook responded with ${responseCode}`;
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
