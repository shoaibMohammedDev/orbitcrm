# ORB-007A — Existing Background Worker Reliability

Status: implemented locally; not deployed. All changes preserve the single-container Render architecture.

## 1. Original architecture

One Render free Docker web service (`render.yaml:6-19`) runs three processes inside one container:

| Process    | Command                                         | Role                                                                     |
| ---------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| API        | `node apps/api/dist/main.js`                    | NestJS HTTP server, health-check target, queue producer, result consumer |
| Worker     | `node apps/worker/dist/main.js`                 | BullMQ consumer for `webhook-deliveries`, result publisher               |
| AI copilot | `uvicorn main:app --host 127.0.0.1 --port 8000` | FastAPI/RAG service, loopback only                                       |

`Dockerfile` used `CMD ["/usr/local/bin/start-all.sh"]` with no `ENTRYPOINT`; the bash entrypoint was PID 1. It started the worker and copilot in the background, started the API in the background, and polled `kill -0` every five seconds. Any child exit terminated the whole container. `autoDeploy: false` and GitHub Actions (`deploy.yml`) remained the deployment controller.

## 2. Problems discovered

Inspection findings from Phase One (before any edits):

1. **No per-process recovery.** Any child exit killed the container. A flapping worker or copilot caused repeated full restarts and API downtime. No restart counters, no backoff, no bounded retry.
2. **Weak PID 1 behavior.** `cleanup()` sent SIGTERM but did not wait/reap, removed its traps, had no bounded drain or second-signal escalation, and returned to a five-second polling loop. No `wait -n`; zombies could accumulate and shutdown exit codes were unreliable.
3. **No worker health anywhere.** `apps/worker` had no liveness, heartbeat, or status code. `/api/v1/health/ready` checked Postgres, `REDIS_URL` PING, and Upstash REST only. The API could report healthy while the worker was dead.
4. **Redis failures were opaque in the worker.** No connection event listeners and no explicit `maxRetriesPerRequest`, timeout, or reconnect bounds. A Redis outage could make the API return 503 and trigger a container restart for a transient blip.
5. **Short shutdown budget.** Worker close was capped at two seconds per action while a delivery could take five seconds. A mid-flight job could be exited; it recovered via BullMQ stall detection but had no duplicate guard.
6. **Duplicate delivery risk.** Idempotency existed only as deterministic BullMQ `jobId`s. A stalled re-execution could POST the same webhook twice. HMAC signing and SSRF checks were intact and unchanged.
7. **Unbounded defaults.** Worker concurrency was 5 and the API result worker concurrency was 10 on a shared free-tier container. No stalled/lock/drain options were explicit.
8. **No worker tests.** Zero test files or test script in `apps/worker`; no real-Redis integration tests anywhere.

## 3. Changes implemented

- Replaced the entrypoint with a hardened supervisor using `wait -n`, per-process logging, bounded exponential restarts with attempt counters and jitter, and a bounded shutdown path that reaps all children.
- Added `tini` as container PID 1 so signals are forwarded and orphaned grandchildren are reaped.
- Added a Redis-backed worker heartbeat with TTL, worker ID, readiness, counters, last success/error, and stalled-job tracking; API can read it and treat stale as unhealthy.
- Added separate protected health endpoints for worker and AI status; readiness now exposes a `background` section without changing its HTTP-status contract.
- Added per-attempt Redis claim + short-lived outcome cache to prevent duplicate webhook POSTs on stalled re-execution; signing and SSRF protections are unchanged.
- Made BullMQ connection/retry/stall/lock/drain/retention settings explicit and lowered concurrency.
- Added worker tests (unit + opt-in real-Redis integration) and supervisor tests.

## 4. Files changed

