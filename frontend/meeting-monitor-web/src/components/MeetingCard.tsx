import { useNavigate } from "react-router-dom";
import type { MouseEvent } from "react";

export type MeetingLite = {
  id: string;
  title: string;
  start: string;
  end: string;
  link: string
  platform?: string;
  status?: string;
  durationMin?: number;
};

type MeetingCardProps = {
  meeting: MeetingLite;
  onDelete?: (id: string) => void;
  deleting?: boolean;
};

function fmt(dt: string) {
  if (!dt) return "TBD";
  const date = new Date(dt);
  if (Number.isNaN(date.getTime())) return dt;
  return date.toLocaleString();
}

export default function MeetingCard({ meeting, onDelete, deleting }: MeetingCardProps) {
  const nav = useNavigate();
  const statusLabel = meeting.status
    ? meeting.status.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
    : undefined;

  // Status badge colors
  const getStatusColor = () => {
    switch (meeting.status?.toLowerCase()) {
      case 'completed':
        return { bg: '#d4edda', color: '#155724', border: '#c3e6cb' };
      case 'in_progress':
        return { bg: '#fff3cd', color: '#856404', border: '#ffeaa7' };
      case 'scheduled':
        return { bg: '#d1ecf1', color: '#0c5460', border: '#bee5eb' };
      case 'completed_error':
        return { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' };
      default:
        return { bg: '#d4edda', color: '#155724', border: '#c3e6cb' };
    }
  };

  // Platform icons
  const getPlatformIcon = () => {
    const platform = meeting.platform?.toLowerCase();
    if (platform?.includes('zoom')) return '🎥';
    if (platform?.includes('meet')) return '📹';
    if (platform?.includes('teams')) return '💼';
    if (platform?.includes('discord')) return '💬';
    return '🔗';
  };

  const statusColors = getStatusColor();

  const handleOpen = () => {
    nav(`/meetings/${meeting.id}`);
  };

  const handleDelete = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onDelete?.(meeting.id);
  };

  return (
    <article className="card meeting-card" style={{ cursor: "pointer" }} onClick={handleOpen}>
      <header className="card-header" style={{ marginBottom: "12px" }}>
        <div>
          <h3 style={{ marginBottom: "8px" }} className="card-title">{meeting.title}</h3>
          <span style={{ 
            display: "inline-block",
            padding: "4px 12px",
            borderRadius: "12px",
            fontSize: "0.85rem",
            fontWeight: "600",
            backgroundColor: statusColors.bg,
            color: statusColors.color,
            border: `1px solid ${statusColors.border}`
          }}>
            {statusLabel}
          </span>
        </div>
      </header>
      <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontSize: "1.1rem" }}>🕐</span>
          <strong>Start:</strong> {fmt(meeting.start)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontSize: "1.1rem" }}>🕐</span>
          <strong>End:</strong> {fmt(meeting.end)}
        </div>
        <div style={{ 
          display: "flex", 
          alignItems: "center",
          gap: "6px",
          overflow: "hidden",
          minWidth: 0
        }}>
          <span style={{ fontSize: "1.1rem", flexShrink: 0 }}>🔗</span>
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
        {meeting.platform && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "1.1rem" }}>{getPlatformIcon()}</span>
            <strong>Platform:</strong> {meeting.platform}
          </div>
        )}
        {meeting.durationMin !== undefined && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "1.1rem" }}>⏱️</span>
            <strong>Duration:</strong> {meeting.durationMin} min
          </div>
        )}
      </div>
      {false && (
        <footer className="card-footer">
          <button
            type="button"
            className="mm-danger-button"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </footer>
      )}
    </article>
  );
}
