// Shared bits of the Hygiene set-up wizard (HygieneTrack's kitchen set-up for food businesses:
// opspilot-web/src/features/onboarding/kitchen/*, opspilot-api/src/modules/onboarding/kitchen.ts).
// A HappyWedz venue is always a "Banquet / Event Venue" (banquet_event_venue), which HygieneTrack sets up
// as the "event" kitchen kind.
import { hygieneError } from "../hygieneApi";

export const BUSINESS_TYPE = "banquet_event_venue";
export const KIND = "event";

/** The steps of the wizard, in order (HygieneTrack's eight, with Connect WhatsApp before going live). */
export const STEPS = [
  { key: "type", label: "Your Business" },
  { key: "size", label: "Size & Turnover" },
  { key: "licence", label: "FSSAI Licence" },
  { key: "equipment", label: "Equipment" },
  { key: "staff", label: "Team" },
  { key: "modules", label: "Modules" },
  { key: "whatsapp", label: "Connect WhatsApp" },
  { key: "plan", label: "Go Live" },
];
export const TOTAL = STEPS.length;

/** The plan is off (HygieneTrack's 402 subscription_required) or the organisation is suspended. */
export const isPlanOff = (err) => {
  const code = err?.response?.data?.error?.code || err?.response?.data?.code;
  return err?.response?.status === 402 || code === "subscription_required" || code === "organisation_suspended";
};

export const PLAN_OFF_TEXT =
  "Your Cleanliness Track plan is not active. Renew or upgrade your HappyWedz plan to continue.";

/** A readable message for any failed call. */
export const errText = (err, fallback) => (isPlanOff(err) ? PLAN_OFF_TEXT : hygieneError(err, fallback));

/** Field errors of a 400 validation_error ({ path: message }). */
export { fieldErrors } from "../hygieneApi";

/** The default shift pattern for a number of shifts a day (HygieneTrack type-step.tsx). */
export function defaultShifts(count) {
  const patterns = {
    1: [["Day", "07:00", "23:00"]],
    2: [
      ["Morning", "07:00", "15:00"],
      ["Evening", "15:00", "23:00"],
    ],
    3: [
      ["Morning", "06:00", "14:00"],
      ["Evening", "14:00", "22:00"],
      ["Night", "22:00", "06:00"],
    ],
    4: [
      ["Early", "06:00", "12:00"],
      ["Midday", "12:00", "18:00"],
      ["Evening", "18:00", "00:00"],
      ["Night", "00:00", "06:00"],
    ],
  };
  return (patterns[Math.min(4, Math.max(1, count))] || []).map(([name, start_time, end_time]) => ({
    name,
    start_time,
    end_time,
  }));
}

export const GEOFENCE_DEFAULT = 150;

/** The whole card input of an existing outlet, with changes (PUT /onboarding/properties/:id). */
export function cardInput(card, patch = {}) {
  return {
    name: card.name,
    address: card.address,
    city: card.city,
    state: card.state,
    country: card.country,
    time_zone: card.time_zone,
    opening_hours: card.opening_hours,
    shifts: (card.shifts || []).map((s) => ({ name: s.name, start_time: s.start_time, end_time: s.end_time })),
    latitude: card.latitude,
    longitude: card.longitude,
    geofence_radius_m: card.geofence_radius_m,
    place_id: card.place_id,
    ...patch,
  };
}

/** HygieneTrack's mobile number rule (features/auth/validation.ts). */
export function mobileProblem(value) {
  if (!String(value || "").trim()) return "This field is required.";
  const compact = value.replace(/[\s\-().]/g, "");
  return /^0?[6-9]\d{9}$/.test(compact) || /^\+[1-9]\d{7,14}$/.test(compact)
    ? null
    : "Enter a valid mobile number.";
}

/** The kitchen areas of an event kitchen (HygieneTrack AREA_DEFAULTS.event). */
export const EVENT_AREAS = ["Central Kitchen", "Store", "Wash Area", "Loading Area"];

/** The five turnover pills, each with the stored band and the licence it points to (FSSAI, April 2026). */
export const TURNOVER_PILLS = [
  { key: "under_50l", label: "Under ₹50 L", band: "up_to_1_5_crore", licence: "registration" },
  { key: "50l_1_5cr", label: "₹50 L – 1.5 Cr", band: "up_to_1_5_crore", licence: "registration" },
  { key: "1_5_20cr", label: "₹1.5 – 20 Cr", band: "up_to_50_crore", licence: "state" },
  { key: "20_50cr", label: "₹20 – 50 Cr", band: "up_to_50_crore", licence: "state" },
  { key: "above_50cr", label: "Above ₹50 Cr", band: "above_50_crore", licence: "central" },
];

export const LICENCE_TYPES = { registration: "Registration", state: "State Licence", central: "Central Licence" };

export const ROLES = [
  ["cook", "Cook / Chef"],
  ["cleaner", "Cleaner / Helper"],
  ["store", "Store Keeper / Receiver"],
  ["supervisor", "Supervisor"],
  ["driver", "Driver / Dispatcher"],
  ["manager", "Manager"],
];
export const LANGUAGES = [
  ["en", "English"],
  ["hi", "हिंदी"],
  ["mr", "मराठी"],
];

