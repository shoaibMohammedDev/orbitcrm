import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export const metricsRegistry = new Registry();

collectDefaultMetrics({ prefix: "orbitcrm_", register: metricsRegistry });

export const httpRequestsTotal = new Counter({
  help: "Total HTTP requests handled by the API",
  labelNames: ["method", "route", "status"],
  name: "orbitcrm_http_requests_total",
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new Histogram({
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"],
  name: "orbitcrm_http_request_duration_seconds",
  registers: [metricsRegistry],
});

export const workerAlive = new Gauge({
  help: "Whether a fresh BullMQ worker heartbeat exists (1 = alive, 0 = stale or missing)",
  name: "orbitcrm_worker_alive",
  registers: [metricsRegistry],
});

export const workerHeartbeatAgeSeconds = new Gauge({
  help: "Age of the last worker heartbeat in seconds",
  name: "orbitcrm_worker_heartbeat_age_seconds",
  registers: [metricsRegistry],
});

export const webhookQueueJobs = new Gauge({
  help: "Number of webhook delivery jobs by state",
  labelNames: ["state"],
  name: "orbitcrm_webhook_queue_jobs",
  registers: [metricsRegistry],
});
