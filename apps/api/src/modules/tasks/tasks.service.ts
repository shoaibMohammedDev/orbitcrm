import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateTaskInput, TaskDto, UpdateTaskInput } from "@orbitcrm/contracts";
import type { Task } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { boundedTake } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class TasksService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async list(workspaceId: string): Promise<TaskDto[]> {
    const records = await this.prisma.task.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });
    return records.map(toDto);
  }

  async create(workspaceId: string, userId: string, input: CreateTaskInput): Promise<TaskDto> {
    await this.relations.assertAll(workspaceId, { user: input.assigneeId });

    const record = await this.prisma.task.create({
      data: scopedCreate(workspaceId, {
        assigneeId: input.assigneeId ?? null,
        createdById: userId,
        description: input.description ?? null,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        priority: input.priority ?? "MEDIUM",
        title: input.title,
      }),
    });
    await this.audit.emit({
      action: "task.created",
      actorId: userId,
      resourceId: record.id,
      resourceType: "task",
      workspaceId,
    });
    return toDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateTaskInput,
  ): Promise<TaskDto> {
    const existing = await this.prisma.task.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Task not found");

    await this.relations.assertAll(workspaceId, { user: input.assigneeId });

    // Setting DONE stamps completedAt; any other status clears it so reopened tasks have no completion time.
    const record = await this.prisma.task.update({
      data: {
        ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.status !== undefined
          ? { status: input.status, completedAt: input.status === "DONE" ? new Date() : null }
          : {}),
        ...(input.title != null ? { title: input.title } : {}),
      },
      where: { id },
    });
    await this.audit.emit({
      action: "task.updated",
      actorId: userId,
      resourceId: id,
      resourceType: "task",
      workspaceId,
    });
    return toDto(record);
  }
}

function toDto(record: Task): TaskDto {
  return {
    assigneeId: record.assigneeId,
    completedAt: record.completedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    description: record.description,
    dueAt: record.dueAt?.toISOString() ?? null,
    id: record.id,
    priority: record.priority,
    status: record.status,
    title: record.title,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
