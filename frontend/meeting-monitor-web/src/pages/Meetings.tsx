import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';

import SectionCard from '../components/SectionCard';
import MeetingsFilter from '../components/MeetingsFilter';
import type { FilterState as MeetingFilterState } from '../components/MeetingsFilter';
import MeetingCard from '../components/MeetingCard';
import type { MeetingLite } from '../components/MeetingCard';
import NewMeetingModal from '../components/MeetingModal';
import {
  listMeetings,
  deleteMeeting,
  detectPlatform,
  computeDurationMinutes,
  descriptionToAgenda,
  removeHighlight,
} from '../services/meetings.client';
import { updateActionStatus } from '../services/outcomes.client';
import type { ActionItem, Decision, Meeting as MeetingModel, ActionStatus, ReferenceItem } from '../features/meeting/types';
import { pushToast } from '../components/toastBus';

type TabKey = 'meetings' | 'actions' | 'decisions' | 'references';

const TAB_DEFS: { key: TabKey; label: string }[] = [
  { key: 'meetings', label: 'Meetings' },
  { key: 'actions', label: 'Action Items' },
  { key: 'decisions', label: 'Decisions' },
  { key: 'references', label: 'References' },
];

const PLATFORM_OPTIONS: MeetingFilterState['platform'][] = ['All', 'Zoom', 'Teams', 'Google Meet', 'Slack', 'Discord', 'LiveKit'];
const STATUS_OPTIONS: MeetingFilterState['status'][] = ['All', 'scheduled', 'in_progress', 'completed', 'completed_error', 'analyzed'];
const SORT_OPTIONS: MeetingFilterState['sort'][] = ['start-asc', 'start-desc'];
const TIME_RANGE_OPTIONS = ['All', '7', '30', '90'] as const;

type FilterBag = {
  tab: TabKey;
  q: string;
  platform: MeetingFilterState['platform'];
  status: MeetingFilterState['status'];
  sort: MeetingFilterState['sort'];
  owner: string;
};

type ActionRow = ActionItem & { meetingTitle: string };
type DecisionRow = Decision & { meetingTitle: string };
type ReferenceRow = ReferenceItem & { meetingTitle: string };

function parseFilters(sp: URLSearchParams): FilterBag {
  const rawTab = sp.get('tab') ?? 'meetings';
  const tab = TAB_DEFS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : 'meetings';

  const rawPlatform = sp.get('platform') ?? 'All';
  const platform = PLATFORM_OPTIONS.includes(rawPlatform as MeetingFilterState['platform'])
    ? (rawPlatform as MeetingFilterState['platform'])
    : 'All';

  const rawStatus = sp.get('status') ?? 'All';
  const status = STATUS_OPTIONS.includes(rawStatus as MeetingFilterState['status'])
    ? (rawStatus as MeetingFilterState['status'])
    : 'All';

  const rawSort = sp.get('sort') ?? 'start-desc';
  const sort = SORT_OPTIONS.includes(rawSort as MeetingFilterState['sort'])
    ? (rawSort as MeetingFilterState['sort'])
    : 'start-desc';

  return {
    tab,
    q: sp.get('q') ?? '',
    platform,
    status,
    sort,
    owner: sp.get('owner') ?? '',
  };
}

function useFilterState() {
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => parseFilters(sp), [sp]);
  const setFilters = (patch: Partial<FilterBag>) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') next.delete(key);
      else next.set(key, String(value));
    });
    setSp(next, { replace: false });
  };
  return { filters, setFilters };
}

function formatDate(value?: string) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
  } catch {
    return value;
  }
}

