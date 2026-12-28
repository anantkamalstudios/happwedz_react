import React from "react";
import { PiCameraLight, PiFilmStripLight, PiMusicNotesLight, PiFileTextLight, PiNoteLight } from "react-icons/pi";
// Shared rules and words for the SOP, Schedule and People screens. Mirrors HygieneTrack's own web app
// (OpsPilot opspilot-web/src/contracts/{sops,schedules,employees}.ts): the same item rules as the API, so problems
// show before saving. The API checks everything again and its field messages are shown as they come.
import { useCallback, useEffect, useRef, useState } from "react";
import { hygieneError, fieldErrors } from "../hygieneApi";

export { fieldErrors };

// ---------------------------------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------------------------------

/** Plain words for any failed call (plan off, paused, read-only team member, HygieneTrack's own message). */
export function errText(err, fallback = "Something went wrong. Please try again.") {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const code = data?.error?.code || data?.code;
  if (status === 402 || code === "subscription_required") return "Your Cleanliness Track plan is not active.";
  if (code === "organisation_suspended")
    return "Cleanliness Track is paused because your plan no longer includes it. Renew or upgrade your plan to continue.";
  if (code === "READ_ONLY_MEMBER") return "You can view this but not change it. Ask the account owner.";
  if (code === "HYGIENE_PATH_BLOCKED") return "That HygieneTrack feature is not available here.";
  if (status === 403 && code === "forbidden") return "You do not have permission to do this.";
  return hygieneError(err, fallback);
}

export const statusOf = (err) => err?.response?.status;

/** Splits the API's "items.3.range_max" field errors by item index. */
export function itemServerErrors(err) {
  const details = {};
  const items = new Map();
  for (const [path, message] of Object.entries(fieldErrors(err))) {
    const m = /^items\.(\d+)\.(.+)$/.exec(path);
    if (m) {
      const i = Number(m[1]);
      items.set(i, { ...(items.get(i) || {}), [m[2]]: message });
    } else details[path] = message;
  }
  return { details, items };
}

// ---------------------------------------------------------------------------------------------------------------------
// Loading helper (no react-query here)
// ---------------------------------------------------------------------------------------------------------------------

/** Loads with `fn` whenever `key` changes. Keeps the last data while reloading. */
export function useLoad(fn, key, enabled = true) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const seq = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback(() => {
    const mine = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    return Promise.resolve()
      .then(() => fnRef.current())
      .then((data) => {
        if (mine === seq.current) setState({ data, error: null, loading: false });
        return data;
      })
      .catch((error) => {
        if (mine === seq.current) setState((s) => ({ ...s, error, loading: false }));
      });
  }, []);
  useEffect(() => {
    if (enabled) run();
    else setState({ data: null, error: null, loading: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload: run, setData };
}

/** A change request: busy / error / done, like a mutation. */
export function useAction(fn) {
  const [state, setState] = useState({ busy: false, error: null, data: null, done: false, vars: undefined });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback(async (vars) => {
    setState({ busy: true, error: null, data: null, done: false, vars });
    try {
      const data = await fnRef.current(vars);
      setState({ busy: false, error: null, data, done: true, vars });
      return { ok: true, data };
    } catch (error) {
      setState({ busy: false, error, data: null, done: false, vars });
      return { ok: false, error };
    }
  }, []);
  const reset = useCallback(() => setState({ busy: false, error: null, data: null, done: false, vars: undefined }), []);
  return { ...state, run, reset };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const enc = encodeURIComponent;
export const plural = (n, one, other) => `${n} ${n === 1 ? one : other}`;
export const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

export function dateTimeText(iso, timeZone) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timeZone ? { timeZone } : {}),
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function dateText(iso) {
  if (!iso) return "";
  try {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : new Date(iso);
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
  } catch {
    return iso;
  }
}

/** Today in a time zone ("YYYY-MM-DD"). */
export function todayIn(timeZone) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      new Date()
    );
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function initialsOf(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] || "" : "";
  return (first + last).toUpperCase() || "?";
}

// ---------------------------------------------------------------------------------------------------------------------
// SOP words and rules (PRD §3, §12)
// ---------------------------------------------------------------------------------------------------------------------

