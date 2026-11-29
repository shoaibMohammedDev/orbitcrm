import { Counter, Histogram, Registry, collectDefaultMetrics } from "prom-client";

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
