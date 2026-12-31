import "reflect-metadata";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

loadEnv({ path: resolve(process.cwd(), "../../.env"), quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";
import {
  ActivityType,
  AuditClassification,
  DealStatus,
  LeadStatus,
  NotificationType,
  PrismaClient,
  type Lead,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from "@orbitcrm/database";

import { PasswordService } from "../modules/auth/password.service";

const DEMO_EMAIL = "demo@orbitcrm.local";
const REP_EMAIL = "sales@orbitcrm.local";
const DEMO_PASSWORD = "Demo1234!";
const WORKSPACE_SLUG = "northwind-labs-demo";

const daysAgo = (days: number, hours = 0): Date =>
  new Date(Date.now() - days * 86_400_000 - hours * 3_600_000);
const daysAhead = (days: number): Date => new Date(Date.now() + days * 86_400_000);

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("DATABASE_URL is required to seed the demo workspace");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
  const passwords = new PasswordService();

  try {
    const existing = await prisma.user.findMany({
      where: { email: { in: [DEMO_EMAIL, REP_EMAIL] } },
      select: {
        id: true,
        memberships: { select: { workspaceId: true } },
      },
    });

    for (const user of existing) {
      for (const membership of user.memberships) {
        // Deleting a workspace cascades to its tenant rows; RLS is bypassed for the
        // table owner during the cascade, so no GUC is required here.
        await prisma.workspace.deleteMany({ where: { id: membership.workspaceId } });
      }
    }

    for (const user of existing) {
      await prisma.user.delete({ where: { id: user.id } });
    }

    const passwordHash = await passwords.hash(DEMO_PASSWORD);

    const owner = await prisma.user.create({
      data: {
        email: DEMO_EMAIL,
        emailVerifiedAt: daysAgo(30),
        name: "Alex Morgan",
        passwordHash,
        preferences: {
          create: { emailNotifications: true, locale: "en", timezone: "UTC" },
        },
      },
    });

    const rep = await prisma.user.create({
      data: {
        email: REP_EMAIL,
        emailVerifiedAt: daysAgo(28),
        name: "Priya Shah",
        passwordHash,
      },
    });

    const workspace = await prisma.workspace.create({
      data: {
        name: "Northwind Labs",
        slug: WORKSPACE_SLUG,
        description: "Sample workspace used for the OrbitCRM guided tour.",
      },
    });

    await prisma.workspaceMembership.createMany({
      data: [
        { role: WorkspaceRole.OWNER, userId: owner.id, workspaceId: workspace.id },
        { role: WorkspaceRole.SALES_REP, userId: rep.id, workspaceId: workspace.id },
      ],
    });

    /*
     * Tenant-owned rows are protected by RLS. Every insert below runs inside one
     * transaction whose first statement sets app.current_workspace_id, so the policy
     * sees the demo workspace. scopedWhere is still applied by the application; the GUC
     * is the database-level backstop.
     */
    const { companies, contacts, leads, deals } = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspace.id}, true)`;

      const companyData = [
        { domain: "acme.example", name: "Acme Corp", phone: "+1-415-555-0101" },
        { domain: "globex.example", name: "Globex", phone: "+1-415-555-0102" },
        { domain: "initech.example", name: "Initech", phone: "+1-415-555-0103" },
        { domain: "umbrella.example", name: "Umbrella Health", phone: "+1-415-555-0104" },
      ];

      const companies = [];

      for (const [index, company] of companyData.entries()) {
        companies.push(
          await tx.company.create({
            data: {
              ...company,
              createdById: owner.id,
              createdAt: daysAgo(20 - index),
              workspaceId: workspace.id,
            },
          }),
        );
      }

      const contactData = [
        {
          companyIndex: 0,
          email: "dana@acme.example",
          name: "Dana Reed",
          phone: "+1-415-555-0111",
        },
        {
          companyIndex: 0,
          email: "lee@acme.example",
          name: "Lee Chen",
          phone: "+1-415-555-0112",
        },
        {
          companyIndex: 1,
          email: "maya@globex.example",
          name: "Maya Ortiz",
          phone: "+1-415-555-0113",
        },
        {
          companyIndex: 2,
          email: "sam@initech.example",
          name: "Sam Patel",
          phone: "+1-415-555-0114",
        },
        {
          companyIndex: 3,
          email: "kim@umbrella.example",
          name: "Kim Nguyen",
          phone: "+1-415-555-0115",
        },
        {
          companyIndex: 3,
          email: "jordan@umbrella.example",
          name: "Jordan Lee",
          phone: "+1-415-555-0116",
        },
      ];

      const contacts = [];

      for (const [index, contact] of contactData.entries()) {
        contacts.push(
          await tx.contact.create({
            data: {
              companyId: companies[contact.companyIndex]?.id ?? null,
              createdById: index % 2 === 0 ? owner.id : rep.id,
              createdAt: daysAgo(18 - index),
              email: contact.email,
              name: contact.name,
              phone: contact.phone,
              workspaceId: workspace.id,
            },
          }),
        );
      }

      const leadData = [
        {
          name: "Avery Stone",
          email: "avery@acme.example",
          source: "Website",
          status: LeadStatus.NEW,
        },
        {
          name: "Riley Brooks",
          email: "riley@globex.example",
          source: "Referral",
          status: LeadStatus.NEW,
        },
        {
          name: "Casey Nguyen",
          email: "casey@initech.example",
          source: "LinkedIn",
          status: LeadStatus.CONTACTED,
        },
        {
          name: "Morgan Diaz",
          email: "morgan@umbrella.example",
          source: "Website",
          status: LeadStatus.QUALIFIED,
        },
        {
          name: "Taylor Reed",
          email: "taylor@globex.example",
          source: "Event",
          status: LeadStatus.QUALIFIED,
        },
        {
          name: "Jamie Park",
          email: "jamie@acme.example",
          source: "Referral",
          status: LeadStatus.CONVERTED,
        },
      ];

      const leads: Lead[] = [];

      for (const [index, lead] of leadData.entries()) {
        leads.push(
          await tx.lead.create({
            data: {
              ...lead,
              createdAt: daysAgo(16 - index),
              createdById: index % 2 === 0 ? owner.id : rep.id,
              ownerId: index % 2 === 0 ? owner.id : rep.id,
              phone: `+1-415-555-01${20 + index}`,
              workspaceId: workspace.id,
            },
          }),
        );
      }

      const pipeline = await tx.pipeline.create({
        data: {
          isDefault: true,
          name: "Sales Pipeline",
          workspaceId: workspace.id,
          stages: {
            create: [
              { name: "Discovery", position: 0 },
              { name: "Qualification", position: 1 },
              { name: "Proposal", position: 2 },
              { name: "Negotiation", position: 3 },
              { name: "Closed Won", position: 4 },
            ],
          },
        },
        include: { stages: true },
      });

      const stage = (name: string) =>
        pipeline.stages.find((item) => item.name === name)?.id ?? null;
      const dealData = [
        {
          amount: "24000.00",
          company: 0,
          stage: "Discovery",
          status: DealStatus.OPEN,
          title: "Acme — analytics rollout",
        },
        {
          amount: "18500.00",
          company: 1,
          stage: "Qualification",
          status: DealStatus.OPEN,
          title: "Globex — team seats",
        },
        {
          amount: "42000.00",
          company: 2,
          stage: "Proposal",
          status: DealStatus.OPEN,
          title: "Initech — CRM migration",
        },
        {
          amount: "31500.00",
          company: 3,
          stage: "Negotiation",
          status: DealStatus.OPEN,
          title: "Umbrella — onboarding package",
        },
        {
          amount: "12750.00",
          company: 0,
          stage: "Proposal",
          status: DealStatus.OPEN,
          title: "Acme — data cleanup",
        },
        {
          amount: "56000.00",
          company: 1,
          stage: "Closed Won",
          status: DealStatus.WON,
          title: "Globex — annual platform",
        },
        {
          amount: "9800.00",
          company: 2,
          stage: "Closed Won",
          status: DealStatus.WON,
          title: "Initech — starter package",
        },
        {
          amount: "15000.00",
          company: 3,
          stage: "Discovery",
          status: DealStatus.LOST,
          title: "Umbrella — legacy import",
        },
      ];

      const deals = [];

      for (const [index, deal] of dealData.entries()) {
        deals.push(
          await tx.deal.create({
            data: {
              amount: deal.amount,
              companyId: companies[deal.company]?.id ?? null,
              createdAt: daysAgo(14 - index),
              createdById: index % 2 === 0 ? owner.id : rep.id,
              currency: "USD",
              ownerId: index % 2 === 0 ? owner.id : rep.id,
              stageId: stage(deal.stage),
              status: deal.status,
              title: deal.title,
              workspaceId: workspace.id,
            },
          }),
        );
      }

      const activityData = [
        { type: ActivityType.CALL, subject: "Discovery call with Acme", index: 0 },
        { type: ActivityType.EMAIL, subject: "Sent proposal to Initech", index: 1 },
        { type: ActivityType.MEETING, subject: "Globex onboarding kickoff", index: 2 },
        { type: ActivityType.NOTE, subject: "Umbrella budget confirmed", index: 3 },
        { type: ActivityType.CALL, subject: "Follow-up with Globex", index: 4 },
        { type: ActivityType.EMAIL, subject: "Welcome sequence sent", index: 5 },
        { type: ActivityType.MEETING, subject: "Quarterly pipeline review", index: 6 },
        { type: ActivityType.TASK, subject: "Verified imported contacts", index: 7 },
      ];

      for (const [index, activity] of activityData.entries()) {
        await tx.activity.create({
          data: {
            companyId: companies[index % companies.length]?.id ?? null,
            contactId: contacts[index % contacts.length]?.id ?? null,
            createdAt: daysAgo(12 - index, 2),
            createdById: index % 2 === 0 ? owner.id : rep.id,
            dealId: deals[index % deals.length]?.id ?? null,
            description: "Sample activity recorded for the guided tour.",
            ownerId: index % 2 === 0 ? owner.id : rep.id,
            subject: activity.subject,
            type: activity.type,
            workspaceId: workspace.id,
          },
        });
      }

      const taskData = [
        {
          title: "Send follow-up to Acme",
          status: TaskStatus.TODO,
          priority: TaskPriority.HIGH,
          due: 1,
        },
        {
          title: "Prepare Initech proposal",
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.HIGH,
          due: 2,
        },
        {
          title: "Book Globex onboarding",
          status: TaskStatus.TODO,
          priority: TaskPriority.MEDIUM,
          due: 4,
        },
        {
          title: "Review lead sources",
          status: TaskStatus.DONE,
          priority: TaskPriority.LOW,
          due: -2,
        },
        {
          title: "Update Umbrella contact",
          status: TaskStatus.TODO,
          priority: TaskPriority.MEDIUM,
          due: 6,
        },
        {
          title: "Clean duplicate companies",
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.LOW,
          due: 8,
        },
      ];

      for (const [index, task] of taskData.entries()) {
        await tx.task.create({
          data: {
            assigneeId: index % 2 === 0 ? owner.id : rep.id,
            createdAt: daysAgo(10 - index),
            createdById: owner.id,
            description: "Sample task for the guided tour.",
            dueAt: daysAhead(task.due),
            priority: task.priority,
            status: task.status,
            title: task.title,
            workspaceId: workspace.id,
          },
        });
      }

      const notificationData = [
        {
          title: "Deal moved to Negotiation",
          type: NotificationType.SUCCESS,
          body: "Umbrella — onboarding package is in negotiation.",
        },
        {
          title: "New lead assigned to you",
          type: NotificationType.INFO,
          body: "Avery Stone was added from the website.",
        },
        {
          title: "Task due soon",
          type: NotificationType.WARNING,
          body: "Send follow-up to Acme is due tomorrow.",
        },
        {
          title: "Welcome to Northwind Labs",
          type: NotificationType.INFO,
          body: "Your sample workspace is ready.",
        },
        {
          title: "Weekly pipeline summary",
          type: NotificationType.INFO,
          body: "8 sample deals across 5 stages.",
        },
      ];

      for (const [index, notification] of notificationData.entries()) {
        await tx.notification.create({
          data: {
            body: notification.body,
            createdAt: daysAgo(6 - index),
            readAt: index > 2 ? daysAgo(5 - index) : null,
            title: notification.title,
            type: notification.type,
            userId: index % 2 === 0 ? owner.id : rep.id,
            workspaceId: workspace.id,
          },
        });
      }

      return { companies, contacts, leads, deals };
    });

    /*
     * Audit events are workspace-scoped and RLS-protected (see the add_audit_events_rls
     * migration), so they are inserted in a transaction that sets the workspace GUC first.
     */
    const auditData = [
      {
        action: "auth.login",
        resourceType: "user",
        classification: AuditClassification.SECURITY,
        resourceId: owner.id,
      },
      {
        action: "lead.created",
        resourceType: "lead",
        classification: AuditClassification.BUSINESS,
        resourceId: leads[0]?.id,
      },
      {
        action: "lead.created",
        resourceType: "lead",
        classification: AuditClassification.BUSINESS,
        resourceId: leads[1]?.id,
      },
      {
        action: "company.created",
        resourceType: "company",
        classification: AuditClassification.BUSINESS,
        resourceId: companies[0]?.id,
      },
      {
        action: "contact.created",
        resourceType: "contact",
        classification: AuditClassification.BUSINESS,
        resourceId: contacts[0]?.id,
      },
      {
        action: "deal.created",
        resourceType: "deal",
        classification: AuditClassification.BUSINESS,
        resourceId: deals[0]?.id,
      },
      {
        action: "deal.stage_changed",
        resourceType: "deal",
        classification: AuditClassification.BUSINESS,
        resourceId: deals[3]?.id,
      },
      {
        action: "deal.won",
        resourceType: "deal",
        classification: AuditClassification.BUSINESS,
        resourceId: deals[5]?.id,
      },
      {
        action: "task.created",
        resourceType: "task",
        classification: AuditClassification.BUSINESS,
        resourceId: null,
      },
      {
        action: "workspace.member_invited",
        resourceType: "workspace_member",
        classification: AuditClassification.ADMINISTRATIVE,
        resourceId: rep.id,
      },
      {
        action: "auth.mfa_verified",
        resourceType: "user",
        classification: AuditClassification.SECURITY,
        resourceId: owner.id,
      },
      {
        action: "import.completed",
        resourceType: "import_job",
        classification: AuditClassification.BUSINESS,
        resourceId: null,
      },
    ];

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspace.id}, true)`;

      for (const [index, event] of auditData.entries()) {
        await tx.auditEvent.create({
          data: {
            action: event.action,
            actorId: index % 3 === 0 ? rep.id : owner.id,
            classification: event.classification,
            correlationId: `demo-${String(index + 1).padStart(4, "0")}`,
            createdAt: daysAgo(9 - Math.floor(index / 2)),
            metadata: { source: "seed" },
            resourceId: event.resourceId ?? null,
            resourceType: event.resourceType,
            workspaceId: workspace.id,
          },
        });
      }
    });

    console.log(`Seeded demo workspace "${workspace.name}" (${WORKSPACE_SLUG})`);
    console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
