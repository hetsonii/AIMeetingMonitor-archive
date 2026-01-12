import type { Meeting, MeetingStatus } from "../features/meeting/types";

const now = new Date();
const MINUTE = 60_000;
const createdIso = now.toISOString();

type ParticipantSeed = {
  id: number;
  name: string;
  email: string;
  joinOffset: number;
  leaveOffset: number;
};

type HighlightSeed = {
  id: number;
  type: string;
  text: string;
  startOffset: number;
  duration: number;
  participants?: number[];
};

type MeetingSeed = {
  id: string;
  link: string;
  title: string;
  description: string;
  summary: string;
  startOffset: number;
  durationMinutes: number;
  state?: MeetingStatus;
  participants: ParticipantSeed[];
  highlights: HighlightSeed[];
};

function scheduleFromNow(startOffset: number, durationMinutes: number) {
  const startDate = new Date(now.getTime() + startOffset * MINUTE);
  const endDate = new Date(startDate.getTime() + durationMinutes * MINUTE);
  return { startTime: startDate.toISOString(), endTime: endDate.toISOString() };
}

function addMinutes(baseIso: string, offsetMinutes: number) {
  return new Date(Date.parse(baseIso) + offsetMinutes * MINUTE).toISOString();
}

function deriveState(startOffset: number, durationMinutes: number): MeetingStatus {
  if (startOffset + durationMinutes < 0) return "completed";
  if (startOffset > 0) return "scheduled";
  return "in_progress";
}

function buildMeeting(seed: MeetingSeed): Meeting {
  const { startTime, endTime } = scheduleFromNow(seed.startOffset, seed.durationMinutes);
  const participants = seed.participants.map((participant) => ({
    id: participant.id,
    name: participant.name,
    email: participant.email,
    joinTime: addMinutes(startTime, participant.joinOffset),
    leaveTime: addMinutes(startTime, participant.leaveOffset),
    createdAt: createdIso,
    updatedAt: endTime,
  }));
  const highlights = seed.highlights.map((highlight) => ({
    id: highlight.id,
    startTime: addMinutes(startTime, highlight.startOffset),
    endTime: addMinutes(startTime, highlight.startOffset + highlight.duration),
    text: highlight.text,
    highlightType: highlight.type,
    createdAt: addMinutes(startTime, highlight.startOffset),
    updatedAt: addMinutes(startTime, highlight.startOffset + highlight.duration),
    participants: highlight.participants,
    calendarItem: null,
  }));

  return {
    id: seed.id,
    link: seed.link,
    title: seed.title,
    description: seed.description,
    summary: seed.summary,
    startTime,
    endTime,
    state: seed.state ?? deriveState(seed.startOffset, seed.durationMinutes),
    createdAt: createdIso,
    updatedAt: createdIso,
    recordingSessionId: null,
    participants,
    highlights,
    calendarItem: null,
  };
}

