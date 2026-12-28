// Shared helpers for the Reports, Venues & areas and Settings screens of
// Hygiene (HygieneTrack inside HappyWedz). Everything goes through the bridge
// in ../hygieneApi; nothing here talks to hygienetrack.in directly.
import React, { useCallback, useEffect, useRef, useState } from "react";
import hygieneApi, { hygieneError, fieldErrors, bridgePath } from "../hygieneApi";
import axiosInstance from "../../../../../services/api/axiosInstance";

export { hygieneApi, fieldErrors };

/** The error code of a failed call (HygieneTrack's or the bridge's own). */
export const errorCode = (err) =>
  err?.response?.data?.error?.code || err?.response?.data?.code || (err?.response ? null : "network_error");

/** HTTP status of a failed call (0 when the server could not be reached). */
export const errorStatus = (err) => err?.response?.status || 0;

/** One readable sentence for any failed call. */
export function errorText(err, fallback) {
  const code = errorCode(err);
  const status = errorStatus(err);
  if (status === 402 || code === "subscription_required") return "Your Cleanliness Track plan is not active.";
  if (code === "organisation_suspended") return "Cleanliness Track is paused because your plan no longer includes it. Renew or upgrade your plan to continue.";
  if (code === "READ_ONLY_MEMBER") return "Your login can only view Cleanliness Track. Ask the owner to make this change.";
  if (code === "HYGIENE_PATH_BLOCKED") return "This part of Cleanliness Track is not available in HappyWedz.";
  if (code === "network_error") return "We could not reach Cleanliness Track. Check your connection and try again.";
  if (status === 404 && !err?.response?.data?.error?.message) return "Not found.";
  // These 5xx answers carry the provider's own words, meant for the person.
  const forPerson = ["email_unavailable", "fssai_verify_failed", "wapzio_failed", "meta_failed"];
  if (status >= 500 && !forPerson.includes(code) && !err?.response?.data?.error?.message) {
    return fallback || "Something went wrong on our side. Please try again.";
  }
  return hygieneError(err, fallback);
}

/**
 * The form-level message when the fields named in `shown` show their own
 * messages: the messages of other fields, or the API's own message.
 */
export function formError(err, shown = []) {
  if (!err) return null;
  const fields = fieldErrors(err);
  const keys = Object.keys(fields);
  if (keys.length === 0) return errorText(err);
  const rest = keys.filter((k) => !shown.includes(k)).map((k) => fields[k]);
  return rest.length ? rest.join(" ") : null;
}

/**
 * Load data once (and again on reload()). `fn` returns a promise; `deps`
 * re-run it. Returns { data, error, loading, reload, setData }.
 */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true });
  const seq = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(
    async (quiet = false) => {
      const mine = ++seq.current;
      if (!quiet) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await run();
        if (mine === seq.current) setState({ data, error: null, loading: false });
      } catch (error) {
        if (mine === seq.current) setState((s) => ({ ...s, error, loading: false }));
      }
    },
    [run]
  );
  useEffect(() => {
    reload();
  }, [reload]);
  const setData = useCallback((upd) => setState((s) => ({ ...s, data: typeof upd === "function" ? upd(s.data) : upd })), []);
  return { ...state, reload, setData };
}

/** Run an action with busy/error state: const [run, busy, err, setErr] = useAction(). */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(async (fn) => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);
  return [run, busy, error, setError];
}

export function Loading({ text = "Loading…" }) {
  return <div className="hy-card hy-center hy-muted">{text}</div>;
}