export const ITEM_TYPES = [
  "yes_no",
  "done_not_done",
  "number",
  "temperature",
  "text",
  "photo",
  "photos",
  "multiple_choice",
  "acknowledgement",
];
export const ITEM_TYPE_LABELS = {
  yes_no: "Yes/No",
  done_not_done: "Done/Not Done",
  number: "Number",
  temperature: "Temperature",
  text: "Text",
  photo: "Photo",
  photos: "Photos",
  multiple_choice: "Multiple Choice",
  acknowledgement: "Acknowledgement",
};
export const EVIDENCE_RULES = ["photo", "number", "comment"];
export const EVIDENCE_LABELS = { photo: "Photo Required", number: "Number Required", comment: "Comment Required" };
export const EXPECTED_LABELS = { yes: "Yes", no: "No", done: "Done", not_done: "Not Done" };
export const SOP_STATUSES = ["draft", "published", "archived"];
export const SOP_STATUS_LABELS = { draft: "Draft", published: "Published", archived: "Archived" };
export const DEPARTMENT_KEYS = [
  "kitchen_food_safety",
  "fb_service",
  "housekeeping",
  "front_office",
  "engineering",
  "stores_purchase",
  "security_safety",
  "banquets_pool_gym",
];
export const DEPARTMENT_LABELS = {
  kitchen_food_safety: "Kitchen / Food Safety",
  fb_service: "F&B Service",
  housekeeping: "Housekeeping",
  front_office: "Front Office",
  engineering: "Engineering",
  stores_purchase: "Stores / Purchase",
  security_safety: "Security / Safety",
  banquets_pool_gym: "Banquets / Pool / Gym",
};
export const departmentLabel = (k) => DEPARTMENT_LABELS[k] || k || "";
export const BUSINESS_TYPES = {
  hotel: "Hotel",
  resort: "Resort",
  restaurant: "Restaurant",
  cafe: "Café",
  bar_pub_club: "Bar / Pub / Club",
  cloud_kitchen: "Cloud Kitchen",
  banquet_event_venue: "Banquet / Event Venue",
  other_hospitality: "Other Hospitality",
  qsr: "Quick Service Restaurant (QSR)",
  canteen_food_court: "Canteen / Food Court",
  clinic: "Clinic",
  institution_kitchen: "Hospital / School Kitchen",
  kiosk: "Thela / Kiosk",
  event_caterer: "Event Caterer",
};
export const PROOF_KINDS = ["photo", "video", "audio", "file", "text", "geo_tag", "geo_fence"];
export const PROOF_LABELS = {
  photo: "Photo",
  video: "Video",
  audio: "Audio",
  file: "File",
  text: "Text",
  geo_tag: "Geo Tag",
  geo_fence: "Geo-Fence",
};
export const REFERENCE_KINDS = ["photo", "video", "audio", "note", "file"];
export const REFERENCE_LABELS = { photo: "Photo", video: "Video", audio: "Audio", note: "Note", file: "File" };
export const REFERENCE_ICONS = {
  photo: React.createElement(PiCameraLight, { className: "hy-ico" }),
  video: React.createElement(PiFilmStripLight, { className: "hy-ico" }),
  audio: React.createElement(PiMusicNotesLight, { className: "hy-ico" }),
  file: React.createElement(PiFileTextLight, { className: "hy-ico" }),
  note: React.createElement(PiNoteLight, { className: "hy-ico" }),
};
export const REFERENCE_LIMITS = { perItem: 20, note: 1000 };
export const REFERENCE_ACCEPT = {
  photo: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/3gpp",
  audio: "audio/aac,audio/mp4,audio/mpeg,audio/amr,audio/ogg,.m4a,.mp3,.aac,.amr,.ogg",
  file: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt",
};
export const TEMPERATURE_UNIT = "°C";
export const MAX_ITEMS = 100;
export const LIMITS = { name: 120, description: 1000, text: 300, help: 500, choice: 20, unit: 20 };

