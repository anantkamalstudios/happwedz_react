// Plain rules of the venue cleaning screens (Cleanliness Track), without React so they can be tested.

export const LANGUAGES = { en: "English", hi: "Hindi", mr: "Marathi" };
export const COMPANY_TYPES = { caterer: "Caterer", decorator: "Decorator" };

/** The client's suggested starting values; the vendor can change all of them. */
export const DEFAULT_RULES = {
  venue_type: "wedding_venue",
  deadline_minutes: 120,
  reminder_minutes: 15,
  max_reminders: 4,
  quiet_from: "22:00",
  quiet_to: "07:00",
  owner_phone: null,
  owner_language: "en",
  supervisor_employee_id: null,
};

/** Areas offered with one tap while none is added yet. */
export const COMMON_AREAS = ["Lawn", "Hall", "Stage", "Kitchen", "Dining area", "Washrooms", "Rooms", "Parking"];

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

/** "2 hours", "1 hour 30 min", "45 min" */
export function minutesText(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  const hours = h ? `${h} ${h === 1 ? "hour" : "hours"}` : "";
  return [hours, m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** Green (clean), red (not clean, or late without a photo) or grey (waiting), with the words for it. */
export function areaState(task) {
  if (task.status === "clean") return { tone: "green", text: "Clean" };
  if (task.status === "with_owner" && task.owner_reason === "person_check" && !task.closed)
    return { tone: "grey", text: "Photos to check" };
  if (task.status === "with_owner") return { tone: "red", text: task.closed ? "Closed, not clean" : "Not cleaned" };
  if (task.status === "not_clean") return { tone: "red", text: "Not clean" };
  if (task.late) return { tone: "red", text: "Photo missing" };
  return { tone: "grey", text: "Waiting" };
}

/** What is still to do before the first event can be booked. */
export function setupSteps(overview) {
  const areas = overview.areas.filter((a) => a.active);
  const companies = overview.companies.filter((c) => c.active);
  const wa = overview.whatsapp;
  return [
    // Without the owner's number nobody hears about photos to check.
    {
      id: "rules",
      tab: "rules",
      label: "Check the cleaning rules and add your WhatsApp number",
      done: Boolean(overview.settings?.owner_phone),
    },
    {
      id: "areas",
      tab: "areas",
      label: "Add your areas, each with a clean photo",
      done: areas.length > 0 && areas.every((a) => a.photos.length > 0),
    },
    {
      id: "people",
      tab: "companies",
      label: "Add a caterer or decorator with a manager, or daily cleaning for your staff",
      done: companies.some((c) => c.managers.some((m) => m.active)) || overview.routines.some((r) => r.active),
    },
    {
      id: "whatsapp",
      tab: "whatsapp",
      label: wa.connected
        ? `Get the WhatsApp messages approved (${wa.templates_approved} of ${wa.templates_total})`
        : "Connect WhatsApp",
      done: wa.connected && wa.templates_approved >= wa.templates_total,
    },
  ];
}

/** The photos of one area side by side: the clean photo, before the work, and the newest one after it. */
export function photoRows(task) {
  const newest = (stage, spotId, sentOnly) =>
    task.photos
      .filter((p) => p.stage === stage && p.spot_id === spotId && (!sentOnly || p.sent))
      .sort((a, b) => (a.uploaded_at < b.uploaded_at ? 1 : -1))[0] || null;
  return task.clean_photos.map((c, i) => ({
    spotId: c.id,
    label: c.label || (task.clean_photos.length > 1 ? `View ${i + 1}` : ""),
    before: newest("before", c.id, false),
    after: newest("after", c.id, true),
  }));
}

/** Changing a list of ids with a tick box. */
export const toggled = (list, id, on) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));
