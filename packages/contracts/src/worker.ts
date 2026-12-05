export const WORKER_HEARTBEAT_KEY = "orbitcrm:worker:heartbeat";

export type WorkerHeartbeatStatus = "starting" | "ready" | "draining";

export interface WorkerHeartbeat {
  workerId: string;
  startedAt: string;
  updatedAt: string;
  queue: string;
  status: WorkerHeartbeatStatus;
  lastJobCompletedAt: string | null;
  lastJobFailedAt: string | null;
  lastError: string | null;
  stalledRecoveries: number;
  completedJobs: number;
  failedJobs: number;
}

export interface WorkerHealthStatus {
  status: "ok" | "error";
  stale: boolean;
  heartbeat: WorkerHeartbeat | null;
  ageMs: number | null;
  reason: string | null;
}

export interface WorkerQueueCounts {
  waiting: number;
  active: number;
  failed: number;
  delayed: number;
}
