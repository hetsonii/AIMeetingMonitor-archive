import { CONFIG } from "../config";
import type {
  Meeting,
  MeetingParticipant,
  MeetingHighlight,
  MeetingCalendarItem,
  MeetingStatus,
  MoodTrendItem,
} from "../features/meeting/types";
import { listMeetingsMock, getMeetingMock } from "./meetings.mock";
import {
  listMeetingsApi,
  getMeetingApi,
  createMeetingApi,
  deleteMeetingApi,
  updateMeetingApi,
  updateRecordingSessionApi,
  getMeetingStatsApi,
  getHighlightsFeedApi,
  addHighlightApi,
  updateHighlightApi,
  deleteHighlightApi,
  joinMeetingApi,
  leaveMeetingApi,
  getMoodTrendApi,
  getMeetingStatusApi,
  type ApiMeeting,
  type ApiParticipant,
  type ApiHighlight,
  type ApiCalendarItem,
  type ApiMeetingStats,
  type ApiHighlightRecord,
  type UpdateMeetingPayload,
  type MeetingStatusResponse,
  type CreateMeetingPayload,
} from "./meetings.api";

export type CreateMeetingInput = {
  link: string;
  title: string;
  description?: string;
  start: string;
  end: string;
  addToCalendar?: boolean;
};

export type DerivedPlatform = "Zoom" | "Teams" | "Google Meet" | "Slack" | "Discord" | "Meet" | "LiveKit" | "Other";

export function detectPlatform(link: string): DerivedPlatform {
  const url = (link || "").toLowerCase();
  if (url.startsWith("discord://")) return "Discord";
  if (url.includes("zoom")) return "Zoom";
  if (url.includes("meet.google") || url.includes("meet.")) return "Google Meet";
  if (url.includes("teams.microsoft")) return "Teams";
  if (url.includes("slack")) return "Slack";
  if (url.includes("discord")) return "Discord";
  if (url.includes("livekit")) return "LiveKit";
  if (url.includes("meet")) return "Meet";
  return "Other";
}

export function computeDurationMinutes(start?: string | null, end?: string | null): number | null {
  if (!start || !end) return null;
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return null;
  return Math.max(1, Math.round((endMs - startMs) / 60000));
}

export function descriptionToAgenda(description: string | null | undefined): string[] {
  if (!description) return [];
  return description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function mapParticipant(api: ApiParticipant): MeetingParticipant {
  const joinTime = api.join_time ?? api.joined_at ?? null;
  const leaveTime = api.leave_time ?? api.left_at ?? null;
  return {
    id: api.id,
    name: api.name,
    email: api.email ?? null,
    joinTime,
    leaveTime,
    createdAt: api.created_at ?? null,
    updatedAt: api.updated_at ?? null,
  };
}

function mapHighlight(api: ApiHighlight): MeetingHighlight {
  const startTime = api.start_time ?? api.highlight_time ?? null;
  const endTime = api.end_time ?? api.highlight_time ?? null;
  return {
    id: api.id,
    startTime,
    endTime,
    text: api.text ?? api.description ?? "",
    highlightType: api.highlight_type,
    status: api.status as any,
    createdAt: api.created_at ?? null,
    updatedAt: api.updated_at ?? null,
    calendarItem: mapCalendarItem(api.calendar_item),
    participants: api.participants ? [...api.participants] : undefined,
  };
}

function mapCalendarItem(api: ApiCalendarItem | null | undefined): MeetingCalendarItem | null | undefined {
  if (!api) return api ?? null;
  return {
    id: api.id,
    type: api.type,
    meetingId: api.meeting_id,
    highlightId: api.highlight_id,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
  };
}

function normalizeState(state: string | null | undefined): MeetingStatus {
  if (state === "ended") return "completed";
  if (state === "analyzed") return "analyzed";
  if (state === "completed_error") return "completed_error";
  if (state === "completed") return "completed";
  if (state === "in_progress") return "in_progress";
  return "scheduled";
}

function mapMeeting(api: ApiMeeting): Meeting {
  return {
    id: String(api.id),
    link: api.link,
    title: api.title || "Untitled meeting",
    description: api.description,
    summary: api.summary,
    sentiment: api.sentiment ?? null,
    sentimentScore:
      typeof api.sentiment_score === "number"
        ? api.sentiment_score
        : typeof api.sentiment_score === "string"
        ? Number(api.sentiment_score)
        : null,
    transcript: api.transcript ?? null,
    botJoinTime: api.bot_join_time ?? null,
    botLeaveTime: api.bot_leave_time ?? null,
    startTime: api.start_time,
    endTime: api.end_time,
    state: normalizeState(api.state),
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    recordingSessionId: api.recording_session_id ?? null,
    participants: api.participants?.map(mapParticipant),
    highlights: api.highlights?.map(mapHighlight),
    calendarItem: mapCalendarItem(api.calendar_item),
  };
}

export async function listMeetings(): Promise<Meeting[]> {
  if (CONFIG.DATA_MODE === "api") {
    const meetings = await listMeetingsApi();
    return meetings.map(mapMeeting);
  }
  return listMeetingsMock();
}

export async function getMeeting(id: string): Promise<Meeting> {
  if (CONFIG.DATA_MODE === "api") {
    const apiMeeting = await getMeetingApi(id);
    if (!apiMeeting) throw new Error("Meeting not found");
    return mapMeeting(apiMeeting);
  }
  return getMeetingMock(id);
}

export async function createMeeting(input: CreateMeetingInput): Promise<string> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Creating meetings is only supported in API mode.");
  }

  const payload: CreateMeetingPayload = {
    link: input.link,
    title: input.title,
    description: input.description ?? "",
    start_time: input.start,
    end_time: input.end,
    add_to_calendar: input.addToCalendar ?? false,
  };

  const meetingId = await createMeetingApi(payload);
  return String(meetingId);
}

