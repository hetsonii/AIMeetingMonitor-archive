import type { MeetingSummary, ActionItem, Decision } from "../features/meeting/types";
import { MOCK_SUMMARIES, MOCK_ACTIONS, MOCK_DECISIONS } from "../mocks/outcomes";

/** Mock: fetch 10-second brief by meetingId */
export async function getSummaryMock(meetingId: string): Promise<MeetingSummary | null> {
  await delay(200);
  return MOCK_SUMMARIES.find(s => s.meetingId === meetingId) ?? null;
}

/** Mock: list action items by meetingId */
export async function listActionsMock(meetingId: string): Promise<ActionItem[]> {
  await delay(200);
  return MOCK_ACTIONS.filter(a => a.meetingId === meetingId).map(clone);
}

export async function listAllActionsMock(): Promise<ActionItem[]> {
  await delay(200);
  return MOCK_ACTIONS.map(clone);
}

/** Mock: list decisions by meetingId */
export async function listDecisionsMock(meetingId: string): Promise<Decision[]> {
  await delay(200);
  return MOCK_DECISIONS.filter(d => d.meetingId === meetingId).map(clone);
}

export async function listAllDecisionsMock(): Promise<Decision[]> {
  await delay(200);
  return MOCK_DECISIONS.map(clone);
}

function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }
function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)); }