export const CHOICE_TYPES = ["yes_no", "done_not_done"];
export const NUMERIC_TYPES = ["number", "temperature"];
export const EXPECTED_FOR = { yes_no: ["yes", "no"], done_not_done: ["done", "not_done"] };
export const OWN_PROOF = { photo: ["photo"], photos: ["photo"], text: ["text"] };
export const OWN_EVIDENCE = { photo: "photo", photos: "photo", number: "number", temperature: "number", text: "comment" };

export const PROBLEMS = {
  required: "This field is required.",
  textRequired: "Enter the item text.",
  tooLong: "This is too long.",
  expectedOnlyChoice: "Only Yes/No and Done/Not done items have an expected answer.",
  rangeOnlyNumeric: "Only Number and Temperature items have a range and unit.",
  minBelowMax: "The maximum must be more than the minimum.",
  criticalMinNeedsMin: "Set the minimum first.",
  criticalMinBelow: "The critical minimum must be below the minimum.",
  criticalMaxNeedsMax: "Set the maximum first.",
  criticalMaxAbove: "The critical maximum must be above the maximum.",
  photosCount: "Choose 2 to 10 photos.",
  choicesCount: "Add 2 to 10 choices.",
  choiceRequired: "Enter the choice.",
  choiceDifferent: "Each choice must be different.",
  evidenceOwn: "This item already asks for that.",
  criticalNeedsFail: "Only an item that can fail can be critical. Set the expected answer or a range first.",
  onFailNeedsFail: "Set the expected answer or a range first: this rule applies when the item fails.",
  batchOnlyText: "Only a Text item can be the batch label.",
  weight: "Enter a whole number from 1 to 100.",
  points: "Enter a whole number from 0 to 100.",
  number: "Enter a number, like 4, 4.5 or -18.",
  boundNeeded: "Set a minimum or a maximum.",
  minutes: "Enter 1 to 1,440 minutes.",
  properties: "Choose at least one property.",
};

export function canFail(item) {
  if (CHOICE_TYPES.includes(item.type)) return item.expected_answer != null;
  if (NUMERIC_TYPES.includes(item.type)) return item.range_min != null || item.range_max != null;
  return false;
}

/** A blank item of a type, with the PRD §12 defaults (mandatory, weight 1). */
export function blankItem(type, key) {
  return {
    key,
    position: 0,
    type,
    text: { en: "", hi: null, mr: null },
    help: { en: null, hi: null, mr: null },
    mandatory: true,
    evidence_rule: null,
    critical: false,
    expected_answer: null,
    range_min: null,
    range_max: null,
    unit: type === "temperature" ? TEMPERATURE_UNIT : null,
    critical_min: null,
    critical_max: null,
    max_photos: type === "photos" ? 3 : null,
    choices:
      type === "multiple_choice"
        ? [
            { en: "", hi: null, mr: null },
            { en: "", hi: null, mr: null },
          ]
        : null,
    weight: 1,
    on_fail: { reason: false, photo: false },
  };
}

/** Changing the type keeps the text and flags that still apply and clears the settings of the old type. */
export function changeType(item, type) {
  const next = blankItem(type, item.key);
  const kept = {
    ...next,
    text: item.text,
    help: item.help,
    mandatory: item.mandatory,
    weight: item.weight,
    ...(item.points != null ? { points: item.points } : {}),
    ...(item.assignee_employee_id ? { assignee_employee_id: item.assignee_employee_id } : {}),
    ...(item.references ? { references: item.references } : {}),
    ...(item.proof_requirements
      ? { proof_requirements: item.proof_requirements.filter((k) => !(OWN_PROOF[type] || []).includes(k)) }
      : {}),
    ...(type === "text" && item.batch_label ? { batch_label: true } : {}),
  };
  if (item.evidence_rule && OWN_EVIDENCE[type] !== item.evidence_rule) kept.evidence_rule = item.evidence_rule;
  return kept;
}

