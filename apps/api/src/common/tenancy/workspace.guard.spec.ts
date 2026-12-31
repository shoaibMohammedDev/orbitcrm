import { WorkspaceGuard } from "./workspace.guard";
import type { PrismaService } from "../../infrastructure/database/prisma.service";

describe("WorkspaceGuard", () => {
  let guard: WorkspaceGuard;
  let prisma: { workspace: { findUnique: jest.Mock } };

  beforeEach(() => {
    prisma = { workspace: { findUnique: jest.fn() } };
    guard = new WorkspaceGuard(prisma as unknown as PrismaService);
  });

  function makeContext(headers: Record<string, string> = {}): {
    context: { switchToHttp: () => { getRequest: () => unknown } };
    request: { headers: Record<string, string>; tenantContext?: unknown };
  } {
    const request = { headers, tenantContext: undefined as unknown };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };
    return { context: context as never, request };
  }

  it("throws 400 when x-workspace-id header is missing", async () => {
    const { context } = makeContext({});
    await expect(guard.canActivate(context as never)).rejects.toThrow(/Missing x-workspace-id/);
  });

  it("throws 403 when the workspace is invalid", async () => {
    prisma.workspace.findUnique.mockResolvedValue(null);
    const { context } = makeContext({ "x-workspace-id": "missing-workspace" });
    await expect(guard.canActivate(context as never)).rejects.toThrow(/Invalid workspace/);
  });

  it("attaches req.tenantContext for a valid workspace", async () => {
    const workspace = { id: "ws-1", name: "Acme" };
    prisma.workspace.findUnique.mockResolvedValue(workspace);
    const { context, request } = makeContext({ "x-workspace-id": "ws-1" });

    const result = await guard.canActivate(context as never);

    expect(result).toBe(true);
    expect(request.tenantContext).toEqual({ workspaceId: "ws-1", workspace });
  });
});