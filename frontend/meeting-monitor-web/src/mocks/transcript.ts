import type { TranscriptSegment } from "../features/meeting/types";

const LONG_TRANSCRIPT_SPEAKERS = ["Priya", "Leo", "Sam", "Nora", "Beth", "Ibrahim"];
const LONG_TRANSCRIPT_SNIPPETS = [
  "revisits the action items from last week and checks ownership.",
  "summarises the latest customer feedback from the beta cohort.",
  "highlights a latency regression in the transcription pipeline.",
  "proposes an experiment to rebalance agenda pacing alerts.",
  "shares a quick win from the wake-word tuning efforts.",
  "asks for additional metrics on participant sentiment drift.",
];

const LONG_TRANSCRIPT: TranscriptSegment[] = Array.from({ length: 480 }, (_, index) => {
  const ts = index * 12; // every 12 seconds
  const speaker = LONG_TRANSCRIPT_SPEAKERS[index % LONG_TRANSCRIPT_SPEAKERS.length];
  const snippet = LONG_TRANSCRIPT_SNIPPETS[index % LONG_TRANSCRIPT_SNIPPETS.length];
  return {
    id: `seg-long-${String(index + 1).padStart(4, "0")}`,
    meetingId: "mtg-1003",
    ts,
    speaker,
    text: `${speaker} ${snippet} (segment ${index + 1}).`,
  };
});

export const MOCK_TRANSCRIPTS: Record<string, TranscriptSegment[]> = {
  "mtg-1002": [
    {
      id: "seg-001",
      meetingId: "mtg-1002",
      ts: 12,
      speaker: "Priya",
      text: "Let's confirm the streaming ASR path.",
    },
    {
      id: "seg-002",
      meetingId: "mtg-1002",
      ts: 28,
      speaker: "Leo",
      text: "Whisper-small should be fine for MVP latency.",
    },
    {
      id: "seg-003",
      meetingId: "mtg-1002",
      ts: 43,
      speaker: "Sam",
      text: "Agree. We'll monitor WER and tune later.",
    },
    {
      id: "seg-004",
      meetingId: "mtg-1002",
      ts: 65,
      speaker: "Nora",
      text: "What's our off-track threshold for agenda guard?",
    },
    {
      id: "seg-005",
      meetingId: "mtg-1002",
      ts: 77,
      speaker: "Leo",
      text: "Start with 0.65 cosine drift; adjust after pilot.",
    },
    {
      id: "seg-006",
      meetingId: "mtg-1002",
      ts: 103,
      speaker: "Priya",
      text: "Action: health check for the streaming gateway.",
    },
  ],
  "mtg-1003": LONG_TRANSCRIPT,
};