| File                                                                                              | Change                                                                              |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `Dockerfile`                                                                                      | Install `tini`; add `ENTRYPOINT ["/usr/bin/tini", "--"]`                            |
| `scripts/start-all.sh`                                                                            | Full supervisor rewrite (bounded restarts, backoff, reaping, clean signal handling) |
| `scripts/tests/supervisor.test.mjs`, `scripts/tests/fake-child.mjs`                               | New `node:test` supervisor harness                                                  |
| `package.json`                                                                                    | `test:supervisor` script                                                            |
| `packages/contracts/src/worker.ts`, `packages/contracts/src/index.ts`                             | Shared heartbeat/health types and key                                               |
| `apps/worker/src/config/env.ts`                                                                   | Concurrency and heartbeat settings with bounded defaults                            |
| `apps/worker/src/infrastructure/bullmq.connection.ts`                                             | Explicit worker/client connection options                                           |
| `apps/worker/src/infrastructure/worker-redis.service.ts`                                          | Dedicated bounded auxiliary Redis client (new)                                      |
| `apps/worker/src/infrastructure/worker-heartbeat.service.ts`                                      | TTL heartbeat and status tracking (new)                                             |
| `apps/worker/src/infrastructure/delivery-idempotency.service.ts`                                  | Claim and outcome cache (new)                                                       |
| `apps/worker/src/infrastructure/worker-runtime.ts`                                                | BullMQ options, event wiring, shutdown order                                        |
| `apps/worker/src/processors/webhook-delivery.processor.ts`                                        | Duplicate guard around delivery                                                     |
| `apps/worker/src/queues/webhook-delivery-result.queue.ts`                                         | Queue client connection options                                                     |
| `apps/worker/src/main.ts`, `worker.module.ts`                                                     | Provider registration, startup/shutdown timeout                                     |
| `apps/worker/package.json`, `src/test/setup.ts`, `tsconfig.build.json`                            | Jest config, test script, setup, build exclusions                                   |
| `apps/worker/src/**/*.spec.ts`                                                                    | Six unit suites + one opt-in real-Redis suite                                       |
| `apps/api/src/health/worker-health.service.ts`, `worker-health.controller.ts`, `metrics-token.ts` | Heartbeat reader, protected endpoints, shared token check (new)                     |
| `apps/api/src/health/health.controller.ts`, `health.module.ts`                                    | `background` status in readiness                                                    |
| `apps/api/src/health/metrics.ts`, `metrics.controller.ts`                                         | Worker/queue Prometheus gauges                                                      |
| `apps/api/src/config/env.ts`                                                                      | New tuning keys                                                                     |
| `apps/api/src/infrastructure/queue/webhook-delivery-result.consumer.ts`                           | Configurable result-worker concurrency                                              |
| `apps/api/src/health/*.spec.ts`, `webhook-delivery-result.consumer.spec.ts`                       | Updated and new specs                                                               |
| `.env.example`, `render.yaml`                                                                     | Documented conservative defaults                                                    |
| `README.md`, `.github/workflows/ci.yml`                                                           | Deployment/operations updates; supervisor tests added to CI                         |

## 5. Process supervision design

`tini` is PID 1 and execs `start-all.sh`, which supervises three direct children. Each child is launched with `exec`, so the tracked PID is the actual process. `wait -n -p` reports the first exit without polling; traps on TERM/INT trigger a bounded drain. On shutdown the supervisor sends SIGTERM to all live children, waits up to `SHUTDOWN_GRACE_SECONDS` (default 12), sends SIGKILL to survivors, reaps them, and exits 0. A second signal forces immediate kill. No child is restarted during shutdown, so no duplicate consumer can be created.

Alternative considered: pure-bash PID 1 (no new dependency). Rejected because bash cannot guarantee reaping of orphaned grandchildren or robust second-signal escalation. `tini` is a small standard package and the smallest reliable addition.

## 6. Restart policy

| Failure                | Policy                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API exits              | Treat as fatal: stop worker and copilot, propagate the API exit code, container exits so Render replaces it                                                                          |
| Worker exits           | Restart with exponential backoff (1, 2, 4… capped at 30s, ≤20% jitter), max 5 restarts in 600s; counter resets after 300s stable                                                     |
| Copilot exits          | Same backoff, max 3 restarts in 600s                                                                                                                                                 |
| Restart limit exceeded | Log clearly, stop all children, exit non-zero                                                                                                                                        |
| Redis interruption     | Handled in-process (heartbeat/retry/reconnect); does not restart the container by itself. If the worker exits on an unrecoverable Redis condition, the bounded worker policy applies |
| Repeated failures      | Bounded by limits above; no infinite loop. Each restart waits for the previous process to be reaped                                                                                  |

## 7. Health and heartbeat design

