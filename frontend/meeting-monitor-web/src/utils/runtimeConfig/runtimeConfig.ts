import { CONFIG } from "../../config";

export type RuntimeConfig = typeof CONFIG;

const KEY = "mm_config_overrides_v1";

function hasBrowserStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readRawOverrides(): string | null {
  if (!hasBrowserStorage()) return null;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function writeRawOverrides(value: string | null) {
  if (!hasBrowserStorage()) return;
  try {
    if (value === null) {
      window.localStorage.removeItem(KEY);
    } else {
      window.localStorage.setItem(KEY, value);
    }
  } catch {
    // Ignore quota/availability errors; config stays at defaults.
  }
}

function dispatchChangeEvent() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("mm:configChanged"));
}

/** Read overrides from localStorage (safe fallback to empty object). */
export function getOverrides(): Partial<RuntimeConfig> {
  const raw = readRawOverrides();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Partial<RuntimeConfig>;
  } catch {
    return {};
  }
}

/** Merge & persist overrides; emit a custom event for listeners. */
export function setOverrides(patch: Partial<RuntimeConfig>) {
  const next = { ...getOverrides(), ...patch };
  writeRawOverrides(JSON.stringify(next));
  dispatchChangeEvent();
}

/** Clear overrides entirely. */
export function clearOverrides() {
  writeRawOverrides(null);
  dispatchChangeEvent();
}

/** Effective config at runtime = env defaults + overrides. */
export function runtimeConfig(): RuntimeConfig {
  return { ...CONFIG, ...getOverrides() };
}

/** Subscribe to config change notifications (cleanup on unmount). */
export function onConfigChange(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("mm:configChanged", handler);
  return () => window.removeEventListener("mm:configChanged", handler);
}
