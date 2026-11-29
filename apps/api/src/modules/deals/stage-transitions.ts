import type { DealStatus } from "@orbitcrm/contracts";

export interface StageRef {
  id: string;
  name: string;
  pipelineId: string;
  position: number;
}

const CLOSED_WON = new Set(["closed won", "closed-won", "won"]);
const CLOSED_LOST = new Set(["closed lost", "closed-lost", "lost"]);

export function normalizedStageName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function terminalStatus(name: string): DealStatus | null {
  const normalized = normalizedStageName(name);
  if (CLOSED_WON.has(normalized)) {
    return "WON";
  }
  if (CLOSED_LOST.has(normalized)) {
    return "LOST";
  }
  return null;
}

export function statusForStage(name: string): DealStatus {
  return terminalStatus(name) ?? "OPEN";
}

export function isAllowedStageTransition(from: StageRef | null, to: StageRef): boolean {
  if (!from) {
    return true;
  }
  if (from.id === to.id) {
    return false;
  }
  if (terminalStatus(to.name)) {
    return true;
  }
  if (from.pipelineId !== to.pipelineId) {
    return false;
  }
  return Math.abs(to.position - from.position) === 1;
}
