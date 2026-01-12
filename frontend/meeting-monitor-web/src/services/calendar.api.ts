import { runtimeConfig } from "../utils/runtimeConfig";

const JSON_HEADERS = {
  "Content-Type": "application/json",
} as const;

type ApiCalendarMeeting = {
  id: number;
  title: string;
  link: string;
  start_time: string | null;
  end_time: string | null;
};

type ApiCalendarHighlight = {
  id: number;
  highlight_type: string;
  description: string | null;
  meeting_id: number;
  meeting_time: string | null;
};

type ApiCalendarItem = {
  id: number;
  item_type: "meeting" | "highlight";
  meeting?: ApiCalendarMeeting;
  highlight?: ApiCalendarHighlight;
};

type ListCalendarResponse = {
  success: boolean;
  items: ApiCalendarItem[];
  error?: string;
  message?: string;
};

type MutationResponse = {
  success: boolean;
  error?: string;
  message?: string;
};

export type CalendarEntry = {
  id: number;
  type: "meeting" | "highlight";
  title: string;
  subtitle?: string;
  at?: string;
  link?: string;
};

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

function toCalendarEntry(item: ApiCalendarItem): CalendarEntry {
  if (item.item_type === "meeting" && item.meeting) {
    return {
      id: item.id,
      type: "meeting",
      title: item.meeting.title,
      subtitle: item.meeting.link,
      at: item.meeting.start_time ?? undefined,
      link: item.meeting.link,
    };
  }
  if (item.item_type === "highlight" && item.highlight) {
    const highlight = item.highlight;
    const label = highlight.highlight_type === "action_item" ? "Action Item" : "Decision";
    return {
      id: item.id,
      type: "highlight",
      title: `${label} • ${highlight.description ?? "No summary"}`,
      subtitle: `Meeting #${highlight.meeting_id}`,
      at: highlight.meeting_time ?? undefined,
    };
  }
  return {
    id: item.id,
    type: item.item_type,
    title: "Unknown calendar entry",
  };
}

const MOCK_ITEMS: CalendarEntry[] = [
  {
    id: 1,
    type: "meeting",
    title: "Product Sync",
    subtitle: "Google Meet",
    at: new Date().toISOString(),
  },
  {
    id: 2,
    type: "highlight",
    title: "Action Item • Follow up with Alice",
    subtitle: "Meeting #42",
    at: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
  },
];

export async function listCalendarItemsApi(): Promise<CalendarEntry[]> {
  const rc = runtimeConfig();
  if (rc.DATA_MODE === "mock") {
    return MOCK_ITEMS;
  }
  const data = await request<ListCalendarResponse>("/api/get_calendar_items");
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to load calendar items");
  }
  return data.items.map(toCalendarEntry);
}

export async function addCalendarItemApi(id: number, type: "meeting" | "highlight"): Promise<void> {
  const rc = runtimeConfig();
  if (rc.DATA_MODE === "mock") {
    return;
  }
  const data = await request<MutationResponse>("/api/add_calendar_item", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ id, type }),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to add to calendar");
  }
}

export async function removeCalendarItemApi(id: number): Promise<void> {
  const rc = runtimeConfig();
  if (rc.DATA_MODE === "mock") {
    return;
  }
  const data = await request<MutationResponse>("/api/delete_calendar_item", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ id }),
  });
  if (!data.success) {
    throw new Error(data.message || data.error || "Failed to remove calendar entry");
  }
}
