// Shared pieces for the Checklists, Review, Problems and Corrective actions screens: loading with polling, error
// words (402 = plan not active), badges, a drawer (bottom sheet on phones), tabs, pages, facts, the photo viewer and
// the reminders / escalations log.
import React, { useEffect, useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import HygieneImage from "../shared/HygieneImage";
import {
  ACTION_STATUS,
  ESCALATION_CHANNELS,
  ESCALATION_STEPS,
  EXCEPTION_SEVERITY,
  EXCEPTION_STATUS,
  EXCEPTION_TYPES,
  IN_APP_ONLY,
  MESSAGE_STATUS,
  POWERED_BY,
  ROLES,
  RUN_STATUS,
} from "./labels";
import "./checklists.css";
import {
  PAGE_SIZE,
  isPlanOff,
  errorText,
  dateTime,
} from "./util";

// ---- Badges ---------------------------------------------------------------------------------------------------

export function Badge({ tone = "", children }) {
  return <span className={`hy-badge ${tone ? `hy-badge-${tone}` : ""}`}>{children}</span>;
}
const pair = (map, key) => map[key] || [key, ""];
export const RunStatusBadge = ({ status }) => {
  const [label, tone] = pair(RUN_STATUS, status);
  return <Badge tone={tone}>{label}</Badge>;
};
export function RunFlags({ run }) {
  return (
    <>
      {run.has_critical && <Badge tone="red">Critical</Badge>}
      {run.has_failures && !run.has_critical && <Badge tone="amber">Flagged items</Badge>}
      {run.late && run.status !== "late" && run.status !== "missed" && <Badge tone="amber">Late</Badge>}
      {run.queued && (run.status === "scheduled" || run.status === "sent") && <Badge>After another checklist</Badge>}
      {run.is_test && <Badge>Test</Badge>}
    </>
  );
}
export const SeverityBadge = ({ severity }) => {
  const [label, tone] = pair(EXCEPTION_SEVERITY, severity);
  return <Badge tone={tone}>{label}</Badge>;
};
export const ExceptionStatusBadge = ({ status }) => {
  const [label, tone] = pair(EXCEPTION_STATUS, status);
  return <Badge tone={tone}>{label}</Badge>;
};
export const ExceptionTypeBadge = ({ type }) => <Badge>{EXCEPTION_TYPES[type] || type}</Badge>;
export const ActionStatusBadge = ({ status }) => {
  const [label, tone] = pair(ACTION_STATUS, status);
  return <Badge tone={tone}>{label}</Badge>;
};
export const OverdueBadge = () => <Badge tone="red">Overdue</Badge>;

// ---- States ---------------------------------------------------------------------------------------------------

export const Loading = ({ label = "Loading…" }) => (
  <div className="hy-card hy-center hy-muted" role="status">
    {label}
  </div>
);

export function ErrorBox({ error, onRetry, title = "Something went wrong" }) {
  if (isPlanOff(error)) {
    return (
      <div className="hy-card hy-center">
        <p className="hy-cl-state-title">Your Cleanliness Track plan is not active</p>
        <p className="hy-muted">Renew or upgrade your HappyWedz plan to use Cleanliness Track again.</p>
      </div>
    );
  }
  return (
    <div className="hy-card hy-center">
      <p className="hy-cl-state-title">{title}</p>
      <p className="hy-muted">{errorText(error, "This page could not be loaded.")}</p>
      {onRetry && (
        <button type="button" className="hy-btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, body, action }) {
  return (
    <div className="hy-card hy-center">
      <p className="hy-cl-state-title">{title}</p>
      {body && <p className="hy-muted">{body}</p>}
      {action && (
        <button type="button" className="hy-btn hy-btn-primary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export const Alert = ({ error, children }) =>
  error || children ? <div className="hy-alert" role="alert">{children || errorText(error)}</div> : null;
export const Info = ({ children }) => <div className="hy-cl-info">{children}</div>;
export const Success = ({ children }) => (
  <div className="hy-cl-success" role="status">
    {children}
  </div>
);

export function BackButton({ onClick, children }) {
  return (
    <button type="button" className="hy-link hy-cl-back" onClick={onClick}>
      <span aria-hidden="true">←</span> {children}
    </button>
  );
}

export function Pager({ page, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <nav className="hy-cl-pager" aria-label="Pages">
      <button type="button" className="hy-btn hy-btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="hy-muted hy-small">
        Page {page} of {pages}
      </span>
      <button type="button" className="hy-btn hy-btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

export function Tabs({ items, selected, onSelect, label }) {
  return (
    <div className="hy-cl-tabs" role="tablist" aria-label={label}>
      {items.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={selected === key}
          className={`hy-cl-tab ${selected === key ? "is-active" : ""}`}
          onClick={() => onSelect(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** A side panel on a computer, a bottom sheet on a phone. */
export function Drawer({ title, onClose, closeLabel = "Close", children }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <div className="hy-cl-drawer-wrap" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hy-cl-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="hy-cl-drawer-head">
          <h2 className="hy-cl-drawer-title">{title}</h2>
          <button type="button" className="hy-btn hy-btn-sm" onClick={onClose}>
            {closeLabel}
          </button>
        </div>
        <div className="hy-cl-drawer-body">{children}</div>
      </div>
    </div>
  );
}

/** A labelled field with its error. */
export function Field({ id, label, hint, error, children }) {
  return (
    <div className="hy-field">
      <label className="hy-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <div className="hy-cl-hint">{hint}</div>}
      {error && <div className="hy-field-error">{error}</div>}
    </div>
  );
}

/** A definition list of facts; empty values are left out. */
export function Facts({ items }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false);
  if (!shown.length) return null;
  return (
    <dl className="hy-cl-facts">
      {shown.map(([k, v]) => (
        <div key={k} className="hy-cl-fact">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Thumbnails of private photos; a tap opens the viewer. */
export function PhotoStrip({ photos, label, onOpen, size = 96 }) {
  if (!photos?.length) return null;
  return (
    <ul className="hy-cl-photos" aria-label={label}>
      {photos.map((p, i) => (
        <li key={p.id}>
          <button
            type="button"
            className="hy-cl-thumb"
            style={{ width: size, height: size }}
            aria-label={`Open photo ${i + 1}`}
            onClick={() => onOpen(i)}
          >
            <HygieneImage src={p.thumb_url || p.url} alt="" className="hy-cl-thumb-img" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One photo large, with previous / next and optional details under it. */
export function PhotoViewer({ title, photos, index, onIndex, onClose, meta }) {
  const photo = photos[index];
  if (!photo) return null;
  return (
    <Drawer title={title} onClose={onClose}>
      {photos.length > 1 && (
        <p className="hy-muted hy-small" aria-live="polite">
          Photo {index + 1} of {photos.length}
        </p>
      )}
      <HygieneImage src={photo.url} alt={`Photo ${index + 1}`} className="hy-cl-photo-large" />
      {meta?.(photo)}
      {photos.length > 1 && (
        <div className="hy-cl-actions">
          <button type="button" className="hy-btn" disabled={index === 0} onClick={() => onIndex(index - 1)}>
            Previous photo
          </button>
          <button
            type="button"
            className="hy-btn"
            disabled={index >= photos.length - 1}
            onClick={() => onIndex(index + 1)}
          >
            Next photo
          </button>
        </div>
      )}
    </Drawer>
  );
}

/** A private video / audio file, loaded with the login header. */
export function PrivateMedia({ kind, src }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made = null;
    let cancelled = false;
    hygieneApi
      .blobUrl(src)
      .then((u) => {
        made = u;
        if (!cancelled) setUrl(u);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [src]);
  if (failed) return <p className="hy-muted hy-small">Could not load the file.</p>;
  if (!url) return <p className="hy-muted hy-small">Loading…</p>;
  return kind === "video" ? (
    <video controls preload="metadata" src={url} className="hy-cl-media" />
  ) : (
    <audio controls preload="metadata" src={url} className="hy-cl-media" />
  );
}

/** Downloads a private file (needs the login header). */
export function DownloadLink({ path, name, children }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        className="hy-link"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          try {
            await hygieneApi.download(path, name || "file");
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Downloading…" : children}
      </button>
      {failed && <span className="hy-field-error"> Could not download it.</span>}
    </>
  );
}

/** Reminders and escalations: when, what, who and their role, the channel and what WAPZIO reported. */
export function EscalationLog({ entries, zone, poweredBy = true }) {
  return (
    <section className="hy-cl-section">
      <h3 className="hy-cl-h3">Reminders and escalations</h3>
      {poweredBy && <p className="hy-muted hy-small">{POWERED_BY}</p>}
      {!entries?.length ? (
        <p className="hy-muted hy-small">No reminders or escalations yet.</p>
      ) : (
        <ol className="hy-cl-rows">
          {entries.map((e) => {
            const reason = IN_APP_ONLY[e.detail] || null;
            const reported = e.whatsapp ? MESSAGE_STATUS[e.whatsapp.status] || e.whatsapp.status : null;
            return (
              <li key={e.id} className="hy-cl-row-item">
                <div className="hy-cl-split">
                  <strong className="hy-small">{ESCALATION_STEPS[e.step] || e.step}</strong>
                  <span className="hy-muted hy-small">{dateTime(e.created_at, zone)}</span>
                </div>
                <div className="hy-cl-inline">
                  <span className="hy-small">
                    {e.recipient_name} ({ROLES[e.recipient_role] || e.recipient_role})
                  </span>
                  <Badge>{ESCALATION_CHANNELS[e.channel] || e.channel}</Badge>
                  {reported && <Badge tone={e.whatsapp?.status === "failed" ? "red" : ""}>{reported}</Badge>}
                </div>
                {reason && <p className="hy-muted hy-small">{reason}</p>}
                {e.whatsapp?.wapzio_message_id && (
                  <p className="hy-muted hy-cl-xs hy-cl-break">WAPZIO message id: {e.whatsapp.wapzio_message_id}</p>
                )}
                {e.whatsapp?.error_message && <p className="hy-field-error">{e.whatsapp.error_message}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