export const MODULES = [
  ["licence_vault", "Licence & Document Vault"],
  ["cleaning", "Cleaning & Sanitation"],
  ["water", "Water Quality"],
  ["receiving", "Receiving & Suppliers"],
  ["storage_temperature", "Storage & Temperature"],
  ["cook_cool", "Cook, Cool, Reheat, Hold"],
  ["pest", "Pest Control"],
  ["staff_health", "Staff Health & Hygiene"],
  ["training", "Training & FoSTaC"],
  ["allergens_complaints", "Allergens & Complaints"],
  ["score_audit", "47-Point Score & Audit"],
  ["reports", "Reports & Inspector Pack"],
];

export const FREQUENCIES = {
  every_shift: "Every Shift",
  three_times_daily: "3 Times A Day",
  every_batch: "Every Batch",
  every_service: "Every Service",
  every_delivery: "Every Delivery",
  every_dispatch: "Every Dispatch",
  every_event: "Every Event",
  daily: "Daily",
  weekly: "Weekly",
  every_15_days: "Every 15 Days",
  monthly: "Monthly",
  every_3_months: "Every 3 Months",
  every_6_months: "Every 6 Months",
  yearly: "Yearly",
};

const plural = (n, one, other) => (n === 1 ? one : other);

/** The wording of one calendar task (HygieneTrack messages onboarding.kitchen.tasks). */
export function taskText(task) {
  const count = task?.params?.count ?? 0;
  const names = task?.params?.names ? `${task.params.names.join(", ")}${task.params.more ? "…" : ""}` : "";
  switch (task?.key) {
    case "health_hygiene":
      return `Health declaration and hygiene check for ${
        count === 0 ? "each staff member" : `${count} ${plural(count, "staff member", "staff members")}`
      }`;
    case "area_cleaning":
      return `Cleaning with photo in ${count} ${plural(count, "area", "areas")}: ${names}`;
    case "waste_bins":
      return "Wet Waste Removed, Bins Closed";
    case "handwash":
      return "Hand-wash point stocked with soap and towels";
    case "cold_temperatures":
      return `Temperature of ${count} fridge/freezer ${plural(count, "unit", "units")} (5 °C / −18 °C)`;
    case "cooking":
      return "Cooking Core Temperature Of High-Risk Food";
    case "cooling":
      return "Cooling timer: 21 °C in 2 h, 5 °C in 6 h";
    case "reheating":
      return "Reheating Once To 75 °C";
    case "thawing":
      return "Thawing Log With 12-Hour Use-By";
    case "hot_holding":
      return "Hot holding at 65 °C or above, 2-hour timer";
    case "receiving":
      return "Receiving Check: Supplier, Expiry, Temperature, Vehicle";
    case "transport":
      return "Transport Temperature And 2-Hour Delivery Check";
    case "event_file":
      return "Event file: venue, water source, generator, waste plan";
    case "storage":
      return "Storage check: food covered, labelled, off the floor, FIFO";
    case "chlorine":
      return "Chlorine sanitising of boards (50 / 100 ppm)";
    case "frying_oil":
      return `Frying oil check for ${count} ${plural(count, "fryer", "fryers")}`;
    case "supervisor_signoff":
      return "Supervisor Sign-Off Of The Day's Tasks";
    case "pest_traps":
      return "Pest Trap And Signs-Of-Pests Check";
    case "deep_cleaning":
      return "Deep Cleaning: Walls, Exhausts, Drains";
    case "pest_contractor":
      return "Dry Store Pest Control By Contractor";
    case "premises":
      return "Premises And Equipment Condition Check";
    case "exhaust":
      return "Exhaust Filters And Ventilation Cleaning";
    case "self_audit":
      return "Self-Audit With The 47-Point Checklist";
    case "lighting_training":
      return "Lighting check (lux) and refresher training review";
    case "water_test":
      return "Drinking Water Lab Test (IS 10500)";
    case "water_tank":
      return "Water Tank Cleaning With Photos";
    case "calibration":
      return "Thermometer Calibration";
    case "medical":
      return `Medical fitness certificate for ${
        count === 0 ? "each food handler" : `${count} ${plural(count, "food handler", "food handlers")}`
      }`;
    case "licence_display":
      return "Licence Details And Display Check";
    case "haccp":
      return "Food Safety Programme / HACCP Review";
    default:
      return String(task?.key || "").replace(/_/g, " ");
  }
}

/** Which steps are saved (HygieneTrack kitchen/wizard.tsx stepsDone; the plan: HappyWedz access is on). */
export function stepsDone(kitchen, { planActive, whatsappConnected }) {
  const s = kitchen?.steps || {};
  return {
    type: Boolean(s.business && kitchen?.property),
    size: Boolean(s.outlet),
    licence: Boolean(s.licence),
    equipment: Boolean(s.equipment),
    staff: Boolean(s.staff),
    modules: Boolean(s.modules),
    whatsapp: Boolean(whatsappConnected),
    plan: Boolean(s.live),
    _planActive: Boolean(planActive),
  };
}

export const when = (iso) => {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
};
