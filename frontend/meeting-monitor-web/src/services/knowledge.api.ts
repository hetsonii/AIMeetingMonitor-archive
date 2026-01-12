import { getJSONFrom } from "./http";
import { runtimeConfig } from "../utils/runtimeConfig";

export type KnowledgeSummaryResult = {
  summary: string;
  sentiment: string;
  sentiment_score: number;
  action_items: Array<{
    description: string;
    deadline?: string | null;
    assignee?: string | null;
    priority?: string | null;
  }>;
  decisions: Array<{
    description: string;
    context?: string | null;
    stakeholders?: string[] | null;
    impact?: string | null;
  }>;
  risks: Array<{
    description: string;
    severity?: string | null;
    mitigation?: string | null;
  }>;
  follow_ups: Array<{
    description: string;
    owner?: string | null;
    context?: string | null;
  }>;
  key_notes: Array<{
    description: string;
    category?: string | null;
  }>;
};

export async function fetchKnowledgeSummary(
  sessionId: string,
  options?: { force?: boolean },
): Promise<KnowledgeSummaryResult> {
  const { KNOWLEDGE_API_BASE } = runtimeConfig();
  if (!KNOWLEDGE_API_BASE) {
    throw new Error("Knowledge extraction service is not configured. Set VITE_KNOWLEDGE_API_BASE.");
  }
  const force = options?.force ? "?force=1" : "";
  const path = `/generate-summary/${encodeURIComponent(sessionId)}${force}`;
  return getJSONFrom<KnowledgeSummaryResult>(KNOWLEDGE_API_BASE, path, {
    credentials: "omit",
  });
}

export async function pingKnowledgeService(): Promise<boolean> {
  const { KNOWLEDGE_API_BASE } = runtimeConfig();
  if (!KNOWLEDGE_API_BASE) return false;
  try {
    await getJSONFrom<{ status: string }>(KNOWLEDGE_API_BASE, `/`, { credentials: "omit" });
    return true;
  } catch {
    return false;
  }
}