export async function deleteMeeting(id: string): Promise<void> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Deleting meetings is only supported in API mode.");
  }
  await deleteMeetingApi(id);
}

export type UpdateMeetingInput = {
  link?: string;
  title?: string;
  description?: string;
  start?: string;
  end?: string;
};

export async function updateMeeting(id: string, input: UpdateMeetingInput): Promise<void> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Updating meetings is only supported in API mode.");
  }

  const payload: UpdateMeetingPayload = {
    id: parseInt(id, 10),
  };

  if (input.link !== undefined) {
    payload.link = input.link;
  }
  if (input.title !== undefined) {
    payload.title = input.title;
  }
  if (input.description !== undefined) {
    payload.description = input.description;
  }
  if (input.start !== undefined) {
    payload.start_time = input.start;
  }
  if (input.end !== undefined) {
    payload.end_time = input.end;
  }

  await updateMeetingApi(payload);
}

export async function getMeetingStatus(id: string): Promise<MeetingStatusResponse> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Getting meeting status is only supported in API mode.");
  }
  return getMeetingStatusApi(id);
}

export async function updateMeetingRecordingSession(meetingId: string, sessionId: string | null) {
  if (CONFIG.DATA_MODE !== "api") {
    return;
  }
  await updateRecordingSessionApi(meetingId, sessionId);
}

export type MeetingStats = {
  totalMeetings: number;
  totalActionItems: number;
  totalDecisions: number;
};

export type MeetingStatsQuery = {
  startDate?: string;
  endDate?: string;
  days?: number;
  state?: string;
};

export async function fetchMeetingStats(params?: MeetingStatsQuery): Promise<MeetingStats> {
  if (CONFIG.DATA_MODE === "api") {
    const stats: ApiMeetingStats = await getMeetingStatsApi(params ?? {});
    return {
      totalMeetings: stats.total_meetings,
      totalActionItems: stats.total_action_items,
      totalDecisions: stats.total_decisions,
    };
  }

  const meetings = await listMeetings();
  let actionItems = 0;
  let decisions = 0;
  meetings.forEach((meeting) => {
    meeting.highlights?.forEach((highlight) => {
      if (highlight.highlightType === "action_item") {
        actionItems += 1;
      } else if (highlight.highlightType === "decision") {
        decisions += 1;
      }
    });
  });

  return {
    totalMeetings: meetings.length,
    totalActionItems: actionItems,
    totalDecisions: decisions,
  };
}

export type HighlightRecord = {
  id: string;
  meetingId: string;
  description: string;
  highlightType: string;
  highlightTime?: string | null;
  transcriptFrom?: string | null;
  transcriptTo?: string | null;
};

