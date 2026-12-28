import {
  normaliseGuestPricing,
  normaliseOffers,
  offerAmount,
  offerApplies,
  readAmount,
} from "./guestPricing";

/**
 * Prices a couple can choose between: the vendor's packages, and the venue on
 * rent. One function prices the page estimate, the enquiry and the draft
 * quotation.
 *
 * happywedz-backend-new/src/services/priceOptions.js is a copy of this file
 * for the server. Change both together; both test suites check the same example.
 */

export const GST_RATES = [0, 5, 12, 18, 28];
export const MAX_GUESTS = 10000;

const text = (value) => String(value ?? "").trim();
const isBlank = (value) => text(value) === "";
const percent = (value) => Math.min(100, readAmount(value) || 0);
const list = (value) => (Array.isArray(value) ? value.filter((v) => v && typeof v === "object") : []);

/** The report's formula. Money in rupees. */
export const calculatePrice = ({
  option,
  guests,
  shifts = 1,
  addOns = [],
  outsideFees = [],
  offer = 0,
  gstPercent = 0,
}) => {
  const sum = (items) => items.reduce((total, item) => total + item.amount, 0);
  const extraGuests = Math.max(0, guests - option.guestsIncluded);
  const oneShift = option.basePrice + extraGuests * option.extraGuestPrice;
  const laterShift = Math.round(oneShift * (1 - option.extraShiftDiscount / 100));
  const mainPrice = oneShift + laterShift * (shifts - 1);
  const shiftCharges = sum(option.chargesPerShift) * shifts;
  const subtotal = mainPrice + shiftCharges + sum(addOns) + sum(outsideFees);
  const beforeGst = Math.max(0, subtotal - offer);
  const gst = Math.round((beforeGst * gstPercent) / 100);
  return { extraGuests, oneShift, laterShift, mainPrice, shiftCharges, subtotal, beforeGst, gst, total: beforeGst + gst };
};

/** How an extra is charged. Older extras say it only in words ("Per Person Charge"). */
export const extraUnit = (extra) => {
  if (["event", "guest", "shift"].includes(extra?.unit)) return extra.unit;
  const words = `${extra?.name || ""} ${extra?.description || ""}`;
  return /\bper[\s-]*(person|guest|plate|head|pax)\b/i.test(words) ? "guest" : "event";
};

const chargeCondition = (charge) => {
  const explicit = text(charge?.condition);
  if (explicit) return explicit;
  const words = `${charge?.name || ""} ${charge?.description || ""}`;
  return /\b(?:ac|air[- ]?conditioning)\b/i.test(words) && /\b(?:charge|fee|banquet)\b/i.test(words)
    ? "Morning function in the AC hall"
    : "";
};

const readCharges = (raw) =>
  list(raw)
    .map((c) => ({ name: text(c.name), amount: readAmount(c.amount) || 0, condition: chargeCondition(c), description: text(c.description) }))
    .filter((c) => c.name && c.amount);

const readExtras = (raw) =>
  list(raw)
    .map((e) => ({ name: text(e.name), description: text(e.description), amount: readAmount(e.amount) || 0, unit: extraUnit(e) }))
    .filter((e) => e.name && e.amount);

const readOutside = (raw) => ({ allowed: Boolean(raw?.allowed), charge: readAmount(raw?.charge) || 0 });

/** Percent off the 2nd and later shifts: the option's own, else the given default. */
const shiftDiscount = (own, venueWide) => (isBlank(own) ? venueWide : percent(own));

/**
 * Every option that can be priced. A package needs a price and the guests it
 * includes; older packages without that keep showing as plain cards.
 * `charges` / `extras` left undefined on a package means "use the venue's own".
 */
export const priceOptions = (attributes) => {
  const attrs = attributes || {};
  const venueDiscount = percent(normaliseGuestPricing(attrs.guest_pricing).extraDayDiscountPercent);

  const packages = list(attrs.packages)
    .map((p, index) => ({
      type: "package",
      id: text(p.id) || `package-${index}`,
      index,
      name: text(p.name) || `Package ${index + 1}`,
      description: text(p.description),
      basePrice: readAmount(p.price) || 0,
      guestsIncluded: Math.round(readAmount(p.guestsIncluded) || 0),
      extraGuestPrice: readAmount(p.extraGuestPrice) || 0,
      extraShiftDiscount: shiftDiscount(p.extraShiftDiscount, venueDiscount),
      applyOffers: p.applyOffers !== false,
      chargesPerShift: readCharges(p.charges === undefined ? attrs.essential_extras : p.charges),
      extras: readExtras(p.extras === undefined ? attrs.optional_extras : p.extras),
      maxGuests: MAX_GUESTS,
      details: p,
    }))
    .filter((p) => p.basePrice > 0 && p.guestsIncluded > 0);

  const rentals = list(attrs.rental_options)
    .map((r, index) => ({
      type: "venue_rent",
      id: text(r.id) || `rent-${index}`,
      index,
      name: text(r.name) || `Venue on rent ${index + 1}`,
      description: text(r.inclusions),
      basePrice: readAmount(r.price) || 0,
      guestsIncluded: 0,
      extraGuestPrice: 0,
      extraShiftDiscount: shiftDiscount(r.extraShiftDiscount, 0),
      applyOffers: r.applyOffers === true,
      chargesPerShift: readCharges(r.charges),
      extras: readExtras(r.extras),
      maxGuests: Math.min(MAX_GUESTS, Math.round(readAmount(r.maxGuests) || MAX_GUESTS)),
      deposit: readAmount(r.deposit) || 0,
      outsideCaterer: readOutside(r.outsideCaterer),
      outsideDecorator: readOutside(r.outsideDecorator),
      details: r,
    }))
    .filter((r) => r.basePrice > 0);

  return [...packages, ...rentals];
};

