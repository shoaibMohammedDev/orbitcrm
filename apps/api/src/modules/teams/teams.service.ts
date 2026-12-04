import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateTeamInput, TeamDto, TeamMemberDto } from "@orbitcrm/contracts";
import { AuditService } from "../../common/audit/audit.service";
import { boundedTake } from "../../common/pagination";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class TeamsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async list(workspaceId: string): Promise<TeamDto[]> {
    const records = await this.prisma.team.findMany({
      include: { _count: { select: { members: true } } },
      orderBy: { name: "asc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });
    return records.map((record) => ({
      createdAt: record.createdAt.toISOString(),
      description: record.description,
      id: record.id,
      memberCount: record._count.members,
      name: record.name,
      workspaceId: record.workspaceId,
    }));
  }

  async create(workspaceId: string, userId: string, input: CreateTeamInput): Promise<TeamDto> {
    const record = await this.prisma.team.create({
      data: scopedCreate(workspaceId, {
        createdById: userId,
        description: input.description ?? null,
        name: input.name,
      }),
    });
    await this.audit.emit({
      action: "team.created",
      actorId: userId,
      resourceId: record.id,
      resourceType: "team",
      workspaceId,
    });
    return {
      createdAt: record.createdAt.toISOString(),
      description: record.description,
      id: record.id,
      memberCount: 0,
      name: record.name,
      workspaceId: record.workspaceId,
    };
  }

  async members(workspaceId: string, teamId: string): Promise<TeamMemberDto[]> {
    const team = await this.prisma.team.findFirst({
      where: scopedWhere(workspaceId, { id: teamId }),
      select: { id: true },
    });
    if (!team) throw new NotFoundException("Team not found");

    const members = await this.prisma.teamMembership.findMany({
      include: { user: { select: { name: true } } },
      where: { teamId },
    });
    return members.map((member) => ({
      isLead: member.isLead,
      joinedAt: member.joinedAt.toISOString(),
      name: member.user.name,
      userId: member.userId,
    }));
  }

  async addMember(
    workspaceId: string,
    teamId: string,
    userId: string,
    targetUserId: string,
    isLead: boolean,
  ): Promise<void> {
    const team = await this.prisma.team.findFirst({
      where: scopedWhere(workspaceId, { id: teamId }),
      select: { id: true },
    });
    if (!team) throw new NotFoundException("Team not found");

    const membership = await this.prisma.workspaceMembership.findFirst({
      where: scopedWhere(workspaceId, { userId: targetUserId }),
      select: { userId: true },
    });
    if (!membership) throw new NotFoundException("User is not a member of this workspace");

    await this.prisma.teamMembership.upsert({
      create: { isLead, teamId, userId: targetUserId },
      update: { isLead },
      where: { teamId_userId: { teamId, userId: targetUserId } },
    });
    await this.audit.emit({
      action: "team.member_added",
      actorId: userId,
      resourceId: teamId,
      resourceType: "team",
      workspaceId,
    });
  }

  async removeMember(
    workspaceId: string,
    teamId: string,
    userId: string,
    targetUserId: string,
  ): Promise<void> {
    const team = await this.prisma.team.findFirst({
      where: scopedWhere(workspaceId, { id: teamId }),
      select: { id: true },
    });
    if (!team) throw new NotFoundException("Team not found");
    await this.prisma.teamMembership.deleteMany({ where: { teamId, userId: targetUserId } });
    await this.audit.emit({
      action: "team.member_removed",
      actorId: userId,
      resourceId: teamId,
      resourceType: "team",
      workspaceId,
    });
  }
}
