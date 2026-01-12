
export type MeetingStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "completed_error"
  | "analyzed";
export type Platform = "Zoom" | "Teams" | "Google Meet" | "Slack" | "Discord" | "LiveKit" | "Other";
export type Priority = "P1" | "P2" | "P3";
export type ActionStatus = "open" | "in_progress" | "done" | "blocked";

export type MeetingParticipant = {
  id: number;
  name: string | null;
  email: string | null;
  joinTime: string | null;
  leaveTime: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type MeetingHighlight = {
  id: number;
  startTime: string | null;
  endTime: string | null;
  text: string;
  highlightType: string;
  status?: ActionStatus;
  createdAt: string | null;
  updatedAt: string | null;
  calendarItem?: MeetingCalendarItem | null;
  participants?: number[];
};

export type MeetingCalendarItem = {
  id: number;
  type: string;
  meetingId: number | null;
  highlightId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type Meeting = {
  id: string;
  link: string;
  title: string;
  description: string | null;
  summary?: string | null;
  sentiment?: string | null;
  sentimentScore?: number | null;
  transcript?: string | null | TranscriptSegment[];
  startTime: string | null;
  endTime: string | null;
  state: MeetingStatus;
  botJoinTime?: string | null;
  botLeaveTime?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  recordingSessionId?: string | null;
  participants?: MeetingParticipant[];
  highlights?: MeetingHighlight[];
  calendarItem?: MeetingCalendarItem | null;
};

export type SummaryFollowUp = {
  description: string;
  owner?: string;
  context?: string;
};

export type SummaryRisk = {
  description: string;
  severity?: string;
  mitigation?: string;
};

export type SummaryKeyNote = {
  description: string;
  category?: string;
};

export type MeetingSummary = {
  meetingId: string;
  brief10s: string;
  full?: string;
  sentiment?: string;
  sentimentScore?: number;
  followUps?: SummaryFollowUp[];
  risks?: SummaryRisk[];
  keyNotes?: SummaryKeyNote[];
};

export type ActionItem = {
  id: string;
  meetingId: string;
  description: string;
  owner: string;
  dueTs?: string;
  priority?: Priority;
  status: ActionStatus;
  sourceSegmentIds?: string[];
};

export type Decision = {
  id: string;
  meetingId: string;
  summary: string;
  createdTs: string;
  sourceSegmentIds?: string[];
};

export type ReferenceItem = {
  id: string;
  meetingId: string;
  title: string;
  createdTs?: string;
  meetingTitle?: string;
  link?: string;
};

export type TranscriptSegment = {
  id: string;
  meetingId: string;
  ts: number;       
  speaker: string;
  text: string;
};

export type MoodTrendItem = {
  meetingId: string;
  title: string;
  startTime: string;
  sentiment: string;
  sentimentScore: number;
};

export type MoodDistribution = {
  sentiment: string;
  count: number;
};
