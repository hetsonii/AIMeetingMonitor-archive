import type { TranscriptSegment } from "../features/meeting/types";
import { getJSONFrom } from "./http";
import { CONFIG } from "../config";

export async function listTranscriptApi(
  meetingId: string,
  sessionId?: string | null,
  force: boolean = false,
): Promise<TranscriptSegment[]> {
  const base = CONFIG.KNOWLEDGE_API_BASE || CONFIG.API_BASE;
  if (!base) {
    throw new Error("API base is empty. Set VITE_KNOWLEDGE_API_BASE or VITE_API_BASE.");
  }
  const target = sessionId ?? meetingId;
  const forceParam = force ? "?force=1" : "";
  return getJSONFrom<TranscriptSegment[]>(
    base,
    `/api/meetings/${encodeURIComponent(target)}/transcript${forceParam}`,
  );
}
