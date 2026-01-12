import type { TranscriptSegment } from "../features/meeting/types";
import { formatMMSS } from "../utils/format";

type Props = {
  segments: TranscriptSegment[];
  focusSegmentId?: string | null;
};

export default function TranscriptTimeline({ segments }: Props) {
  if (segments.length === 0) {
    return (
      <article className="card transcript-card">
        <header className="transcript-card__header">
          <h3>Transcript Timeline</h3>
        </header>
        <p className="muted">No transcript available for this meeting.</p>
      </article>
    );
  }

  return (
    <article className="card transcript-card">
      <header className="transcript-card__header">
        <div>
          <h3>Transcript Timeline</h3>
          <p className="transcript-card__meta">
            {segments.length} segments
          </p>
        </div>
      </header>

      <div className="transcript-timeline" style={{ padding: '16px' }}>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {segments.map((segment) => (
            <li
              key={segment.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                padding: '12px 16px',
                backgroundColor: '#f8f9fa',
                borderRadius: '8px',
                borderLeft: '3px solid #0066cc',
              }}
            >
              <div style={{
                fontSize: '0.875rem',
                fontWeight: '600',
                color: '#495057',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}>
                <span style={{ color: '#0066cc' }}>{formatMMSS(segment.ts)}</span>
                <span style={{ color: '#6c757d' }}>·</span>
                <span style={{ color: '#212529' }}>{segment.speaker}</span>
              </div>
              <div style={{
                fontSize: '0.95rem',
                lineHeight: '1.6',
                color: '#212529',
              }}>
                {segment.text}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
