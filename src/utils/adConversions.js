// Google Ads conversions. The Google tag itself is loaded in index.html.

// HappyWedz's ads are for the whole site, so every saved enquiry counts.
const ENQUIRY_CONVERSION = "AW-18143448809/r7nQCJHvndEdEOmdvMtD";

// Call only after the server has saved the enquiry. Sends no personal data.
export function trackEnquiryConversion() {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return false;
  }
  window.gtag("event", "conversion", {
    send_to: ENQUIRY_CONVERSION,
    value: 1.0,
    currency: "INR",
  });
  return true;
}
