import { CONFIG } from "../config";
import type { TranscriptSegment } from "../features/meeting/types";
import { listTranscriptMock } from "./transcript.mock";
import { listTranscriptApi } from "./transcript.api";

export async function listTranscript(
  meetingId: string,
  sessionId?: string | null,
  force: boolean = false,
): Promise<TranscriptSegment[]> {
  return CONFIG.DATA_MODE === "api"
    ? listTranscriptApi(meetingId, sessionId, force)
    : listTranscriptMock(meetingId);
}
