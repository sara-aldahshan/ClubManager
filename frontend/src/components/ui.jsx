import { useEffect, useRef } from 'react';
import { fieldError } from '../api';

/** Labelled form field with its validation message (NFR-07, NFR-09). */
export function Field({ label, name, error, children, hint, required }) {
  const message = fieldError(error, name);
  return (
    <div className={`field${message ? ' has-error' : ''}`}>
      <label htmlFor={name}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && !message && <small className="muted">{hint}</small>}
      {message && (
        <small className="error-text" id={`${name}-error`} role="alert">
          {message}
        </small>
      )}
    </div>
  );
}

export function Notice({ kind = 'info', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onClose && (
        <button type="button" className="link" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}

/** FR-44: confirmation before deleting, deactivating or archiving. */
export function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', danger, onConfirm, onCancel, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2>
        <div>{children}</div>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onCancel} ref={ref}>
            Cancel
          </button>
          <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ value }) {
  const cls = String(value || '').toLowerCase();
  return <span className={`badge ${cls}`}>{value}</span>;
}

export function teamLabel(team) {
  if (!team) return '—';
  return team.category ? `${team.name} (${team.category})` : team.name;
}

export function formatDate(value) {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatTime(value) {
  return value ? String(value).slice(0, 5) : '';
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Today's date in the user's time zone, as YYYY-MM-DD. */
export function todayISO() {
  return new Date().toLocaleDateString('en-CA');
}