export default function Meetings() {
  const { filters, setFilters } = useFilterState();
  const activeTab = filters.tab;

  const [openCreate, setOpenCreate] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [meetingPage, setMeetingPage] = useState(0);

  const [meetings, setMeetings] = useState<MeetingModel[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(false);
  const [meetingsError, setMeetingsError] = useState<string | undefined>();

  const [actions, setActions] = useState<ActionItem[]>([]);
  const [actionsLoading] = useState(false);
  const [actionsError] = useState<string | undefined>();
  const [actionsLoaded, setActionsLoaded] = useState(false);
  const [actionPage, setActionPage] = useState(0);
  const [actionFilters, setActionFilters] = useState<{ q: string; status: 'All' | ActionStatus; meetingId: string | 'All'; days: (typeof TIME_RANGE_OPTIONS)[number] }>({
    q: '',
    status: 'All',
    meetingId: 'All',
    days: 'All',
  });

  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [decisionsLoading] = useState(false);
  const [decisionsError] = useState<string | undefined>();
  const [decisionsLoaded, setDecisionsLoaded] = useState(false);
  const [decisionPage, setDecisionPage] = useState(0);
  const [decisionFilters, setDecisionFilters] = useState<{ q: string; meetingId: string | 'All'; days: (typeof TIME_RANGE_OPTIONS)[number] }>({
    q: '',
    meetingId: 'All',
    days: 'All',
  });
  const [references, setReferences] = useState<ReferenceRow[]>([]);
  const [referencePage, setReferencePage] = useState(0);
  const [referenceFilters, setReferenceFilters] = useState<{ q: string; meetingId: string | 'All'; days: (typeof TIME_RANGE_OPTIONS)[number] }>({
    q: '',
    meetingId: 'All',
    days: 'All',
  });

  const loadMeetings = useCallback(async () => {
    setMeetingsLoading(true);
    setMeetingsError(undefined);
    try {
      const res = await listMeetings();
      setMeetings(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load meetings.';
      setMeetingsError(message);
    } finally {
      setMeetingsLoading(false);
    }
  }, []);

  const handleActionStatusChange = useCallback(
    async (actionId: string, status: ActionStatus) => {
      try {
        const updated = await updateActionStatus(actionId, status);
        setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, status: updated.status } : a)));
        pushToast({ id: `action-updated-${actionId}`, text: 'Action item status updated.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update action status.';
        pushToast({ id: `${actionId}-status-error`, text: message, level: 'error' });
      }
    },
    [],
  );

  const handleDeleteAction = useCallback(
    async (actionId: string) => {
      const confirmed = window.confirm('Delete this action item? This cannot be undone.');
      if (!confirmed) return;
      try {
        await removeHighlight(actionId);
        setActions((prev) => prev.filter((a) => a.id !== actionId));
        pushToast({ id: `action-deleted-${actionId}`, text: 'Action item deleted.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete action item.';
        pushToast({ id: `action-delete-error`, text: message, level: 'error' });
      }
    },
    [],
  );

  const handleDeleteDecision = useCallback(
    async (decisionId: string) => {
      const confirmed = window.confirm('Delete this decision? This cannot be undone.');
      if (!confirmed) return;
      try {
        await removeHighlight(decisionId);
        setDecisions((prev) => prev.filter((d) => d.id !== decisionId));
        pushToast({ id: `decision-deleted-${decisionId}`, text: 'Decision deleted.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete decision.';
        pushToast({ id: `decision-delete-error`, text: message, level: 'error' });
      }
    },
    [],
  );

  const handleDeleteReference = useCallback(
    async (referenceId: string) => {
      const confirmed = window.confirm('Delete this reference? This cannot be undone.');
      if (!confirmed) return;
      try {
        // Extract highlight ID from reference ID (format: "ref-{highlightId}")
        const highlightId = referenceId.replace(/^ref-/, '');
        await removeHighlight(highlightId);
        setReferences((prev) => prev.filter((r) => r.id !== referenceId));
        pushToast({ id: `reference-deleted-${referenceId}`, text: 'Reference deleted.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete reference.';
        pushToast({ id: `reference-delete-error`, text: message, level: 'error' });
      }
    },
    [],
  );

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  useEffect(() => {
    const nextActions: ActionItem[] = [];
    const nextDecisions: Decision[] = [];
    meetings.forEach((meeting) => {
      const meetingId = meeting.id;
      const highlights = Array.isArray(meeting.highlights) ? meeting.highlights : [];
      highlights.forEach((h, idx) => {
        const type = (h.highlightType || '').toLowerCase();
        if (type === 'action_item') {
          nextActions.push({
            id: String(h.id ?? `${meetingId}-act-${idx}`),
            meetingId: String(meetingId),
            description: h.text ?? 'Action item',
            owner: 'Unassigned',
            dueTs: h.startTime ?? undefined,
            priority: undefined,
            status: (h.status as ActionStatus) ?? 'open',
            sourceSegmentIds: [],
          });
        }
        if (type === 'decision') {
          nextDecisions.push({
            id: String(h.id ?? `${meetingId}-dec-${idx}`),
            meetingId: String(meetingId),
            summary: h.text ?? 'Decision',
            createdTs: h.startTime ?? h.createdAt ?? new Date().toISOString(),
            sourceSegmentIds: [],
          });
        }
      });
    });
    setActions(nextActions);
    setDecisions(nextDecisions);
    setActionsLoaded(true);
    setDecisionsLoaded(true);
  }, [meetings]);

  const meetingFilterValue = useMemo<MeetingFilterState>(
    () => ({
      q: filters.q,
      platform: filters.platform,
      status: filters.status,
      sort: filters.sort,
    }),
    [filters.q, filters.platform, filters.status, filters.sort],
  );

  const handleMeetingFilterChange = (next: MeetingFilterState) => {
    setFilters({
      q: next.q,
      platform: next.platform,
      status: next.status,
      sort: next.sort,
    });
  };

  const filteredMeetings = useMemo(() => {
    let rows = meetings.slice();
    const query = filters.q.trim().toLowerCase();
    if (query) {
      rows = rows.filter((meeting) => {
        const agenda = meeting.description ? descriptionToAgenda(meeting.description) : [];
        return (
          meeting.title.toLowerCase().includes(query) ||
          (meeting.description ?? '').toLowerCase().includes(query) ||
          agenda.some((item) => item.toLowerCase().includes(query))
        );
      });
    }
    if (filters.platform !== 'All') {
      rows = rows.filter((meeting) => detectPlatform(meeting.link) === filters.platform);
    }
    if (filters.status !== 'All') {
      rows = rows.filter((meeting) => meeting.state === filters.status);
    }
    rows.sort((a, b) => {
      const aTs = a.startTime ? new Date(a.startTime).getTime() : Number.NEGATIVE_INFINITY;
      const bTs = b.startTime ? new Date(b.startTime).getTime() : Number.NEGATIVE_INFINITY;
      return filters.sort === 'start-asc' ? aTs - bTs : bTs - aTs;
    });
    return rows;
  }, [meetings, filters.q, filters.platform, filters.status, filters.sort]);

  const meetingCards = useMemo<MeetingLite[]>(
    () =>
      filteredMeetings.map((meeting) => {
        const duration = computeDurationMinutes(meeting.startTime, meeting.endTime);
        return {
          id: meeting.id,
          title: meeting.title,
          start: meeting.startTime ?? '',
          end: meeting.endTime ?? '',
          link: meeting.link ?? '',
          platform: detectPlatform(meeting.link),
          status: meeting.state,
          durationMin: duration ?? undefined,
        };
      }),
    [filteredMeetings],
  );

  const meetingsCount = meetingCards.length;
  const MEETING_PAGE_SIZE = 12;
  const meetingTotalPages = Math.max(1, Math.ceil(meetingsCount / MEETING_PAGE_SIZE));
  const pagedMeetingCards = useMemo(
    () => meetingCards.slice(meetingPage * MEETING_PAGE_SIZE, (meetingPage + 1) * MEETING_PAGE_SIZE),
    [meetingCards, meetingPage],
  );
  useEffect(() => {
    setMeetingPage(0);
  }, [meetingCards.length, filters.q, filters.platform, filters.status, filters.sort]);

  const meetingLookup = useMemo(() => {
    const map = new Map<string, MeetingModel>();
    meetings.forEach((meeting) => map.set(meeting.id, meeting));
    return map;
  }, [meetings]);
  const meetingOptions = useMemo(() => meetings.map((m) => ({ id: m.id, title: m.title })), [meetings]);
  const meetingStartMap = useMemo(() => {
    const map = new Map<string, number>();
    meetings.forEach((meeting) => {
      const ts = meeting.startTime ? new Date(meeting.startTime).getTime() : 0;
      map.set(meeting.id, ts);
    });
    return map;
  }, [meetings]);

  const isWithinDays = (ts: number, days: (typeof TIME_RANGE_OPTIONS)[number]) => {
    if (days === 'All') return true;
    if (!ts || Number.isNaN(ts)) return false;
    const cutoff = Date.now() - Number(days) * 24 * 60 * 60 * 1000;
    return ts >= cutoff;
  };

  useEffect(() => {
    // derive references from meetings highlights
    const rows: ReferenceRow[] = [];
    const query = referenceFilters.q.trim().toLowerCase();
    meetings.forEach((meeting) => {
      if (referenceFilters.meetingId !== 'All' && meeting.id !== referenceFilters.meetingId) return;
      const meetingTs = meetingStartMap.get(meeting.id) ?? 0;
      if (!isWithinDays(meetingTs, referenceFilters.days)) return;
      const meetingTitle = meeting.title;
      (meeting.highlights ?? [])
        .filter((h) => (h.highlightType || '').toLowerCase() === 'reference')
        .forEach((h, idx) => {
          const title = h.text || 'Reference';
          if (query && !title.toLowerCase().includes(query) && !meetingTitle.toLowerCase().includes(query)) {
            return;
          }
          rows.push({
            id: `ref-${h.id ?? `${meeting.id}-${idx}`}`,
            meetingId: meeting.id,
            meetingTitle,
            title,
            createdTs: h.startTime ?? h.createdAt ?? undefined,
          });
        });
    });
    rows.sort((a, b) => {
      const aTs = a.createdTs ? new Date(a.createdTs).getTime() : 0;
      const bTs = b.createdTs ? new Date(b.createdTs).getTime() : 0;
      if (aTs !== bTs) return bTs - aTs;
      const aMeetingTs = meetingStartMap.get(a.meetingId) ?? 0;
      const bMeetingTs = meetingStartMap.get(b.meetingId) ?? 0;
      return bMeetingTs - aMeetingTs;
    });
    setReferences(rows);
  }, [meetings, referenceFilters.q, referenceFilters.meetingId, referenceFilters.days, meetingStartMap]);

  const actionRows = useMemo<ActionRow[]>(() => {
    const query = actionFilters.q.trim().toLowerCase();
    return actions
      .filter((action) => {
        if (actionFilters.status !== 'All' && action.status !== actionFilters.status) return false;
        if (actionFilters.meetingId !== 'All' && action.meetingId !== actionFilters.meetingId) return false;
        const meetingTs = meetingStartMap.get(action.meetingId) ?? 0;
        if (!isWithinDays(meetingTs, actionFilters.days)) return false;
        const matchesQuery =
          !query ||
          action.description.toLowerCase().includes(query) ||
          action.owner.toLowerCase().includes(query);
        return matchesQuery;
      })
      .slice()
      .sort((a, b) => {
        const aMeetingTs = meetingStartMap.get(a.meetingId) ?? 0;
        const bMeetingTs = meetingStartMap.get(b.meetingId) ?? 0;
        if (aMeetingTs !== bMeetingTs) return bMeetingTs - aMeetingTs; // latest meeting first
        const aTs = a.dueTs ? new Date(a.dueTs).getTime() : Number.POSITIVE_INFINITY;
        const bTs = b.dueTs ? new Date(b.dueTs).getTime() : Number.POSITIVE_INFINITY;
        return aTs - bTs;
      })
      .map((action) => ({
        ...action,
        meetingTitle: meetingLookup.get(action.meetingId)?.title ?? 'Unknown meeting',
      }));
  }, [actions, actionFilters.q, actionFilters.status, actionFilters.meetingId, meetingLookup]);
  const ACTION_PAGE_SIZE = 10;
  const actionTotalPages = Math.max(1, Math.ceil(actionRows.length / ACTION_PAGE_SIZE));
  const pagedActionRows = useMemo(
    () => actionRows.slice(actionPage * ACTION_PAGE_SIZE, (actionPage + 1) * ACTION_PAGE_SIZE),
    [actionRows, actionPage],
  );
  useEffect(() => {
    setActionPage(0);
  }, [actionRows, activeTab]);

  const decisionRows = useMemo<DecisionRow[]>(() => {
    const query = decisionFilters.q.trim().toLowerCase();
    return decisions
      .filter(
        (decision) =>
          !query ||
          decision.summary.toLowerCase().includes(query) ||
          meetingLookup.get(decision.meetingId)?.title.toLowerCase().includes(query),
      )
      .filter((decision) => decisionFilters.meetingId === 'All' || decision.meetingId === decisionFilters.meetingId)
      .filter((decision) => {
        const meetingTs = meetingStartMap.get(decision.meetingId) ?? 0;
        const decisionTs = decision.createdTs ? new Date(decision.createdTs).getTime() : meetingTs;
        return isWithinDays(decisionTs, decisionFilters.days);
      })
      .slice()
      .sort((a, b) => {
        const aMeetingTs = meetingStartMap.get(a.meetingId) ?? 0;
        const bMeetingTs = meetingStartMap.get(b.meetingId) ?? 0;
        if (aMeetingTs !== bMeetingTs) return bMeetingTs - aMeetingTs; // latest meeting first
        return new Date(b.createdTs).getTime() - new Date(a.createdTs).getTime();
      })
      .map((decision) => ({
        ...decision,
        meetingTitle: meetingLookup.get(decision.meetingId)?.title ?? 'Unknown meeting',
      }));
  }, [decisions, decisionFilters.q, decisionFilters.meetingId, meetingLookup]);
  const DECISION_PAGE_SIZE = 10;
  const decisionTotalPages = Math.max(1, Math.ceil(decisionRows.length / DECISION_PAGE_SIZE));
  const pagedDecisionRows = useMemo(
    () => decisionRows.slice(decisionPage * DECISION_PAGE_SIZE, (decisionPage + 1) * DECISION_PAGE_SIZE),
    [decisionRows, decisionPage],
  );
  useEffect(() => {
    setDecisionPage(0);
  }, [decisionRows, activeTab]);

  const REFERENCE_PAGE_SIZE = 10;
  const referenceTotalPages = Math.max(1, Math.ceil(references.length / REFERENCE_PAGE_SIZE));
  const pagedReferences = useMemo(
    () =>
      references.slice(
        referencePage * REFERENCE_PAGE_SIZE,
        (referencePage + 1) * REFERENCE_PAGE_SIZE,
      ),
    [references, referencePage],
  );
  useEffect(() => {
    setReferencePage(0);
  }, [references, activeTab]);

  const handleCreated = (id: string) => {
    pushToast({ id: `meeting-created-${id}`, text: 'Meeting created.' });
    loadMeetings();
  };

  const handleDeleteMeeting = async (id: string) => {
    const confirmed = window.confirm('Delete this meeting? This cannot be undone.');
    if (!confirmed) return;
    try {
      setDeletingId(id);
      await deleteMeeting(id);
      pushToast({ id: `meeting-deleted-${id}`, text: 'Meeting deleted.' });
      await loadMeetings();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete meeting.';
      pushToast({ id: 'meeting-delete-error', text: message, level: 'error' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page-stack">
      {activeTab === 'meetings' && (
        <>
          <SectionCard
            title="Meetings"
            extra={
              <div className="mm-tab-controls">
                <button
                  type="button"
                  className="mm-text-button"
                  onClick={loadMeetings}
                  disabled={meetingsLoading}
                >
                  Refresh
                </button>
                <button type="button" className="mm-primary-button" onClick={() => setOpenCreate(true)}>
                  New Meeting
                </button>
              </div>
            }
          >
            <MeetingsFilter value={meetingFilterValue} onChange={handleMeetingFilterChange} />
          </SectionCard>

          <div className="mm-tab-meta">
            {meetingsLoading
              ? 'Loading meetings...'
              : `${meetingsCount} meeting${meetingsCount === 1 ? '' : 's'} found`}
            {filters.q && <span className="mm-tab-pill">Search: "{filters.q}"</span>}
            {filters.platform !== 'All' && <span className="mm-tab-pill">Platform: {filters.platform}</span>}
            {filters.status !== 'All' && <span className="mm-tab-pill">Status: {filters.status}</span>}
          </div>

          {meetingsLoading && <div className="dashboard-placeholder">Loading meetings...</div>}
          {!meetingsLoading && meetingsError && (
            <div className="dashboard-error">
              <div>{meetingsError}</div>
              <button type="button" className="mm-text-button" onClick={loadMeetings}>
                Retry
              </button>
            </div>
          )}

          {!meetingsLoading && !meetingsError && meetingsCount === 0 && (
            <div className="dashboard-empty">No meetings match your filters.</div>
          )}

          {!meetingsLoading && !meetingsError && meetingsCount > 0 && (
            <div className="mm-meetings-grid">
              {pagedMeetingCards.map((meeting) => (
                <MeetingCard
                  key={meeting.id}
                  meeting={meeting}
                  onDelete={handleDeleteMeeting}
                  deleting={deletingId === meeting.id}
                />
              ))}
            </div>
          )}

          {!meetingsLoading && !meetingsError && meetingsCount > MEETING_PAGE_SIZE && (
            <div className="mm-pagination">
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setMeetingPage((p) => Math.max(0, p - 1))}
                disabled={meetingPage === 0}
              >
                Previous
              </button>
              <span className="mm-pagination__label">
                Page {meetingPage + 1} / {meetingTotalPages}
              </span>
              <button
                type="button"
                className="mm-text-button"
                onClick={() => setMeetingPage((p) => Math.min(meetingTotalPages - 1, p + 1))}
                disabled={meetingPage >= meetingTotalPages - 1}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {activeTab === 'actions' && (
        <div className={`mm-layout-with-filters${filtersOpen ? '' : ' mm-layout-with-filters--solo'}`}>
          <div className="mm-layout-with-filters__main">
            <SectionCard
              title={`Action Items (${actionRows.length})`}
              extra={
                <div className="mm-tab-controls">
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setFiltersOpen((v) => !v)}
                  >
                    {filtersOpen ? 'Hide filters' : 'Show filters'}
                  </button>
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={loadMeetings}
                    disabled={meetingsLoading}
                  >
                    Refresh
                  </button>
                </div>
              }
            >
              {actionsLoading && <div className="dashboard-placeholder">Loading action items...</div>}
              {!actionsLoading && actionsError && (
                <div className="dashboard-error">
                  <div>{actionsError}</div>
                  <button type="button" className="mm-text-button" onClick={loadMeetings}>
                    Retry
                  </button>
                </div>
              )}

              {!actionsLoading && !actionsError && actionRows.length === 0 && (
                <div className="dashboard-empty">No action items match your filters.</div>
              )}

              {!actionsLoading && !actionsError && actionRows.length > 0 && (
                <>
                  <ul className="mm-entity-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {pagedActionRows.map((action) => {
                  return (
                  <li 
                    key={action.id} 
                    className="mm-entity-item"
                    style={{
                      padding: '16px',
                      border: '1px solid #e0e0e0',
                      borderRadius: '8px',
                      backgroundColor: '#fff',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      transition: 'box-shadow 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)'}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '5px', gap: '12px' }}>
                      <div className="mm-entity-title" style={{ fontSize: '1rem', fontWeight: '600', lineHeight: '1.5', flex: 1 }}>
                        {action.description}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <label style={{ fontSize: '0.875rem', fontWeight: '500', color: '#495057' }}>Update:</label>
                        <select
                          value={action.status}
                          onChange={(event) => handleActionStatusChange(action.id, event.target.value as ActionStatus)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid #dee2e6',
                            fontSize: '0.875rem',
                            cursor: 'pointer',
                            backgroundColor: '#ffffff',
                            color: '#495057',
                            fontWeight: '500',
                            transition: 'all 0.2s',
                            outline: 'none'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = '#0066cc';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 102, 204, 0.1)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = '#dee2e6';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                          onFocus={(e) => {
                            e.currentTarget.style.borderColor = '#0066cc';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 102, 204, 0.1)';
                          }}
                          onBlur={(e) => {
                            e.currentTarget.style.borderColor = '#dee2e6';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '9px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', color: '#666' }}>
                        <strong>Meeting:</strong> 
                        <Link 
                          to={`/meetings/${action.meetingId}`}
                          style={{ color: '#0066cc', textDecoration: 'none' }}
                          onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                          onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                        >
                          {action.meetingTitle}
                        </Link>
                      </div>
                    </div>
                    
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap', 
                      gap: '12px', 
                      fontSize: '0.875rem',
                      color: '#666'
                    }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                        {action.dueTs && (
                          <span style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '4px'
                          }}>
                            <strong>Due:</strong> {formatDate(action.dueTs)}
                          </span>
                        )}
                        {action.owner.toLowerCase() !== 'unassigned' && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '1rem' }}>👤</span>
                            <strong>Owner:</strong> {action.owner}
                          </span>
                        )}
                        {action.priority && (
                          <span style={{ 
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: '500',
                            backgroundColor: '#e9ecef',
                            color: '#495057'
                          }}>
                            Priority {action.priority}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAction(action.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: 'none',
                          fontSize: '0.875rem',
                          fontWeight: '500',
                          cursor: 'pointer',
                          backgroundColor: '#dc3545',
                          color: '#ffffff',
                          transition: 'all 0.2s',
                          boxShadow: '0 2px 4px rgba(220, 53, 69, 0.2)'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#c82333';
                          e.currentTarget.style.boxShadow = '0 4px 8px rgba(220, 53, 69, 0.3)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = '#dc3545';
                          e.currentTarget.style.boxShadow = '0 2px 4px rgba(220, 53, 69, 0.2)';
                        }}
                      >
                        Delete
                      </button>
                    </div>
                      </li>
                    );
                  })}
                  </ul>
                  {actionRows.length > ACTION_PAGE_SIZE && (
                    <div className="mm-pagination">
                      <button
                        type="button"
                        className="mm-text-button"
                        onClick={() => setActionPage((p) => Math.max(0, p - 1))}
                        disabled={actionPage === 0}
                      >
                        Previous
                      </button>
                      <span className="mm-pagination__label">
                        Page {actionPage + 1} / {actionTotalPages}
                      </span>
                      <button
                        type="button"
                        className="mm-text-button"
                        onClick={() => setActionPage((p) => Math.min(actionTotalPages - 1, p + 1))}
                        disabled={actionPage >= actionTotalPages - 1}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </SectionCard>
          </div>

          {filtersOpen && (
          <aside className="mm-layout-with-filters__aside">
            <SectionCard title="Filters">
              <div className="mm-tab-filters mm-tab-filters--stacked">
                <label className="mm-tab-filters__field">
                  <span>Search</span>
                  <input
                    value={actionFilters.q}
                    onChange={(event) => setActionFilters((f) => ({ ...f, q: event.target.value }))}
                    placeholder="Description or owner"
                  />
                </label>
                <label className="mm-tab-filters__field">
                  <span>Status</span>
                  <select
                    value={actionFilters.status}
                    onChange={(event) => setActionFilters((f) => ({ ...f, status: event.target.value as any }))}
                  >
                    <option value="All">All</option>
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </label>
                <label className="mm-tab-filters__field">
                  <span>Meeting</span>
                  <select
                    value={actionFilters.meetingId}
                    onChange={(event) => setActionFilters((f) => ({ ...f, meetingId: event.target.value as any }))}
                  >
                    <option value="All">All meetings</option>
                    {meetingOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mm-tab-filters__field">
                  <span>Time range</span>
                  <select
                    value={actionFilters.days}
                    onChange={(event) => setActionFilters((f) => ({ ...f, days: event.target.value as any }))}
                  >
                    {TIME_RANGE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'All' ? 'All time' : `Last ${opt} days`}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mm-tab-filters__actions">
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setActionFilters({ q: '', status: 'All', meetingId: 'All', days: 'All' })}
                  >
                    Reset
                  </button>
                </div>
              </div>
            </SectionCard>
          </aside>
          )}
        </div>
      )}

      {activeTab === 'decisions' && (
        <div className={`mm-layout-with-filters${filtersOpen ? '' : ' mm-layout-with-filters--solo'}`}>
          <div className="mm-layout-with-filters__main">
            <SectionCard
              title={`Decisions (${decisionRows.length})`}
              extra={
                <div className="mm-tab-controls">
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setFiltersOpen((v) => !v)}
                  >
                    {filtersOpen ? 'Hide filters' : 'Show filters'}
                  </button>
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={loadMeetings}
                    disabled={meetingsLoading}
                  >
                    Refresh
                  </button>
                </div>
              }
            >
              {decisionsLoading && <div className="dashboard-placeholder">Loading decisions...</div>}
              {!decisionsLoading && decisionsError && (
                <div className="dashboard-error">
                  <div>{decisionsError}</div>
                  <button type="button" className="mm-text-button" onClick={loadMeetings}>
                    Retry
                  </button>
                </div>
              )}

              {!decisionsLoading && !decisionsError && decisionRows.length === 0 && (
                <div className="dashboard-empty">No decisions match your filters.</div>
              )}

              {!decisionsLoading && !decisionsError && decisionRows.length > 0 && (
                <>
                  <ul className="mm-entity-list">
                    {pagedDecisionRows.map((decision) => (
                      <li key={decision.id} className="mm-entity-item">
                        <div className="mm-entity-title">{decision.summary}</div>
                        <div className="mm-entity-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>
                            Meeting: <Link to={`/meetings/${decision.meetingId}`} style={{ color: '#0066cc', textDecoration: 'none' }}>{decision.meetingTitle}</Link>
                          </span>
                          <button
                            onClick={() => handleDeleteDecision(decision.id)}
                            className="mm-text-button"
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.875rem',
                              fontWeight: '500',
                              color: '#ffffff',
                              backgroundColor: '#dc3545',
                              border: 'none',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(220, 53, 69, 0.2)',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = '#c82333';
                              e.currentTarget.style.boxShadow = '0 4px 8px rgba(220, 53, 69, 0.3)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = '#dc3545';
                              e.currentTarget.style.boxShadow = '0 2px 4px rgba(220, 53, 69, 0.2)';
                            }}
                          >
                            Delete
                          </button>
                        </div>
                        {decision.sourceSegmentIds?.length ? (
                          <div className="mm-entity-tags">
                            {decision.sourceSegmentIds.map((segment) => (
                              <span key={segment} className="mm-badge mm-badge--muted">
                                #{segment}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {decisionRows.length > DECISION_PAGE_SIZE && (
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
                </>
              )}
            </SectionCard>
          </div>

          {filtersOpen && (
            <aside className="mm-layout-with-filters__aside">
              <SectionCard title="Filters">
                <div className="mm-tab-filters mm-tab-filters--stacked">
                  <label className="mm-tab-filters__field">
                    <span>Search</span>
                    <input
                      value={decisionFilters.q}
                      onChange={(event) => setDecisionFilters((f) => ({ ...f, q: event.target.value }))}
                      placeholder="Decision or meeting title"
                    />
                  </label>
                  <label className="mm-tab-filters__field">
                    <span>Meeting</span>
                    <select
                      value={decisionFilters.meetingId}
                      onChange={(event) => setDecisionFilters((f) => ({ ...f, meetingId: event.target.value as any }))}
                    >
                      <option value="All">All meetings</option>
                      {meetingOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mm-tab-filters__field">
                    <span>Time range</span>
                    <select
                      value={decisionFilters.days}
                      onChange={(event) => setDecisionFilters((f) => ({ ...f, days: event.target.value as any }))}
                    >
                      {TIME_RANGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt === 'All' ? 'All time' : `Last ${opt} days`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mm-tab-filters__actions">
                    <button
                      type="button"
                      className="mm-text-button"
                      onClick={() => setDecisionFilters({ q: '', meetingId: 'All', days: 'All' })}
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </SectionCard>
            </aside>
          )}
        </div>
      )}

      {activeTab === 'references' && (
        <div className={`mm-layout-with-filters${filtersOpen ? '' : ' mm-layout-with-filters--solo'}`}>
          <div className="mm-layout-with-filters__main">
            <SectionCard
              title={`References (${references.length})`}
              extra={
                <div className="mm-tab-controls">
                  <button
                    type="button"
                    className="mm-text-button"
                    onClick={() => setFiltersOpen((v) => !v)}
                  >
                    {filtersOpen ? 'Hide filters' : 'Show filters'}
                  </button>
                  <button type="button" className="mm-text-button" onClick={loadMeetings} disabled={meetingsLoading}>
                    Refresh
                  </button>
                </div>
              }
            >
              {meetingsLoading && <div className="dashboard-placeholder">Loading references...</div>}
              {!meetingsLoading && references.length === 0 && (
                <div className="dashboard-empty">No references match your filters.</div>
              )}

              {!meetingsLoading && references.length > 0 && (
                <>
                  <ul className="mm-entity-list">
                    {pagedReferences.map((ref) => (
                      <li key={ref.id} className="mm-entity-item">
                        <div className="mm-entity-title">{ref.title}</div>
                        <div className="mm-entity-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>
                            Meeting: <Link to={`/meetings/${ref.meetingId}`} style={{ color: '#0066cc', textDecoration: 'none' }}>{ref.meetingTitle ?? ref.meetingId}</Link>
                          </span>
                          <button
                            onClick={() => handleDeleteReference(ref.id)}
                            className="mm-text-button"
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.875rem',
                              fontWeight: '500',
                              color: '#ffffff',
                              backgroundColor: '#dc3545',
                              border: 'none',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(220, 53, 69, 0.2)',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = '#c82333';
                              e.currentTarget.style.boxShadow = '0 4px 8px rgba(220, 53, 69, 0.3)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = '#dc3545';
                              e.currentTarget.style.boxShadow = '0 2px 4px rgba(220, 53, 69, 0.2)';
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {references.length > REFERENCE_PAGE_SIZE && (
                    <div className="mm-pagination">
                      <button
                        type="button"
                        className="mm-text-button"
                        onClick={() => setReferencePage((p) => Math.max(0, p - 1))}
                        disabled={referencePage === 0}
                      >
                        Previous
                      </button>
                      <span className="mm-pagination__label">
                        Page {referencePage + 1} / {referenceTotalPages}
                      </span>
                      <button
                        type="button"
                        className="mm-text-button"
                        onClick={() => setReferencePage((p) => Math.min(referenceTotalPages - 1, p + 1))}
                        disabled={referencePage >= referenceTotalPages - 1}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </SectionCard>
          </div>

          {filtersOpen && (
            <aside className="mm-layout-with-filters__aside">
              <SectionCard title="Filters">
                <div className="mm-tab-filters mm-tab-filters--stacked">
                  <label className="mm-tab-filters__field">
                    <span>Search</span>
                    <input
                      value={referenceFilters.q}
                      onChange={(event) => setReferenceFilters((f) => ({ ...f, q: event.target.value }))}
                      placeholder="Reference or meeting title"
                    />
                  </label>
                  <label className="mm-tab-filters__field">
                    <span>Meeting</span>
                    <select
                      value={referenceFilters.meetingId}
                      onChange={(event) => setReferenceFilters((f) => ({ ...f, meetingId: event.target.value as any }))}
                    >
                      <option value="All">All meetings</option>
                      {meetingOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mm-tab-filters__field">
                    <span>Time range</span>
                    <select
                      value={referenceFilters.days}
                      onChange={(event) => setReferenceFilters((f) => ({ ...f, days: event.target.value as any }))}
                    >
                      {TIME_RANGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt === 'All' ? 'All time' : `Last ${opt} days`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mm-tab-filters__actions">
                    <button
                      type="button"
                      className="mm-text-button"
                      onClick={() => setReferenceFilters({ q: '', meetingId: 'All', days: 'All' })}
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </SectionCard>
            </aside>
          )}
        </div>
      )}

      <NewMeetingModal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}





