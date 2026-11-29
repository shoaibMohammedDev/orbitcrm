import {
  WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_DELIVERY_RESULT_QUEUE,
} from "../jobs/webhook-delivery-job";

export const QUEUE_NAMES = {
  IMPORTS: "imports",
  WEBHOOK_DELIVERIES: WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_DELIVERY_RESULTS: WEBHOOK_DELIVERY_RESULT_QUEUE,
  AUDIT_RETENTION: "audit-retention",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const queueDefinitions = Object.values(QUEUE_NAMES).map((name) => ({ name }));
