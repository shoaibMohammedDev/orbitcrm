import { BadRequestException } from "@nestjs/common";

import type { ActiveWorkspaceContext } from "../common/tenancy/workspace-context";
import { AiController } from "./ai.controller";
import type { AiService } from "./ai.service";

const context = {
  role: "OWNER",
  user: { email: "owner@example.com", id: "user-1", name: "Owner" },
  workspace: { id: "session-workspace", name: "Workspace", role: "OWNER", slug: "workspace" },
} as unknown as ActiveWorkspaceContext;

describe("AiController", () => {
  let ai: {
    ingest: jest.Mock;
    query: jest.Mock;
    syncCrm: jest.Mock;
  };
  let controller: AiController;

  beforeEach(() => {
    ai = {
      ingest: jest.fn(),
      query: jest.fn(),
      syncCrm: jest.fn(),
    };
    controller = new AiController(ai as unknown as AiService);
  });

  it("uses the authenticated workspace and ignores a client-supplied workspace id", async () => {
    ai.query.mockResolvedValue({ answer: "Answer", sources: ["Source"] });

    const result = await controller.query(
      { question: "What is the target?", workspaceId: "attacker-workspace" },
      context,
    );

    expect(ai.query).toHaveBeenCalledWith("session-workspace", "What is the target?");
    expect(result).toEqual({ answer: "Answer", sources: ["Source"] });
  });

  it("rejects a blank question", async () => {
    await expect(controller.query({ question: "   " }, context)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(ai.query).not.toHaveBeenCalled();
  });

  it("ingests into the authenticated workspace", async () => {
    ai.ingest.mockResolvedValue({
      chunk_overlap: 50,
      chunk_size: 500,
      chunks_created: 1,
      source: "note",
      workspace_id: "session-workspace",
    });

    await controller.ingest({ source: "note", text: "A useful workspace note." }, context);

    expect(ai.ingest).toHaveBeenCalledWith("session-workspace", "A useful workspace note.", "note");
  });

  it("rejects oversized ingest payloads", async () => {
    await expect(
      controller.ingest({ source: "note", text: "x".repeat(50_001) }, context),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ai.ingest).not.toHaveBeenCalled();
  });

  it("syncs only the authenticated workspace", async () => {
    ai.syncCrm.mockResolvedValue({
      chunk_overlap: 50,
      chunk_size: 500,
      chunks_created: 1,
      records: 3,
      source: "CRM snapshot",
      workspace_id: "session-workspace",
    });

    await controller.sync(context);

    expect(ai.syncCrm).toHaveBeenCalledWith("session-workspace");
  });
});
