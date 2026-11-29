import { createHash, randomBytes } from "node:crypto";

import { ConfigService } from "@nestjs/config";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  checkRoleChange,
  type CreateInvitationInput,
  type InvitationPreviewDto,
  type WorkspaceInvitationDto,
} from "@orbitcrm/contracts";
import { InvitationStatus, type WorkspaceRole as PrismaWorkspaceRole } from "@orbitcrm/database";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { EmailService } from "../../common/email/email.service";
import { emailTemplate } from "../../common/email/templates";
import { toApplicationRole } from "../../common/authorization/roles";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";
import { requireWorkspaceContext } from "../../common/tenancy/workspace-context";

// Invitations are valid for seven days from creation; expiry is checked on preview and acceptance.
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class InvitationsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EmailService) private readonly email: EmailService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async createInvitation(
    workspaceId: string,
    session: AuthenticatedSession,
    input: CreateInvitationInput,
  ): Promise<{ inviteToken: string; invitation: WorkspaceInvitationDto }> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot invite members to a different workspace");
    }

    // An inviter can only grant a role at or below their own, preventing privilege escalation.
    const denial = checkRoleChange(context.role, context.role, input.role);

    if (denial === "ABOVE_OWN_ROLE") {
      throw new ForbiddenException("Cannot invite at a role above your own");
    }

    if (denial === "OWNER_ONLY") {
      throw new ForbiddenException("Only Owners can invite Owners");
    }

    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      const existingMembership = await this.prisma.workspaceMembership.findUnique({
        where: {
          workspaceId_userId: {
            userId: existingUser.id,
            workspaceId,
          },
        },
        select: { id: true },
      });

      if (existingMembership) {
        throw new BadRequestException("This user is already a member of the workspace");
      }
    }

    /*
     * Only one pending invitation per normalized email and workspace is allowed. This uniqueness
     * is enforced here in application code; the database has no matching constraint.
     */
    const existingInvitation = await this.prisma.workspaceInvitation.findFirst({
      where: {
        email: normalizedEmail,
        status: InvitationStatus.PENDING,
        workspaceId,
      },
      select: { id: true },
    });

    if (existingInvitation) {
      throw new BadRequestException("An active invitation already exists for this email");
    }

    // Only a SHA-256 hash is stored; the raw token is returned once and cannot be recovered later.
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const created = await this.prisma.workspaceInvitation.create({
      data: {
        email: normalizedEmail,
        expiresAt,
        invitedById: context.user.id,
        role: input.role as PrismaWorkspaceRole,
        tokenHash,
        workspaceId,
      },
      include: {
        invitedBy: true,
        workspace: true,
      },
    });

    if (this.email.configured) {
      const origin = this.config.getOrThrow<string>("WEB_ORIGIN").replace(/\/+$/, "");
      const link = `${origin}/invite/${rawToken}`;
      const paragraphs = [
        `${created.invitedBy.name ?? created.invitedBy.email} invited you to ${created.workspace.name} on OrbitCRM.`,
        "This invitation expires in 7 days.",
        "If you were not expecting it, you can ignore this email.",
      ];

      void this.email
        .send(
          created.email,
          `You are invited to ${created.workspace.name}`,
          [...paragraphs, "", `Accept the invitation: ${link}`].join("\n"),
          emailTemplate("Workspace invitation", paragraphs, link),
        )
        .catch(() => undefined);
    }

    return {
      inviteToken: rawToken,
      invitation: {
        createdAt: created.createdAt.toISOString(),
        email: created.email,
        expiresAt: created.expiresAt.toISOString(),
        id: created.id,
        invitedBy: {
          email: created.invitedBy.email,
          name: created.invitedBy.name,
          userId: created.invitedBy.id,
        },
        role: toApplicationRole(created.role),
        status: created.status,
        workspaceId: created.workspaceId,
        workspaceName: created.workspace.name,
      },
    };
  }

  async listInvitations(
    workspaceId: string,
    session: AuthenticatedSession,
  ): Promise<WorkspaceInvitationDto[]> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot list invitations for a different workspace");
    }

    const invitations = await this.prisma.workspaceInvitation.findMany({
      where: scopedWhere(context.workspace.id),
      include: {
        invitedBy: true,
        workspace: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return invitations.map((inv) => ({
      createdAt: inv.createdAt.toISOString(),
      email: inv.email,
      expiresAt: inv.expiresAt.toISOString(),
      id: inv.id,
      invitedBy: {
        email: inv.invitedBy.email,
        name: inv.invitedBy.name,
        userId: inv.invitedBy.id,
      },
      role: toApplicationRole(inv.role),
      status: inv.status,
      workspaceId: inv.workspaceId,
      workspaceName: inv.workspace.name,
    }));
  }

  async cancelInvitation(
    workspaceId: string,
    invitationId: string,
    session: AuthenticatedSession,
  ): Promise<void> {
    const context = requireWorkspaceContext(session);
    if (context.workspace.id !== workspaceId) {
      throw new ForbiddenException("Cannot cancel invitations in a different workspace");
    }

    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { id: invitationId },
      select: { id: true, status: true, workspaceId: true },
    });

    if (!invitation || invitation.workspaceId !== workspaceId) {
      throw new NotFoundException("Invitation not found");
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException("Only pending invitations can be canceled");
    }

    await this.prisma.workspaceInvitation.update({
      where: { id: invitationId },
      data: { status: InvitationStatus.CANCELED },
    });
  }

  async previewInvitation(token: string): Promise<InvitationPreviewDto> {
    if (!token || token.length > 128) {
      throw new NotFoundException("Invitation not found");
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: { workspace: true },
    });

    if (
      !invitation ||
      invitation.status !== InvitationStatus.PENDING ||
      invitation.expiresAt.getTime() <= Date.now()
    ) {
      throw new NotFoundException("Invitation is invalid, expired, or already processed");
    }

    return {
      email: invitation.email,
      expiresAt: invitation.expiresAt.toISOString(),
      role: toApplicationRole(invitation.role),
      workspaceId: invitation.workspaceId,
      workspaceName: invitation.workspace.name,
    };
  }

  /**
   * Accepts a pending, unexpired invitation addressed to the signed-in user's email.
   *
   * @remarks Status, expiry, and email match are validated before writing. The membership upsert and
   * status change share a transaction, so concurrent or replayed accepts cannot duplicate membership.
   */
  async acceptInvitation(
    token: string,
    session: AuthenticatedSession,
  ): Promise<{ workspaceId: string; workspaceName: string }> {
    if (!token || token.length > 128) {
      throw new NotFoundException("Invitation not found");
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: { workspace: true },
    });

    if (
      !invitation ||
      invitation.status !== InvitationStatus.PENDING ||
      invitation.expiresAt.getTime() <= Date.now()
    ) {
      throw new NotFoundException("Invitation is invalid, expired, or already processed");
    }

    if (invitation.email.toLowerCase() !== session.user.email.toLowerCase()) {
      throw new ForbiddenException(
        `This invitation was sent to ${invitation.email}. Please sign in with that email address to accept it.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            userId: session.user.id,
            workspaceId: invitation.workspaceId,
          },
        },
        create: {
          role: invitation.role,
          userId: session.user.id,
          workspaceId: invitation.workspaceId,
        },
        update: {
          role: invitation.role,
        },
      });

      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.ACCEPTED },
      });
    });

    return {
      workspaceId: invitation.workspaceId,
      workspaceName: invitation.workspace.name,
    };
  }
}
