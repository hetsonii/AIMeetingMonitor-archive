import { useEffect, useState } from "react";
import SectionCard from "./SectionCard";
import { pushToast } from "./toastBus";
import "./AgendaProgress.css";

type Props = {
  meetingId: string;
  meetingState?: string | null;
  botJoinTime?: string | null;
  botLeaveTime?: string | null;
  plannedDurationMinutes?: number;
  onStartMeeting?: () => Promise<void>;
  onStopMeeting?: () => Promise<void>;
  onRefreshMeeting?: () => Promise<void> | void;
  onLogEntry?: (entry: string) => void;
};

export default function AgendaProgress({
  meetingId,
  meetingState,
  botJoinTime,
  botLeaveTime,
  plannedDurationMinutes = 60,
  onStartMeeting,
  onStopMeeting,
  onRefreshMeeting,
  onLogEntry,
}: Props) {
  const isMeetingActive = meetingState === "in_progress";
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [manualPause, setManualPause] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const running = isMeetingActive && !manualPause;
  const plannedSecondsTotal = Math.max(5, plannedDurationMinutes) * 60;


  useEffect(() => {
    setElapsedSeconds(0);
    setManualPause(false);
  }, [meetingId]);

  useEffect(() => {
    const joinMs = botJoinTime ? Date.parse(botJoinTime) : NaN;
    if (Number.isNaN(joinMs)) return;

    const leaveMs = botLeaveTime ? Date.parse(botLeaveTime) : NaN;
    const anchorMs =
      isMeetingActive || Number.isNaN(leaveMs) ? Date.now() : leaveMs;
    const seconds = Math.max(0, Math.floor((anchorMs - joinMs) / 1000));
    setElapsedSeconds(seconds);
  }, [botJoinTime, botLeaveTime, isMeetingActive, meetingId]);

  useEffect(() => {
    if (!running) return;
    const handle = setInterval(
      () => setElapsedSeconds((seconds) => seconds + 1),
      1000,
    );
    return () => clearInterval(handle);
  }, [running]);

  useEffect(() => {
    if (!isMeetingActive) {
      setManualPause(false);
    }
  }, [isMeetingActive]);

async function handleMeetingControl(action: "start" | "stop") {
  const handler = action === "start" ? onStartMeeting : onStopMeeting;
  if (!handler) return;
  try {
    setActionPending(true);
    await handler();

    if (onRefreshMeeting && action === "stop") {
      await onRefreshMeeting();
    }
      const message =
        action === "start" ? "Meeting start requested." : "Meeting stop requested.";
      pushToast({
        id: `${meetingId}-control-${action}`,
        text: message,
        level: "info",
      });
      onLogEntry?.(`[OK] ${message}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed.";
      pushToast({
        id: `${meetingId}-control-${action}-error`,
        text: message,
        level: "error",
      });
      onLogEntry?.(
        `[ERR] ${action === "start" ? "Start meeting" : "Stop meeting"}: ${message}`,
      );
    } finally {
      setActionPending(false);
    }
  }

  const pct = Math.min(
    100,
    Math.round((elapsedSeconds / plannedSecondsTotal) * 100),
  );
  const elapsedMinutes = Math.floor(elapsedSeconds / 60)
    .toString()
    .padStart(2, "0");
  const elapsedRemainder = (elapsedSeconds % 60).toString().padStart(2, "0");

  return (
    <SectionCard title="Live Progress">
      <div className="agenda-progress__header">
        <div>
          <p className="agenda-progress__eyebrow">Meeting controls</p>
          <h4>{isMeetingActive ? "Tracking live" : "Ready to start"}</h4>
          <p className="muted agenda-progress__hint">
            {isMeetingActive
              ? "Bot is in the meeting and recording."
              : "Start the meeting to begin tracking."}
          </p>
        </div>
        <div className="agenda-progress__controls">
          {!isMeetingActive && onStartMeeting ? (
            <button
              type="button"
              className="agenda-progress__button agenda-progress__button--primary"
              onClick={() => handleMeetingControl("start")}
              disabled={actionPending}
            >
              Join meeting
            </button>
          ) : null}
          {isMeetingActive && onStopMeeting ? (
            <button
              type="button"
              className="agenda-progress__button agenda-progress__button--ghost"
              onClick={() => handleMeetingControl("stop")}
              disabled={actionPending}
            >
              Leave meeting
            </button>
          ) : null}
        </div>
      </div>

      <div className="agenda-progress__timer">
        <div className="agenda-progress__timer-value">
          {elapsedMinutes}:{elapsedRemainder}
        </div>
        <div className="agenda-progress__timer-label">
          of {plannedDurationMinutes}m planned
        </div>
        <div className="agenda-progress__bar">
          <div
            className="agenda-progress__bar-fill"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="agenda-progress__actions">
        <button
          className="agenda-progress__button"
          onClick={() => setManualPause((state) => !state)}
          disabled={!isMeetingActive}
        >
          {!isMeetingActive ? "Timer idle" : manualPause ? "Resume timer" : "Pause timer"}
        </button>
        <button
          className="agenda-progress__button"
          onClick={() => setElapsedSeconds(0)}
        >
          Reset timer
        </button>
      </div>


    </SectionCard>
  );
}
