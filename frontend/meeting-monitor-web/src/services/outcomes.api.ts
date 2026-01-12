import type {
  MeetingSummary,
  ActionItem,
  Decision,
  Priority,
} from "../features/meeting/types";
import { fetchKnowledgeSummary, type KnowledgeSummaryResult } from "./knowledge.api";

const summaryCache = new Map<string, Promise<KnowledgeSummaryResult>>();

const cacheKeyFor = (meetingId: string, sessionId: string) => `${meetingId}:${sessionId}`;

export async function getSummaryApi(
  meetingId: string,
  sessionId?: string,
): Promise<MeetingSummary | null> {
  if (!sessionId) return null;
  const bundle = await loadSummaryBundle(meetingId, sessionId);
  return mapMeetingSummary(meetingId, bundle);
}

export async function listActionsApi(meetingId: string, sessionId?: string): Promise<ActionItem[]> {
  if (!sessionId) return [];
  const bundle = await loadSummaryBundle(meetingId, sessionId);
  return mapActionItems(meetingId, bundle);
}

export async function listDecisionsApi(
  meetingId: string,
  sessionId?: string,
): Promise<Decision[]> {
  if (!sessionId) return [];
  const bundle = await loadSummaryBundle(meetingId, sessionId);
  return mapDecisions(meetingId, bundle);
}

export function clearSummaryCache(meetingId: string, sessionId: string) {
  summaryCache.delete(cacheKeyFor(meetingId, sessionId));
}

export async function regenerateSummaryBundle(
  meetingId: string,
  sessionId: string,
): Promise<KnowledgeSummaryResult> {
  const key = cacheKeyFor(meetingId, sessionId);
  summaryCache.delete(key);
  // Call knowledge service directly to regenerate
  const promise = fetchKnowledgeSummary(sessionId, { force: true });
  summaryCache.set(key, promise);
  promise.catch(() => summaryCache.delete(key));
  return promise;
}

async function loadSummaryBundle(
  meetingId: string,
  sessionId: string,
): Promise<KnowledgeSummaryResult> {
  const key = cacheKeyFor(meetingId, sessionId);
  let promise = summaryCache.get(key);
  if (!promise) {
    promise = fetchKnowledgeSummary(sessionId);
    summaryCache.set(key, promise);
    promise.catch(() => summaryCache.delete(key));
  }
  return promise;
}

export function mapMeetingSummary(meetingId: string, payload: KnowledgeSummaryResult): MeetingSummary {
  return {
    meetingId,
    brief10s: payload.summary,
    full: payload.summary,
    sentiment: payload.sentiment,
    sentimentScore: payload.sentiment_score,
    keyNotes: payload.key_notes?.map((note) => ({
      description: note.description,
      category: note.category ?? undefined,
    })),
    followUps: payload.follow_ups?.map((item) => ({
      description: item.description,
      owner: item.owner ?? undefined,
      context: item.context ?? undefined,
    })),
    risks: payload.risks?.map((risk) => ({
      description: risk.description,
      severity: risk.severity ?? undefined,
      mitigation: risk.mitigation ?? undefined,
    })),
  };
}

export function mapActionItems(meetingId: string, payload: KnowledgeSummaryResult): ActionItem[] {
  return (payload.action_items ?? []).map((item, index) => ({
    id: `ke-${meetingId}-act-${index + 1}`,
    meetingId,
    description: item.description,
    owner: item.assignee ?? "Unassigned",
    dueTs: normalizeDate(item.deadline),
    priority: normalizePriority(item.priority),
    status: "open",
  }));
}

export function mapDecisions(meetingId: string, payload: KnowledgeSummaryResult): Decision[] {
  return (payload.decisions ?? []).map((item, index) => ({
    id: `ke-${meetingId}-dec-${index + 1}`,
    meetingId,
    summary: formatDecisionSummary(item),
    createdTs: new Date().toISOString(),
  }));
}

function normalizePriority(label?: string | null): Priority | undefined {
  if (!label) return undefined;
  const value = label.toLowerCase();
  if (value === "high" || value === "p1") return "P1";
  if (value === "medium" || value === "p2") return "P2";
  if (value === "low" || value === "p3") return "P3";
  return undefined;
}

function normalizeDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return value;
  return new Date(timestamp).toISOString();
}

function formatDecisionSummary(item: KnowledgeSummaryResult["decisions"][number]): string {
  const bits = [item.description];
  if (item.context) bits.push(item.context);
  if (item.impact) bits.push(`Impact: ${item.impact}`);
  if (item.stakeholders && item.stakeholders.length > 0) {
    bits.push(`Stakeholders: ${item.stakeholders.join(", ")}`);
  }
  return bits.filter(Boolean).join(" - ");
}
