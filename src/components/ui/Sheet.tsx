'use client';
// Modal sheet on the native <dialog> (focus trap and Escape for free), styled as a bottom
// sheet on phones and a centred panel on desktop. Also the themed confirm dialog.
import { useEffect, useRef, type ReactNode } from 'react';

interface SheetProps {
  open: boolean;
  onClose(): void;
  labelledBy: string;
  children: ReactNode;
  className?: string;
}

export function Sheet({ open, onClose, labelledBy, children, className = '' }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref} className={`sheet ${className}`} aria-labelledby={labelledBy}
      onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-inner">
        <div className="sheet-grab" aria-hidden="true" />
        {children}
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

export function ConfirmDialog({ open, title, body, confirmLabel, danger = true, busy = false, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Sheet open={open} onClose={onCancel} labelledBy="confirm-title" className="confirm">
      <h2 id="confirm-title">{title}</h2>
      <div className="confirm-body">{body}</div>
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
