import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { WorkspaceRole } from "@orbitcrm/contracts";

import type { AuthenticatedSession } from "../../auth/authenticated-session";
import { WORKSPACE_PERMISSIONS_KEY } from "../decorators/require-permissions.decorator";
import { SKIP_WORKSPACE_PERMISSIONS_KEY } from "../decorators/skip-permissions.decorator";
import { PermissionsGuard } from "./permissions.guard";

function buildContext(required: unknown, role?: WorkspaceRole): ExecutionContext {
  const session = {
    activeWorkspace: role
      ? {
          description: null,
          id: "workspace-1",
          logoUrl: null,
          name: "Workspace",
          role,
          slug: "workspace",
        }
      : null,
    expiresAt: new Date(),
    memberships: [],
    sessionId: "session-1",
    user: { avatarUrl: null, email: "person@example.com", id: "user-1", name: "Person" },
  } as unknown as AuthenticatedSession;

  return {
    getClass: () => class TestController {},
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ authSession: session }) }),
  } as unknown as ExecutionContext;
}

function buildGuard(required: unknown, skip?: boolean): PermissionsGuard {
  return new PermissionsGuard({
    getAllAndOverride: jest
      .fn()
      .mockImplementation((key: string) =>
        key === SKIP_WORKSPACE_PERMISSIONS_KEY ? skip : required,
      ),
  } as never);
}

describe("PermissionsGuard", () => {
  it("fails closed when no permission has been declared", () => {
    expect(() => buildGuard(undefined).canActivate(buildContext(undefined, "OWNER"))).toThrow(
      ForbiddenException,
    );
    expect(() => buildGuard([]).canActivate(buildContext([], "OWNER"))).toThrow(ForbiddenException);
  });

  it("denies a role without the required permission", () => {
    expect(() =>
      buildGuard(["workspace:update"]).canActivate(buildContext(["workspace:update"], "VIEWER")),
    ).toThrow(ForbiddenException);
  });

  it("allows a role with the required permission", () => {
    expect(
      buildGuard(["workspace:update"]).canActivate(buildContext(["workspace:update"], "OWNER")),
    ).toBe(true);
  });

  it("denies when the session has no active workspace", () => {
    expect(() =>
      buildGuard(["workspace:read"]).canActivate(buildContext(["workspace:read"])),
    ).toThrow(ForbiddenException);
  });

  it("allows a route marked with skip metadata without declared permissions", () => {
    expect(buildGuard(undefined, true).canActivate(buildContext(undefined, "OWNER"))).toBe(true);
  });

  it("throws ForbiddenException for a non-skipped route with no declared permissions", () => {
    expect(() =>
      buildGuard(undefined, false).canActivate(buildContext(undefined, "OWNER")),
    ).toThrow(ForbiddenException);
  });

  it("reads both metadata keys from the handler and the class", () => {
    const getAllAndOverride = jest.fn().mockReturnValue(undefined);
    const guard = new PermissionsGuard({ getAllAndOverride } as never);

    expect(() => guard.canActivate(buildContext(undefined, "OWNER"))).toThrow(ForbiddenException);
    expect(getAllAndOverride).toHaveBeenCalledWith(SKIP_WORKSPACE_PERMISSIONS_KEY, [
      expect.any(Function),
      expect.any(Function),
    ]);
    expect(getAllAndOverride).toHaveBeenCalledWith(WORKSPACE_PERMISSIONS_KEY, [
      expect.any(Function),
      expect.any(Function),
    ]);
  });
});
