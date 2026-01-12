import { CONFIG } from "../config";
import type { MeetingSummary, ActionItem, Decision, ActionStatus, Meeting } from "../features/meeting/types";
import { listMeetings } from "./meetings.client";
import {
  getSummaryMock,
  listActionsMock,
  listDecisionsMock,
  listAllActionsMock,
  listAllDecisionsMock,
} from "./outcomes.mock";
import {
  getSummaryApi,
  listActionsApi,
  listDecisionsApi,
  regenerateSummaryBundle,
  mapMeetingSummary,
  mapActionItems,
  mapDecisions,
} from "./outcomes.api";

async function fetchFromApi<T>(path: string): Promise<T> {
  const base = CONFIG.API_BASE;
  if (!base) throw new Error("API_BASE is not configured.");
  const url = `${base.replace(/\/+$/, "")}${path}`;
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export async function getSummary(
  meetingId: string,
  sessionId?: string | null,
): Promise<MeetingSummary | null> {
  return CONFIG.DATA_MODE === "api"
    ? getSummaryApi(meetingId, sessionId ?? undefined)
    : getSummaryMock(meetingId);
}

export async function listActions(
  meetingId: string,
  sessionId?: string | null,
): Promise<ActionItem[]> {
  return CONFIG.DATA_MODE === "api"
    ? listActionsApi(meetingId, sessionId ?? undefined)
    : listActionsMock(meetingId);
}

export async function listDecisions(
  meetingId: string,
  sessionId?: string | null,
): Promise<Decision[]> {
  return CONFIG.DATA_MODE === "api"
    ? listDecisionsApi(meetingId, sessionId ?? undefined)
    : listDecisionsMock(meetingId);
}

export async function listAllActions(): Promise<ActionItem[]> {
  if (CONFIG.DATA_MODE !== "api") {
    return listAllActionsMock();
  }
  const meetings = await listMeetings();
  return flattenActions(meetings);
}

export async function listAllDecisions(): Promise<Decision[]> {
  if (CONFIG.DATA_MODE !== "api") {
    return listAllDecisionsMock();
  }
  const meetings = await listMeetings();
  return flattenDecisions(meetings);
}

export async function regenerateArtifacts(
  meetingId: string,
  sessionId: string,
): Promise<{ summary: MeetingSummary | null; actions: ActionItem[]; decisions: Decision[] }> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Regeneration is only available in API mode.");
  }
  const bundle = await regenerateSummaryBundle(meetingId, sessionId);
  const summary = bundle ? mapMeetingSummary(meetingId, bundle) : null;
  const actions = mapActionItems(meetingId, bundle);
  const decisions = mapDecisions(meetingId, bundle);
  return { summary, actions, decisions };
}

export async function updateActionStatus(actionId: string, status: ActionStatus): Promise<ActionItem> {
  if (CONFIG.DATA_MODE !== "api") {
    throw new Error("Action updates are only supported in API mode.");
  }
  const base = CONFIG.API_BASE;
  if (!base) throw new Error("API_BASE is not configured.");
  const url = `${base.replace(/\/+$/, "")}/api/update_highlight`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ id: actionId, status }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Update failed (${response.status})`);
  }
  const json = (await response.json()) as { highlight?: any };
  const h = json.highlight;
  return {
    id: actionId,
    meetingId: h?.meeting_id ? String(h.meeting_id) : "unknown",
    description: h?.description ?? "",
    owner: "Unassigned",
    dueTs: h?.highlight_time ?? undefined,
    priority: h?.priority ?? undefined,
    status: (h?.status as ActionStatus) ?? status,
    sourceSegmentIds: [],
  };
}

function flattenActions(meetings: Meeting[]): ActionItem[] {
  const rows: ActionItem[] = [];
  meetings.forEach((meeting) => {
    const highlights = Array.isArray(meeting.highlights) ? meeting.highlights : [];
    highlights.forEach((h, idx) => {
      if ((h.highlightType || "").toLowerCase() !== "action_item") return;
      rows.push({
        id: String(h.id ?? `${meeting.id}-act-${idx}`),
        meetingId: meeting.id,
        description: h.text ?? "Action item",
        owner: "Unassigned",
        dueTs: h.startTime ?? undefined,
        priority: undefined,
        status: (h.status as ActionStatus) ?? "open",
        sourceSegmentIds: [],
      });
    });
  });
  rows.sort((a, b) => {
    const aTs = a.dueTs ? Date.parse(a.dueTs) : 0;
    const bTs = b.dueTs ? Date.parse(b.dueTs) : 0;
    return bTs - aTs;
  });
  return rows;
}

function flattenDecisions(meetings: Meeting[]): Decision[] {
  const rows: Decision[] = [];
  meetings.forEach((meeting) => {
    const highlights = Array.isArray(meeting.highlights) ? meeting.highlights : [];
    highlights.forEach((h, idx) => {
      if ((h.highlightType || "").toLowerCase() !== "decision") return;
      rows.push({
        id: String(h.id ?? `${meeting.id}-dec-${idx}`),
        meetingId: meeting.id,
        summary: h.text ?? "Decision",
        createdTs: h.startTime ?? h.createdAt ?? new Date().toISOString(),
        sourceSegmentIds: [],
      });
    });
  });
  rows.sort((a, b) => new Date(b.createdTs).getTime() - new Date(a.createdTs).getTime());
  return rows;
}
