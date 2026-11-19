export interface QueueRegistration {
  concurrency: number;
  name: string;
}

export const queueRegistrations: readonly QueueRegistration[] = [];
