import { describe, it, expect } from "vitest";
import { withGst } from "./gstTotal";

// Must match the server (services/gst.js chargeAmountForPlan) to the paisa,
// or the confirm box shows a different total from the one Razorpay charges.
describe("withGst", () => {
  const on = { exclusive: true, rate: 18 };
  it("adds 18% once GST is on", () => {
    expect(withGst(699, on)).toBe(824.82);
    expect(withGst("1399.00", on)).toBe(1650.82);
    expect(withGst(24999, on)).toBe(29498.82);
  });
  it("charges the price alone before registration", () => {
    expect(withGst(699, { exclusive: false, rate: null })).toBe(699);
    expect(withGst(699, null)).toBe(699);
  });
  it("is 0 for free or invalid prices", () => {
    expect(withGst(0, on)).toBe(0);
    expect(withGst("abc", on)).toBe(0);
  });
});
