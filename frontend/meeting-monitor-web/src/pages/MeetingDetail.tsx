import { Link, useParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import TranscriptTimeline from "../components/TranscriptTimeline";
import ActionItemsTable from "../components/ActionItemsTable";
import DecisionsList from "../components/DecisionsList";
import SummaryBrief from "../components/SummaryBrief";
import UpdateMeetingModal from "../components/UpdateMeetingModal";
import {
  detectPlatform,
  getMeeting,
  getMeetingStatus,
  joinMeetingSession,
  leaveMeetingSession,
  deleteMeeting,
} from "../services/meetings.client";
import { pushToast } from "../components/toastBus";
import type {
  MeetingSummary,
  ActionItem,
  Decision,
  TranscriptSegment,
  Meeting,
  MeetingParticipant,
  MeetingHighlight,
  ReferenceItem,
} from "../features/meeting/types";

type ParticipantLookup = Map<number, string>;

function buildParticipantLookup(participants?: MeetingParticipant[] | null): ParticipantLookup {
  const map: ParticipantLookup = new Map();
  participants?.forEach((participant, index) => {
    if (participant?.id !== undefined && participant?.id !== null) {
      map.set(participant.id, participant.name || participant.email || `Participant ${index + 1}`);
    }
  });
  return map;
}

function buildSummaryFromMeeting(meeting: Meeting): MeetingSummary {
  const fallbackSentiment =
    typeof meeting.sentiment === "string" && meeting.sentiment.length > 0
      ? meeting.sentiment
      : undefined;
  const fallbackScore =
    typeof meeting.sentimentScore === "number"
      ? meeting.sentimentScore
      : typeof meeting.sentimentScore === "string"
        ? Number(meeting.sentimentScore)
        : undefined;

  if (meeting.summary) {
    try {
      const parsed = JSON.parse(meeting.summary);
      const summaryText =
        parsed.summary || parsed.brief10s || meeting.description || "Summary not available.";
      return {
        meetingId: meeting.id,
        brief10s: summaryText,
        full: summaryText,
        sentiment: parsed.sentiment ?? fallbackSentiment,
        sentimentScore: parsed.sentiment_score ?? fallbackScore,
        followUps: parsed.follow_ups ?? [],
        risks: parsed.risks ?? [],
        keyNotes: parsed.key_notes ?? [],
      };
    } catch {
      // treat as plain text
    }
  }
  const summaryText = meeting.summary || meeting.description || "Summary not available.";
  return {
    meetingId: meeting.id,
    brief10s: summaryText,
    full: summaryText,
    sentiment: fallbackSentiment,
    sentimentScore: fallbackScore,
    followUps: [],
    risks: [],
    keyNotes: [],
  };
}

const normalizeHighlightType = (highlight: MeetingHighlight) =>
  (highlight.highlightType || "").toLowerCase();

const resolveOwner = (highlight: MeetingHighlight, lookup: ParticipantLookup) => {
  const participantId = highlight.participants?.[0];
  if (participantId !== undefined && lookup.has(participantId)) {
    return lookup.get(participantId) as string;
  }
  if (participantId !== undefined) {
    return `Participant ${participantId}`;
  }
  return "Unassigned";
};

function buildActionsFromHighlights(meeting: Meeting, lookup: ParticipantLookup): ActionItem[] {
  return (meeting.highlights ?? [])
    .filter((highlight) => normalizeHighlightType(highlight) === "action_item")
    .map((highlight, index) => ({
      id: `action-${highlight.id ?? index}`,
      meetingId: meeting.id,
      description: highlight.text || "Action item",
      owner: resolveOwner(highlight, lookup),
      dueTs: highlight.endTime ?? undefined,
      priority: undefined,
      status: (highlight as any).status ?? "open",
    }));
}

function buildDecisionsFromHighlights(meeting: Meeting): Decision[] {
  return (meeting.highlights ?? [])
    .filter((highlight) => normalizeHighlightType(highlight) === "decision")
    .map((highlight, index) => ({
      id: `decision-${highlight.id ?? index}`,
      meetingId: meeting.id,
      summary: highlight.text || "Decision",
      createdTs: highlight.startTime ?? new Date().toISOString(),
      sourceSegmentIds: highlight.participants?.map((id) => String(id)) ?? [],
    }));
}

function buildTranscriptFromStored(meeting: Meeting): TranscriptSegment[] {
  const payload = meeting.transcript as any;
    if (!payload) {
      return [];
    }
    // Parse formatted string: "[MM:SS] [speaker]: text"
    const lines = payload.split('\n').filter((line: string) => line.trim());
    const segments: TranscriptSegment[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // Match pattern: [MM:SS] [speaker]: text
      const match = line.match(/^\[(\d{2}):(\d{2})\]\s*\[([^\]]+)\]:\s*(.*)$/);
      
      if (match) {
        const [, minutes, seconds, speaker, text] = match;
        const ts = parseInt(minutes, 10) * 60 + parseInt(seconds, 10);
        
        segments.push({
          id: `seg-${i + 1}`,
          meetingId: meeting.id,
          ts,
          speaker: speaker.trim(),
          text: text.trim(),
        });
      }
    }
    
    return segments.sort((a, b) => a.ts - b.ts);
  }


