type Props = {
  label: string;
  value: number | string;
  danger?: boolean;
  onClick?: () => void;
};

export function KpiCard({ label, value, danger, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mm-kpi-card ${danger ? 'mm-kpi-card--danger' : ''}`}
    >
      <div className="mm-kpi-card__value">{value}</div>
      <div className="mm-kpi-card__label">{label}</div>
    </button>
  );
}
