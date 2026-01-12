import SectionCard from "./SectionCard";
import "./MeetingInformation.css";
import { CONFIG } from "../config";

type Props = {
  guildId?: string | null;
  channelId?: string | null;
  meetingState?: string | null;
  recentLogs?: string[];
};

const meetingStateLabels: Record<string, string> = {
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  completed_error: "Completed with issues",
};

export default function MeetingInformation({
  guildId,
  channelId,
  meetingState,
  recentLogs = [],
}: Props) {
  const isApiMode = CONFIG.DATA_MODE === "api";
  const readyForDiscord = Boolean(guildId && channelId);
  const buildDiscordLink = readyForDiscord
    ? `discord://discord.com/channels/${guildId}/${channelId}`
    : undefined;
  const statusLabel = meetingState ? meetingStateLabels[meetingState] ?? meetingState : "Unknown";
  return (
    <SectionCard
      title="Meeting Information"
      extra={
        (!isApiMode || !readyForDiscord) && (
          <span className="meeting-control__chip">
            {isApiMode ? "Discord link missing" : "API mode disabled"}
          </span>
        )
      }
    >
      <div className="meeting-control">
        {!isApiMode && (
          <div className="meeting-control__alert">
            Set <code>VITE_DATA_MODE=api</code> and <code>VITE_API_BASE</code> to enable meeting
            controls.
          </div>
        )}
        {!readyForDiscord && (
          <div className="meeting-control__alert">
            Add a Discord voice link (guild + channel) to the meeting in order to control the bot.
          </div>
        )}

        <div className="meeting-control__grid">
          <section className="meeting-control__card meeting-control__info">
            <header className="meeting-control__card-title">Connection details</header>
            <div className="meeting-control__chip-grid">
              <div className="meeting-control__meta-chip" title={guildId ?? undefined}>
                <span className="meeting-control__meta-chip-label">Guild</span>
                <span className="meeting-control__meta-chip-value">{guildId ?? "Not configured"}</span>
              </div>
              <div className="meeting-control__meta-chip" title={channelId ?? undefined}>
                <span className="meeting-control__meta-chip-label">Channel</span>
                <span className="meeting-control__meta-chip-value">
                  {channelId ?? "Not configured"}
                </span>
              </div>
              {buildDiscordLink && (
                <div className="meeting-control__meta-chip" title={buildDiscordLink}>
                  <span className="meeting-control__meta-chip-label">Link</span>
                  <span className="meeting-control__meta-chip-value meeting-control__meta-chip-link">
                    {buildDiscordLink}
                  </span>
                </div>
              )}
            </div>
          </section>

          <section className="meeting-control__card meeting-control__status">
            <header className="meeting-control__card-title">Status</header>
            <div className="meeting-control__metrics">
              <div className="meeting-control__metric">
                <span className="meeting-control__metric-label">Meeting state</span>
                <strong>{statusLabel}</strong>
              </div>
              {recentLogs.length > 0 ? (
                <div className="meeting-control__log">
                  <ul>
                    {recentLogs.slice(0, 10).map((entry) => (
                      <li key={entry}>{entry}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="meeting-control__log-empty">
                  No recent activity. Actions triggered in Agenda Progress will appear here later.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </SectionCard>
  );
}
