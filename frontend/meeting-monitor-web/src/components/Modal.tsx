import type { PropsWithChildren } from "react";

type Props = {
  open: boolean;
  title?: string;
  onClose: () => void;
};

/**
 * Tiny modal dialog
 */
export default function Modal({ open, title, onClose, children }: PropsWithChildren<Props>) {
  if (!open) return null;
  return (
    <div
      className="mm-modal-backdrop"
      aria-hidden
    >
      <div
        className="mm-modal"
        role="dialog"
        aria-modal="true"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          {title && <h3 style={{ margin: 0 }}>{title}</h3>}
          <button 
            onClick={onClose}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #dee2e6',
              backgroundColor: '#ffffff',
              color: '#495057',
              fontSize: '0.875rem',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'all 0.2s',
              marginLeft: 'auto'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f8f9fa';
              e.currentTarget.style.borderColor = '#adb5bd';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#ffffff';
              e.currentTarget.style.borderColor = '#dee2e6';
            }}
          >
            ✕ Close
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
