/**
 * Guest-count package pricing.
 *
 * A vendor fills in a price for each guest-count slab (50, 100, 150 ... 500+).
 * The price can be "per plate" (multiplied by the guest count) or a flat
 * package price for that slab. The quote is then multiplied by the number of
 * event days / shifts, with an optional discount on the extra days, and any
 * discount offer the booking qualifies for.
 *
 * Both the vendor's editor and the public vendor page use the functions here,
 * so the number a vendor sees while typing is the number a couple sees.
 */

export const GUEST_SLABS = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];

export const MAX_EVENT_DAYS = 7;

export const slabLabel = (guests) =>
  Number(guests) >= 500 ? "500+ guests" : `Up to ${guests} guests`;

/** Read a money-ish value typed into a form. Blank/garbage → null. */
export const readAmount = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value).trim();
  // A minus sign would be dropped below and turn -5 into 5, so refuse it here.
  if (text.includes("-")) return null;
  // Pick out the first number rather than stripping the other characters:
  // stripping turns "Rs. 45000" into ".45000", which reads as 45 paise.
  const match = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
};

export const emptyGuestPricing = () => ({
  mode: "per_plate", // "per_plate" | "package"
  tiers: GUEST_SLABS.map((guests) => ({ guests, price: "" })),
  multiplyByDays: true,
  maxDays: 3,
  extraDayDiscountPercent: "",
  note: "",
});

/** Accept whatever is stored (or nothing) and return a usable object. */
export const normaliseGuestPricing = (raw) => {
  const base = emptyGuestPricing();
  if (!raw || typeof raw !== "object") return base;
  const stored = Array.isArray(raw.tiers) ? raw.tiers : [];
  const byGuests = new Map(
    stored
      .filter((t) => t && readAmount(t.guests) !== null)
      .map((t) => [Number(readAmount(t.guests)), t.price])
  );
  return {
    mode: raw.mode === "package" ? "package" : "per_plate",
    tiers: GUEST_SLABS.map((guests) => ({
      guests,
      price:
        byGuests.has(guests) && byGuests.get(guests) !== null
          ? String(byGuests.get(guests) ?? "")
          : "",
    })),
    multiplyByDays: raw.multiplyByDays !== false,
    maxDays: readAmount(raw.maxDays)
      ? Math.min(MAX_EVENT_DAYS, Math.round(readAmount(raw.maxDays)))
      : base.maxDays,
    extraDayDiscountPercent:
      raw.extraDayDiscountPercent === 0 || raw.extraDayDiscountPercent
        ? String(raw.extraDayDiscountPercent)
        : "",
    note: typeof raw.note === "string" ? raw.note : "",
  };
};

/** Only the slabs the vendor actually priced. */
export const filledTiers = (pricing) =>
  (pricing?.tiers || []).filter((t) => readAmount(t.price) !== null);

export const hasGuestPricing = (pricing) => filledTiers(pricing).length > 0;

/** The slab that covers this many guests (the smallest one that fits). */
export const tierForGuests = (pricing, guests) => {
  const want = readAmount(guests);
  const tiers = filledTiers(pricing);
  if (!tiers.length) return null;
  if (want === null) return tiers[0];
  const fitting = tiers.find((t) => Number(t.guests) >= want);
  return fitting || tiers[tiers.length - 1];
};

export const normaliseOffers = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .filter((o) => o && typeof o === "object")
    .map((o) => ({
      label: o.label || "",
      type: o.type === "flat" ? "flat" : "percent",
      value: o.value === 0 || o.value ? String(o.value) : "",
      minGuests: o.minGuests === 0 || o.minGuests ? String(o.minGuests) : "",
      minDays: o.minDays === 0 || o.minDays ? String(o.minDays) : "",
    }));

export const offerApplies = (offer, guests, days) => {
  if (readAmount(offer.value) === null) return false;
  const minGuests = readAmount(offer.minGuests);
  const minDays = readAmount(offer.minDays);
  if (minGuests !== null && (readAmount(guests) || 0) < minGuests) return false;
  if (minDays !== null && (readAmount(days) || 1) < minDays) return false;
  return true;
};

export const offerAmount = (offer, subtotal) => {
  const value = readAmount(offer.value) || 0;
  if (offer.type === "flat") return Math.min(subtotal, value);
  return Math.round((subtotal * Math.min(value, 100)) / 100);
};

/**
 * Work out a quote. Returns null when the vendor has not priced any slab.
 * `offers` is optional; the single best-value offer that applies is used.
 */
/**
 * Essential and optional extras, as the vendor editor stores them.
 *
 * Shape is { name, description, amount }. An extra with neither a name nor a
 * figure is a blank row the vendor never filled in, and is dropped rather
 * than shown to a couple as an unnamed charge.
 */
export const normaliseExtras = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .map((extra) => ({
      name: String(extra?.name || "").trim(),
      description: String(extra?.description || "").trim(),
      amount: readAmount(extra?.amount) || 0,
      condition: String(extra?.condition || "").trim() || (/\b(?:ac|air[- ]?conditioning)\b/i.test(`${extra?.name || ""} ${extra?.description || ""}`) && /\b(?:charge|fee|banquet)\b/i.test(`${extra?.name || ""} ${extra?.description || ""}`) ? "Morning function in the AC hall" : ""),
    }))
    .filter((extra) => extra.name || extra.amount);

export const extrasTotal = (extras) =>
  normaliseExtras(extras).reduce((sum, extra) => sum + extra.amount, 0);

