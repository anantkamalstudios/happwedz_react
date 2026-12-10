// Small shared pieces of the SOP / Schedule / People screens, in the HappyWedz look (hygiene.css + sops.css).
import React, { useEffect, useId } from "react";
import {
  canFail,
  errText,
  EVIDENCE_LABELS,
  EXPECTED_LABELS,
  ITEM_TYPE_LABELS,
  rangeText,
  SOP_STATUS_LABELS,
  WHATSAPP_STATUS_LABELS,
  WHATSAPP_TONES,
  initialsOf,
} from "./sopShared";
import "./sops.css";

export function Badge({ tone = "", children, className = "" }) {
  return <span className={`hy-badge ${tone ? `hy-badge-${tone}` : ""} ${className}`}>{children}</span>;
}

export function Loading({ label = "Loading…" }) {
  return (
    <div className="hy-card hy-center hy-muted" role="status">
      {label}
    </div>
  );
}

export function ErrorBox({ error, onRetry, title = "This page could not be loaded." }) {
  return (
    <div className="hy-card hy-center">
      <p style={{ fontWeight: 600, marginBottom: 4 }}>{title}</p>
      <p className="hy-muted hy-small">{errText(error)}</p>
      {onRetry ? (
        <button type="button" className="hy-btn" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ title, body, action }) {
  return (
    <div className="hy-card hy-center">
      <p style={{ fontWeight: 700, marginBottom: 4 }}>{title}</p>
      {body ? <p className="hy-muted hy-small" style={{ marginBottom: action ? 12 : 0 }}>{body}</p> : null}
      {action || null}
    </div>
  );
}

export function Alert({ tone = "error", children }) {
  if (tone === "success") return <div className="hy-sop-ok">{children}</div>;
  if (tone === "info") return <div className="hy-sop-info">{children}</div>;
  if (tone === "warn") return <div className="hy-note">{children}</div>;
  return <div className="hy-alert">{children}</div>;
}

export function Btn({ variant = "secondary", busy = false, small = false, className = "", children, type = "button", disabled, ...rest }) {
  const v = variant === "primary" ? "hy-btn-primary" : variant === "danger" ? "hy-sop-btn-danger" : variant === "ghost" ? "hy-sop-btn-ghost" : "";
  return (
    // eslint-disable-next-line react/button-has-type
    <button type={type} className={`hy-btn ${v} ${small ? "hy-btn-sm" : ""} ${className}`} disabled={busy || disabled} {...rest}>
      {busy ? "Please wait…" : children}
    </button>
  );
}

/** A labelled field wrapper. */
export function Field({ id, label, hint, error, children, className = "" }) {
  return (
    <div className={`hy-field ${className}`}>
      {label ? (
        <label className="hy-label" htmlFor={id}>
          {label}
        </label>
      ) : null}
      {children}
      {hint ? <div className="hy-sop-hint">{hint}</div> : null}
      {error ? <div className="hy-field-error">{error}</div> : null}
    </div>
  );
}

export function TextInput({ id, label, hint, error, className, ...rest }) {
  const auto = useId();
  const fid = id || auto;
  return (
    <Field id={fid} label={label} hint={hint} error={error} className={className}>
      <input id={fid} className="hy-input" aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  );
}

export function TextArea({ id, label, hint, error, className, rows = 3, ...rest }) {
  const auto = useId();
  const fid = id || auto;
  return (
    <Field id={fid} label={label} hint={hint} error={error} className={className}>
      <textarea id={fid} rows={rows} className="hy-textarea" aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  );
}

export function Select({ id, label, hint, error, className, children, ...rest }) {
  const auto = useId();
  const fid = id || auto;
  return (
    <Field id={fid} label={label} hint={hint} error={error} className={className}>
      <select id={fid} className="hy-select" aria-invalid={error ? true : undefined} {...rest}>
        {children}
      </select>
    </Field>
  );
}

export function Check({ label, hint, checked, disabled, onChange, error }) {
  return (
    <div className="hy-sop-check-wrap">
      <label className={`hy-sop-check ${disabled ? "is-disabled" : ""}`}>
        <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span>{label}</span>
      </label>
      {hint ? <div className="hy-sop-hint hy-sop-check-hint">{hint}</div> : null}
      {error ? <div className="hy-field-error">{error}</div> : null}
    </div>
  );
}

/** A sheet over the page (full screen on phones). */
export function Sheet({ title, subtitle, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="hy-sop-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`hy-sop-sheet ${wide ? "is-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="hy-sop-sheet-head">
          <div style={{ minWidth: 0 }}>
            <h2 className="hy-sop-sheet-title">{title}</h2>
            {subtitle ? <p className="hy-muted hy-small" style={{ margin: 0 }}>{subtitle}</p> : null}
          </div>
          <button type="button" className="hy-sop-x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="hy-sop-sheet-body">{children}</div>
        {footer ? <div className="hy-sop-sheet-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function BackLink({ onClick, children }) {
  return (
    <button type="button" className="hy-link hy-sop-back" onClick={onClick}>
      ← {children}
    </button>
  );
}

export function Initials({ name, big = false }) {
  return (
    <span aria-hidden="true" className={`hy-sop-avatar ${big ? "is-big" : ""}`}>
      {initialsOf(name)}
    </span>
  );
}

export function StatusBadge({ status }) {
  const tone = status === "published" ? "green" : status === "archived" ? "" : "amber";
  return <Badge tone={tone}>{SOP_STATUS_LABELS[status] || status}</Badge>;
}

export function WhatsappBadge({ status }) {
  return <Badge tone={WHATSAPP_TONES[status] || ""}>{WHATSAPP_STATUS_LABELS[status] || status}</Badge>;
}

/** The flags of an item in plain words. */
export function ItemFlags({ item }) {
  const range = item.type === "number" || item.type === "temperature" ? rangeText(item, item.unit) : null;
  const fails = canFail(item);
  return (
    <span className="hy-sop-flags">
      <Badge>{ITEM_TYPE_LABELS[item.type] || item.type}</Badge>
      {!item.mandatory && <Badge>Optional</Badge>}
      {item.critical && <Badge tone="red">Critical</Badge>}
      {item.expected_answer && <Badge>Expects {EXPECTED_LABELS[item.expected_answer]}</Badge>}
      {range && <Badge>{range}</Badge>}
      {(item.critical_min != null || item.critical_max != null) && <Badge tone="red">Critical Range</Badge>}
      {item.evidence_rule && <Badge>{EVIDENCE_LABELS[item.evidence_rule]}</Badge>}
      {item.type === "photos" && item.max_photos != null && <Badge>Up To {item.max_photos} Photos</Badge>}
      {fails && item.on_fail?.reason && item.on_fail?.photo && <Badge tone="amber">If Failed: Reason + Photo</Badge>}
      {fails && item.on_fail?.reason && !item.on_fail?.photo && <Badge tone="amber">If failed: reason</Badge>}
      {fails && !item.on_fail?.reason && item.on_fail?.photo && <Badge tone="amber">If Failed: Photo</Badge>}
      {(item.points || 0) > 0 && (
        <Badge tone="green">
          {item.points} {item.points === 1 ? "point" : "points"}
        </Badge>
      )}
    </span>
  );
}

/** A read-only numbered list of items (version history, library preview). */
export function ReadOnlyItems({ items }) {
  if (!items || items.length === 0) return <p className="hy-muted hy-small">No items.</p>;
  return (
    <ol className="hy-sop-ro-items">
      {items.map((item, i) => (
        <li key={item.key || i}>
          <p className="hy-sop-item-title">
            <span className="hy-muted">{i + 1}.</span> {item.text.en}
          </p>
          {item.text.hi ? (
            <p lang="hi" className="hy-muted hy-small">
              {item.text.hi}
            </p>
          ) : null}
          {item.text.mr ? (
            <p lang="mr" className="hy-muted hy-small">
              {item.text.mr}
            </p>
          ) : null}
          {item.choices ? <p className="hy-muted hy-small">{item.choices.map((c) => c.en).join(" · ")}</p> : null}
          <ItemFlags item={item} />
        </li>
      ))}
    </ol>
  );
}

/** Pages: Previous / Page x of y / Next. */
export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <nav className="hy-sop-pager" aria-label="Pages">
      <Btn disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Btn>
      <span className="hy-muted hy-small">
        Page {page} of {pages}
      </span>
      <Btn disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Btn>
    </nav>
  );
}
