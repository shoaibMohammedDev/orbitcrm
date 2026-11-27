/*
 * Queue names are declared here as a scaffold boundary for future workers, but no processor
 * is registered against them. `queueDefinitions` is derived from the names and carries no
 * handler, concurrency, or connection settings; declaring a name here does not make the worker
 * consume a queue.
 */
export const QUEUE_NAMES = {
  IMPORTS: "imports",
  WEBHOOK_DELIVERIES: "webhook-deliveries",
  AUDIT_RETENTION: "audit-retention",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const queueDefinitions = Object.values(QUEUE_NAMES).map((name) => ({ name }));
