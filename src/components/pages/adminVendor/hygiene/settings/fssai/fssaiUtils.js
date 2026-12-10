// Constants and plain helpers of the FSSAI settings screens.

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";

export const KIND_LABELS = {
  fssai_licence: "FSSAI licence",
  licence_display_photo: "Photo of the displayed licence",
  water_test_report: "Water test report (IS 10500)",
  pest_control_contract: "Pest control contract",
  medical_certificate: "Medical fitness certificate",
  fostac_certificate: "FoSTaC certificate",
  other: "Other document",
};
export const PROPERTY_KINDS = ["fssai_licence", "licence_display_photo", "water_test_report", "pest_control_contract", "other"];

export const STATE_LABEL = { valid: "Valid", due_soon: "Due soon", overdue: "Overdue" };
export const STATE_BADGE = { valid: "hy-badge-green", due_soon: "hy-badge-amber", overdue: "hy-badge-red" };

/** "12 Mar 2027" for a YYYY-MM-DD in the Indian calendar (no zone shift); "—" when empty. */
export function day(d) {
  if (!d) return "—";
  const [y, m, dd] = String(d).slice(0, 10).split("-").map(Number);
  if (!y || !m || !dd) return String(d);
  return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Today in India (YYYY-MM-DD): FSSAI dates are Indian calendar dates. */
export const indiaToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

/** "Valid until 12 Mar 2027" / "Perpetual" / "Overdue since …". */
export function dueText(doc) {
  const { state, due_on: dueOn, perpetual } = doc.status || {};
  if (perpetual) return "Perpetual (issued on or after 1 April 2026)";
  if (!dueOn) return "No expiry date";
  return state === "overdue" ? `Overdue since ${day(dueOn)}` : `Valid until ${day(dueOn)}`;
}