/** The problems of one item, keyed by the API's field paths (e.g. "range_max", "choices.1.en"). */
export function itemProblems(item) {
  const out = {};
  const add = (path, key) => {
    if (!(path in out)) out[path] = key;
  };
  const len = (v) => String(v ?? "").trim().length;
  if (!item.text.en.trim()) add("text.en", "textRequired");
  else if (item.text.en.trim().length > LIMITS.text) add("text.en", "tooLong");
  if (len(item.text.hi) > LIMITS.text) add("text.hi", "tooLong");
  if (len(item.text.mr) > LIMITS.text) add("text.mr", "tooLong");
  if (len(item.help.en) > LIMITS.help) add("help.en", "tooLong");
  if (len(item.help.hi) > LIMITS.help) add("help.hi", "tooLong");
  if (len(item.help.mr) > LIMITS.help) add("help.mr", "tooLong");

  const allowed = EXPECTED_FOR[item.type];
  if (item.expected_answer != null && (!allowed || !allowed.includes(item.expected_answer))) {
    add("expected_answer", "expectedOnlyChoice");
  }
  const numeric = NUMERIC_TYPES.includes(item.type);
  if (!numeric) {
    for (const f of ["range_min", "range_max", "critical_min", "critical_max"]) {
      if (item[f] != null) add(f, "rangeOnlyNumeric");
    }
  } else {
    if (item.range_min != null && item.range_max != null && item.range_min >= item.range_max) {
      add("range_max", "minBelowMax");
    }
    if (item.critical_min != null) {
      if (item.range_min == null) add("critical_min", "criticalMinNeedsMin");
      else if (item.critical_min >= item.range_min) add("critical_min", "criticalMinBelow");
    }
    if (item.critical_max != null) {
      if (item.range_max == null) add("critical_max", "criticalMaxNeedsMax");
      else if (item.critical_max <= item.range_max) add("critical_max", "criticalMaxAbove");
    }
    if (len(item.unit) > LIMITS.unit) add("unit", "tooLong");
  }
  if (item.type === "photos" && (item.max_photos == null || item.max_photos < 2 || item.max_photos > 10)) {
    add("max_photos", "photosCount");
  }
  if (item.type === "multiple_choice") {
    const choices = item.choices || [];
    if (choices.length < 2 || choices.length > 10) add("choices", "choicesCount");
    const seen = new Set();
    choices.forEach((c, i) => {
      const en = c.en.trim();
      if (!en) add(`choices.${i}.en`, "choiceRequired");
      else if (en.length > LIMITS.choice) add(`choices.${i}.en`, "tooLong");
      else if (seen.has(en.toLowerCase())) add(`choices.${i}.en`, "choiceDifferent");
      seen.add(en.toLowerCase());
      if (len(c.hi) > LIMITS.choice) add(`choices.${i}.hi`, "tooLong");
      if (len(c.mr) > LIMITS.choice) add(`choices.${i}.mr`, "tooLong");
    });
  }
  if (item.evidence_rule != null && OWN_EVIDENCE[item.type] === item.evidence_rule) add("evidence_rule", "evidenceOwn");
  if ((OWN_PROOF[item.type] || []).some((k) => (item.proof_requirements || []).includes(k)))
    add("proof_requirements", "evidenceOwn");
  const fails = canFail(item);
  if (item.critical && !fails) add("critical", "criticalNeedsFail");
  if ((item.on_fail.reason || item.on_fail.photo) && !fails) add("on_fail", "onFailNeedsFail");
  if (!Number.isInteger(item.weight) || item.weight < 1 || item.weight > 100) add("weight", "weight");
  if (item.batch_label && item.type !== "text") add("batch_label", "batchOnlyText");
  return out;
}

/** The API body for an item: trimmed text, empty Hindi / Marathi / help as null, only the current type's settings. */
export function toItemInput(item) {
  const clean = (v) => {
    const t = String(v ?? "").trim();
    return t ? t : null;
  };
  // eslint-disable-next-line no-unused-vars
  const { position, references, ...rest } = item;
  return {
    ...rest,
    text: { en: item.text.en.trim(), hi: clean(item.text.hi), mr: clean(item.text.mr) },
    help: { en: clean(item.help.en), hi: clean(item.help.hi), mr: clean(item.help.mr) },
    unit: item.type === "number" ? clean(item.unit) : item.type === "temperature" ? TEMPERATURE_UNIT : null,
    choices:
      item.type === "multiple_choice"
        ? (item.choices || []).map((c) => ({ en: c.en.trim(), hi: clean(c.hi), mr: clean(c.mr) }))
        : null,
  };
}