const meetingSeeds: MeetingSeed[] = [
  {
    id: "mtg-1001",
    link: "https://meet.google.com/example-1001",
    title: "Sprint Planning",
    description: "Review backlog\nEstimate stories\nAssign owners",
    summary: "Prioritized sprint 32 backlog, confirmed capacity, and assigned owners for top stories.",
    startOffset: 5,
    durationMinutes: 50,
    participants: [
      { id: 101, name: "Ava Patel", email: "ava.patel@example.com", joinOffset: -2, leaveOffset: 50 },
      { id: 102, name: "Ian Chen", email: "ian.chen@example.com", joinOffset: 0, leaveOffset: 50 },
      { id: 103, name: "Rui Santos", email: "rui.santos@example.com", joinOffset: 1, leaveOffset: 45 },
      { id: 104, name: "Helena Diaz", email: "helena.diaz@example.com", joinOffset: 0, leaveOffset: 42 },
    ],
    highlights: [
      {
        id: 10011,
        type: "discussion",
        text: "Rui walked through analytics backlog updates before estimation.",
        startOffset: 5,
        duration: 6,
        participants: [103],
      },
      {
        id: 10012,
        type: "action_item",
        text: "Ian to sync with design on sizing for the support-automation stories.",
        startOffset: 18,
        duration: 2,
        participants: [102],
      },
      {
        id: 10013,
        type: "decision",
        text: "Committed to delivering the onboarding wizard in Sprint 32.",
        startOffset: 28,
        duration: 2,
        participants: [101, 104],
      },
    ],
  },
  {
    id: "mtg-1002",
    link: "https://zoom.us/j/example-1002",
    title: "AI Pipeline Design Review",
    description: "ASR streaming\nAgenda tracking\nAlert policy",
    summary: "Aligned on the next iteration of the streaming pipeline and finalized the alert rollout.",
    startOffset: -150,
    durationMinutes: 60,
    state: "completed",
    participants: [
      { id: 201, name: "Priya Malhotra", email: "priya.malhotra@example.com", joinOffset: -1, leaveOffset: 62 },
      { id: 202, name: "Leo Gruber", email: "leo.gruber@example.com", joinOffset: 0, leaveOffset: 60 },
      { id: 203, name: "Samira Khan", email: "samira.khan@example.com", joinOffset: 2, leaveOffset: 58 },
      { id: 204, name: "Nora Kim", email: "nora.kim@example.com", joinOffset: 3, leaveOffset: 55 },
      { id: 205, name: "Ethan Brooks", email: "ethan.brooks@example.com", joinOffset: 0, leaveOffset: 60 },
    ],
    highlights: [
      {
        id: 20011,
        type: "discussion",
        text: "Leo demoed the updated streaming pipeline telemetry dashboard.",
        startOffset: 8,
        duration: 6,
        participants: [202],
      },
      {
        id: 20012,
        type: "decision",
        text: "Standardized on AWS Kinesis for analytics events moving forward.",
        startOffset: 28,
        duration: 4,
        participants: [201, 205],
      },
      {
        id: 20013,
        type: "action_item",
        text: "Samira to produce CPU profile benchmarks for TPU lanes.",
        startOffset: 36,
        duration: 5,
        participants: [203],
      },
      {
        id: 20014,
        type: "action_item",
        text: "Nora to document the failover policy for tier-1 customers.",
        startOffset: 44,
        duration: 6,
        participants: [204],
      },
      {
        id: 20015,
        type: "decision",
        text: "Green-lit pushing the new alert policy to production this week.",
        startOffset: 52,
        duration: 3,
        participants: [201, 202, 204],
      },
    ],
  },
  {
    id: "mtg-1003",
    link: "https://teams.microsoft.com/l/example-1003",
    title: "Customer Onboarding",
    description: "Introductions\nSuccess criteria\nNext steps",
    summary: "Introduced onboarding milestones for Contoso Retail and confirmed pilot scope.",
    startOffset: 180,
    durationMinutes: 60,
    participants: [
      { id: 301, name: "Zoe Miller", email: "zoe.miller@example.com", joinOffset: -1, leaveOffset: 60 },
      { id: 302, name: "Liam Hart", email: "liam.hart@example.com", joinOffset: 0, leaveOffset: 60 },
      { id: 303, name: "Dana Ibarra", email: "dana.ibarra@example.com", joinOffset: 0, leaveOffset: 55 },
      { id: 304, name: "Victor Lin", email: "victor.lin@example.com", joinOffset: 4, leaveOffset: 52 },
    ],
    highlights: [
      {
        id: 30011,
        type: "discussion",
        text: "Zoe reviewed success criteria and adoption targets with the customer.",
        startOffset: 6,
        duration: 5,
        participants: [301],
      },
      {
        id: 30012,
        type: "action_item",
        text: "Liam to share sandbox credentials and a walkthrough recording.",
        startOffset: 20,
        duration: 3,
        participants: [302],
      },
      {
        id: 30013,
        type: "decision",
        text: "Customer will pilot the automation module in phase one.",
        startOffset: 32,
        duration: 2,
        participants: [301, 303],
      },
    ],
  },
  {
    id: "mtg-1004",
    link: "discord://discord.com/channels/123456789012345678/987654321098765432",
    title: "Discord Voice Channel AMA",
    description: "Drop-in support\nStage setup tips\nBot troubleshooting",
    summary: "Hosted AMA covering stage setup, moderation, and bot troubleshooting for the community.",
    startOffset: 45,
    durationMinutes: 60,
    participants: [
      { id: 401, name: "Jess Park", email: "jess.park@example.com", joinOffset: -5, leaveOffset: 60 },
      { id: 402, name: "Marco Soto", email: "marco.soto@example.com", joinOffset: -2, leaveOffset: 60 },
      { id: 403, name: "Luisa Becker", email: "luisa.becker@example.com", joinOffset: 0, leaveOffset: 58 },
      { id: 404, name: "Ahmed Said", email: "ahmed.said@example.com", joinOffset: 0, leaveOffset: 56 },
    ],
    highlights: [
      {
        id: 40011,
        type: "discussion",
        text: "Jess demoed advanced Discord stage moderation tips.",
        startOffset: 10,
        duration: 5,
        participants: [401],
      },
      {
        id: 40012,
        type: "action_item",
        text: "Marco to publish the troubleshooting checklist in #announcements.",
        startOffset: 22,
        duration: 4,
        participants: [402],
      },
      {
        id: 40013,
        type: "decision",
        text: "Agreed to host weekly office hours for partner bots.",
        startOffset: 40,
        duration: 3,
        participants: [401, 403],
      },
    ],
  },
];

export const MOCK_MEETINGS: Meeting[] = meetingSeeds.map(buildMeeting);
