import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { z } from "zod";

const aiQueryResponseSchema = z.object({
  answer: z.string(),
  sources: z.array(z.string()),
});

export type AiQueryResponse = z.infer<typeof aiQueryResponseSchema>;

const REQUEST_TIMEOUT_MS = 30_000;

@Injectable()
export class AiService {
  async query(workspaceId: string, question: string): Promise<AiQueryResponse> {
    const baseUrl = process.env.AI_COPILOT_URL?.replace(/\/+$/, "");
    const token = process.env.AI_INTERNAL_TOKEN;

    if (!baseUrl || !token) {
      throw new ServiceUnavailableException("AI copilot is not configured");
    }

    try {
      const response = await fetch(`${baseUrl}/api/v1/ai/query`, {
        body: JSON.stringify({ question, workspace_id: workspaceId }),
        headers: {
          "content-type": "application/json",
          "x-ai-internal-token": token,
        },
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`AI copilot responded with status ${response.status}`);
      }

      const parsed = aiQueryResponseSchema.safeParse(await response.json());

      if (!parsed.success) {
        throw new Error("AI copilot returned an invalid response");
      }

      return parsed.data;
    } catch {
      throw new ServiceUnavailableException("AI copilot is unavailable");
    }
  }
}