export const quoteForGuests = (pricing, offers, guests, days, extras) => {
  const tier = tierForGuests(pricing, guests);
  if (!tier) return null;

  const tierPrice = readAmount(tier.price) || 0;
  const guestCount = readAmount(guests) || Number(tier.guests);
  const dayCount = pricing.multiplyByDays
    ? Math.max(1, Math.min(MAX_EVENT_DAYS, Math.round(readAmount(days) || 1)))
    : 1;

  const perDay =
    pricing.mode === "per_plate"
      ? Math.round(tierPrice * guestCount)
      : Math.round(tierPrice);

  const extraDayDiscount = Math.min(
    100,
    readAmount(pricing.extraDayDiscountPercent) || 0
  );
  const extraDays = dayCount - 1;
  const extraDaysTotal = Math.round(
    perDay * extraDays * (1 - extraDayDiscount / 100)
  );
  const subtotal = perDay + extraDaysTotal;

  // Net Pricing: what the couple actually owes before any discount.
  //
  // The client's words were "Fixed pricing + Essential Extras = Net Pricing".
  // Essential extras are the ones there is no choosing about - a caterer's
  // service charge, a venue's cleaning fee - so leaving them out of the
  // headline produced a figure nobody could ever pay. They used to render as
  // a decorative list beside a total that ignored them.
  //
  // Optional extras stay OUT of the figure and are returned separately, to be
  // offered as add-ons. The client's formula names only essential ones.
  // Conditional charges must not be silently included in every estimate. The
  // package picker exposes them as an explicit choice; legacy guest pricing
  // keeps them out until the vendor has supplied that context.
  const essentialExtras = normaliseExtras(extras?.essential).filter((extra) => !extra.condition);
  const essentialExtrasTotal = essentialExtras.reduce((sum, e) => sum + e.amount, 0);
  const netSubtotal = subtotal + essentialExtrasTotal;

  // Offers come off the net figure, not the bare base. "10% off" against a
  // number the couple never sees would be a smaller discount than the words
  // promise. With no essential extras netSubtotal equals subtotal, so every
  // vendor priced before today keeps exactly the total they had.
  const applicable = normaliseOffers(offers).filter((o) =>
    offerApplies(o, guestCount, dayCount)
  );
  let bestOffer = null;
  let discount = 0;
  applicable.forEach((offer) => {
    const amount = offerAmount(offer, netSubtotal);
    if (amount > discount) {
      discount = amount;
      bestOffer = offer;
    }
  });

  return {
    tier,
    guestCount,
    dayCount,
    perDay,
    extraDays,
    extraDaysTotal,
    extraDayDiscount,
    subtotal,
    essentialExtras,
    essentialExtrasTotal,
    netSubtotal,
    optionalExtras: normaliseExtras(extras?.optional),
    discount,
    offer: bestOffer,
    total: Math.max(0, netSubtotal - discount),
  };
};

/**
 * Shrink a form's guest pricing down to what is worth storing: the priced
 * slabs only. Returns undefined when the vendor has not priced anything, so
 * the key is simply left out of the payload.
 */
export const serialiseGuestPricing = (raw) => {
  const pricing = normaliseGuestPricing(raw);
  const tiers = filledTiers(pricing).map((tier) => ({
    guests: Number(tier.guests),
    price: readAmount(tier.price),
  }));
  if (!tiers.length) return undefined;
  return {
    mode: pricing.mode,
    tiers,
    multiplyByDays: pricing.multiplyByDays,
    maxDays: pricing.maxDays,
    extraDayDiscountPercent: readAmount(pricing.extraDayDiscountPercent) || 0,
    note: pricing.note || "",
  };
};

/** Drop offers with no name or no usable value. */
export const serialiseOffers = (raw) =>
  normaliseOffers(raw)
    .filter((offer) => offer.label.trim() && readAmount(offer.value) !== null)
    .map((offer) => ({
      label: offer.label.trim(),
      type: offer.type,
      value: readAmount(offer.value),
      minGuests: readAmount(offer.minGuests) || 0,
      minDays: readAmount(offer.minDays) || 0,
    }));

export const formatRupees = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

/** The first figure in a price a vendor typed ("45,000 - 60,000" → 45000). */
const firstAmount = (value) => {
  const match = String(value ?? "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  const amount = match ? Number(match[0]) : 0;
  return amount > 0 ? amount : null;
};

/**
 * The "starting from" figures on the public page.
 *
 * A venue's starting price is often its price per plate. Shown on its own it
 * read as the price of a whole package ("Base Package Starting At ₹550"), so a
 * starting price equal to a plate price says so, and the package figure comes
 * from the packages the vendor priced.
 *
 * @returns {{ starting: number|null, perPlate: boolean, box: { label: string, amount: number, perPlate: boolean }|null }}
 */
export const publicPrices = (attributes, startingPrice) => {
  const attrs = attributes || {};
  const guest = normaliseGuestPricing(attrs.guest_pricing);
  const tierPrices = filledTiers(guest).map((t) => readAmount(t.price));
  const starting = firstAmount(startingPrice);

  const platePrices = [attrs.veg_price, attrs.non_veg_price].map(firstAmount);
  if (guest.mode === "per_plate") platePrices.push(...tierPrices);
  const perPlate = starting !== null && platePrices.includes(starting);

  if (starting === null) return { starting: null, perPlate: false, box: null };
  if (!perPlate) return { starting, perPlate, box: { label: "Base Package Starting At", amount: starting, perPlate } };

  const packages = [
    ...(Array.isArray(attrs.packages) ? attrs.packages : []).map((p) => firstAmount(p?.price)),
    ...(guest.mode === "package" ? tierPrices : []),
  ].filter((n) => n > 0);
  return {
    starting,
    perPlate,
    box: packages.length
      ? { label: "Base Package Starting At", amount: Math.min(...packages), perPlate: false }
      : { label: "Starting At", amount: starting, perPlate: true },
  };
};
