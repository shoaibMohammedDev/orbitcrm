/*
 * Scheduled jobs are a scaffold boundary: the registry is empty and nothing schedules or
 * dispatches these definitions. Adding an entry does not by itself register a cron trigger.
 */
export interface ScheduledJobDefinition {
  expression: string;
  name: string;
}

export const scheduledJobs: readonly ScheduledJobDefinition[] = [];
