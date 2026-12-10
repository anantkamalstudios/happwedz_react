// Building blocks of the set-up steps (HygieneTrack kitchen/proto-ui.tsx), in HappyWedz's look.
import React, { useEffect } from "react";
import { TOTAL } from "./setupUtil";

export function Heading({ id, step, title, intro }) {
  return (
    <div>
      <p className="hy-setup-kicker">
        Step {step} Of {TOTAL}
      </p>
      <h2 id={id} className="hy-setup-title">
        {title}
      </h2>
      <p className="hy-setup-sub">{intro}</p>
    </div>
  );
}

/** Back / Continue under every step. */
export function Foot({ onBack, onNext, nextLabel = "Continue", finish, busy, disabled, extra }) {
  return (
    <div className="hy-setup-foot">
      {onBack ? (
        <button type="button" className="hy-btn" onClick={onBack}>
          ← Back
        </button>
      ) : (
        <span />
      )}
      <div className="hy-setup-foot-right">
        {extra}
        <button
          type="button"
          className={`hy-btn hy-btn-primary ${finish ? "hy-setup-finish" : ""}`}
          onClick={onNext}
          disabled={busy || disabled}
        >
          {busy ? "Saving…" : `${nextLabel} ${finish ? "✓" : "→"}`}
        </button>
      </div>
    </div>
  );
}

export function Stepper({ value, min = 0, max = 30, label, onChange, busy, small }) {
  return (
    <div className={`hy-setup-stepper ${small ? "is-sm" : ""}`}>
      <button
        type="button"
        disabled={busy || value <= min}
        aria-label={`Fewer ${label}`}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button
        type="button"
        disabled={busy || value >= max}
        aria-label={`More ${label}`}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

export function Pill({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} className={`hy-setup-pill ${on ? "is-on" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Toast({ message, onDone }) {
  useEffect(() => {
    if (!message) return undefined;
    const id = setTimeout(onDone, 3000);
    return () => clearTimeout(id);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className="hy-setup-toast" role="status">
      {message}
    </div>
  );
}

export function Alert({ children }) {
  if (!children) return null;
  return (
    <div className="hy-alert" role="alert">
      {children}
    </div>
  );
}