- Worker writes `orbitcrm:worker:heartbeat` every 10s with `EX 30`, containing a unique `workerId`, status, timestamps, last success/failure, last error, stalled count, and job counters. A stale or missing key is never healthy.
- API reads the heartbeat with a short-lived ioredis client and two-second timeout; `ageMs > TTL` is stale. Queue counts come from `getJobCounts` on a short-lived BullMQ Queue.
- `GET /api/v1/health` (liveness) is unchanged. `GET /api/v1/health/ready` keeps HTTP 200 for infrastructure-only readiness and adds `background: { status, worker, ai }`; the top-level `status` becomes `degraded` when worker or AI is unavailable, while HTTP 503 remains reserved for DB/Redis/Upstash failures. **Reason:** Render's health check uses this route; making a dead worker return 503 would restart the whole container and could create restart loops during a Redis interruption, while the supervisor already recovers the worker.
- `GET /api/v1/health/worker` and `GET /api/v1/health/ai` are protected by the same timing-safe `METRICS_TOKEN` bearer check as `/metrics` (404 in production when unset). No public metrics or internal URLs/credentials are exposed.
- Prometheus gauges (`orbitcrm_worker_alive`, `orbitcrm_worker_heartbeat_age_seconds`, `orbitcrm_webhook_queue_jobs`) are available only via the token-protected `/metrics` route.

## 8. BullMQ reliability improvements

- Worker connection uses `maxRetriesPerRequest: null` (required for blocking connections), 10s connect timeout, offline queue, and bounded reconnect delay; auxiliary clients use a finite retry count.
- Explicit `stalledInterval: 30s`, `maxStalledCount: 2`, `lockDuration: 30s`, `drainDelay: 5s`, and retention `{ count: 1000 }` complete / `{ count: 5000 }` failed. A `stalled` listener records recovery.
- Concurrency reduced from 5 to 2 (`WORKER_CONCURRENCY`) and result consumer from 10 to 3 (`WEBHOOK_RESULT_CONCURRENCY`).
- Delivery idempotency: `SET NX PX 60000` claim per `deliveryId:attempt`; a 900s outcome cache lets a stalled re-run republish the recorded result instead of re-POSTing. If a claim exists but no outcome was recorded, the worker takes over the claim and delivers; this is deliberately at-least-once, never exactly-once.
- HMAC-SHA256 signatures are still generated in the API and passed through unchanged; SSRF validation still runs before every POST; redirects remain disabled; no inbound webhook endpoint was added.
- Job retention stays bounded by the existing `removeOnComplete`/`removeOnFail` settings; no new cleanup infrastructure was introduced.

## 9. Graceful shutdown behavior

On SIGTERM, `tini` forwards to the supervisor, which signals all three children. The API stops accepting requests via `app.close()`; the worker marks its heartbeat draining, waits up to 12s for `worker.close()` to finish active jobs, closes its queue, deletes the heartbeat key, and closes Redis; the copilot exits on uvicorn's SIGTERM handling. Survivors are SIGKILLed after the grace period and reaped. A job that cannot finish becomes stalled and is recovered by BullMQ on the next worker start, with the claim/outcome cache preventing duplicate side effects.

## 10. Test results

Commands executed locally (Node 24.23.0, pnpm 12.21.0 in WSL; baseline before changes: API 50 suites / 320 tests passed):

