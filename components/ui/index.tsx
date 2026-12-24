"use client";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

export function Button({ tone = "", busy, className = "", ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { tone?: string; busy?: boolean }) {
  return <button type="button" {...props} className={`btn ${tone} ${className}`} aria-busy={busy || undefined}
    onClick={busy ? (e) => e.preventDefault() : props.onClick} />;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; invalid?: boolean };

export function Field({ label, hint, invalid, className = "", ...props }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input {...props} id={id} className={`input ${className}`} aria-invalid={invalid || undefined}
        aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export function WishlistField({ value, onValue, label = "Your wishlist" }:
  { value: string; onValue: (text: string) => void; label?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="input" rows={3} maxLength={500} value={value} placeholder="One idea per line"
        aria-describedby={`${id}-hint`} onChange={(e) => onValue(e.target.value)} />
      <p className="hint" id={`${id}-hint`}>Only the person giving to you will see this.</p>
    </div>
  );
}

export function Stepper({ value, min, max = 50, onValue, label }:
  { value: number; min: number; max?: number; onValue: (n: number) => void; label: string }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="One fewer" disabled={value <= min} onClick={() => onValue(value - 1)}>−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onValue(value + 1)}>+</button>
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="stack">
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export const ErrorText = ({ children }: { children?: ReactNode }) =>
  children ? <p className="error" role="alert">{children}</p> : null;
