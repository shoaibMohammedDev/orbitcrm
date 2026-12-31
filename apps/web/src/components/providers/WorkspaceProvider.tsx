"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type WorkspaceContextValue = {
  currentWorkspaceId: string | null;
  userRole: string | null;
  setWorkspace: (workspaceId: string, role: string) => void;
  clearWorkspace: () => void;
  apiHeaders: () => HeadersInit;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const WORKSPACE_COOKIE = "x-workspace-id";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  const setWorkspace = useCallback((workspaceId: string, role: string) => {
    // Optimistic update: reflect the new workspace immediately in the UI.
    setCurrentWorkspaceId(workspaceId);
    setUserRole(role);
    document.cookie = `${WORKSPACE_COOKIE}=${encodeURIComponent(
      workspaceId,
    )}; Path=/; SameSite=Lax`;
  }, []);

  const clearWorkspace = useCallback(() => {
    setCurrentWorkspaceId(null);
    setUserRole(null);
    document.cookie = `${WORKSPACE_COOKIE}=; Path=/; Max-Age=0`;
  }, []);

  const apiHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = {};
    if (currentWorkspaceId) {
      headers["X-Workspace-Id"] = currentWorkspaceId;
    }
    return headers;
  }, [currentWorkspaceId]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      apiHeaders,
      clearWorkspace,
      currentWorkspaceId,
      setWorkspace,
      userRole,
    }),
    [apiHeaders, clearWorkspace, currentWorkspaceId, setWorkspace, userRole],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}