function mapHighlightRecord(api: ApiHighlightRecord): HighlightRecord {
  const legacyTranscriptFrom =
    (api as { trancript_from?: string | null | undefined }).trancript_from ?? null;
  return {
    id: String(api.id),
    meetingId: String(api.meeting_id),
    description: api.description ?? "",
    highlightType: api.highlight_type,
    highlightTime: api.highlight_time,
    transcriptFrom: api.transcript_from ?? legacyTranscriptFrom ?? null,
    transcriptTo: api.transcript_to ?? null,
  };
}

export async function fetchHighlightsFeed(params?: { limit?: number; type?: string }) {
  if (CONFIG.DATA_MODE === "api") {
    const res = await getHighlightsFeedApi(params);
    return res.highlights.map(mapHighlightRecord);
  }

  const meetings = await listMeetings();
  const highlights: HighlightRecord[] = [];
  meetings.forEach((meeting) => {
    meeting.highlights?.forEach((highlight) => {
      highlights.push({
        id: String(highlight.id),
        meetingId: meeting.id,
        description: highlight.text ?? "",
        highlightType: highlight.highlightType ?? "decision",
        highlightTime: highlight.startTime,
      });
    });
  });
  const limit = params?.limit ?? highlights.length;
  return highlights.slice(0, limit);
}

export type HighlightInput = {
  meetingId: string;
  description: string;
  highlightType: string;
  highlightTime?: string;
  transcriptFrom?: string;
  transcriptTo?: string;
};

export async function createHighlight(input: HighlightInput) {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Highlight mutations are only supported in API mode.");
  }
  await addHighlightApi({
    meeting_id: Number(input.meetingId),
    description: input.description,
    highlight_type: input.highlightType,
    highlight_time: input.highlightTime,
    transcript_from: input.transcriptFrom,
    transcript_to: input.transcriptTo,
  });
}

export async function editHighlight(id: string, input: Partial<HighlightInput>) {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Highlight mutations are only supported in API mode.");
  }
  await updateHighlightApi({
    id: Number(id),
    meeting_id: input.meetingId ? Number(input.meetingId) : undefined,
    description: input.description,
    highlight_type: input.highlightType ?? "decision",
    highlight_time: input.highlightTime,
    transcript_from: input.transcriptFrom,
    transcript_to: input.transcriptTo,
  });
}

export async function removeHighlight(id: string) {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Highlight mutations are only supported in API mode.");
  }
  await deleteHighlightApi(Number(id));
}

export async function joinMeetingSession(meetingId: string) {
  if (CONFIG.DATA_MODE !== "api") {
    return { success: true };
  }
  return joinMeetingApi(meetingId);
}

export async function leaveMeetingSession(meetingId: string) {
  if (CONFIG.DATA_MODE !== "api") {
    return { success: true };
  }
  return leaveMeetingApi(meetingId);
}

export async function fetchMoodTrend(days = 30, limit = 20): Promise<MoodTrendItem[]> {
  // Derive from meetings.highlights/summary to avoid relying on backend sentiment columns.
  const meetings = await listMeetings();
  const items: MoodTrendItem[] = meetings
    .map((m) => {
      const start = m.startTime || m.createdAt;
      if (!start) return null;
      // pick sentiment from meeting fields first, else try parsing summary JSON
      let sentiment = m.sentiment ?? null;
      let sentimentScore: number | null | undefined = m.sentimentScore;
      if (!sentiment || typeof sentimentScore !== "number") {
        try {
          if (typeof m.summary === "string") {
            const parsed = JSON.parse(m.summary);
            sentiment = sentiment || parsed.sentiment;
            sentimentScore =
              typeof sentimentScore === "number" ? sentimentScore : parsed.sentiment_score;
          }
        } catch {
          /* ignore parse error */
        }
      }
      // try to coerce sentiment_score if it's a string
      if (typeof sentimentScore === "string") {
        const num = Number(sentimentScore);
        sentimentScore = Number.isNaN(num) ? undefined : num;
      }
      if (!sentiment || typeof sentimentScore !== "number" || Number.isNaN(sentimentScore)) {
        return null;
      }
      const normalizedSentiment = sentiment;
      const score = sentimentScore;
      return {
        meetingId: m.id,
        title: m.title,
        startTime: start,
        sentiment: normalizedSentiment,
        sentimentScore: score,
      } as MoodTrendItem;
    })
    .filter(Boolean)
    .sort((a, b) => Date.parse((b as MoodTrendItem).startTime) - Date.parse((a as MoodTrendItem).startTime))
    .slice(0, limit) as MoodTrendItem[];
  return items;
}
