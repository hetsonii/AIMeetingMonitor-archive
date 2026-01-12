import type { TranscriptSegment } from "../features/meeting/types";
import { MOCK_TRANSCRIPTS } from "../mocks/transcript";

export async function listTranscriptMock(meetingId: string): Promise<TranscriptSegment[]> {
  await new Promise(r => setTimeout(r, 220));
  const list = MOCK_TRANSCRIPTS[meetingId] ?? [];
  return JSON.parse(JSON.stringify(list)) as TranscriptSegment[];
}
