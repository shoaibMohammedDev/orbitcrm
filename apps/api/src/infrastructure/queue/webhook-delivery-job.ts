export const WEBHOOK_DELIVERY_QUEUE = "webhook-deliveries";
export const WEBHOOK_DELIVERY_RESULT_QUEUE = "webhook-delivery-results";
export const WEBHOOK_DELIVERY_JOB_NAME = "deliver";
export const WEBHOOK_DELIVERY_RESULT_JOB_NAME = "record";
export const WEBHOOK_DELIVERY_MAX_ATTEMPTS = 3;
export const WEBHOOK_DELIVERY_BACKOFF_DELAY_MS = 1000;
export const WEBHOOK_DELIVERY_TIMEOUT_MS = 5000;

export type WebhookDeliveryResultStatus = "DELIVERED" | "FAILED" | "PENDING";

export interface WebhookDeliveryJobData {
  attempt: number;
  body: string;
  deliveryId: string;
  event: string;
  headers: Record<string, string>;
  integrationId: string;
  url: string;
}

export interface WebhookDeliveryResultData {
  attempt: number;
  deliveryId: string;
  error: string | null;
  final: boolean;
  responseCode: number | null;
  status: WebhookDeliveryResultStatus;
}

export const webhookDeliveryJobOptions = {
  attempts: WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  backoff: {
    delay: WEBHOOK_DELIVERY_BACKOFF_DELAY_MS,
    type: "exponential",
  },
  removeOnComplete: 1000,
  removeOnFail: 5000,
} as const;

export function webhookDeliveryJobId(deliveryId: string): string {
  return `webhook-delivery:${deliveryId}`;
}

export function webhookBackoffDelay(attempt: number): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  return WEBHOOK_DELIVERY_BACKOFF_DELAY_MS * 2 ** (safeAttempt - 1);
}
