

export const CONFIG = {
  API_BASE: import.meta.env.VITE_API_BASE ?? "",
  REALTIME_URL: import.meta.env.VITE_REALTIME_URL ?? "",
  REALTIME_MODE: (import.meta.env.VITE_REALTIME_MODE as "local" | "ws") ?? "local",
  DATA_MODE: (import.meta.env.VITE_DATA_MODE as "mock" | "api") ?? "mock",
  KNOWLEDGE_API_BASE: import.meta.env.VITE_KNOWLEDGE_API_BASE ?? "",
} as const;
