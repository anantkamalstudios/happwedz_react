import { describe, expect, it } from "vitest";
import { publicPrices } from "./guestPricing";

describe("publicPrices", () => {
  it("does not show a plate price as the package price (the reported ₹550 package)", () => {
    const attrs = {
      veg_price: "550",
      packages: [{ name: "Gold", price: "399999" }],
      guest_pricing: { mode: "package", tiers: [{ guests: 50, price: "3,99,999" }, { guests: 150, price: 427999 }] },
    };
    expect(publicPrices(attrs, 550)).toEqual({
      starting: 550,
      perPlate: true,
      box: { label: "Base Package Starting At", amount: 399999, perPlate: false },
    });
  });

  it("labels a plate price when there are no packages", () => {
    expect(publicPrices({ non_veg_price: "900" }, "900").box).toEqual({ label: "Starting At", amount: 900, perPlate: true });
  });

  it("leaves any other starting price as it was", () => {
    expect(publicPrices({ packages: [{ price: "35000" }] }, "Rs. 20,000")).toEqual({
      starting: 20000,
      perPlate: false,
      box: { label: "Base Package Starting At", amount: 20000, perPlate: false },
    });
  });

  it("shows nothing without a starting price", () => {
    expect(publicPrices(null, null)).toEqual({ starting: null, perPlate: false, box: null });
    expect(publicPrices({}, "Contact us").box).toBe(null);
  });
});
