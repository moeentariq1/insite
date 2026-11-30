'use client';
// A themed dropdown with full keyboard support. Replaces the native <select>.
// The list opens in the browser's top layer (Popover API), so no panel, sticky bar or the
// phone tab bar can cover it, and it opens upward when there is more room above.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';

export interface ListboxOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface ListboxProps<T extends string> {
  label: string;
  options: readonly ListboxOption<T>[];
  value: T;
  onChange(value: T): void;
  /** Visually hide the label (it is still read by screen readers). */
  hideLabel?: boolean;
}

const GAP_PX = 6;
const EDGE_PX = 8;
const MAX_LIST_PX = 260;

/** Height covered at the bottom of the screen by a fixed bar marked data-bottom-bar (the phone tabs). */
function bottomBarPx(): number {
  const bar = document.querySelector('[data-bottom-bar]');
  if (!bar) return 0;
  const r = bar.getBoundingClientRect();
  return r.top > window.innerHeight / 2 ? Math.max(0, window.innerHeight - r.top) : 0;
}

function placeList(btn: HTMLElement, list: HTMLElement): void {
  const b = btn.getBoundingClientRect();
  const vh = window.innerHeight;
  const below = vh - bottomBarPx() - b.bottom - GAP_PX - EDGE_PX;
  const above = b.top - GAP_PX - EDGE_PX;
  const wanted = Math.min(MAX_LIST_PX, list.scrollHeight);
  const up = below < wanted && above > below;
  list.style.left = `${b.left}px`;
  list.style.width = `${b.width}px`;
  list.style.maxHeight = `${Math.max(120, Math.min(MAX_LIST_PX, up ? above : below))}px`;
  list.style.top = up ? 'auto' : `${b.bottom + GAP_PX}px`;
  list.style.bottom = up ? `${vh - b.top + GAP_PX}px` : 'auto';
  list.dataset.up = up ? 'true' : 'false';
}

export function Listbox<T extends string>({ label, options, value, onChange, hideLabel = false }: ListboxProps<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const selectedIdx = Math.max(0, options.findIndex(o => o.value === value));
  const [active, setActive] = useState(selectedIdx);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Into the top layer and placed before paint, then kept beside the button while the page scrolls.
  useLayoutEffect(() => {
    const el = list.current, btn = button.current;
    if (!open || !el || !btn) return;
    if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) el.showPopover();
    const place = () => placeList(btn, el);
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const close = (e: PointerEvent) => { if (!(e.target instanceof Node) || !root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const choose = (i: number) => {
    setOpen(false);
    button.current?.focus();
    const opt = options[i];
    if (opt && opt.value !== value) onChange(opt.value);
  };

  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive(a => Math.min(options.length - 1, a + 1)),
      ArrowUp: () => setActive(a => Math.max(0, a - 1)),
      Home: () => setActive(0),
      End: () => setActive(options.length - 1),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => { setOpen(false); button.current?.focus(); },
      Tab: () => setOpen(false),
    };
    const action = keys[e.key];
    if (!action) return;
    if (e.key !== 'Tab') e.preventDefault();
    action();
  };

  return (
    <div className="lb" ref={root} data-open={open || undefined}>
      <span id={`${id}-l`} className={hideLabel ? 'sr' : 'field-label'}>{label}</span>
      <button
        ref={button} type="button" className="lb-btn" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby={`${id}-l ${id}-v`}
        onClick={() => { setActive(selectedIdx); setOpen(o => !o); }}
      >
        <span id={`${id}-v`}>{options[selectedIdx]?.label}</span>
        <Icon name="down" size={18} />
      </button>
      {open && (
        <ul
          ref={list} className="lb-list" role="listbox" tabIndex={-1} aria-labelledby={`${id}-l`} popover="manual"
          aria-activedescendant={`${id}-o${active}`} onKeyDown={onKey}
        >
          {options.map((o, i) => (
            <li
              key={o.value} id={`${id}-o${i}`} role="option" aria-selected={o.value === value}
              data-active={i === active || undefined} onClick={() => choose(i)} onPointerEnter={() => setActive(i)}
            >
              <span>{o.label}</span>
              {o.hint && <small className="muted">{o.hint}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
