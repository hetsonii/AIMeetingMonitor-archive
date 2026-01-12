import { useEffect, useMemo, useRef, useState } from "react";
import { bus, EVT_SENTIMENT, startLocalSentimentSim, startWsSentiment } from "../utils/realtime";
import type { SentimentEvent } from "../utils/realtime";
import { runtimeConfig } from "../utils/runtimeConfig";


type Props = {
  meetingId: string;
  maxPoints?: number;
  width?: number;
  height?: number;
};


export default function SentimentTrend({
  meetingId,
  maxPoints = 60,
  width = 480,
  height = 160,
}: Props) {
  const [points, setPoints] = useState<Array<{ ts: number; score: number }>>([]);
  const stopRef = useRef<null | (() => void)>(null);

  useEffect(() => {

    const off = bus.on<SentimentEvent>(EVT_SENTIMENT, (ev) => {
      if (ev.meetingId !== meetingId) return;
      setPoints((prev) => {
        const next = [...prev, { ts: ev.ts, score: ev.score }];
        if (next.length > maxPoints) next.shift();
        return next;
      });
    });


    stopRef.current?.();
    const rc = runtimeConfig();
    stopRef.current =
      rc.REALTIME_MODE === "ws" ? startWsSentiment(meetingId)
                                : startLocalSentimentSim(meetingId);
    
    return () => {
      off();
      stopRef.current?.();
    };
  }, [meetingId, maxPoints]);



  const pathD = useMemo(() => {
    if (points.length === 0) return "";

    const pad = { left: 10, right: 6, top: 6, bottom: 18 };
    const w = Math.max(10, width - pad.left - pad.right);
    const h = Math.max(10, height - pad.top - pad.bottom);

    const N = points.length;
    const dx = w / Math.max(1, N - 1);


    const yOf = (score: number) => {
      const t = (score + 1) / 2;   
      return pad.top + (1 - t) * h;
    };

    
    let d = `M ${pad.left} ${yOf(points[0].score)}`;
    for (let i = 1; i < N; i++) {
      const x = pad.left + i * dx;
      const y = yOf(points[i].score);
      d += ` L ${x} ${y}`;
    }
    return d;
  }, [points, width, height]);

  return (
    <article className="card">
      <h3 style={{ marginTop: 0 }}>Sentiment Trend (live)</h3>
      <div className="muted" style={{ marginBottom: 8 }}>
        Score range: –1 (negative) … +1 (positive)
      </div>
      <svg width={width} height={height} role="img" aria-label="Sentiment line">
   
        <Grid width={width} height={height} />

 
        <text x={4} y={14} className="muted" style={{ fontSize: 10 }}>+1</text>
        <text x={4} y={height / 2 + 4} className="muted" style={{ fontSize: 10 }}>0</text>
        <text x={4} y={height - 4} className="muted" style={{ fontSize: 10 }}>–1</text>

        <path d={pathD} fill="none" stroke="hsl(210 70% 45%)" strokeWidth={2} />
      </svg>
    </article>
  );
}

function Grid({ width, height }: { width: number; height: number }) {
  const rows = 4;
  const cols = 8;
  const paths: string[] = [];

  for (let i = 1; i < rows; i++) {
    const y = (height / rows) * i;
    paths.push(`M 0 ${y} H ${width}`);
  }
  for (let j = 1; j < cols; j++) {
    const x = (width / cols) * j;
    paths.push(`M ${x} 0 V ${height}`);
  }

  return (
    <g stroke="#eee" strokeWidth={1}>
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  );
}
