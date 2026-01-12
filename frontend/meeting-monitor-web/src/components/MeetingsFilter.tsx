import { useId } from 'react';

export type FilterState = {
  q: string;
  platform: 'All' | 'Zoom' | 'Teams' | 'Google Meet' | 'Slack' | 'Discord' | 'LiveKit' | 'Other';
  status: 'All' | 'scheduled' | 'in_progress' | 'completed' | 'completed_error' | 'analyzed';
  sort: 'start-asc' | 'start-desc';
};

type Props = {
  value: FilterState;
  onChange: (next: FilterState) => void;
};

export default function MeetingsFilter({ value, onChange }: Props) {
  const idQ = useId();
  const idP = useId();
  const idS = useId();
  const idO = useId();

  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });

  return (
    <div className="mm-meetings-filter">
      <label htmlFor={idQ} className="mm-meetings-filter__field">
        <span>Search</span>
        <input
          id={idQ}
          value={value.q}
          onChange={(event) => set({ q: event.target.value })}
          placeholder="Title or agenda"
        />
      </label>

      <label htmlFor={idP} className="mm-meetings-filter__field">
        <span>Platform</span>
        <select
          id={idP}
          value={value.platform}
          onChange={(event) => set({ platform: event.target.value as FilterState['platform'] })}
        >
          {['All', 'Zoom', 'Teams', 'Google Meet', 'Slack', 'Discord', 'LiveKit', 'Other'].map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>

      <label htmlFor={idS} className="mm-meetings-filter__field">
        <span>Status</span>
        <select
          id={idS}
          value={value.status}
          onChange={(event) => set({ status: event.target.value as FilterState['status'] })}
        >
          {['All', 'scheduled', 'in_progress', 'completed', 'completed_error', 'analyzed'].map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>

      <label htmlFor={idO} className="mm-meetings-filter__field">
        <span>Sort</span>
        <select
          id={idO}
          value={value.sort}
          onChange={(event) => set({ sort: event.target.value as FilterState['sort'] })}
        >
          <option value="start-asc">Start time oldest first</option>
          <option value="start-desc">Start time newest first</option>
        </select>
      </label>
    </div>
  );
}
