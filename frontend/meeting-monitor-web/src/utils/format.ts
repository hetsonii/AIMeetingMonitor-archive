
export function formatMMSS(sec: number) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, "0")}`;
  }
  
  export function segAnchorId(segId: string) {
    return `seg-${segId}`;
  }
  