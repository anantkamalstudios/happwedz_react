import { isRealStreetAddress, normaliseState, pinOutsideState } from "../../../../utils/vendorValidation";

// Storefront completion: the one definition of what a finished listing has.
//
// The sidebar's "Storefront setup" card, the Home "Get your listing live" card
// and the status marks on the Storefront tabs all read this, so the three can
// never disagree. Each section is checked against what is SAVED — the vendor
// account (Business details) and the service record from
// GET /vendor-services/vendor/:vendorId — not against unsaved form state.
//
// `tab` is the Storefront section id (Storefront.jsx menuItems); `field` is an
// optional input to focus there. Weights add up to 100. `required` sections are
// the ones a listing needs before couples can sensibly contact the vendor;
// the rest raise the score but are optional.

const text = (v) =>
  typeof v === "string"
    ? v.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim()
    : v == null
      ? ""
      : String(v).trim();

/** Visible characters of rich text (tags dropped, spaces collapsed): used by the About us counter. */
export const plainTextLength = (v) => text(v).replace(/\s+/g, " ").length;

const filled = (...values) => values.some((v) => text(v) !== "");

const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);

/** The saved map pin is outside the state the listing says it is in. */
const pinIsWrong = (service) => {
  const a = service?.attributes || {};
  const lat = a.latitude ?? a.location?.latitude;
  const lng = a.longitude ?? a.location?.longitude;
  return pinOutsideState({ lat, lng }, a.location?.state);
};

/** Photo URLs on a service record, whichever shape it was saved in. */
export function photoCount(service) {
  const media = service?.media;
  if (Array.isArray(media)) return list(media).length;
  if (media && typeof media === "object") return list(media.gallery).length;
  return 0;
}

function videoCount(service) {
  const media = service?.media;
  const attrs = service?.attributes || {};
  const fromMedia = media && !Array.isArray(media) && typeof media === "object" ? list(media.videos).length : 0;
  return fromMedia + list(attrs.video || attrs.vedio).length;
}

function hasFaqAnswer(faqs) {
  if (!faqs || typeof faqs !== "object") return false;
  return Object.values(faqs).some((ans) => {
    if (ans == null) return false;
    if (Array.isArray(ans)) return ans.filter(Boolean).length > 0;
    if (typeof ans === "object") return Object.keys(ans).length > 0;
    return text(ans) !== "";
  });
}

