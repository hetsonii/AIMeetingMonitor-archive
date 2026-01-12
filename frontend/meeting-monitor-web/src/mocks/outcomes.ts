import type { MeetingSummary, ActionItem, Decision } from "../features/meeting/types";
  // Local mock data that matches our Meetings mock
  export const MOCK_SUMMARIES: MeetingSummary[] = [
    {
      meetingId: "mtg-1001",
      brief10s:
        "We prioritized sprint items, estimated key stories, and assigned owners. Next: finalize capacity and lock sprint scope.",
      full:
        "We prioritized sprint items, estimated key stories, and assigned owners. Next: finalize capacity and lock sprint scope.",
      sentiment: "positive",
      sentimentScore: 0.82,
    },
    {
      meetingId: "mtg-1002",
      brief10s:
        "ASR streaming path agreed, agenda tracking threshold set, and alert policy drafted. Follow-ups assigned to pipeline owners.",
      full:
        "ASR streaming path agreed, agenda tracking threshold set, and alert policy drafted. Follow-ups assigned to pipeline owners.",
      sentiment: "neutral",
      sentimentScore: 0.15,
    },
    {
      meetingId: "mtg-1003",
      brief10s:
        "Introductions done. We clarified success criteria and outlined next steps for onboarding schedule and access.",
      full:
        "Introductions done. We clarified success criteria and outlined next steps for onboarding schedule and access.",
      sentiment: "positive",
      sentimentScore: 0.65,
    },
  ];
  
  export const MOCK_ACTIONS: ActionItem[] = [
    {
        id: "act-1",
        meetingId: "mtg-1002",
        description: "Implement streaming ASR gateway health check",
        owner: "Priya",
        dueTs: new Date(Date.now() + 3 * 86400_000).toISOString(),
        priority: "P1",
        status: "open",
        sourceSegmentIds: ["seg-006"], 
      },
    {
      id: "act-2",
      meetingId: "mtg-1002",
      description: "Define off-track agenda score thresholds",
      owner: "Leo",
      dueTs: new Date(Date.now() + 5 * 86400_000).toISOString(),
      priority: "P2",
      status: "open",
    },
    {
      id: "act-3",
      meetingId: "mtg-1001",
      description: "Confirm velocity and lock sprint scope",
      owner: "Ava",
      priority: "P1",
      status: "open",
    },
  ];
  
  export const MOCK_DECISIONS: Decision[] = [
    {
        id: "dec-1",
        meetingId: "mtg-1002",
        summary: "Use Whisper-small for MVP; revisit model choice after pilot",
        createdTs: new Date(Date.now() - 3600_000).toISOString(),
        sourceSegmentIds: ["seg-002", "seg-003"], 
      },
    {
      id: "dec-2",
      meetingId: "mtg-1001",
      summary: "Story MM-142 drops to next sprint due to dependency",
      createdTs: new Date().toISOString(),
    },
  ];
  
