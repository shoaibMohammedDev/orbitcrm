/**
 * Declaration for a queue binding. `concurrency` is presently aspirational: no consumer reads
 * it, so the value has no runtime effect.
 */
export interface QueueRegistration {
  concurrency: number;
  name: string;
}

export const queueRegistrations: readonly QueueRegistration[] = [];
