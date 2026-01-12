import { runtimeConfig } from "../utils/runtimeConfig";

/**
 * Small wrapper for fetch with base URL and JSON helpers.
 * Keep it tiny and explicit to make code-review easy in a group project.
 */

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const { API_BASE } = runtimeConfig();
  return getJSONFrom(API_BASE, path, init);
}

export async function getJSONFrom<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(joinUrl(base, path), {
    ...init,
    method: "GET",
    credentials: init?.credentials ?? (base ? "include" : "same-origin"),
    headers: {
      Accept: "application/json",
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

function joinUrl(base: string, path: string) {
  if (!base) return path;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
