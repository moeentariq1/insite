'use client';
// Segmented control and switch: themed replacements for radio groups and checkboxes.
import { useId, useLayoutEffect, useRef, useState } from 'react';

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange(value: T): void;
}

export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number; top: number; height: number } | null>(null);

  // Measured again on resize too: the control may first render inside a closed sheet (zero size).
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const el = root.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      // Top and height too: in a narrow sheet the options wrap onto a second line.
      if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth, top: el.offsetTop, height: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [value]);

  return (
    <div className="seg" role="group" aria-label={label} ref={ref}>
      {thumb && <span className="seg-thumb" aria-hidden="true" style={{ left: thumb.left, width: thumb.width, top: thumb.top, height: thumb.height }} />}
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

interface SwitchProps {
  title: string;
  hint?: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

export function Switch({ title, hint, checked, onChange }: SwitchProps) {
  const id = useId();
  // The whole row is the control, so the title is as easy to tap as the toggle.
  return (
    <button
      type="button" role="switch" className="switch-row" aria-checked={checked}
      aria-labelledby={`${id}-l`} aria-describedby={hint ? `${id}-h` : undefined}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-text">
        <span id={`${id}-l`}>{title}</span>
        {hint && <small id={`${id}-h`}>{hint}</small>}
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
