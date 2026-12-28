// Non-component helpers for the Checklists, Review, Problems and Corrective actions screens: loading with polling,
// write calls, error words (402 = plan not active), dates in the venue's own time zone, numbers and owner values.
import { useCallback, useEffect, useRef, useState } from "react";
import hygieneApi, { hygieneError } from "../hygieneApi";

export const PAGE_SIZE = 50;
export const DEFAULT_ZONE = "Asia/Kolkata";
export const enc = encodeURIComponent;

const statusOf = (err) => err?.response?.status || 0;
const codeOf = (err) => err?.response?.data?.error?.code || err?.response?.data?.code || "";

export const isNotFound = (err) => statusOf(err) === 404;
export const isPlanOff = (err) =>
  statusOf(err) === 402 || codeOf(err) === "subscription_required" || codeOf(err) === "organisation_suspended";

/** Plain words for any failed call. */
export function errorText(err, fallback) {
  if (isPlanOff(err)) return "Your Cleanliness Track plan is not active.";
  if (err && !err.response && err.request) return "We could not reach Cleanliness Track. Check your connection and try again.";
  if (statusOf(err) >= 500 && !err?.response?.data?.error?.message)
    return "Something went wrong on our side. Please try again.";
  return hygieneError(err, fallback);
}

/**
 * Loads `fn` now and whenever `key` changes; `poll` (ms) refreshes quietly. Keeps the previous data while a new
 * key loads (so filters do not blank the list).
 */
export function useLoad(fn, key, { poll = 0, enabled = true } = {}) {
  const [state, setState] = useState({ loading: enabled, error: null, data: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const run = useCallback(async (quiet = false) => {
    const mine = ++seq.current;
    if (!quiet) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (mine === seq.current) setState({ loading: false, error: null, data });
    } catch (error) {
      if (mine !== seq.current) return;
      if (quiet) setState((s) => (s.data ? s : { loading: false, error, data: null }));
      else setState({ loading: false, error, data: null });
    }
  }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    run(false);
    if (!poll) return undefined;
    const t = setInterval(() => {
      if (document.visibilityState !== "hidden") run(true);
    }, poll);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, poll]);
  const setData = useCallback((data) => setState((s) => ({ ...s, data: typeof data === "function" ? data(s.data) : data })), []);
  return { ...state, reload: () => run(false), refresh: () => run(true), setData };
}

/** A write call with busy / error state. */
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
  return { busy, error, run, reset: () => setError(null) };
}

/** Field errors of a 400 validation_error ({ "path": "message" }). */
export function serverFields(err) {
  return Object.fromEntries(
    (err?.response?.data?.error?.details?.fields || []).map((f) => [String(f.path), f.message])
  );
}

function fmt(iso, zone, opts) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: zone || DEFAULT_ZONE }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString("en-IN", opts);
  }
}
export const dateTime = (iso, zone) => fmt(iso, zone, { dateStyle: "medium", timeStyle: "short" });
export const timeOnly = (iso, zone) => fmt(iso, zone, { timeStyle: "short" });
export const dayOnly = (iso, zone) => fmt(iso, zone, { dateStyle: "medium" });

const pad = (n) => String(n).padStart(2, "0");
function zoneOffsetMinutes(zone, at) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}
/** "2026-10-12T18:00" in the venue's zone -> "2026-10-12T18:00:00+05:30". */
export function localToIso(local, zone = DEFAULT_ZONE) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local || "");
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const first = zoneOffsetMinutes(zone, new Date(guess));
  const offset = zoneOffsetMinutes(zone, new Date(guess - first * 60000));
  const abs = Math.abs(offset);
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${offset < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
/** An instant as a datetime-local value in the venue's zone. */
export function isoToLocal(iso, zone = DEFAULT_ZONE) {
  const at = typeof iso === "string" ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export const fmtNumber = (n) => (Number.isInteger(n) ? String(n) : String(Number(Number(n).toFixed(4))));
export const sizeText = (bytes) => {
  if (bytes === null || bytes === undefined) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The safe range of a number / temperature item, e.g. "0 to 5 °C". */
export function rangeText(item) {
  if (!item) return null;
  const unit = item.unit ? ` ${item.unit}` : "";
  const min = item.range_min ?? null;
  const max = item.range_max ?? null;
  if (min !== null && max !== null) return `${fmtNumber(min)} to ${fmtNumber(max)}${unit}`;
  if (max !== null) return `${fmtNumber(max)}${unit} or lower`;
  if (min !== null) return `${fmtNumber(min)}${unit} or higher`;
  return null;
}

// ---- Corrective action owners ("user:<id>" / "employee:<id>") ----------------------------------------------------

export const ownerValue = (o) => `${o.type}:${o.id}`;
export function ownerOf(value) {
  const [type, id] = String(value || "").split(":");
  return (type === "user" || type === "employee") && id ? { type, id } : null;
}

/** Who an action of this venue can go to (its managers and its active staff). */
export function useOwnerOptions(propertyId) {
  return useLoad(
    () => hygieneApi.get(`actions/options?property_id=${enc(propertyId)}`),
    propertyId || "",
    { enabled: Boolean(propertyId) }
  );
}