/** PRD §17 — digits with an optional decimal point and minus sign. Empty → null; bad → NaN. */
export function parseNumber(text) {
  const t = String(text ?? "").trim().replace("−", "-");
  if (!t) return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}
export const numberText = (n) => (n == null ? "" : String(n));

/** "0 to 5 °C", "−18 °C or lower", "63 °C or higher". */
export function rangeText(r, unit) {
  const u = unit && String(unit).trim() ? ` ${String(unit).trim()}` : "";
  const f = (n) => String(n).replace("-", "−");
  if (r.range_min != null && r.range_max != null) return `${f(r.range_min)} to ${f(r.range_max)}${u}`;
  if (r.range_min != null) return `${f(r.range_min)}${u} or higher`;
  if (r.range_max != null) return `${f(r.range_max)}${u} or lower`;
  return null;
}

/** The SOP details form value from a builder page. */
export function detailsFrom(detail) {
  const s = detail.sop;
  return {
    name: s.name,
    department_key: s.department_key,
    description: s.description || "",
    property_ids: s.property_ids,
    expected_minutes: s.expected_minutes == null ? "" : String(s.expected_minutes),
    requires_verification: s.requires_verification,
  };
}

/** Checks the details like the API; returns problem messages by field. */
export function detailsProblems(v) {
  const out = {};
  if (!v.name.trim()) out.name = PROBLEMS.required;
  else if (v.name.trim().length > 120) out.name = PROBLEMS.tooLong;
  if (v.description.trim().length > 1000) out.description = PROBLEMS.tooLong;
  if (v.property_ids.length === 0) out.property_ids = PROBLEMS.properties;
  if (v.expected_minutes.trim()) {
    const n = Number(v.expected_minutes.trim());
    if (!Number.isInteger(n) || n < 1 || n > 1440) out.expected_minutes = PROBLEMS.minutes;
  }
  return out;
}

export function toDetailsInput(v) {
  return {
    name: v.name.trim(),
    department_key: v.department_key,
    description: v.description.trim() || null,
    property_ids: v.property_ids,
    expected_minutes: v.expected_minutes.trim() ? Number(v.expected_minutes.trim()) : null,
    requires_verification: v.requires_verification,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Schedules (PRD §14)
// ---------------------------------------------------------------------------------------------------------------------

export const FREQUENCIES = [
  "daily",
  "selected_weekdays",
  "shift_based",
  "custom_dates",
  "weekly",
  "fortnightly",
  "monthly",
  "quarterly",
  "half_yearly",
  "yearly",
];
export const QUICK_FREQUENCIES = ["daily", "weekly", "fortnightly", "monthly", "quarterly", "half_yearly", "yearly"];
export const FREQUENCY_LABELS = {
  daily: "Daily",
  selected_weekdays: "Selected Weekdays",
  shift_based: "Shift-Based",
  custom_dates: "Custom Dates",
  weekly: "Weekly",
  fortnightly: "Every Two Weeks",
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-Yearly",
  yearly: "Yearly",
};
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
export const WEEKDAY_LABELS = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};
export const WEEKDAY_SHORT = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };

export const WHATSAPP_STATUSES = ["not_invited", "invited", "active", "declined", "unreachable", "opted_out"];
export const WHATSAPP_STATUS_LABELS = {
  not_invited: "Not Invited",
  invited: "Invited",
  active: "Active",
  declined: "Declined",
  unreachable: "Unreachable",
  opted_out: "Opted Out",
};
export const WHATSAPP_TONES = {
  not_invited: "",
  invited: "amber",
  active: "green",
  declined: "red",
  unreachable: "red",
  opted_out: "red",
};
export const LANGUAGE_LABELS = { en: "English", hi: "Hindi", mr: "Marathi" };
export const ROLE_LABELS = {
  owner: "Owner",
  general_manager: "General Manager",
  department_head: "Department Head",
  auditor: "Auditor",
  employee: "Employee",
};
