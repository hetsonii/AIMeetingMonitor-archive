import { runtimeConfig } from "../utils/runtimeConfig";
import { listMeetingsMock } from "./meetings.mock";
import type {
  Meeting,
  MeetingParticipant,
  MeetingHighlight,
  MeetingCalendarItem,
  MoodTrendItem,
} from "../features/meeting/types";

export type ApiParticipant = {
  id: number;
  name: string | null;
  email?: string | null;
  join_time?: string | null;
  leave_time?: string | null;
  joined_at?: string | null;
  left_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type ApiHighlight = {
  id: number;
  start_time?: string | null;
  end_time?: string | null;
  highlight_time?: string | null;
  text?: string;
  description?: string;
  highlight_type: string;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  calendar_item?: ApiCalendarItem | null;
  participants?: number[];
};

export type ApiCalendarItem = {
  id: number;
  type: string;
  meeting_id: number | null;
  highlight_id: number | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiMeeting = {
  id: number;
  link: string;
  title: string;
  description: string | null;
  summary?: string | null;
  transcript?: string | null;
  sentiment?: string | null;
  sentiment_score?: number | string | null;
  start_time: string | null;
  end_time: string | null;
  state: string;
  bot_join_time?: string | null;
  bot_leave_time?: string | null;
  created_at: string | null;
  updated_at: string | null;
  recording_session_id?: string | null;
  participants?: ApiParticipant[];
  highlights?: ApiHighlight[];
  calendar_item?: ApiCalendarItem | null;
};

export type ApiMeetingStats = {
  success: boolean;
  total_meetings: number;
  total_action_items: number;
  total_decisions: number;
};

export type ApiHighlightRecord = {
  id: number;
  meeting_id: number;
  description: string | null;
  highlight_type: string;
  highlight_time: string | null;
  transcript_from?: string | null;
  transcript_to?: string | null;
};

type ListMeetingsResponse = {
  success: boolean;
  meetings: ApiMeeting[];
  error?: string;
  message?: string;
};

export type CreateMeetingPayload = {
  link: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  add_to_calendar?: boolean;
};

export type UpdateMeetingPayload = {
  id: number;
  link?: string;
  title?: string;
  description?: string;
  start_time?: string;
  end_time?: string;
};

export type MeetingStatusResponse = {
  success: boolean;
  id: number;
  state: string;
  title: string;
  error?: string;
  message?: string;
};

type CreateMeetingResponse = {
  success: boolean;
  meeting_id: number;
  error?: string;
  message?: string;
};

type UpdateMeetingResponse = {
  success: boolean;
  error?: string;
  message?: string;
};

type DeleteMeetingResponse = {
  success: boolean;
  error?: string;
  message?: string;
};

type UpdateRecordingSessionResponse = {
  success: boolean;
  recording_session_id: string | null;
  error?: string;
  message?: string;
};

const JSON_HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
};

function toApiParticipant(participant: MeetingParticipant): ApiParticipant {
  return {
    id: participant.id,
    name: participant.name,
    email: participant.email,
    join_time: participant.joinTime,
    leave_time: participant.leaveTime,
    created_at: participant.createdAt,
    updated_at: participant.updatedAt,
  };
}

function toApiCalendarItem(
  item: MeetingCalendarItem | null | undefined,
): ApiCalendarItem | null | undefined {
  if (!item) return item ?? null;
  return {
    id: item.id,
    type: item.type,
    meeting_id: item.meetingId,
    highlight_id: item.highlightId,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function toApiHighlight(highlight: MeetingHighlight): ApiHighlight {
  const base: ApiHighlight = {
    id: highlight.id,
    start_time: highlight.startTime,
    end_time: highlight.endTime,
    text: highlight.text,
    highlight_type: highlight.highlightType,
    status: highlight.status,
    created_at: highlight.createdAt,
    updated_at: highlight.updatedAt,
  };
  const calendar = toApiCalendarItem(highlight.calendarItem);
  if (calendar !== undefined) {
    base.calendar_item = calendar ?? null;
  }
  if (highlight.participants) {
    base.participants = [...highlight.participants];
  }
  return base;
}

function coerceNumericId(id: string): number {
  const numeric = Number(id);
  if (!Number.isNaN(numeric)) return numeric;
  const digitMatch = id.match(/\d+/g);
  if (digitMatch) {
    const fromDigits = Number(digitMatch.join(""));
    if (!Number.isNaN(fromDigits)) return fromDigits;
  }
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash || 1;
}

function toApiMeeting(meeting: Meeting): ApiMeeting {
  const base: ApiMeeting = {
    id: coerceNumericId(meeting.id),
    link: meeting.link,
    title: meeting.title,
    description: meeting.description,
    start_time: meeting.startTime,
    end_time: meeting.endTime,
    state: meeting.state,
    created_at: meeting.createdAt,
    updated_at: meeting.updatedAt,
  };

  if (meeting.participants) {
    base.participants = meeting.participants.map(toApiParticipant);
  }
  if (meeting.highlights) {
    base.highlights = meeting.highlights.map(toApiHighlight);
  }
  if (meeting.calendarItem !== undefined) {
    const calendar = toApiCalendarItem(meeting.calendarItem);
    if (calendar !== undefined) {
      base.calendar_item = calendar ?? null;
    }
  }

  return base;
}

function joinUrl(base: string | undefined, path: string) {
  if (!base) return path;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { API_BASE } = runtimeConfig();
  const url = joinUrl(API_BASE, path);
  const res = await fetch(url, {
    credentials: "include",
    ...init,
  });
  const contentType = res.headers.get("content-type");
  const json = contentType && contentType.includes("application/json") ? await res.json() : null;
  if (!res.ok) {
    const message = (json && (json.message || json.error)) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return json as T;
}

export async function listMeetingsApi(id?: number | string): Promise<ApiMeeting[]> {
  const rc = runtimeConfig();
  if (rc.DATA_MODE === "mock") {
    const meetings = await listMeetingsMock();
    const mapped = meetings.map(toApiMeeting);
    if (id !== undefined) {
      return mapped.filter((item) => String(item.id) === String(id));
    }
    return mapped;
  }

  const path = id !== undefined ? `/api/get_meetings?id=${encodeURIComponent(id)}` : "/api/get_meetings";
  const data = await request<ListMeetingsResponse>(path);
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to load meetings");
  }
  return data.meetings;
}

export async function createMeetingApi(payload: CreateMeetingPayload): Promise<number> {
  const data = await request<CreateMeetingResponse>("/api/add_meeting", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to create meeting");
  }
  return data.meeting_id;
}

export async function deleteMeetingApi(id: number | string): Promise<void> {
  const data = await request<DeleteMeetingResponse>("/api/delete_meeting", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ id }),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to delete meeting");
  }
}

export async function updateMeetingApi(payload: UpdateMeetingPayload): Promise<void> {
  const data = await request<UpdateMeetingResponse>("/api/update_meeting", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to update meeting");
  }
}

export async function getMeetingStatusApi(id: number | string): Promise<MeetingStatusResponse> {
  const path = `/api/meeting_status?id=${encodeURIComponent(id)}`;
  const data = await request<MeetingStatusResponse>(path);
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to get meeting status");
  }
  return data;
}

