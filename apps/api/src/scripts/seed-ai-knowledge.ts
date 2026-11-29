import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

import { config as loadEnv } from "dotenv";

loadEnv({ path: resolve(process.cwd(), "../../.env"), quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@orbitcrm/database";

const WORKSPACE_SLUG = "northwind-labs-demo";
const CONTENT =
  "The Q4 sales target for the Enterprise tier is $500,000. The main contact is John Doe.";
const EMBEDDING = `[${new Array<string>(1536).fill("0.1").join(",")}]`;

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("DATABASE_URL is required to seed the AI knowledge base");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    const workspace = await prisma.workspace.findUnique({ where: { slug: WORKSPACE_SLUG } });

    if (!workspace) {
      throw new Error(`Workspace "${WORKSPACE_SLUG}" not found; run pnpm db:seed first`);
    }

    await prisma.$executeRaw`
      DELETE FROM "ai_knowledge_base"
      WHERE "workspaceId" = ${workspace.id}::uuid AND content = ${CONTENT}
    `;

    await prisma.$executeRaw`
      INSERT INTO "ai_knowledge_base" ("id", "workspaceId", "content", "embedding", "updatedAt")
      VALUES (
        ${randomUUID()}::uuid,
        ${workspace.id}::uuid,
        ${CONTENT},
        ${EMBEDDING}::vector(1536),
        now()
      )
    `;

    console.log(`AI knowledge base seeded for workspace ${workspace.slug}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Error seeding AI knowledge base:", error);
  process.exit(1);
});
