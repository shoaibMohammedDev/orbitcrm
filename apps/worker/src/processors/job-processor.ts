import type { JobEnvelope } from "../jobs/job-envelope";

/*
 * Contract for a job handler. No processor is registered with the worker, and no idempotency
 * or retry policy is defined. In the current implementation nothing invokes `process`, and
 * failures receive no built-in handling.
 */
export interface JobProcessor<T> {
  process(job: JobEnvelope<T>): Promise<void>;
}
