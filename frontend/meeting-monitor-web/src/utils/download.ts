/**
 * Trigger a JSON file download in the browser.

 */
export function downloadJSON(filename: string, payload: unknown) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    console.warn("downloadJSON called in a non-browser environment.");
    return;
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
}