function buildReferencesFromHighlights(meeting: Meeting): ReferenceItem[] {
  return (meeting.highlights ?? [])
    .filter((h) => normalizeHighlightType(h) === "reference")
    .map((h, idx) => ({
      id: `ref-${h.id ?? idx}`,
      meetingId: meeting.id,
      title: h.text || "Reference",
      createdTs: h.startTime ?? h.createdAt ?? undefined,
    }))
    .sort(
      (a, b) =>
        (b.createdTs ? Date.parse(b.createdTs) : 0) - (a.createdTs ? Date.parse(a.createdTs) : 0),
    );
}

export default function MeetingDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const meetingId = id ?? null;

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<MeetingSummary | null>(null);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [focusSeg] = useState<string | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [joinButtonDisabled, setJoinButtonDisabled] = useState(false);
  const [leaveButtonDisabled, setLeaveButtonDisabled] = useState(false);

  const loadData = useCallback(async () => {
    if (!meetingId) return;
    setLoading(true);
    setError(null);
    try {
      const meetingData = await getMeeting(meetingId);
      setMeeting(meetingData);

      const participantLookup = buildParticipantLookup(meetingData.participants);

      // Build all data from backend meeting/highlights only
      const summaryData = buildSummaryFromMeeting(meetingData);
      const actionsData = buildActionsFromHighlights(meetingData, participantLookup);
      const decisionsData = buildDecisionsFromHighlights(meetingData);
      const transcriptData = buildTranscriptFromStored(meetingData);
      const referencesData = buildReferencesFromHighlights(meetingData);

      setSummary(summaryData);
      setActions(actionsData);
      setDecisions(decisionsData);
      setReferences(referencesData);
      setTranscript(transcriptData);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load meeting data.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Polling for meeting status changes
  useEffect(() => {
    if (!meetingId || !meeting) return;

    const shouldPoll = () => {
      // Poll if state is in_progress, completed, or if buttons are disabled (waiting for state change)
      if (meeting.state === "in_progress" || meeting.state === "completed" || joinButtonDisabled || leaveButtonDisabled) return true;

      // Poll if state is scheduled and current time is within meeting time range
      if (meeting.state === "scheduled" && meeting.startTime && meeting.endTime) {
        const now = Date.now();
        const start = new Date(meeting.startTime).getTime();
        const end = new Date(meeting.endTime).getTime();
        return now >= start && now <= end;
      }

      return false;
    };

    if (!shouldPoll()) return;

    const pollInterval = setInterval(async () => {
      try {
        const status = await getMeetingStatus(meetingId);
        if (status.state !== meeting.state) {
          // State changed, reload full meeting data and re-enable buttons
          setJoinButtonDisabled(false);
          setLeaveButtonDisabled(false);
          await loadData();
        }
      } catch (err) {
        console.error("Failed to poll meeting status:", err);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(pollInterval);
  }, [meetingId, meeting, joinButtonDisabled, leaveButtonDisabled, loadData]);

  const requestStartMeeting = useCallback(() => {
    if (!meetingId) return;
    setJoinButtonDisabled(true);
    
    // Set timeout to re-enable button if state doesn't change
    const timeoutId = setTimeout(() => {
      setJoinButtonDisabled(false);
      pushToast({ 
        id: `meeting-join-timeout-${meetingId}`, 
        text: "Request might have failed on the backend, try again.", 
        level: "warn" 
      });
    }, 5000);
    
    joinMeetingSession(meetingId)
      .then(() => {
        clearTimeout(timeoutId);
        pushToast({ 
          id: `meeting-join-${meetingId}`, 
          text: "Meeting join request sent successfully.", 
          level: "info" 
        });
      })
      .catch((err) => {
        clearTimeout(timeoutId);
        const message = err instanceof Error ? err.message : "Failed to join meeting.";
        pushToast({ id: "meeting-join-error", text: message, level: "error" });
        setJoinButtonDisabled(false);
      });
  }, [meetingId]);

  const requestStopMeeting = useCallback(() => {
    if (!meetingId) return;
    setLeaveButtonDisabled(true);
    
    // Set timeout to re-enable button if state doesn't change
    const timeoutId = setTimeout(() => {
      setLeaveButtonDisabled(false);
      pushToast({ 
        id: `meeting-leave-timeout-${meetingId}`, 
        text: "Request might have failed on the backend, try again.", 
        level: "info" 
      });
    }, 5000);
    
    leaveMeetingSession(meetingId)
      .then(() => {
          clearTimeout(timeoutId);
        pushToast({ 
          id: `meeting-leave-${meetingId}`, 
          text: "Meeting leave request sent successfully.", 
          level: "info" 
        });
      })
      .catch((err) => {
        clearTimeout(timeoutId);
        const message = err instanceof Error ? err.message : "Failed to leave meeting.";
        pushToast({ id: "meeting-leave-error", text: message, level: "error" });
        setLeaveButtonDisabled(false);
      });
  }, [meetingId]);

  const handleUpdateMeeting = useCallback(() => {
    
    setUpdateModalOpen(true);
  }, [meeting]);

  const handleMeetingUpdated = useCallback(async () => {
    pushToast({ id: `meeting-updated-${meetingId}`, text: "Meeting updated successfully." });
    await loadData();
  }, [meetingId, loadData]);

  const handleDeleteMeeting = useCallback(async () => {
    if (!meetingId) return;
    
    if (meeting?.state === "in_progress") {
      pushToast({ 
        id: "meeting-in-progress", 
        text: "Cannot delete a meeting that is in progress.", 
        level: "error" 
      });
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${meeting?.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await deleteMeeting(meetingId);
      pushToast({ id: `meeting-deleted-${meetingId}`, text: "Meeting deleted successfully." });
      navigate("/meetings");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete meeting.";
      pushToast({ id: "meeting-delete-error", text: message, level: "error" });
    }
  }, [meetingId, meeting, navigate]);

  const duration = meeting
    ? (() => {
        if (!meeting.startTime || !meeting.endTime) return null;
        const start = new Date(meeting.startTime).getTime();
        const end = new Date(meeting.endTime).getTime();
        return Math.round((end - start) / 60000);
      })()
    : null;
  const platform = detectPlatform(meeting?.link ?? "");

  if (!meetingId) {
    return (
      <section className="meeting-detail">
        <div className="meeting-detail__breadcrumb">
          <Link className="meeting-detail__back" to="/meetings">
            Back to meetings
          </Link>
        </div>
        <article className="card meeting-detail__notice meeting-detail__notice--error">
          <div className="meeting-detail__error">Meeting not found.</div>
          <Link className="mm-text-button" to="/meetings">
            Go to meetings
          </Link>
        </article>
      </section>
    );
  }

  if (!meeting) {
    return (
      <section className="meeting-detail">
        <div className="meeting-detail__breadcrumb">
          <Link className="meeting-detail__back" to="/meetings">
            Back to meetings
          </Link>
        </div>
        {loading ? (
          <article className="card meeting-detail__notice">
            <div className="muted">Loading meeting...</div>
          </article>
        ) : (
          <article className="card meeting-detail__notice meeting-detail__notice--error">
            <div className="meeting-detail__error">{error ?? "Meeting not found."}</div>
            <button type="button" className="mm-text-button" onClick={loadData}>
              Retry
            </button>
          </article>
        )}
      </section>
    );
  }

  const stateLabel = meeting.state
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
  const startLabel = meeting.startTime
    ? new Date(meeting.startTime).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "TBD";
  const endLabel = meeting.endTime
    ? new Date(meeting.endTime).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "TBD";
  const heroDescription = meeting.description?.replace(/\s*\n+\s*/g, " / ");

  // Status badge colors (matching MeetingCard)
  const getStatusColor = () => {
    switch (meeting.state?.toLowerCase()) {
      case 'completed':
      case 'analyzed':
        return { bg: '#d4edda', color: '#155724', border: '#c3e6cb' };
      case 'in_progress':
        return { bg: '#fff3cd', color: '#856404', border: '#ffeaa7' };
      case 'scheduled':
        return { bg: '#d1ecf1', color: '#0c5460', border: '#bee5eb' };
      case 'completed_error':
        return { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' };
      default:
        return { bg: '#e2e3e5', color: '#383d41', border: '#d6d8db' };
    }
  };

  // Platform icons (matching MeetingCard)
  const getPlatformIcon = () => {
    const platformLower = platform.toLowerCase();
    if (platformLower.includes('zoom')) return '🎥';
    if (platformLower.includes('meet')) return '📹';
    if (platformLower.includes('teams')) return '💼';
    if (platformLower.includes('discord')) return '💬';
    return '🔗';
  };

  const statusColors = getStatusColor();

  return (
    <section className="meeting-detail">
      {loading ? (
        <div className="meeting-detail__loading-overlay">
          <div className="meeting-detail__spinner" />
          <p className="meeting-detail__loading-text">Loading meeting data...</p>
        </div>
      ) : null}
      <div className="meeting-detail__breadcrumb">
        <Link className="meeting-detail__back" to="/meetings">
          Back to meetings
        </Link>
      </div>

      <header className="meeting-detail__hero card">
        <div className="card-header" style={{ marginBottom: "12px" }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ marginBottom: "8px", fontSize: "1.75rem" }} className="card-title">{meeting.title}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span style={{ 
                  display: "inline-block",
                  padding: "4px 12px",
                  borderRadius: "12px",
                  fontSize: "0.85rem",
                  fontWeight: "600",
                  backgroundColor: statusColors.bg,
                  color: statusColors.color,
                  border: `1px solid ${statusColors.border}`,
                  width: 'fit-content'
                }}>
                  {stateLabel}
                </span>
                {meeting.state === 'completed_error' && (
                  <span style={{
                    fontSize: '0.875rem',
                    color: '#721c24',
                    fontWeight: '500'
                  }}>
                    Processing of this audio failed on the backend
                  </span>
                )}
                {meeting.state === 'completed' && (
                  <span style={{
                    fontSize: '0.875rem',
                    color: '#155724',
                    fontWeight: '500'
                  }}>
                    Bot has left the meeting, now it is processing on backend
                  </span>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <button 
                onClick={handleUpdateMeeting}
                className="mm-text-button"
                style={{
                  padding: '8px 16px',
                  fontSize: '0.95rem',
                  fontWeight: '500',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #dee2e6',
                  borderRadius: '6px',
                }}
              >
                Update Meeting
              </button>
              <button 
                onClick={handleDeleteMeeting}
                className="mm-text-button"
                style={{
                  padding: '8px 16px',
                  fontSize: '0.95rem',
                  fontWeight: '500',
                  color: '#fff',
                  backgroundColor: '#dc3545',
                  border: '1px solid #dc3545',
                  borderRadius: '6px',
                }}
              >
                Delete Meeting
              </button>
              {meeting.state !== "in_progress" && (
                <button
                  type="button"
                  onClick={requestStartMeeting}
                  disabled={joinButtonDisabled}
                  className="mm-text-button"
                style={{
                  padding: '8px 16px',
                  fontSize: '0.95rem',
                  fontWeight: '500',
                  color: '#fff',
                  backgroundColor: 'gray',
                  border: '1px solid gray',
                  borderRadius: '6px',
                  }}
                >
                  {joinButtonDisabled ? 'Joining...' : 'Join Meeting'}
                </button>
              )}
              {meeting.state === "in_progress" && (
                <button
                  type="button"
                  onClick={requestStopMeeting}
                  disabled={leaveButtonDisabled}
                  className="mm-text-button"
                style={{
                  padding: '8px 16px',
                  fontSize: '0.95rem',
                  fontWeight: '500',
                  color: '#ffffffff',
                  backgroundColor: 'gray',
                  border: '1px solid gray',
                  borderRadius: '6px',
                  }}
                >
                  {leaveButtonDisabled ? 'Leaving...' : 'Leave Meeting'}
                </button>
              )}
            </div>
          </div>
        </div>
        
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1rem" }}>
            <span style={{ fontSize: "1.3rem" }}>🕐</span>
            <strong>Start:</strong> {startLabel}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1rem" }}>
            <span style={{ fontSize: "1.3rem" }}>🕐</span>
            <strong>End:</strong> {endLabel}
          </div>
          <div style={{ 
            display: "flex", 
            alignItems: "center",
            gap: "8px",
            overflow: "hidden",
            minWidth: 0,
            fontSize: "1rem"
          }}>
            <span style={{ fontSize: "1.3rem", flexShrink: 0 }}>🔗</span>
            <strong style={{ flexShrink: 0 }}>Link:</strong> 
            <span style={{ 
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              minWidth: 0,
              color: "#0066cc"
            }}>
              {meeting.link || "N/A"}
            </span>
          </div>
          {platform && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1rem" }}>
              <span style={{ fontSize: "1.3rem" }}>{getPlatformIcon()}</span>
              <strong>Platform:</strong> {platform}
            </div>
          )}
          {duration !== null && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1rem" }}>
              <span style={{ fontSize: "1.3rem" }}>⏱️</span>
              <strong>Duration:</strong> {duration} min
            </div>
          )}
          {heroDescription && (
            <>
              <hr style={{ margin: "16px 0 8px 0", border: "none", borderTop: "1px solid #dee2e6" }} />
              <div style={{ fontSize: "0.95rem", lineHeight: "1.5" }}>
                {heroDescription}
              </div>
            </>
          )}
        </div>
      </header>

      {loading ? (
        <article className="card meeting-detail__notice">
          <div className="muted">Loading meeting data...</div>
        </article>
      ) : null}

      {!loading && error ? (
        <article className="card meeting-detail__notice meeting-detail__notice--error">
          <div className="meeting-detail__error">{error}</div>
          <button type="button" className="mm-text-button" onClick={loadData}>
            Retry
          </button>
        </article>
      ) : null}

      {summary ? (
        <div className="meeting-detail__grid meeting-detail__grid--balanced">
          <SummaryBrief text={summary.full ?? summary.brief10s ?? "No summary available."} />
          <SentimentCard sentiment={summary.sentiment} score={summary.sentimentScore} />
        </div>
      ) : null}

      <div className="meeting-detail__grid meeting-detail__grid--balanced">
        <ActionItemsTable items={actions} />
        <DecisionsList items={decisions} />
      </div>

      <div className="meeting-detail__full">
        <ReferencesList items={references} />
      </div>

      <div className="meeting-detail__full">
        <TranscriptTimeline segments={transcript} focusSegmentId={focusSeg} />
      </div>

      {meeting && (
        <UpdateMeetingModal
          open={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          onUpdated={handleMeetingUpdated}
          meeting={meeting}
        />
      )}
    </section>
  );
}

function SentimentCard({ sentiment, score }: { sentiment?: string; score?: number }) {
  const hasData = Boolean(sentiment) || typeof score === "number";
  if (!hasData) {
    return (
      <article className="card meeting-highlight-card meeting-sentiment-card">
        <div className="meeting-highlight-card__pill">Meeting Sentiment</div>
        <p className="muted">Sentiment data is not available yet.</p>
      </article>
    );
  }
  const normalized = sentiment ? sentiment.charAt(0).toUpperCase() + sentiment.slice(1) : "Unknown";
  const scoreLabel =
    typeof score === "number" && Number.isFinite(score) ? score.toFixed(2) : "N/A";
  return (
    <article className="card meeting-highlight-card meeting-sentiment-card">
      <div className="meeting-highlight-card__pill">Meeting Sentiment</div>
      <div className="meeting-sentiment__value">
        <span className="meeting-sentiment__label">Overall</span>
        <span className="meeting-sentiment__score">{normalized}</span>
      </div>
      <div className="meeting-sentiment__meta muted">Confidence score: {scoreLabel}</div>
    </article>
  );
}

function ReferencesList({ items }: { items: ReferenceItem[] }) {
  return (
    <article className="card meeting-highlight-card meeting-highlight-card--references">
      <h3 className="meeting-highlight-card__title">References</h3>
      {!items.length ? (
        <p className="muted">No references captured yet.</p>
      ) : (
        <ul className="dashboard-stack dashboard-stack--scrollable">
          {items.map((ref) => (
            <li key={ref.id} className="dashboard-stack__item">
              <div className="dashboard-list__title">{ref.title}</div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