export async function getMeetingApi(id: number | string): Promise<ApiMeeting | undefined> {
  const meetings = await listMeetingsApi(id);
  return meetings[0];
}

export async function updateRecordingSessionApi(
  meetingId: number | string,
  sessionId: string | null,
): Promise<void> {
  const path = `/api/meetings/${meetingId}/recording_session`;
  const data = await request<UpdateRecordingSessionResponse>(path, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ session_id: sessionId }),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to update recording session");
  }
}

type StatsParams = {
  startDate?: string;
  endDate?: string;
  days?: number;
  state?: string;
};

export async function getMeetingStatsApi(params: StatsParams = {}): Promise<ApiMeetingStats> {
  const search = new URLSearchParams();
  if (params.startDate) search.set("start_date", params.startDate);
  if (params.endDate) search.set("end_date", params.endDate);
  if (typeof params.days === "number" && !Number.isNaN(params.days)) {
    search.set("days", String(params.days));
  }
  if (params.state) search.set("state", params.state);
  const query = search.toString();
  const path = query ? `/api/get_stats?${query}` : "/api/get_stats";
  return request<ApiMeetingStats>(path);
}

type HighlightsFeedParams = {
  limit?: number;
  type?: string;
};

export async function getHighlightsFeedApi(
  params: HighlightsFeedParams = {},
): Promise<{ success: boolean; highlights: ApiHighlightRecord[] }> {
  const search = new URLSearchParams();
  if (params.limit) search.set("n", String(params.limit));
  if (params.type) search.set("type", params.type);
  const query = search.toString();
  const path = query ? `/api/get_highlights?${query}` : "/api/get_highlights";
  return request<{ success: boolean; highlights: ApiHighlightRecord[] }>(path);
}

type HighlightMutationInput = {
  meeting_id?: number;
  description?: string;
  highlight_type: string;
  highlight_time?: string;
  transcript_from?: string;
  transcript_to?: string;
};

export async function addHighlightApi(payload: HighlightMutationInput) {
  return request<{ success: boolean; highlight?: ApiHighlightRecord }>("/api/add_highlight", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
}

export async function updateHighlightApi(payload: HighlightMutationInput & { id: number }) {
  return request<{ success: boolean; highlight?: ApiHighlightRecord }>("/api/update_highlight", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
}

export async function deleteHighlightApi(id: number) {
  return request<{ success: boolean }>("/api/delete_highlight", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ id }),
  });
}

export async function joinMeetingApi(id: number | string) {
  const params = new URLSearchParams({ id: String(id) });
  return request<{ success: boolean }>(`/api/join_meeting?${params.toString()}`);
}

export async function leaveMeetingApi(id: number | string) {
  const params = new URLSearchParams({ id: String(id) });
  return request<{ success: boolean }>(`/api/leave_meeting?${params.toString()}`);
}

type MoodTrendResponse = { success: boolean; items: MoodTrendItem[] };

export async function getMoodTrendApi(params: { days?: number; limit?: number } = {}) {
  const search = new URLSearchParams();
  if (params.days !== undefined) search.set("days", String(params.days));
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  const query = search.toString();
  const path = query ? `/api/mood_trend?${query}` : "/api/mood_trend";
  return request<MoodTrendResponse>(path);
}
