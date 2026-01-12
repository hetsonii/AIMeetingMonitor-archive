import { describe, it, expect } from "vitest";
import { detectPlatform } from "./meetings.client";

describe("detectPlatform", () => {
  it("detects zoom links", () => {
    expect(detectPlatform("https://zoom.us/j/123")).toBe("Zoom");
  });

  it("detects google meet links", () => {
    expect(detectPlatform("https://meet.google.com/room")).toBe("Google Meet");
  });

  it("handles generic meet links as Meet", () => {
    expect(detectPlatform("https://example.com/meeting")).toBe("Meet");
  });

  it("falls back to Other", () => {
    expect(detectPlatform("https://example.com/conf")).toBe("Other");
  });
});
