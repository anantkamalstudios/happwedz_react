/**
 * "Has anything changed since the last save?" for the Storefront save bar.
 *
 * A snapshot is a stable string of what a tab would save: object keys sorted, files
 * reduced to name/size/date (two picks of the same file are the same), functions and
 * undefined dropped. Two snapshots are equal exactly when the data is.
 */

const isFileLike = (v) =>
  typeof File !== "undefined" && v instanceof File
    ? true
    : typeof Blob !== "undefined" && v instanceof Blob;

function normalise(value, seen) {
  if (value === null || typeof value !== "object") {
    return typeof value === "function" ? undefined : value;
  }
  if (isFileLike(value)) {
    return `file:${value.name || "blob"}:${value.size}:${value.lastModified || 0}`;
  }
  if (value instanceof Date) return value.toISOString();
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = value.map((v) => {
      const n = normalise(v, seen);
      return n === undefined ? null : n;
    });
  } else {
    out = {};
    for (const key of Object.keys(value).sort()) {
      const n = normalise(value[key], seen);
      if (n !== undefined) out[key] = n;
    }
  }
  seen.delete(value);
  return out;
}

/** Stable string for comparing what would be saved. */
export const snapshotKey = (value) => JSON.stringify(normalise(value, new Set())) ?? "";

/** Where a tab shows a field error; the first visible one is scrolled to after a failed save. */
export const FIELD_ERROR_SELECTOR = [
  '[aria-invalid="true"]',
  ".is-invalid",
  ".invalid-feedback.d-block",
  ".invalid-feedback:not(:empty)",
  ".text-danger:not(:empty)",
  ".alert-danger",
].join(", ");

/** The top-most visible error inside `root`, or null. */
export function firstFieldError(root) {
  if (!root) return null;
  const visible = [...root.querySelectorAll(FIELD_ERROR_SELECTOR)].filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
  if (!visible.length) return null;
  visible.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return visible[0];
}
