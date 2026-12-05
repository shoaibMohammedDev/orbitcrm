import { Inject, Injectable } from "@nestjs/common";

import type { WebhookDeliveryResultData } from "../jobs/webhook-delivery-job";
import { WorkerRedisService } from "./worker-redis.service";

const CLAIM_PREFIX = "orbitcrm:webhook:claim";
const OUTCOME_PREFIX = "orbitcrm:webhook:outcome";
const CLAIM_TTL_MS = 60_000;
const OUTCOME_TTL_SECONDS = 900;

function claimKey(deliveryId: string, attempt: number): string {
  return `${CLAIM_PREFIX}:${deliveryId}:${attempt}`;
}

@Injectable()
export class DeliveryIdempotencyService {
  constructor(@Inject(WorkerRedisService) private readonly redis: WorkerRedisService) {}

  async claim(deliveryId: string, attempt: number): Promise<boolean> {
    const result = await this.redis.client.set(
      claimKey(deliveryId, attempt),
      "1",
      "PX",
      CLAIM_TTL_MS,
      "NX",
    );
    return result === "OK";
  }

  async takeover(deliveryId: string, attempt: number): Promise<void> {
    await this.redis.client.set(claimKey(deliveryId, attempt), "1", "PX", CLAIM_TTL_MS);
  }

  async outcome(deliveryId: string): Promise<WebhookDeliveryResultData | null> {
    const raw = await this.redis.client.get(`${OUTCOME_PREFIX}:${deliveryId}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as WebhookDeliveryResultData;
    } catch {
      return null;
    }
  }

  async saveOutcome(data: WebhookDeliveryResultData): Promise<void> {
    await this.redis.client.set(
      `${OUTCOME_PREFIX}:${data.deliveryId}`,
      JSON.stringify(data),
      "EX",
      OUTCOME_TTL_SECONDS,
    );
  }
}
