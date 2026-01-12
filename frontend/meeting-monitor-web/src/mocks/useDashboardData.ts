import { useEffect, useState } from 'react';
import type { MeetingLite } from '../components/MeetingCard';
import { MOCK_MEETINGS } from './meetings';
import { detectPlatform } from '../services/meetings.client';

export type DashboardData = {
  kpis: {
    totalMeetings: number;
    openActionItems: number;
    overdueActionItems: number;
    decisionsThisWeek: number;
  };
  upcomingMeetings: MeetingLite[];
  myActionItems: { id: string; title: string; due?: string; status: string; meetingId: string }[];
  recentSummaries: { meetingId: string; title: string; summaryShort: string }[];
  recentDecisions: { meetingId: string; text: string; createdAt: string; segmentId?: string }[];
};

const mockUpcoming: MeetingLite[] = MOCK_MEETINGS.slice(0, 3).map((meeting) => ({
  id: meeting.id,
  title: meeting.title,
  start: meeting.startTime ?? new Date().toISOString(),
  platform: detectPlatform(meeting.link),
}));

const MOCK: DashboardData = {
  kpis: { totalMeetings: MOCK_MEETINGS.length, openActionItems: 18, overdueActionItems: 3, decisionsThisWeek: 6 },
  upcomingMeetings: mockUpcoming,
  myActionItems: [
    {
      id: 'a1',
      title: 'Send API by Friday',
      due: new Date(Date.now() + 86400e3).toISOString(),
      status: 'open',
      meetingId: mockUpcoming[1]?.id ?? MOCK_MEETINGS[0].id,
    },
    {
      id: 'a2',
      title: 'Draft minutes',
      due: new Date(Date.now() + 2 * 86400e3).toISOString(),
      status: 'in_progress',
      meetingId: mockUpcoming[0]?.id ?? MOCK_MEETINGS[0].id,
    },
  ],
  recentSummaries: mockUpcoming.map((meeting) => ({
    meetingId: meeting.id,
    title: meeting.title,
    summaryShort: 'Agreed to use dummy data for now...',
  })),
  recentDecisions: mockUpcoming.map((meeting, index) => ({
    meetingId: meeting.id,
    text: `Decision mock ${index + 1}`,
    createdAt: new Date().toISOString(),
  })),
};

export function useDashboardData(range?: {from?: string; to?: string}) {
  const [data, setData] = useState<DashboardData|undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string|undefined>();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true); setError(undefined);
      try {
        const q = new URLSearchParams();
        if (range?.from) q.set('from', range.from);
        if (range?.to) q.set('to', range.to);
        const res = await fetch(`/api/dashboard?${q.toString()}`);
        if (!res.ok) throw new Error('fetch failed');
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
       
        if (!cancelled) setData(MOCK);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [range?.from, range?.to]);

  return { data, loading, error };
}
