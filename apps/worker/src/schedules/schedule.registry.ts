export interface ScheduledJobDefinition {
  expression: string;
  name: string;
}

export const scheduledJobs: readonly ScheduledJobDefinition[] = [];
