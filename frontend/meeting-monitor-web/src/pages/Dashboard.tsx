import { Link, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import SectionCard from "../components/SectionCard";
import { KpiCard } from "../components/KpiCard";
import { useDashboardData } from "../mocks/useDashboardData";
import {
  listCalendarItemsApi,
  removeCalendarItemApi,
  type CalendarEntry,
} from "../services/calendar.api";
import { CONFIG } from "../config";
import {
  fetchMeetingStats,
  fetchMoodTrend,
  listMeetings,
  type MeetingStats,
} from "../services/meetings.client";
import type { MoodTrendItem } from "../features/meeting/types";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  BarChart,
  Bar,
} from "recharts";
import "./Dashboard.css";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function Dashboard() {
  const nav = useNavigate();
  const { data, loading } = useDashboardData();

  const [calendarItems, setCalendarItems] = useState<CalendarEntry[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [apiStats, setApiStats] = useState<MeetingStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [moodItems, setMoodItems] = useState<MoodTrendItem[]>([]);
  const [moodPage, setMoodPage] = useState(0);
  const [moodError, setMoodError] = useState<string | null>(null);
  const [actionItemsDerived, setActionItemsDerived] = useState<
    { id: string; meetingId: string; title: string; due?: string | null; status: string }[]
  >([]);
  const [decisionsDerived, setDecisionsDerived] = useState<
    { id: string; meetingId: string; text: string; createdAt?: string | null }[]
  >([]);
  const [derivedKpis, setDerivedKpis] = useState<{
    totalMeetings: number;
    openItems: number;
    overdueItems: number;
    decisionsThisWeek: number;
  } | null>(null);
  const [recentSummaries, setRecentSummaries] = useState<
    { meetingId: string; title: string; summaryShort: string; start?: string | null }[]
  >([]);
  const [recentReferences, setRecentReferences] = useState<
    { meetingId: string; title: string; reference: string; createdAt?: string | null }[]
  >([]);
  const [latestMeetingId, setLatestMeetingId] = useState<string | null>(null);
  const [summaryPage, setSummaryPage] = useState(0);
  const [decisionPage, setDecisionPage] = useState(0);
  const preparedMood = useMemo(() => {
    return moodItems.map((item) => {
      const sentiment = formatSentiment(item);
      const base = typeof item.sentimentScore === "number" ? item.sentimentScore : 0.5;
      const signedScore = sentiment === "Negative" ? -base : sentiment === "Positive" ? base : 0;
      return {
        ...item,
        displaySentiment: sentiment,
        confidence: base,
        signedScore,
        ts: new Date(item.startTime).getTime(),
        dateISO: item.startTime,
      };
    });
  }, [moodItems]);
  const moodDistribution = useMemo(() => {
    const buckets = ["Positive", "Neutral", "Negative"];
    const counts = new Map<string, number>();
    buckets.forEach((label) => counts.set(label, 0));
    moodItems.forEach((item) => {
      const sentiment = formatSentiment(item);
      counts.set(sentiment, (counts.get(sentiment) ?? 0) + 1);
    });
    return buckets.map((sentiment) => ({
      sentiment,
      count: counts.get(sentiment) ?? 0,
    }));
  }, [moodItems]);

  const monthFormatter = useMemo(
    () => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }),
    [],
  );

  const loadCalendar = useCallback(async () => {
    setCalendarLoading(true);
    try {
      const items = await listCalendarItemsApi();
      setCalendarItems(items);
      setCalendarError(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "We could not load your calendar right now.";
      setCalendarError(message);
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCalendar();
  }, [currentMonth, loadCalendar]);

  useEffect(() => {
    if (CONFIG.DATA_MODE !== "api") {
      setApiStats(null);
      setStatsError(null);
      return;
    }
    let cancelled = false;
    fetchMeetingStats({ days: 30 })
      .then((stats) => {
        if (!cancelled) {
          setApiStats(stats);
          setStatsError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Unable to load API statistics right now.";
          setStatsError(message);
          setApiStats(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (CONFIG.DATA_MODE !== "api") {
      setMoodItems([]);
      setMoodPage(0);
      setMoodError(null);
      return;
    }
    let cancelled = false;
    fetchMoodTrend(30, 20)
      .then((items) => {
        if (!cancelled) {
          setMoodItems(items);
          setMoodError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Unable to load mood trend right now.";
          setMoodError(message);
          setMoodItems([]);
          setMoodPage(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    setMoodPage(0);
  }, [moodItems.length]);
  useEffect(() => {
    setSummaryPage(0);
  }, [recentSummaries.length]);
  useEffect(() => {
    setDecisionPage(0);
  }, [decisionsDerived.length, data?.recentDecisions?.length]);

  // Load recent summaries 
  useEffect(() => {
    if (!data) return;

    const defaults = (data.recentSummaries ?? []).map((item) => ({
      meetingId: item.meetingId,
      title: item.title,
      summaryShort: item.summaryShort,
      start: (item as any).start ?? null,
    }));
    // pick latest by start timestamp 
    const defaultLatest =
      defaults
        .slice()
        .sort((a, b) => {
          const aTs = a.start ? Date.parse(a.start) : -Infinity;
          const bTs = b.start ? Date.parse(b.start) : -Infinity;
          return bTs - aTs;
        })[0]?.meetingId ?? defaults[0]?.meetingId ?? null;

    setLatestMeetingId(defaultLatest ?? null);
    if (defaultLatest) {
      setRecentSummaries(defaults.filter((s) => s.meetingId === defaultLatest));
    } else {
      setRecentSummaries(defaults);
    }
    setRecentReferences([]);

    if (CONFIG.DATA_MODE !== "api") return;

    let cancelled = false;
    listMeetings()
      .then((meetings) => {
        if (cancelled) return;
        const mapped = meetings.map((m) => {
          let brief = "";
          const raw = m.summary;
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              brief =
                parsed.brief10s ||
                parsed.summary ||
                parsed.summary_short ||
                parsed.summaryShort ||
                "";
            } catch {
              brief = typeof raw === "string" ? raw : "";
            }
          }
          const short = brief || "";
          const refs =
            (m.highlights ?? [])
              .filter((h) => (h.highlightType || "").toLowerCase() === "references")
              .map((h) => ({
                meetingId: m.id,
                title: m.title || "Untitled meeting",
                reference: h.text || "Reference",
                createdAt: h.startTime ?? h.createdAt ?? m.startTime ?? m.createdAt ?? null,
              })) || [];
          return {
            meetingId: m.id,
            title: m.title || "Untitled meeting",
            summaryShort: short,
            start: m.startTime ?? m.createdAt ?? null,
            references: refs,
          };
        });

        const highlightTs = (h: any, m: any) => {
          const t = h?.startTime ?? h?.createdAt ?? m?.startTime ?? m?.createdAt ?? null;
          return t ? Date.parse(t) : -Infinity;
        };

        const actions = meetings
          .flatMap((m) =>
            (Array.isArray(m.highlights) ? m.highlights : [])
              .filter((h) => (h.highlightType || "").toLowerCase() === "action_item")
              .map((h, idx) => ({
                id: String(h.id ?? `${m.id}-act-${idx}`),
                meetingId: m.id,
                title: h.text || "Action item",
                due: h.startTime ?? null,
                status: h.status || "open",
                ts: highlightTs(h, m),
              })),
          )
          .sort((a, b) => b.ts - a.ts)
          .slice(0, 5)
          .map(({ ts, ...rest }) => rest);
        setActionItemsDerived(actions);

        const decisions = meetings
          .flatMap((m) =>
            (Array.isArray(m.highlights) ? m.highlights : [])
              .filter((h) => (h.highlightType || "").toLowerCase() === "decision")
              .map((h, idx) => ({
                id: String(h.id ?? `${m.id}-dec-${idx}`),
                meetingId: m.id,
                text: h.text || "Decision",
                createdAt: h.startTime ?? h.createdAt ?? m.startTime ?? m.createdAt ?? null,
                ts: highlightTs(h, m),
              })),
          )
          .sort((a, b) => b.ts - a.ts);
        setDecisionsDerived(decisions);

        // Derived KPI counts from highlights
        const nowTs = Date.now();
        const sevenDaysAgo = nowTs - 7 * 24 * 60 * 60 * 1000;
        let openItems = 0;
        let overdueItems = 0;
        let decisionsThisWeek = 0;
        meetings.forEach((m) => {
          const highlights = Array.isArray(m.highlights) ? m.highlights : [];
          highlights.forEach((h) => {
            const type = (h.highlightType || "").toLowerCase();
            const status = (h.status || "open").toLowerCase();
            const ts = h.startTime ? Date.parse(h.startTime) : h.createdAt ? Date.parse(h.createdAt) : 0;
            const dueRaw = h.startTime || h.endTime || null;
            const dueTs = dueRaw ? Date.parse(dueRaw) : Number.NaN;
            if (type === "action_item") {
              if (status !== "done") openItems += 1;
              if (!Number.isNaN(dueTs) && dueTs < nowTs && status !== "done") {
                overdueItems += 1;
              }
            }
            if (type === "decision") {
              if (ts >= sevenDaysAgo) decisionsThisWeek += 1;
            }
          });
        });
        setDerivedKpis({
          totalMeetings: meetings.length,
          openItems,
          overdueItems,
          decisionsThisWeek,
        });

        const sorted = mapped
          .filter((m) => m.summaryShort)
          .sort((a, b) => {
            const aTs = a.start ? Date.parse(a.start) : -Infinity;
            const bTs = b.start ? Date.parse(b.start) : -Infinity;
            return bTs - aTs;
          });
        const latestId = sorted[0]?.meetingId ?? defaultLatest ?? null;
        if (latestId) {
          setLatestMeetingId(latestId);
          setRecentSummaries(sorted.filter((s) => s.meetingId === latestId).slice(0, 5));
        } else {
          setRecentSummaries(sorted.slice(0, 5));
        }

        const refSource = mapped
          .map((m) => m.references || [])
          .flat()
          .filter((r) => r.reference)
          .sort((a, b) => {
            const aTs = a.createdAt ? Date.parse(a.createdAt) : -Infinity;
            const bTs = b.createdAt ? Date.parse(b.createdAt) : -Infinity;
            return bTs - aTs;
          });
        if (latestId) {
          setRecentReferences(refSource.filter((r) => r.meetingId === latestId).slice(0, 5));
        } else {
          setRecentReferences(refSource.slice(0, 5));
        }
      })
      .catch(() => {

      });

    return () => {
      cancelled = true;
    };
  }, [data]);

  const MOOD_PAGE_SIZE = 5;
  const moodTotalPages = Math.max(1, Math.ceil(moodItems.length / MOOD_PAGE_SIZE));
  const pagedMoodItems = preparedMood.slice(
    moodPage * MOOD_PAGE_SIZE,
    (moodPage + 1) * MOOD_PAGE_SIZE,
  );
  const SUMMARY_PAGE_SIZE = 3;
  const summaryTotalPages = Math.max(1, Math.ceil(recentSummaries.length / SUMMARY_PAGE_SIZE));
  const pagedSummaries = recentSummaries.slice(
    summaryPage * SUMMARY_PAGE_SIZE,
    (summaryPage + 1) * SUMMARY_PAGE_SIZE,
  );
  const DECISION_PAGE_SIZE = 3;
  const decisionsList =
    decisionsDerived.length > 0
      ? decisionsDerived
      : Array.isArray(data?.recentDecisions)
      ? data.recentDecisions
      : [];
  const targetDecisionMeetingId = useMemo(() => {
    if (latestMeetingId) return latestMeetingId;
    if (decisionsList.length) {
      const sorted = decisionsList
        .slice()
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
        );
      return sorted[0]?.meetingId ?? null;
    }
    return null;
  }, [decisionsList, latestMeetingId]);
  const filteredDecisions = decisionsList.filter((d) =>
    targetDecisionMeetingId ? d.meetingId === targetDecisionMeetingId : true,
  );
  const decisionTotalPages = Math.max(1, Math.ceil(filteredDecisions.length / DECISION_PAGE_SIZE));
  const pagedDecisions = filteredDecisions.slice(
    decisionPage * DECISION_PAGE_SIZE,
    (decisionPage + 1) * DECISION_PAGE_SIZE,
  );

  const gridDates = useMemo(() => {
    const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startDay = startOfMonth.getDay();
    const gridStart = new Date(startOfMonth);
    gridStart.setDate(startOfMonth.getDate() - startDay);

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      return date;
    });
  }, [currentMonth]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    calendarItems.forEach((item) => {
      if (!item.at) return;
      const date = new Date(item.at);
      if (Number.isNaN(date.getTime())) return;
      const key = date.toISOString().slice(0, 10);
      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    });
    return map;
  }, [calendarItems]);

  async function handleRemoveCalendarItem(id: number) {
    try {
      await removeCalendarItemApi(id);
      await loadCalendar();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to remove calendar entry. Please try again.";
      setCalendarError(message);
    }
  }

  function changeMonth(step: number) {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + step, 1));
  }

  function renderCalendarCell(date: Date) {
    const key = date.toISOString().slice(0, 10);
    const isCurrent = date.getMonth() === currentMonth.getMonth();
    const entries = eventsByDay.get(key) ?? [];
    return (
      <div
        key={key}
        className={`dashboard-calendar__cell${isCurrent ? "" : " dashboard-calendar__cell--muted"}`}
      >
        <div className="dashboard-calendar__date">{date.getDate()}</div>
        {entries.length ? (
          <ul className="dashboard-calendar__events">
            {entries.slice(0, 3).map((event) => (
              <li
                key={`${event.id}-${event.type}`}
                className={`dashboard-calendar__event${
                  event.type === "highlight" ? " dashboard-calendar__event--highlight" : ""
                }`}
              >
                <span>{event.title}</span>
                <button type="button" onClick={() => handleRemoveCalendarItem(event.id)}>
                  ×
                </button>
              </li>
            ))}
            {entries.length > 3 && (
              <li className="dashboard-calendar__more">+{entries.length - 3} more</li>
            )}
          </ul>
        ) : (
          <div className="dashboard-calendar__empty" />
        )}
      </div>
    );
  }

  function formatSentiment(item: { sentiment?: string; sentimentScore?: number }) {
    const raw = (item.sentiment || "").toLowerCase();
    if (raw === "positive" || raw === "negative" || raw === "neutral" || raw === "mixed") {
      return raw.charAt(0).toUpperCase() + raw.slice(1);
    }
    const score = item.sentimentScore;
    if (typeof score === "number") {
      if (score >= 0.6) return "Positive";
      if (score <= 0.4) return "Negative";
    }
    return "Neutral";
  }

  if (loading) return <div className="dashboard-placeholder">Loading dashboard...</div>;
  if (!data) return <div className="dashboard-error">Failed to load dashboard.</div>;

  const { kpis, upcomingMeetings } = data;
  const myActionItems =
    actionItemsDerived.length > 0
      ? actionItemsDerived
      : Array.isArray(data?.myActionItems)
      ? data.myActionItems
      : [];
  // Fallback to dashboard recentHighlights if derivedKpis is empty
  const fallbackHighlights = data?.recentHighlights || {};
  const fallbackOpen =
    (fallbackHighlights["action_item"] || []).filter((h: any) => (h.status || "open") !== "done").length;
  const fallbackOverdue = (fallbackHighlights["action_item"] || []).filter((h: any) => {
    const ts = h.dueTs ? Date.parse(h.dueTs) : NaN;
    return !Number.isNaN(ts) && ts < Date.now() && (h.status || "open") !== "done";
  }).length;
  const fallbackDecisions = (fallbackHighlights["decision"] || []).length;

  const totalMeetingsValue = derivedKpis?.totalMeetings ?? apiStats?.totalMeetings ?? kpis.totalMeetings;
  const openItemsValue = Math.max(
    derivedKpis?.openItems ?? -Infinity,
    apiStats?.totalActionItems ?? -Infinity,
    kpis.openActionItems ?? -Infinity,
    fallbackOpen ?? -Infinity,
    0,
  );
  const overdueValue = Math.max(
    derivedKpis?.overdueItems ?? -Infinity,
    kpis.overdueActionItems ?? -Infinity,
    fallbackOverdue ?? -Infinity,
    0,
  );
  const decisionsValue = Math.max(
    derivedKpis?.decisionsThisWeek ?? -Infinity,
    apiStats?.totalDecisions ?? -Infinity,
    kpis.decisionsThisWeek ?? -Infinity,
    fallbackDecisions ?? -Infinity,
    0,
  );

  return (
    <div className="dashboard-grid">
      <div className="dashboard-kpi-row">
        <KpiCard label="Total Meetings" value={totalMeetingsValue} onClick={() => nav("/meetings?range=this-month")} />
        <KpiCard label="Open Items" value={openItemsValue} onClick={() => nav("/meetings?tab=actions&status=open")} />
        <KpiCard label="Overdue" value={overdueValue} danger onClick={() => nav("/meetings?tab=actions&status=overdue")} />
        <KpiCard label="Decisions This Week" value={decisionsValue} onClick={() => nav("/meetings?tab=decisions&range=this-week")} />
      </div>

      {CONFIG.DATA_MODE === "api" && statsError ? (
        <div className="dashboard-error">{statsError}</div>
      ) : null}

      <SectionCard
        title="Calendar"
        extra={
          <div className="dashboard-calendar__nav">
            <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month">
              ‹
            </button>
            <span className="dashboard-calendar__label">{monthFormatter.format(currentMonth)}</span>
            <button type="button" onClick={() => changeMonth(1)} aria-label="Next month">
              ›
            </button>
          </div>
        }
      >
        {calendarLoading ? (
          <div className="dashboard-placeholder">Loading calendar…</div>
        ) : calendarError ? (
          <div className="dashboard-error">{calendarError}</div>
        ) : (
          <>
            <div className="dashboard-calendar__weekdays">
              {WEEKDAY_LABELS.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <div className="dashboard-calendar">
              {gridDates.map((date) => renderCalendarCell(date))}
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard
        title="Mood trend"
        extra={
          <Link to="/meetings" className="dashboard-link">
            View all
          </Link>
        }
      >
        {moodError ? <div className="dashboard-error">{moodError}</div> : null}
        {!moodError && !moodItems.length ? (
          <div className="dashboard-empty">No sentiment data yet</div>
        ) : null}
        {!moodError && moodItems.length ? (
          <div className="dashboard-mood">
            <div className="dashboard-mood__charts">
              <div className="dashboard-mood__chart">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={[...preparedMood].slice().reverse()}
                    margin={{ top: 10, right: 10, bottom: 20, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="dateISO"
                      tick={{ fontSize: 12 }}
                      angle={-30}
                      height={70}
                      tickMargin={10}
                      tickFormatter={(value) =>
                        new Date(value).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      }
                    />
                    <YAxis domain={[-1, 1]} tick={{ fontSize: 12 }} />
                    <Tooltip
                      content={({ label, payload }) => {
                        if (!payload || !payload.length) return null;
                        const row = payload[0]?.payload as any;
                        const sentiment = row?.displaySentiment;
                        const conf = row?.confidence;
                        return (
                          <div className="recharts-default-tooltip">
                            <p className="recharts-tooltip-label">{row?.title || "Meeting"}</p>
                            {sentiment ? (
                              <p className="recharts-tooltip-item">Sentiment: {sentiment}</p>
                            ) : null}
                            {typeof conf === "number" ? (
                              <p className="recharts-tooltip-item">Confidence: {conf.toFixed(2)}</p>
                            ) : null}
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
                    <Line
                      type="monotone"
                      dataKey="signedScore"
                      stroke="#6366f1"
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="dashboard-mood__chart">
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart
                    data={moodDistribution}
                    margin={{ top: 10, right: 10, bottom: 20, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="sentiment" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(value: any) => [value, "Count"]}
                      labelFormatter={(label) => `Sentiment: ${label}`}
                    />
                    <Bar dataKey="count" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="dashboard-mood__aside">
              <ul className="dashboard-list dashboard-list--compact">
                {pagedMoodItems.map((item) => (
                  <li
                    key={item.meetingId}
                    className="dashboard-list__item dashboard-list__item--link"
                    role="button"
                    tabIndex={0}
                    onClick={() => nav(`/meetings/${item.meetingId}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        nav(`/meetings/${item.meetingId}`);
                      }
                    }}
                  >
                    <div>
                      <div className="dashboard-list__title">{item.title}</div>
                      <div className="dashboard-list__meta">
                        {new Date(item.startTime).toLocaleString()} · {item.displaySentiment ?? formatSentiment(item)}
                        {typeof item.confidence === "number" ? ` (conf ${item.confidence.toFixed(2)})` : ""}
                      </div>
                    </div>
                  </li>
                ))}
                {!pagedMoodItems.length && <li className="dashboard-empty">No sentiment data yet</li>}
              </ul>
              {moodItems.length > MOOD_PAGE_SIZE && (
                <div className="mm-pagination">
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setMoodPage((p) => Math.max(0, p - 1))}
                    disabled={moodPage === 0}
                  >
                    Previous
                  </button>
                  <span className="mm-pagination__label">
                    Page {moodPage + 1} / {moodTotalPages}
                  </span>
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setMoodPage((p) => Math.min(moodTotalPages - 1, p + 1))}
                    disabled={moodPage >= moodTotalPages - 1}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Upcoming (next 7 days)"
        extra={
          <Link to="/meetings" className="dashboard-link">
            View all
          </Link>
        }
      >
        <ul className="dashboard-list dashboard-list--compact dashboard-list--scrollable">
          {upcomingMeetings.map((meeting) => (
            <li key={meeting.id} className="dashboard-list__item">
              <div>
                <div className="dashboard-list__title">{meeting.title}</div>
                <div className="dashboard-list__meta">
                  {new Date(meeting.start).toLocaleString()} • {meeting.platform}
                </div>
              </div>
              <div className="dashboard-list__actions">
                <button
                  type="button"
                  className="dashboard-link"
                  onClick={() => nav(`/meetings/${meeting.id}`)}
                >
                  Open
                </button>
              </div>
            </li>
          ))}
          {!upcomingMeetings.length && <li className="dashboard-empty">No upcoming meetings</li>}
        </ul>
      </SectionCard>

      <SectionCard
        title="My Action Items (Top 5)"
        extra={
          <button
            type="button"
            className="dashboard-link"
            onClick={() => nav("/meetings?tab=actions&assignee=me")}
          >
            View all
          </button>
        }
      >
        <ul className="dashboard-list">
          {myActionItems.slice(0, 5).map((item) => {
            const overdue = item.status !== "done" && item.due && new Date(item.due) < new Date();
            return (
              <li key={item.id} className={`dashboard-list__item ${overdue ? "is-overdue" : ""}`}>
                <div>
                  <button
                    type="button"
                    className="dashboard-link dashboard-link--muted"
                    onClick={() => nav(`/meetings/${item.meetingId}#actions`)}
                  >
                    {item.title}
                  </button>
                  <div className="dashboard-list__meta">
                    {item.due ? `Due ${new Date(item.due).toLocaleString()}` : "No due date"}
                  </div>
                </div>
                <span className={`dashboard-status ${item.status === "done" ? "dashboard-status--done" : ""}`}>
                  {item.status}
                </span>
              </li>
            );
          })}
          {!myActionItems.length && <li className="dashboard-empty">No items assigned to you</li>}
        </ul>
      </SectionCard>

      <div className="dashboard-columns">
        <SectionCard title="Recent Summaries">
          <ul className="dashboard-stack dashboard-stack--static">
            {pagedSummaries.map((summary, idx) => (
              <li key={`${summary.meetingId}-${idx}`} className="dashboard-stack__item">
                <button
                  type="button"
                  className="dashboard-link dashboard-link--bold"
                  onClick={() => nav(`/meetings/${summary.meetingId}#summary`)}
                >
                  {summary.title}
                </button>
                <p className="dashboard-stack__note">{summary.summaryShort}</p>
              </li>
            ))}
            {!recentSummaries.length && <li className="dashboard-empty">No summaries yet</li>}
          </ul>
          {recentSummaries.length > SUMMARY_PAGE_SIZE && (
            <div className="mm-pagination">
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setSummaryPage((p) => Math.max(0, p - 1))}
                disabled={summaryPage === 0}
              >
                Previous
              </button>
              <span className="mm-pagination__label">
                Page {summaryPage + 1} / {summaryTotalPages}
              </span>
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setSummaryPage((p) => Math.min(summaryTotalPages - 1, p + 1))}
                disabled={summaryPage >= summaryTotalPages - 1}
              >
                Next
              </button>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Decisions" className="dashboard-decisions">
          <ul className="dashboard-stack dashboard-stack--static">
            {pagedDecisions.map((decision, idx) => (
              <li key={`${decision.meetingId}-${decision.createdAt || idx}-${idx}`} className="dashboard-stack__item">
                <button
                  type="button"
                  className="dashboard-link dashboard-link--subtle"
                  onClick={() => nav(`/meetings/${decision.meetingId}#decisions`)}
                >
                  {decision.text}
                </button>
                <div className="dashboard-list__meta">
                  {decision.createdAt ? new Date(decision.createdAt).toLocaleString() : "No time"} · Meeting {decision.meetingId}
                </div>
              </li>
            ))}
            {!filteredDecisions.length && <li className="dashboard-empty">No decisions yet</li>}
          </ul>
          {filteredDecisions.length > DECISION_PAGE_SIZE && (
            <div className="mm-pagination">
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setDecisionPage((p) => Math.max(0, p - 1))}
                disabled={decisionPage === 0}
              >
                Previous
              </button>
              <span className="mm-pagination__label">
                Page {decisionPage + 1} / {decisionTotalPages}
              </span>
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setDecisionPage((p) => Math.min(decisionTotalPages - 1, p + 1))}
                disabled={decisionPage >= decisionTotalPages - 1}
              >
                Next
              </button>
            </div>
          )}
        </SectionCard>

        <SectionCard title="References" className="dashboard-references">
          <ul className="dashboard-stack dashboard-stack--static">
            {recentReferences.map((ref, idx) => (
              <li key={`${ref.meetingId}-${idx}`} className="dashboard-stack__item">
                <button
                  type="button"
                  className="dashboard-link dashboard-link--subtle"
                  onClick={() => nav(`/meetings/${ref.meetingId}#summary`)}
                >
                  {ref.reference}
                </button>
                <div className="dashboard-list__meta">
                  {ref.title} · {ref.createdAt ? new Date(ref.createdAt).toLocaleString() : "No time"}
                </div>
              </li>
            ))}
            {!recentReferences.length && <li className="dashboard-empty">No references yet</li>}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