export const STOREFRONT_SECTIONS = [
  {
    id: "business-details",
    tab: "business",
    label: "Business details",
    todo: "Add your business name, email, mobile and city",
    weight: 15,
    required: true,
    isDone: ({ vendor }) =>
      filled(vendor?.businessName) && filled(vendor?.email) && filled(vendor?.phone) && filled(vendor?.city),
  },
  {
    id: "about",
    tab: "vendor-basic",
    label: "About us",
    todo: "Write a short About us",
    weight: 15,
    required: true,
    isDone: ({ service }) => text(service?.attributes?.about_us).length > 0,
  },
  {
    id: "subcategory",
    tab: "vendor-basic",
    label: "Primary subcategory",
    todo: "Choose your primary subcategory",
    weight: 10,
    required: true,
    isDone: ({ service, vendor }) => !!(service?.vendor_subcategory_id || vendor?.vendor_subcategory_id),
  },
  {
    id: "photos",
    tab: "photos",
    label: "Photos",
    todo: "Add photos of your work",
    weight: 15,
    required: true,
    isDone: ({ service }) => photoCount(service) > 0,
  },
  {
    id: "contact",
    tab: "vendor-contact",
    label: "Contact details",
    todo: "Add the phone or email couples should use",
    weight: 10,
    required: true,
    isDone: ({ service }) => {
      const c = service?.attributes?.contact || {};
      return filled(c.phone, c.email);
    },
  },
  {
    id: "location",
    tab: "vendor-location",
    field: "address",
    label: "Location",
    todo: "Add your street address, city and state",
    weight: 10,
    required: true,
    isDone: ({ service }) => {
      const a = service?.attributes || {};
      const where = { city: a.city, state: a.location?.state, pincode: a.location?.pincode };
      // A "street" that only repeats the city and state does not count.
      const street = [a.address, a.venue_master?.identity?.exact_location_text].some((s) =>
        isRealStreetAddress(text(s), where),
      );
      return street && filled(a.city) && filled(a.location?.state) && !pinIsWrong(service);
    },
    todoFor: ({ service }) =>
      pinIsWrong(service)
        ? `Move your map pin: it is outside ${normaliseState(service.attributes.location.state)}`
        : null,
  },
  {
    id: "pricing",
    tab: "vendor-pricing",
    label: "Pricing",
    todo: "Add a starting price or a package",
    weight: 10,
    required: true,
    isDone: ({ service }) => {
      const a = service?.attributes || {};
      return (
        filled(a.starting_price, a.price_range?.min, a.veg_price, a.non_veg_price) || list(a.packages).length > 0
      );
    },
  },
  {
    id: "policies",
    tab: "vendor-policies",
    label: "Policies",
    todo: "Add your cancellation or payment terms",
    weight: 5,
    required: false,
    isDone: ({ service }) => {
      const a = service?.attributes || {};
      return filled(a.cancellation_policy, a.refund_policy, a.payment_terms);
    },
  },
  {
    id: "faq",
    tab: "faq",
    label: "FAQs",
    todo: "Answer a few common questions",
    weight: 5,
    required: false,
    // Answers are saved in their own table (GET /faq-answers/:vendorId), not on
    // the service record; older listings have them there.
    isDone: ({ service, faqAnswers }) =>
      list(faqAnswers).some((row) => hasFaqAnswer({ a: row.answer })) ||
      hasFaqAnswer(service?.faqs) ||
      hasFaqAnswer(service?.attributes?.faqs),
  },
  {
    id: "videos",
    tab: "videos",
    label: "Videos",
    todo: "Add a video",
    weight: 5,
    required: false,
    isDone: ({ service }) => videoCount(service) > 0,
  },
];

/**
 * @param {{ vendor?: object|null, service?: object|null, faqAnswers?: Array<object> }} data
 * @returns {{ percent: number, items: Array<object>, requiredLeft: number }}
 */
export function evaluateStorefront({ vendor = null, service = null, faqAnswers = [] } = {}) {
  const items = STOREFRONT_SECTIONS.map(({ isDone, todoFor, ...section }) => {
    const saved = { vendor, service, faqAnswers };
    let done = false;
    let todo = section.todo;
    try {
      done = !!isDone(saved);
      if (!done && todoFor) todo = todoFor(saved) || todo;
    } catch {
      done = false;
    }
    return { ...section, todo, done };
  });
  const total = items.reduce((sum, s) => sum + s.weight, 0);
  const earned = items.reduce((sum, s) => sum + (s.done ? s.weight : 0), 0);
  const percent = total ? Math.round((earned / total) * 100) : 0;
  const requiredLeft = items.filter((s) => s.required && !s.done).length;
  return { percent, items, requiredLeft };
}

/**
 * Status of each Storefront tab: "done" when every section on it is done,
 * "todo" when a required one is not, null when only optional ones are open.
 */
export function tabStatuses(items) {
  const byTab = {};
  for (const s of items) (byTab[s.tab] ||= []).push(s);
  const out = {};
  for (const [tab, sections] of Object.entries(byTab)) {
    if (sections.every((s) => s.done)) out[tab] = "done";
    else if (sections.some((s) => s.required && !s.done)) out[tab] = "todo";
    else out[tab] = null;
  }
  return out;
}

/** Dashboard link that opens a Storefront section (and focuses a field). */
export function storefrontLink(item) {
  const params = new URLSearchParams({ section: item.tab });
  if (item.field) params.set("field", item.field);
  return `/vendor-dashboard/vendor-store-front?${params}`;
}
