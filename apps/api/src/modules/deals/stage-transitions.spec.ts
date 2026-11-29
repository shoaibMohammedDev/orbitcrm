import {
  isAllowedStageTransition,
  normalizedStageName,
  statusForStage,
  terminalStatus,
  type StageRef,
} from "./stage-transitions";

const stage = (
  id: string,
  name: string,
  position: number,
  pipelineId = "pipeline-1",
): StageRef => ({
  id,
  name,
  pipelineId,
  position,
});

describe("stage transitions", () => {
  const qualification = stage("stage-1", "Qualification", 1);
  const discovery = stage("stage-2", "Discovery", 2);
  const proposal = stage("stage-3", "Proposal", 3);
  const won = stage("stage-won", "Closed Won", 4);
  const lost = stage("stage-lost", "Closed-Lost", 5);

  it("normalizes terminal stage names and derives deal status", () => {
    expect(normalizedStageName("  CLOSED   WON ")).toBe("closed won");
    expect(terminalStatus("Closed Won")).toBe("WON");
    expect(terminalStatus("closed-lost")).toBe("LOST");
    expect(terminalStatus("Discovery")).toBeNull();
    expect(statusForStage("Discovery")).toBe("OPEN");
    expect(statusForStage("Closed Won")).toBe("WON");
    expect(statusForStage("Closed Lost")).toBe("LOST");
  });

  it("allows one step forward and one step backward within a pipeline", () => {
    expect(isAllowedStageTransition(qualification, discovery)).toBe(true);
    expect(isAllowedStageTransition(discovery, qualification)).toBe(true);
    expect(isAllowedStageTransition(null, proposal)).toBe(true);
  });

  it("rejects jumps, no-ops, and cross-pipeline moves", () => {
    expect(isAllowedStageTransition(qualification, proposal)).toBe(false);
    expect(isAllowedStageTransition(discovery, discovery)).toBe(false);
    expect(
      isAllowedStageTransition(qualification, stage("foreign", "Discovery", 2, "pipeline-2")),
    ).toBe(false);
  });

  it("allows any stage to move to Closed Won or Closed Lost", () => {
    expect(isAllowedStageTransition(proposal, won)).toBe(true);
    expect(isAllowedStageTransition(qualification, lost)).toBe(true);
  });
});