export const findOption = (attributes, selection) => {
  const options = priceOptions(attributes).filter((o) => o.type === selection?.type);
  return options.find((o) => o.id === selection.id) || options.find((o) => o.name === selection.name) || null;
};

/** The vendor's GST rate, or null when they have not set one. */
export const gstRate = (attributes) => {
  const raw = attributes?.gst_percent;
  if (isBlank(raw)) return null;
  const rate = Number(raw);
  return GST_RATES.includes(rate) ? rate : null;
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Price what a couple picked:
 * { type, id, name, guests, shifts, charges: [names of conditional charges],
 *   addOns: [names], outsideCaterer, outsideDecorator }
 *
 * Returns { ok: false, error } when it cannot be priced, else every line and
 * the totals.
 */
export const priceSelection = (attributes, selection) => {
  const option = findOption(attributes, selection);
  if (!option) return { ok: false, error: "This option is no longer available." };

  const guests = Math.round(readAmount(selection.guests) || 0);
  if (!guests) return { ok: false, option, error: "Enter your guest count." };
  if (guests > option.maxGuests) {
    return { ok: false, option, error: `${option.name} is for at most ${option.maxGuests} guests.` };
  }
  if (option.type === "package" && guests > option.guestsIncluded && !option.extraGuestPrice) {
    return { ok: false, option, error: `Ask the vendor for a price above ${option.guestsIncluded} guests.` };
  }
  const maxShifts = normaliseGuestPricing(attributes?.guest_pricing).maxDays || 1;
  const shifts = Math.min(maxShifts, Math.max(1, Math.round(readAmount(selection.shifts) || 1)));

  const picked = (names, name) => Array.isArray(names) && names.includes(name);
  const charges = option.chargesPerShift.filter((c) => !c.condition || picked(selection.charges, c.name));
  const times = { event: 1, guest: guests, shift: shifts };
  const addOns = option.extras
    .filter((e) => picked(selection.addOns, e.name))
    .map((e) => ({ ...e, rate: e.amount, quantity: times[e.unit], amount: e.amount * times[e.unit] }));
  const outsideFees = [];
  if (selection.outsideCaterer && option.outsideCaterer?.allowed) {
    outsideFees.push({ name: "Outside caterer", amount: option.outsideCaterer.charge });
  }
  if (selection.outsideDecorator && option.outsideDecorator?.allowed) {
    outsideFees.push({ name: "Outside decorator", amount: option.outsideDecorator.charge });
  }

  const gstPercent = gstRate(attributes);
  const price = (offer) =>
    calculatePrice({
      option: { ...option, chargesPerShift: charges },
      guests, shifts, addOns, outsideFees, offer, gstPercent: gstPercent || 0,
    });

  // The single best offer that applies, off the subtotal, before GST.
  const { subtotal } = price(0);
  let offer = null;
  if (option.applyOffers) {
    normaliseOffers(attributes?.discount_offers)
      .filter((o) => offerApplies(o, guests, shifts))
      .forEach((o) => {
        const amount = offerAmount(o, subtotal);
        if (amount > (offer?.amount || 0)) offer = { label: text(o.label) || "Offer", amount };
      });
  }
  const totals = price(offer?.amount || 0);

  const lines = [
    {
      label: option.type === "package" ? `${option.name} (${option.guestsIncluded} guests)` : option.name,
      quantity: 1, rate: option.basePrice, amount: option.basePrice,
    },
  ];
  const add = (label, quantity, rate) => lines.push({ label, quantity, rate, amount: quantity * rate });
  if (option.type === "package" && totals.extraGuests) add("Extra guests", totals.extraGuests, option.extraGuestPrice);
  if (shifts > 1) {
    const off = option.extraShiftDiscount ? ` (${option.extraShiftDiscount}% off)` : "";
    add(`Extra shift${off}`, shifts - 1, totals.laterShift);
  }
  charges.forEach((c) => add(`${c.name} (per shift)`, shifts, c.amount));
  addOns.forEach((e) => add(e.name, e.quantity, e.rate));
  outsideFees.forEach((f) => add(f.name, 1, f.amount));

  return {
    ok: true,
    option,
    guests,
    shifts,
    lines,
    subtotal: totals.subtotal,
    offer,
    beforeGst: totals.beforeGst,
    gstPercent,
    gst: totals.gst,
    total: totals.total,
    deposit: option.deposit || 0,
    summary: `${option.name}, ${plural(guests, "guest")}, ${plural(shifts, "shift")}`,
  };
};

/** The one-shift price at each guest count, worked out from the package's three numbers. */
export const guestTable = (option, upTo = 500) => {
  if (option.type !== "package") return [];
  const counts = [option.guestsIncluded];
  if (option.extraGuestPrice) {
    for (let n = (Math.floor(option.guestsIncluded / 50) + 1) * 50; n <= upTo; n += 50) counts.push(n);
  }
  return counts.map((guests) => ({
    guests,
    price: Math.round(option.basePrice + (guests - option.guestsIncluded) * option.extraGuestPrice),
  }));
};
