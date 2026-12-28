import { describe, expect, it } from "vitest";
import { extraUnit, guestTable, priceOptions, priceSelection } from "./priceOptions";
import { foodServed, shownNonVegPrice, withFoodServed } from "./foodServed";

const attrs = {
  packages: [
    { id: "g", name: "Gold", price: "399999", guestsIncluded: "100", extraGuestPrice: "550" },
    {
      id: "p", name: "Platinum", price: 599999, guestsIncluded: 150, extraGuestPrice: 850,
      charges: [
        { name: "Cleaning", amount: 20000 },
        { name: "Generator", amount: 25000 },
        { name: "AC", amount: 2000, condition: "Morning function in the AC hall" },
      ],
      extras: [{ name: "Hi-Tea (Per Person Charge)", amount: 200 }, { name: "Ghoda", amount: 7000 }],
    },
    { name: "Old package", price: "250000", description: "No guest count" },
  ],
  essential_extras: [{ name: "Cleaning", amount: "20000" }],
  guest_pricing: { mode: "package", tiers: [], maxDays: 7, extraDayDiscountPercent: 10 },
  discount_offers: [{ label: "NEW YEAR OFFER", type: "flat", value: 100000, minGuests: 100 }],
  rental_options: [
    {
      id: "r", name: "Lawn", price: 200000, maxGuests: 400, deposit: 50000,
      outsideCaterer: { allowed: true, charge: 30000 }, outsideDecorator: { allowed: false, charge: 9000 },
    },
  ],
};
const platinum = { type: "package", id: "p", guests: 300, shifts: 1 };

describe("priceOptions", () => {
  it("matches the report's Platinum example", () => {
    const q = priceSelection(attrs, platinum);
    expect(q.subtotal).toBe(772499);
    expect(q.beforeGst).toBe(672499);
    expect(q.total).toBe(672499);
    expect(q.gstPercent).toBe(null);
    expect(q.lines.map((l) => l.amount)).toEqual([599999, 127500, 20000, 25000]);
  });
  it("takes the offer off first, then adds GST", () => {
    const q = priceSelection({ ...attrs, gst_percent: 18 }, platinum);
    expect(q.gst).toBe(Math.round(672499 * 0.18));
    expect(q.total).toBe(q.beforeGst + q.gst);
  });
  it("adds conditional charges and extras only when picked", () => {
    const q = priceSelection(attrs, { ...platinum, charges: ["AC"], addOns: ["Hi-Tea (Per Person Charge)", "Ghoda"] });
    expect(q.subtotal).toBe(772499 + 2000 + 200 * 300 + 7000);
  });
  it("discounts later shifts and repeats the per-shift charges", () => {
    const q = priceSelection(attrs, { type: "package", id: "g", guests: 100, shifts: 2 });
    expect(q.subtotal).toBe(399999 + Math.round(399999 * 0.9) + 20000 * 2);
    expect(q.lines.reduce((sum, l) => sum + l.amount, 0)).toBe(q.subtotal);
  });
  it("prices the venue on rent, with a maximum and a separate deposit", () => {
    const rent = { type: "venue_rent", id: "r", guests: 400, outsideCaterer: true, outsideDecorator: true };
    const q = priceSelection(attrs, rent);
    expect(q.total).toBe(230000);
    expect(q.deposit).toBe(50000);
    expect(q.offer).toBe(null);
    expect(priceSelection(attrs, { ...rent, guests: 401 }).ok).toBe(false);
  });
  it("leaves old packages out of the chooser, and never undercharges extra guests", () => {
    expect(priceOptions(attrs).map((o) => o.name)).toEqual(["Gold", "Platinum", "Lawn"]);
    const noRate = { packages: [{ id: "x", price: 100000, guestsIncluded: 100 }] };
    expect(priceSelection(noRate, { type: "package", id: "x", guests: 100 }).total).toBe(100000);
    expect(priceSelection(noRate, { type: "package", id: "x", guests: 101 }).ok).toBe(false);
    expect(priceOptions(null)).toEqual([]);
    expect(priceSelection({}, platinum).ok).toBe(false);
  });
  it("fills the guest table from the three numbers", () => {
    const table = guestTable(priceOptions(attrs)[0]);
    expect(table[0]).toEqual({ guests: 100, price: 399999 });
    expect(table[1]).toEqual({ guests: 150, price: 427499 });
    expect(table.at(-1)).toEqual({ guests: 500, price: 399999 + 400 * 550 });
  });
  it("reads per person extras from their name", () => {
    expect(extraUnit({ name: "Breakfast (Per Person Charge)" })).toBe("guest");
    expect(extraUnit({ name: "Ghoda" })).toBe("event");
    expect(extraUnit({ name: "Tea per person", unit: "event" })).toBe("event");
  });
});

describe("foodServed", () => {
  const venue = { venue_master: { food: { veg_non_veg: "Pure Veg" }, categories: { facilityBased: ["Pure Veg Venues", "Venues with Rooms"] } } };
  it("uses the setting first, then the older answers", () => {
    expect(foodServed(venue)).toBe("pure_veg");
    expect(foodServed({ ...venue, food_served: "veg_and_non_veg" })).toBe("veg_and_non_veg");
    expect(foodServed({})).toBe("");
  });
  it("hides a stored non-veg price only for pure veg", () => {
    expect(shownNonVegPrice(venue, 700)).toBe(null);
    expect(shownNonVegPrice({}, 700)).toBe(700);
  });
  it("keeps the older answers in step and the saved prices", () => {
    const next = withFoodServed({ non_veg_price: "700", ...venue, attributes: { ...venue } }, "veg_and_non_veg");
    expect(next.venue_master.food.veg_non_veg).toBe("Veg + Non-Veg");
    expect(next.venue_master.categories.facilityBased).toEqual(["Venues with Rooms"]);
    expect(next.attributes.venue_master).toBe(next.venue_master);
    expect(next.non_veg_price).toBe("700");
  });
});
