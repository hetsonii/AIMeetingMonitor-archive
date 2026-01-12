import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

import { getSummary, listActions, listDecisions } from "../services/outcomes.client";
import { listTranscript } from "../services/transcript.client";
import { getMeeting } from "../services/meetings.client";
import {
  detectPlatform,
  computeDurationMinutes,
  descriptionToAgenda,
} from "../services/meetings.client";
import type {
  Meeting,
  MeetingSummary,
  ActionItem,
  Decision,
  TranscriptSegment,
} from "../features/meeting/types";

export default function MeetingReport() {
  const { id } = useParams<{ id: string }>();
  const meetingId = id ?? null;
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(meetingId));
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<MeetingSummary | null>(null);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);

  const participants = useMemo(() => {
    if (meeting?.participants?.length) {
      return meeting.participants.map((participant, index) => ({
        id: String(participant.id ?? `participant-${index}`),
        displayName:
          participant.name || participant.email || `Participant ${index + 1}`,
      }));
    }
    return [];
  }, [meeting]);

  useEffect(() => {
    if (!meetingId) {
      setMeeting(null);
      setSummary(null);
      setActions([]);
      setDecisions([]);
      setTranscript([]);
      setError("Meeting not found.");
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    setError(null);
    setMeeting(null);
    setSummary(null);
    setActions([]);
    setDecisions([]);
    setTranscript([]);

    getMeeting(meetingId)
      .then((meetingData) => {
        if (!alive) return;
        setMeeting(meetingData);
        const sessionId = meetingData.recordingSessionId ?? meetingId;
        return Promise.all([
          getSummary(meetingId, sessionId ?? undefined),
          listActions(meetingId, sessionId ?? undefined),
          listDecisions(meetingId, sessionId ?? undefined),
          listTranscript(meetingId, sessionId ?? undefined),
        ]).then(([s, a, d, t]) => {
          if (!alive) return;
          setSummary(s);
          setActions(a);
          setDecisions(d);
          setTranscript(t);
          setLoading(false);
        });
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setMeeting(null);
        const message = err instanceof Error ? err.message : "Failed to load report data.";
        setError(message);
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [meetingId]);

  const transcriptExcerpt = useMemo(
    () => transcript.slice(0, 12),
    [transcript],
  );

  const agendaItems = useMemo(
    () => descriptionToAgenda(meeting?.description),
    [meeting],
  );
  const platform = meeting ? detectPlatform(meeting.link) : "Other";
  const duration = meeting ? computeDurationMinutes(meeting.startTime, meeting.endTime) : null;

  const exportPayload = useMemo(() => {
    if (!meeting || !meetingId) return null;

    return {
      meeting: {
        id: meetingId,
        title: meeting.title,
        link: meeting.link,
        description: meeting.description,
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        state: meeting.state,
        platform,
        durationMin: duration,
        agenda: agendaItems,
      },
      summary: summary
        ? {
            brief10s: summary.brief10s,
            full: summary.full ?? null,
            sentiment: summary.sentiment ?? null,
            sentimentScore: summary.sentimentScore ?? null,
          }
        : null,
      decisions: decisions.map((d) => ({
        id: d.id,
        summary: d.summary,
        createdTs: d.createdTs,
        sourceSegmentIds: d.sourceSegmentIds ?? [],
      })),
      actionItems: actions.map((a) => ({
        id: a.id,
        description: a.description,
        owner: a.owner,
        dueTs: a.dueTs ?? null,
        priority: a.priority ?? null,
        status: a.status,
        sourceSegmentIds: a.sourceSegmentIds ?? [],
      })),
      participants: participants.map((p) => ({ id: p.id, displayName: p.displayName })),
      transcriptExcerpt: transcriptExcerpt.map((s) => ({
        id: s.id,
        ts: s.ts,
        speaker: s.speaker,
        text: s.text,
      })),
    };
  }, [meeting, meetingId, summary, decisions, actions, participants, transcriptExcerpt, agendaItems, platform, duration]);

  const metaRow = (label: string, value: string) => (
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ width: 140, color: "#6b7280" }}>{label}</div>
      <div style={{ flex: 1 }}>{value}</div>
    </div>
  );

  return (
    <section className="report">
      <div className="report-toolbar no-print">
        <Link to={meetingId ? `/meetings/${meetingId}` : "/meetings"}>Back</Link>
      </div>

      {loading && (
        <article className="card report-section">
          <p className="muted">Loading report data...</p>
        </article>
      )}

      {!loading && error && (
        <article className="card report-section">
          <h3 style={{ marginTop: 0 }}>Unable to load report</h3>
          <p className="muted">{error}</p>
        </article>
      )}

      {!loading && !error && exportPayload && meeting && (
        <>
          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>{meeting.title}</h3>
            {metaRow("Platform", platform)}
            {metaRow(
              "Start time",
              meeting.startTime ? new Date(meeting.startTime).toLocaleString() : "TBD",
            )}
            {metaRow("Duration", duration ? `${duration} min` : "Unknown")}
            {metaRow("Status", meeting.state)}
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Meeting Summary</h3>
            <p style={{ lineHeight: 1.5 }}>
              {summary?.full ?? summary?.brief10s ?? "No summary available."}
            </p>
            {summary?.sentiment && (
              <p className="muted" style={{ marginTop: 8 }}>
                Overall sentiment:{" "}
                <strong>
                  {summary.sentiment.charAt(0).toUpperCase() + summary.sentiment.slice(1)}
                </strong>{" "}
                ({typeof summary.sentimentScore === "number"
                  ? summary.sentimentScore.toFixed(2)
                  : "N/A"}
                )
              </p>
            )}
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Decisions</h3>
            {decisions.length === 0 ? (
              <p className="muted">No decisions recorded.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {decisions.map((d) => (
                  <li key={d.id} style={{ marginBottom: 8 }}>
                    <div style={{ fontWeight: 500 }}>{d.summary}</div>
                    <div className="muted">{new Date(d.createdTs).toLocaleString()}</div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Action Items</h3>
            {actions.length === 0 ? (
              <p className="muted">No action items found.</p>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Description", "Owner", "Due", "Priority", "Status"].map((heading) => (
                      <th key={heading} style={th}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {actions.map((item) => (
                    <tr key={item.id}>
                      <td style={td}>{item.description}</td>
                      <td style={td}>{item.owner}</td>
                      <td style={td}>{item.dueTs ? new Date(item.dueTs).toLocaleDateString() : "N/A"}</td>
                      <td style={td}>{item.priority ?? "N/A"}</td>
                      <td style={td}>{item.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Agenda</h3>
            <ol style={{ marginTop: 8 }}>
              {agendaItems.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ol>
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Participants</h3>
            {participants.length === 0 ? (
              <p className="muted">No participants.</p>
            ) : (
              <ul className="participant-list">
                {participants.map((p) => (
                  <li key={p.id} className="participant-list__item">
                    <div className="participant-list__avatar" aria-hidden="true">
                      {participantInitials(p.displayName)}
                    </div>
                    <div className="participant-list__meta">
                      <div className="participant-list__name">{p.displayName}</div>
                      <div className="participant-list__subline">Meeting attendee</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="card report-section">
            <h3 style={{ marginTop: 0 }}>Transcript (excerpt)</h3>
            {transcriptExcerpt.length === 0 ? (
              <p className="muted">No transcript available.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {transcriptExcerpt.map((segment) => (
                  <li key={segment.id} style={{ padding: "10px 8px", borderBottom: "1px solid #f2f2f2" }}>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {formatMMSS(segment.ts)} - {segment.speaker}
                    </div>
                    <div style={{ lineHeight: 1.5 }}>{segment.text}</div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <div className="report-print-footer no-print">
            <button
              onClick={() => window.print()}
              className="mm-button mm-button--primary"
            >
              Print / Save as PDF
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function formatMMSS(sec: number) {
  const seconds = Math.max(0, Math.floor(sec));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

function participantInitials(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "?";
  const first = parts[0][0]?.toUpperCase() ?? "";
  const last = parts[parts.length - 1][0]?.toUpperCase() ?? "";
  return `${first}${last}` || "?";
}

const th: React.CSSProperties = {
  textAlign: "left",
  padding: "8px 6px",
  borderBottom: "1px solid #eee",
  fontWeight: 600,
};

const td: React.CSSProperties = {
  padding: "8px 6px",
  borderBottom: "1px solid #f2f2f2",
  verticalAlign: "top",
};
