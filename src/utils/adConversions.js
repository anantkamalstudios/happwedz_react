// Google Ads conversions. The Google tag itself is loaded in index.html.

// Nahata Lawns & Banquets runs Google Ads to its venue page. This is its
// vendors.id (what the enquiry form receives), not the 98342 listing id in
// the page URL.
export const NAHATA_VENDOR_ID = "99448";
const NAHATA_ENQUIRY = "AW-18143448809/r7nQCJHvndEdEOmdvMtD";

// Call only after the server has saved the enquiry. Sends no personal data.
export function trackEnquiryConversion(vendorId) {
  if (String(vendorId) !== NAHATA_VENDOR_ID) return false;
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return false;
  }
  window.gtag("event", "conversion", {
    send_to: NAHATA_ENQUIRY,
    value: 1.0,
    currency: "INR",
  });
  return true;
}
