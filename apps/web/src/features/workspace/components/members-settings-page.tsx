"use client";

import { type FormEvent, useEffect, useState } from "react";

import {
  checkRoleChange,
  type AuthSession,
  type WorkspaceInvitationDto,
  type WorkspaceMemberDto,
  type WorkspaceRole,
} from "@orbitcrm/contracts";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  Label,
  PageHeader,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { can } from "@/lib/permissions";

const ROLE_LABELS: Record<WorkspaceRole, string> = {
  ADMIN: "Admin",
  OWNER: "Owner",
  SALES_MANAGER: "Sales Manager",
  SALES_REP: "Sales Rep",
  VIEWER: "Viewer",
};

const ASSIGNABLE_ROLES: WorkspaceRole[] = ["ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"];

// An inviter may only grant roles at or below their own; OWNER is never assignable via invitation.
function assignableRolesFor(role: WorkspaceRole | undefined): WorkspaceRole[] {
  if (!role) {
    return [];
  }

  return ASSIGNABLE_ROLES.filter((candidate) => {
    const denial = checkRoleChange(role, role, candidate);
    return denial !== "OWNER_ONLY" && denial !== "ABOVE_OWN_ROLE";
  });
}

type MembersSettingsPageProps = {
  session: AuthSession;
};

export function MembersSettingsPage({ session }: MembersSettingsPageProps) {
  const role = session.activeWorkspace?.role;
  const canManage = can(role, "members:manage");
  const canReadMembers = can(role, "members:read");
  const canInvite = can(role, "invitations:create");
  const canManageInvitations = can(role, "invitations:manage");
  const assignableRoles = assignableRolesFor(role);

  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("SALES_REP");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    | { kind: "invitation"; id: string; label: string }
    | { kind: "member"; label: string; userId: string }
    | null
  >(null);

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [membersRes, invitesRes] = await Promise.all([
        canReadMembers
          ? fetch(`${API_BASE_URL}/workspaces/current/members`, {
              credentials: "include",
            })
          : Promise.resolve(null),
        canManageInvitations
          ? fetch(`${API_BASE_URL}/workspaces/current/invitations`, {
              credentials: "include",
            })
          : Promise.resolve(null),
      ]);

      if (membersRes && !membersRes.ok) {
        throw new Error("Failed to load members");
      }

      setMembers(membersRes?.ok ? await membersRes.json() : []);

      if (invitesRes?.ok) {
        setInvitations(await invitesRes.json());
      }
    } catch {
      setError("Could not load workspace members and invitations.");
    } finally {
      setLoading(false);
    }
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteLoading(true);
    setError(null);
    setLastInviteLink(null);

    try {
      const response = await fetch(`${API_BASE_URL}/workspaces/current/invitations`, {
        body: JSON.stringify({
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to send invitation");
      }

      const data: { inviteToken: string; invitation: WorkspaceInvitationDto } =
        await response.json();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setLastInviteLink(`${origin}/invite/${data.inviteToken}`);
      setInviteEmail("");
      await loadData();
    } catch {
      setError("Could not invite member. Ensure they are not already in the workspace or invited.");
    } finally {
      setInviteLoading(false);
    }
  }

  async function handleUpdateRole(userId: string, newRole: WorkspaceRole) {
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/workspaces/current/members/${userId}`, {
        body: JSON.stringify({ role: newRole }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Failed to update role");
      }

      await loadData();
    } catch {
      setError("Could not update member role.");
    }
  }

  function handleRemoveMember(userId: string, label: string) {
    setPendingAction({ kind: "member", label, userId });
  }

  async function removeMember(userId: string) {
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/workspaces/current/members/${userId}`, {
        credentials: "include",
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to remove member");
      }

      await loadData();
    } catch {
      setError("Could not remove member.");
    }
  }

  function handleCancelInvitation(invitationId: string, label: string) {
    setPendingAction({ kind: "invitation", id: invitationId, label });
  }

  async function cancelInvitation(invitationId: string) {
    setError(null);
    try {
      const response = await fetch(
        `${API_BASE_URL}/workspaces/current/invitations/${invitationId}`,
        {
          credentials: "include",
          method: "DELETE",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to cancel invitation");
      }

      await loadData();
    } catch {
      setError("Could not cancel invitation.");
    }
  }

  return (
    <>
      <PageHeader
        description="Manage workspace members, assign roles, and track pending invitations."
        eyebrow="Workspace"
        title="Members & invitations"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {lastInviteLink ? (
        <Alert className="mt-6" role="status" variant="success">
          <div className="space-y-1">
            <p>Invitation created successfully!</p>
            <p className="text-xs">
              Share this invite link with the user:{" "}
              <code className="rounded bg-success-soft px-1 py-0.5">{lastInviteLink}</code>
            </p>
          </div>
        </Alert>
      ) : null}

      {canInvite ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Invite a new member</CardTitle>
            <CardDescription>Create an invitation link for a new or existing user.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4 sm:flex-row sm:items-end" onSubmit={handleInvite}>
              <div className="flex-1">
                <Label htmlFor="invite-email">Email address</Label>
                <Input
                  id="invite-email"
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="colleague@company.com"
                  required
                  type="email"
                  value={inviteEmail}
                />
              </div>
              <div className="w-full sm:w-48">
                <Label htmlFor="invite-role">Role</Label>
                <Select
                  id="invite-role"
                  onChange={(event) => setInviteRole(event.target.value as WorkspaceRole)}
                  value={inviteRole}
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              </div>
              <Button disabled={inviteLoading} type="submit">
                {inviteLoading ? "Inviting…" : "Send invitation"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Workspace members</CardTitle>
          <CardDescription>
            {loading ? "Loading members…" : `${members.length} active members in this workspace.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                {canManage ? <TableHead>Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const isSelf = member.userId === session.user.id;
                const displayName = member.name?.trim() || member.email;

                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar name={displayName} size="sm" />
                        <span className="font-medium text-foreground">
                          {displayName}
                          {isSelf ? (
                            <span className="ml-1 text-xs font-normal text-subtle-foreground">
                              (you)
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>
                      {canManage && member.role !== "OWNER" ? (
                        <Select
                          onChange={(event) =>
                            handleUpdateRole(member.userId, event.target.value as WorkspaceRole)
                          }
                          defaultValue={member.role}
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Badge>{ROLE_LABELS[member.role]}</Badge>
                      )}
                    </TableCell>
                    <TableCell>{new Date(member.joinedAt).toLocaleDateString()}</TableCell>
                    {canManage ? (
                      <TableCell>
                        {member.role !== "OWNER" ? (
                          <Button
                            onClick={() =>
                              handleRemoveMember(member.userId, member.name ?? member.email)
                            }
                            size="sm"
                            variant="danger"
                          >
                            Remove
                          </Button>
                        ) : (
                          <span className="text-xs text-subtle-foreground">—</span>
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canManageInvitations && invitations.length > 0 ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Pending invitations</CardTitle>
            <CardDescription>Track sent invitations and cancel pending ones.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>{inv.email}</TableCell>
                    <TableCell>{ROLE_LABELS[inv.role]}</TableCell>
                    <TableCell>
                      <Badge variant={inv.status === "PENDING" ? "warning" : "neutral"}>
                        {inv.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{new Date(inv.expiresAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {inv.status === "PENDING" ? (
                        <Button
                          onClick={() => handleCancelInvitation(inv.id, inv.email)}
                          size="sm"
                          variant="secondary"
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        confirmLabel={pendingAction?.kind === "member" ? "Remove member" : "Cancel invitation"}
        description={
          pendingAction
            ? pendingAction.kind === "member"
              ? `${pendingAction.label} will immediately lose access to this workspace.`
              : `The invitation for ${pendingAction.label} will no longer be redeemable.`
            : undefined
        }
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (!action) {
            return;
          }
          if (action.kind === "member") {
            void removeMember(action.userId);
          } else {
            void cancelInvitation(action.id);
          }
        }}
        open={pendingAction !== null}
        title={pendingAction?.kind === "member" ? "Remove this member?" : "Cancel this invitation?"}
        variant="danger"
      />
    </>
  );
}