| Command                                                | Result                                                                                                                        |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `node --test scripts/tests/supervisor.test.mjs`        | 6 passed / 0 failed — startup, worker crash/restart, AI restart, restart limit, API crash exit code 7, SIGINT, no orphan PIDs |
| `pnpm --filter @orbitcrm/worker exec jest --runInBand` | 6 suites passed, 23 tests passed, 1 suite / 3 tests skipped (opt-in real Redis)                                               |
| `pnpm --filter @orbitcrm/api exec jest --runInBand`    | 52 suites passed, 331 tests passed                                                                                            |
| `pnpm --filter @orbitcrm/worker typecheck`             | passed                                                                                                                        |
| `pnpm --filter @orbitcrm/api typecheck`                | passed                                                                                                                        |
| `pnpm --filter @orbitcrm/contracts build`              | passed                                                                                                                        |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`   | passed (all workspace tasks)                                                                                                  |
| `pnpm test`                                            | passed (API 331, worker 23, web 1; 3 Redis tests skipped)                                                                     |
| `pnpm build`                                           | passed (7 tasks, including API, worker and web)                                                                               |
| `pnpm test:supervisor`                                 | 6 passed / 0 failed                                                                                                           |
| Python AI copilot unittest                             | 20 tests, OK (1 skipped)                                                                                                      |

Jest printed a non-failing "worker process failed to exit gracefully" warning during the parallel `pnpm test` run; all suites still passed. The supervisor tests were added to CI after `pnpm test`.

Real-Redis integration tests (`ORBITCRM_REDIS_INTEGRATION=1`) were written but **not executed**: no Redis server is installed in the local WSL environment, installing it requires sudo, and Docker Desktop's daemon is not running. Stalled-job recovery, TTL expiry, and NX claims against real Redis are therefore **not verified locally**; the corresponding unit tests are mocked.

## 11. Remaining risks

- Free-tier memory is shared by three processes; no hard memory limits were added. A gradual memory leak in Node or Python would still require a container restart.
- Redis interruption behavior is reasoned about and unit-tested with mocks; no real Redis fault-injection run was performed.
- The claim/outcome cache narrows but cannot eliminate duplicate POSTs if a worker dies after the HTTP call and before the outcome write. Exactly-once delivery is not claimed.
- SSRF validation resolves DNS before `fetch` but does not pin the validated IP; DNS rebinding remains a theoretical risk (pre-existing).
- Render's exact SIGTERM grace period is not configurable here; the 12s supervisor budget plus tini forwarding must fit within it.
- The legacy `scripts/start-api-worker.mjs` is still present but is not used by Docker; running it alongside `start-all.sh` would create duplicate consumers.

## 12. Render deployment instructions

1. Keep `render.yaml` `autoDeploy: false`, `healthCheckPath: /api/v1/health/ready`, and the GitHub Actions deploy workflow unchanged.
2. Ensure `METRICS_TOKEN` is set in Render before using `/health/worker`, `/health/ai`, or `/metrics` in production.
3. Deploy via the CD workflow only; do not trigger a manual deploy that bypasses CI/migrations.
4. After deploy, verify `/api/v1/health/ready` returns 200 and that `background.status` is `ok`; check `/api/v1/health/version` matches the expected commit.
5. With the metrics token, check `/api/v1/health/worker` for heartbeat freshness and queue counts, and the `orbitcrm_worker_alive` gauge on `/metrics`.
6. Confirm logs show `started worker`, `started ai-copilot`, `started api`, and a clean `shutdown complete` on a manual restart.

Future option: if a paid Render plan becomes affordable, the worker can be moved to a dedicated Render Background Worker service. That is a future topology change, not part of this task.

## 13. Rollback instructions

1. Revert the code to the previous commit via GitHub Actions rollback hook (or redeploy the previous known-good image).
2. Specifically revert `Dockerfile` (remove `tini`/`ENTRYPOINT`), `scripts/start-all.sh`, `apps/worker/src`, `apps/api/src/health`, and `render.yaml`/`.env.example` additions if a partial rollback is needed.
3. Restart the Render service once after rollback so the old PID 1 entrypoint takes effect.
4. Re-verify `/api/v1/health/ready` and webhook test deliveries. No data migration or schema change was introduced, so no database rollback is required.

## Final summary

- **Implemented:** tini + hardened supervision, bounded restarts/backoff, worker heartbeat and protected health endpoints, readiness degradation reporting, explicit BullMQ options and lower concurrency, webhook claim/outcome idempotency, 12s graceful shutdown, gauges, tests, documentation.
- **Tested:** supervisor scenarios (6), worker unit suites (23), API suites (331), Python AI tests (20), format/lint/typecheck/build/turbo test gates; baseline comparison recorded.
- **Not tested:** real-Redis integration suite (skipped, no Redis available), actual Render SIGTERM behavior, production deploy, live webhook delivery against an external endpoint.
- **Deferred:** dedicated Render Background Worker service (paid plan), queue cleanup job, DNS pinning for SSRF, memory limits/load testing.
- **Remaining risks:** shared free-tier resources, residual at-least-once duplicate window, unverified real-Redis fault behavior, legacy launcher unused but present.
