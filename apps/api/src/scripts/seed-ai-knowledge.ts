import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

import { config as loadEnv } from "dotenv";

loadEnv({ path: resolve(process.cwd(), "../../.env"), quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@orbitcrm/database";

const WORKSPACE_SLUG = "northwind-labs-demo";
const CONTENT =
  "The Q4 sales target for the Enterprise tier is $500,000. The main contact is John Doe.";
const EMBEDDING_DIMENSION = 768;
const EMBEDDING_MODEL = process.env.AI_EMBEDDING_MODEL ?? "gemini-embedding-001";

async function createEmbedding(text: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required to seed the AI knowledge base");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent?key=${encodeURIComponent(apiKey)}`,
    {
      body: JSON.stringify({
        content: { parts: [{ text }] },
        model: `models/${EMBEDDING_MODEL}`,
        outputDimensionality: EMBEDDING_DIMENSION,
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Gemini embedding request failed (${response.status}): ${await response.text()}`,
    );
  }

  const payload = (await response.json()) as { embedding?: { values?: number[] } };
  const values = payload.embedding?.values;

  if (!values || values.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Expected a ${EMBEDDING_DIMENSION}-dimension embedding, got ${values?.length ?? 0}`,
    );
  }

  return `[${values.join(",")}]`;
}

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

    const embedding = await createEmbedding(CONTENT);

    /*
     * ai_knowledge_base is RLS-protected (see the add_ai_knowledge_base_rls migration), so
     * the delete and insert run in one transaction that sets the workspace GUC first.
     */
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspace.id}, true)`;

      await tx.$executeRaw`
        DELETE FROM "ai_knowledge_base"
        WHERE "workspaceId" = ${workspace.id}::uuid AND content = ${CONTENT}
      `;

      await tx.$executeRaw`
        INSERT INTO "ai_knowledge_base" ("id", "workspaceId", "content", "embedding", "updatedAt")
        VALUES (
          ${randomUUID()}::uuid,
          ${workspace.id}::uuid,
          ${CONTENT},
          ${embedding}::vector(768),
          now()
        )
      `;
    });

    console.log(`AI knowledge base seeded for workspace ${workspace.slug}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Error seeding AI knowledge base:", error);
  process.exit(1);
});
