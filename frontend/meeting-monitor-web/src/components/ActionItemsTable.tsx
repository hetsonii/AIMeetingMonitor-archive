import type { ActionItem } from "../features/meeting/types";

type Props = {
  items: ActionItem[];
};

export default function ActionItemsTable({ items }: Props) {
  return (
    <article className="card action-items-card">
      <div className="action-items-card__header">
        <h3>Action Items</h3>
        <span className="action-items-card__count">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted">No action items found.</p>
      ) : (
        <ul className="action-items-card__list">
          {items.map((it) => (
            <li key={it.id} className="action-items-card__item">
              <div className="action-items-card__title">{it.description}</div>
              <div className="action-items-card__details">
                <div className="action-items-card__row">
                  {it.owner && it.owner.toLowerCase() !== "unassigned" && (
                    <span><strong>Owner:</strong> {it.owner}</span>
                  )}
                  {it.dueTs && (
                    <span><strong>Due:</strong> {new Date(it.dueTs).toLocaleString()}</span>
                  )}
                </div>
                <div className="action-items-card__row">
                  {it.priority && (
                    <span><strong>Priority:</strong> {it.priority}</span>
                  )}
                  <span><strong>Status:</strong> <span className={`mm-badge mm-badge--status-${it.status}`}>{it.status}</span></span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
