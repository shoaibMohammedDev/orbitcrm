"use client";

import { Building2, Mail, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";

import type { WorkspaceDto, WorkspaceInvitationDto, WorkspaceRole } from "@orbitcrm/contracts";
import { hasWorkspacePermission } from "@orbitcrm/contracts";
import { Alert, Skeleton } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

import type { DashboardStat } from "../types";
import { StatCard } from "./stat-card";

type DashboardMetricsProps = {
  membershipCount: number;
  role: WorkspaceRole;
};

type MetricsState = {
  error: string | null;
  loading: boolean;
  pendingInvitations: number | null;
  workspace: WorkspaceDto | null;
};

function formatRole(role: WorkspaceRole): string {
  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function DashboardMetrics({ membershipCount, role }: DashboardMetricsProps) {
  const [state, setState] = useState<MetricsState>({
    error: null,
    loading: true,
    pendingInvitations: null,
    workspace: null,
  });

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const workspaceResponse = await fetch(`${API_BASE_URL}/workspaces/current`, {
          credentials: "include",
        });

        if (!workspaceResponse.ok) {
          throw new Error("Could not load the current workspace");
        }

        const workspace = (await workspaceResponse.json()) as WorkspaceDto;
        let pendingInvitations: number | null = null;

        if (hasWorkspacePermission(role, "invitations:manage")) {
          const invitationsResponse = await fetch(
            `${API_BASE_URL}/workspaces/current/invitations`,
            {
              credentials: "include",
            },
          );

          if (invitationsResponse.ok) {
            const invitations = (await invitationsResponse.json()) as WorkspaceInvitationDto[];
            pendingInvitations = invitations.filter((item) => item.status === "PENDING").length;
          }
        }

        if (active) {
          setState({ error: null, loading: false, pendingInvitations, workspace });
        }
      } catch {
        if (active) {
          setState({
            error: "Could not load workspace metrics. Refresh the page to try again.",
            loading: false,
            pendingInvitations: null,
            workspace: null,
          });
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [role]);

  if (state.loading) {
    return (
      <div aria-busy="true" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton className="h-32 rounded-2xl" key={key} />
        ))}
      </div>
    );
  }

  if (state.error) {
    return (
      <Alert className="mt-6" role="alert" variant="danger">
        {state.error}
      </Alert>
    );
  }

  const stats: DashboardStat[] = [
    {
      detail: "Workspaces you belong to",
      icon: Building2,
      label: "Your workspaces",
      value: String(membershipCount),
    },
    {
      detail: state.workspace?.name ?? "Current workspace",
      icon: Users,
      label: "Workspace members",
      value: state.workspace ? String(state.workspace.memberCount) : "—",
    },
    {
      detail: "Awaiting a response",
      icon: Mail,
      label: "Pending invitations",
      value: state.pendingInvitations === null ? "—" : String(state.pendingInvitations),
    },
    {
      detail: "In this workspace",
      icon: ShieldCheck,
      label: "Your role",
      value: formatRole(role),
    },
  ];

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <StatCard key={stat.label} stat={stat} />
      ))}
    </div>
  );
}
