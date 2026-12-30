import { describe, it, expect } from "vitest";
import { priceSelection } from "../../../../utils/priceOptions";
import { computeTotals, toPaise } from "./crmFormat";
import { itemsFromQuote, itemsToPayload, notesFromQuote, rowsAreBlank, blankItem, validateItems } from "./itemRows";

const attributes = {
  gst_percent: 18,
  packages: [
    {
      id: "p", name: "Platinum", price: 599999, guestsIncluded: 150, extraGuestPrice: 850,
      charges: [{ name: "Cleaning", amount: 20000 }],
      extras: [{ name: "Band", amount: 15000, unit: "event" }],
    },
  ],
  discount_offers: [{ label: "NEW YEAR OFFER", type: "flat", value: 100000, minGuests: 100 }],
};

describe("a quotation filled from a package", () => {
  const quote = priceSelection(attributes, { type: "package", id: "p", guests: 200, shifts: 1, addOns: ["Band"] });
  const rows = itemsFromQuote(quote, 5, "9963");

  it("has a line for everything and the same total as the storefront", () => {
    expect(rows.map((r) => r.description)).toEqual(["Platinum (150 guests)", "Extra guests", "Cleaning (per shift)", "Band"]);
    expect(validateItems(rows)).toBe("");
    const subtotal = itemsToPayload(rows).reduce((sum, i) => sum + i.quantity * i.ratePaise, 0);
    expect(subtotal).toBe(quote.subtotal * 100);
    expect(computeTotals(rows, toPaise(String(quote.offer.amount)), "intra").total / 100).toBeCloseTo(quote.total, 0);
  });
  it("uses the storefront's GST, or the vendor's usual rate when none is set", () => {
    expect(rows[0].gstRate).toBe("18");
    expect(itemsFromQuote({ ...quote, gstPercent: null }, 5)[0].gstRate).toBe("5");
    expect(itemsFromQuote({ ...quote, gstPercent: 0 }, 5)[0].gstRate).toBe("0");
  });
  it("explains the offer in the notes", () => {
    expect(notesFromQuote(quote)).toContain("NEW YEAR OFFER: ₹1,00,000 off");
  });
  it("knows an untouched form", () => {
    expect(rowsAreBlank([blankItem()])).toBe(true);
    expect(rowsAreBlank(rows)).toBe(false);
  });
});
