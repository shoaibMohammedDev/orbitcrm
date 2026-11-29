import type { JobEnvelope } from "../jobs/job-envelope";

export interface JobProcessor<T> {
  process(job: JobEnvelope<T>): Promise<void>;
}
