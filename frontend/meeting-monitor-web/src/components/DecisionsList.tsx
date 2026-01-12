import type { Decision } from "../features/meeting/types";

type Props = { items: Decision[] };

export default function DecisionsList({ items }: Props) {
  return (
    <article className="card decisions-card">
      <div className="decisions-card__header">
        <h3>Decisions</h3>
        <span className="decisions-card__count">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted">No decisions recorded.</p>
      ) : (
        <ul className="decisions-card__list">
          {items.map((d) => (
            <li key={d.id} className="decisions-card__item">
              <div className="decisions-card__title">{d.summary}</div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