export function ErrorBox({ error, onRetry, title = "This page could not be loaded." }) {
  return (
    <div className="hy-card hy-center">
      <p style={{ fontWeight: 600, margin: "0 0 6px" }}>{title}</p>
      <p className="hy-muted" style={{ margin: "0 0 12px" }}>{errorText(error)}</p>
      {onRetry ? (
        <button type="button" className="hy-btn" onClick={() => onRetry()}>Try again</button>
      ) : null}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="hy-card hy-center">
      {title ? <p style={{ fontWeight: 600, margin: "0 0 6px" }}>{title}</p> : null}
      {children ? <div className="hy-muted">{children}</div> : null}
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}

/** Renders loading / error states for a useLoad result, else children(data). */
export function Loaded({ q, children, loadingText }) {
  if (q.loading && q.data === undefined) return <Loading text={loadingText} />;
  if (q.error && q.data === undefined) return <ErrorBox error={q.error} onRetry={q.reload} />;
  return children(q.data);
}

export function Alert({ children }) {
  if (!children) return null;
  return <div className="hy-alert" role="alert">{children}</div>;
}

export function Note({ children }) {
  return <div className="hy-note">{children}</div>;
}

export function Success({ children }) {
  if (!children) return null;
  return <div className="hy-set-success" role="status">{children}</div>;
}

/** A heading row with an optional back link and actions. */
export function PageHead({ title, subtitle, onBack, backLabel = "Back", actions }) {
  return (
    <div className="hy-set-head">
      {onBack ? (
        <button type="button" className="hy-link hy-set-back" onClick={onBack}>‹ {backLabel}</button>
      ) : null}
      <div className="hy-set-head-row">
        <div style={{ minWidth: 0 }}>
          <h2 className="hy-set-title">{title}</h2>
          {subtitle ? <p className="hy-muted hy-small" style={{ margin: "2px 0 0" }}>{subtitle}</p> : null}
        </div>
        {actions ? <div className="hy-set-actions">{actions}</div> : null}
      </div>
    </div>
  );
}

/** A labelled field with its own error line. */
export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className="hy-field">
      {label ? <label className="hy-label" htmlFor={htmlFor}>{label}</label> : null}
      {children}
      {hint ? <div className="hy-muted hy-small" style={{ marginTop: 4 }}>{hint}</div> : null}
      {error ? <div className="hy-field-error">{error}</div> : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled, id }) {
  return (
    <label className="hy-set-toggle" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={!!checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/** A modal sheet (bottom on phones, centred on desktop). */
export function Sheet({ title, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="hy-set-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="hy-set-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="hy-set-sheet-head">
          <h3>{title}</h3>
          <button type="button" className="hy-set-x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="hy-set-sheet-body">{children}</div>
        {footer ? <div className="hy-set-sheet-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Ask before a destructive action. Resolves true/false. */
export const confirmAction = (message) => window.confirm(message);

// ---------- dates ----------

const pad = (n) => String(n).padStart(2, "0");

/** YYYY-MM-DD of a Date in the browser's zone (or a given IANA zone). */
export function isoDay(date = new Date(), timeZone) {
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
    } catch {
      /* fall through */
    }
  }
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Add days to a YYYY-MM-DD. */
export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** "12 Dec 2026" for a YYYY-MM-DD (no zone shift). */
export function fmtDay(day) {
  if (!day) return "—";
  const s = String(day).slice(0, 10);
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return String(day);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "12 Dec 2026, 4:05 pm" for an ISO timestamp. */
export function fmtDateTime(ts, timeZone) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  try {
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return d.toLocaleString("en-IN");
  }
}

/** "4:05 pm" for an ISO timestamp. */
export function fmtTime(ts, timeZone) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  try {
    return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", ...(timeZone ? { timeZone } : {}) });
  } catch {
    return d.toLocaleTimeString("en-IN");
  }
}

/** "4:05 pm" for "16:05" / "16:05:00". */
export function fmtClock(hhmm) {
  if (!hhmm) return "—";
  const [h, m] = String(hhmm).split(":").map(Number);
  if (Number.isNaN(h)) return String(hhmm);
  const ap = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m || 0)} ${ap}`;
}

/** Whole days from today (local) to a YYYY-MM-DD (negative: past). */
export function daysUntil(day) {
  if (!day) return null;
  const [y, m, d] = String(day).slice(0, 10).split("-").map(Number);
  const now = new Date();
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - a) / 86400000);
}

/** "Fssai licence" -> words from snake_case. */
export const humanize = (s) =>
  String(s || "")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

// ---------- shared lookups ----------

let propertiesCache = null;

/** The organisation's properties (venues): [{ id, name, time_zone, status, counts }]. Cached per page load. */
export function useProperties() {
  const [state, setState] = useState({ data: propertiesCache, error: null, loading: !propertiesCache });
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await hygieneApi.get("properties");
      propertiesCache = data || [];
      setState({ data: propertiesCache, error: null, loading: false });
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
    }
  }, []);
  useEffect(() => {
    if (!propertiesCache) reload();
  }, [reload]);
  return { ...state, reload };
}

/** Forget the cached property list (after adding / renaming a property). */
export const clearPropertiesCache = () => {
  propertiesCache = null;
};

/** A <select> of properties. `all` adds an "All venues" option with value "". */
export function PropertySelect({ value, onChange, all = false, allLabel = "All venues", id, activeOnly = false, label = "Venue" }) {
  const q = useProperties();
  const list = (q.data || []).filter((p) => !activeOnly || p.status === "active");
  return (
    <Field label={label} htmlFor={id}>
      <select
        id={id}
        className="hy-select"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={q.loading && !q.data}
      >
        {all ? <option value="">{allLabel}</option> : null}
        {!all && !value ? <option value="">Choose a venue…</option> : null}
        {list.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      {q.error ? <div className="hy-field-error">{errorText(q.error)}</div> : null}
    </Field>
  );
}

/** Download a file through the bridge with busy/error handling. */
export function DownloadButton({ path, name, children, className = "hy-btn", onError }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await hygieneApi.download(typeof path === "function" ? path() : path, name);
        } catch (err) {
          // Blob error bodies: read the JSON message if there is one.
          let e = err;
          try {
            const blob = err?.response?.data;
            if (blob && typeof blob.text === "function") {
              const body = JSON.parse(await blob.text());
              e = { ...err, response: { ...err.response, data: body } };
            }
          } catch {
            /* keep err */
          }
          if (onError) onError(e);
          else window.alert(errorText(e, "Could not download the file."));
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Preparing…" : children}
    </button>
  );
}

/** Build a query string from an object, skipping empty values. */
export function qs(obj) {
  const p = new URLSearchParams();
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
    else p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * Download a file from a POST (or any method) through the bridge, e.g. a
 * report PDF built from a body. Same file-name handling as hygieneApi.download.
 */
export async function downloadWith(method, path, body, fallbackName = "download") {
  const r = await axiosInstance.request({ url: bridgePath(path), method, data: body, responseType: "blob" });
  const cd = r.headers?.["content-disposition"] || "";
  const name = decodeURIComponent((cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i) || [])[1] || fallbackName);
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** A failed blob download carries its JSON error as a Blob: turn it back into a normal error. */
export async function readBlobError(err) {
  try {
    const blob = err?.response?.data;
    if (blob && typeof blob.text === "function") {
      const body = JSON.parse(await blob.text());
      return { ...err, response: { ...err.response, data: body } };
    }
  } catch {
    /* keep err */
  }
  return err;
}
