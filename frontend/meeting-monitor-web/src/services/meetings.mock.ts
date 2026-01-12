import { MOCK_MEETINGS } from "../mocks/meetings";
import type { Meeting } from "../features/meeting/types";

/**
 * Mocked fetch for meetings list.
 * - small delay to let us show a loading state
 * - optional failure for testing error UI
 */
export async function fetchMeetings(opts?: { fail?: boolean; delayMs?: number }): Promise<Meeting[]> {
  const { fail = false, delayMs = 400 } = opts || {};
  await new Promise((r) => setTimeout(r, delayMs));

  if (fail) {
 
    throw new Error("Failed to load meetings (mock error).");
  }

  return JSON.parse(JSON.stringify(MOCK_MEETINGS)) as Meeting[];
}


export async function listMeetingsMock(opts?: { fail?: boolean; delayMs?: number }): Promise<Meeting[]> {
    const { fail = false, delayMs = 400 } = opts || {};
    await new Promise((r) => setTimeout(r, delayMs));
    if (fail) throw new Error("Failed to load meetings (mock error).");
    return JSON.parse(JSON.stringify(MOCK_MEETINGS)) as Meeting[];
  }
  

  export async function getMeetingMock(id: string, opts?: { delayMs?: number }): Promise<Meeting> {
    const { delayMs = 200 } = opts || {};
    await new Promise((r) => setTimeout(r, delayMs));
    const hit = MOCK_MEETINGS.find((m) => m.id === id);
    if (!hit) throw new Error(`Meeting ${id} not found (mock).`);
    return JSON.parse(JSON.stringify(hit)) as Meeting;
  }