"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { TeamDto, TeamMemberDto, WorkspaceMemberDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  useToast,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function TeamsSettingsPage({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [items, setItems] = useState<TeamDto[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMemberDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMemberDto[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [teamsResponse, membersResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/teams`, { credentials: "include" }),
        fetch(`${API_BASE_URL}/workspaces/current/members`, { credentials: "include" }),
      ]);
      if (!teamsResponse.ok || !membersResponse.ok) throw new Error("load failed");
      setItems((await teamsResponse.json()) as TeamDto[]);
      setWorkspaceMembers((await membersResponse.json()) as WorkspaceMemberDto[]);
    } catch {
      setError("Could not load teams.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/teams`, {
        body: JSON.stringify({ name: name.trim() }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) throw new Error("Could not create the team.");
      setName("");
      await load();
      toast("Team created.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not create the team.";
      setError(message);
      toast(message, "error");
    }
  }

  async function fetchTeamMembers(teamId: string) {
    setLoadingMembers(true);
    try {
      const response = await fetch(`${API_BASE_URL}/teams/${teamId}/members`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not load team members.");
      setTeamMembers((await response.json()) as TeamMemberDto[]);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not load team members.", "error");
    } finally {
      setLoadingMembers(false);
    }
  }

  async function toggleMembers(teamId: string) {
    if (openTeam === teamId) {
      setOpenTeam(null);
      setTeamMembers([]);
      return;
    }

    setOpenTeam(teamId);
    await fetchTeamMembers(teamId);
  }

  async function addMember(teamId: string) {
    if (!memberToAdd) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/teams/${teamId}/members/${memberToAdd}`, {
        credentials: "include",
        method: "POST",
      });
      if (!response.ok) throw new Error("Could not add the member.");
      setMemberToAdd("");
      await fetchTeamMembers(teamId);
      await load();
      toast("Member added to team.", "success");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not add the member.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(teamId: string, userId: string) {
    setBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/teams/${teamId}/members/${userId}`, {
        credentials: "include",
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not remove the member.");
      setTeamMembers((current) => current.filter((member) => member.userId !== userId));
      await load();
      toast("Member removed from team.", "success");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not remove the member.", "error");
    } finally {
      setBusy(false);
    }
  }

  const availableMembers = workspaceMembers.filter(
    (member) => !teamMembers.some((teamMember) => teamMember.userId === member.userId),
  );

  return (
    <>
      <PageHeader description="Groups of workspace members." eyebrow="Workspace" title="Teams" />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="flex flex-wrap items-end gap-3" onSubmit={create}>
              <FormField htmlFor="team-name" label="Team name" required>
                <Input
                  id="team-name"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <Button disabled={!name.trim()} type="submit">
                Add team
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6 space-y-3">
        {loading ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No teams created yet." title="No teams" />
        ) : (
          items.map((team) => (
            <Card key={team.id}>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{team.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{team.memberCount} members</p>
                  </div>
                  <Button onClick={() => void toggleMembers(team.id)} variant="secondary">
                    {openTeam === team.id ? "Hide members" : "Manage members"}
                  </Button>
                </div>
                {openTeam === team.id ? (
                  <div className="mt-4 border-t border-border pt-3">
                    {loadingMembers ? (
                      <Skeleton className="h-16 w-full" />
                    ) : (
                      <>
                        <ul className="space-y-2">
                          {teamMembers.length === 0 ? (
                            <li className="text-sm text-muted-foreground">No members yet.</li>
                          ) : (
                            teamMembers.map((member) => (
                              <li
                                className="flex items-center justify-between gap-2 text-sm"
                                key={member.userId}
                              >
                                <span className="text-foreground">
                                  {member.name ?? member.userId}
                                  {member.isLead ? (
                                    <span className="ml-2 text-xs text-muted-foreground">lead</span>
                                  ) : null}
                                </span>
                                {canManage ? (
                                  <Button
                                    disabled={busy}
                                    onClick={() => void removeMember(team.id, member.userId)}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    Remove
                                  </Button>
                                ) : null}
                              </li>
                            ))
                          )}
                        </ul>
                        {canManage ? (
                          <div className="mt-3 flex flex-wrap items-end gap-2">
                            <div className="w-full max-w-xs">
                              <label
                                className="text-xs font-medium text-muted-foreground"
                                htmlFor={`team-member-${team.id}`}
                              >
                                Add member
                              </label>
                              <Select
                                id={`team-member-${team.id}`}
                                onChange={(event) => setMemberToAdd(event.target.value)}
                                value={memberToAdd}
                              >
                                <option value="">Select a workspace member</option>
                                {availableMembers.map((member) => (
                                  <option key={member.userId} value={member.userId}>
                                    {member.name ?? member.email}
                                  </option>
                                ))}
                              </Select>
                            </div>
                            <Button
                              disabled={busy || !memberToAdd}
                              onClick={() => void addMember(team.id)}
                              size="sm"
                              variant="secondary"
                            >
                              Add
                            </Button>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
