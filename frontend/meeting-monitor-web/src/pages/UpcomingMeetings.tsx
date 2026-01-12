import MeetingCard from '../components/MeetingCard';
import type { MeetingLite } from '../components/MeetingCard';

export default function UpcomingMeetings({ items }: { items: MeetingLite[] }) {
  if (!items?.length) {
    return (
      <div className="card">
        <div className="card-body">
          <div>No upcoming meetings</div>
          <div className="mt-2"><a href="/meetings">Go to Meetings</a></div>
        </div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3">
      {items.map(m => <MeetingCard key={m.id} meeting={m} />)}
    </div>
  );
}
