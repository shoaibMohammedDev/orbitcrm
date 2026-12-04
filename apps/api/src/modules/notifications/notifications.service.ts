import { Inject, Injectable } from "@nestjs/common";
import type { NotificationDto } from "@orbitcrm/contracts";
import type { Notification } from "@orbitcrm/database";

import { EmailService } from "../../common/email/email.service";
import { boundedTake } from "../../common/pagination";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(EmailService) private readonly email: EmailService,
  ) {}

  async list(workspaceId: string, userId: string): Promise<NotificationDto[]> {
    const records = await this.prisma.notification.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId, { userId }),
    });
    return records.map(toDto);
  }

  async create(input: {
    body?: string;
    resourceId?: string;
    resourceType?: string;
    title: string;
    type?: "INFO" | "SUCCESS" | "WARNING";
    userId: string;
    workspaceId: string;
  }): Promise<NotificationDto> {
    const record = await this.prisma.notification.create({
      data: {
        body: input.body ?? null,
        resourceId: input.resourceId ?? null,
        resourceType: input.resourceType ?? null,
        title: input.title,
        type: input.type ?? "INFO",
        userId: input.userId,
        workspaceId: input.workspaceId,
      },
    });

    const preferences = await this.prisma.userPreference.findUnique({
      where: { userId: input.userId },
      select: { emailNotifications: true },
    });

    // Missing preferences mean opted in; only an explicit false suppresses the email.
    if (preferences?.emailNotifications !== false) {
      const user = await this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true },
      });
      if (user) {
        /*
         * Delivery is fire-and-forget: failures are swallowed so an email outage cannot fail
         * notification creation or roll back the record already written.
         */
        void this.email
          .send(user.email, input.title, input.body ?? input.title)
          .catch(() => undefined);
      }
    }

    return toDto(record);
  }

  async markRead(workspaceId: string, userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({
      data: { readAt: new Date() },
      where: scopedWhere(workspaceId, { id, userId, readAt: null }),
    });
  }

  async markAllRead(workspaceId: string, userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      data: { readAt: new Date() },
      where: scopedWhere(workspaceId, { userId, readAt: null }),
    });
  }
}

function toDto(record: Notification): NotificationDto {
  return {
    body: record.body,
    createdAt: record.createdAt.toISOString(),
    id: record.id,
    readAt: record.readAt?.toISOString() ?? null,
    resourceId: record.resourceId,
    resourceType: record.resourceType,
    title: record.title,
    type: record.type,
    workspaceId: record.workspaceId,
  };
}
