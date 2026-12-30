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

// Calls and WhatsApp taps are counted apart from enquiries. Each needs its own
// conversion action in Google Ads (Goals > Conversions > New > Website); paste
// its "send_to" value here. While empty, only the plain event below is sent.
const TAP_CONVERSIONS = {
  call: "",
  whatsapp: "",
};

/** Someone tapped Call or WhatsApp on a vendor's page. `kind`: "call" | "whatsapp". */
export function trackContactTap(kind, conversions = TAP_CONVERSIONS) {
  if (!(kind in TAP_CONVERSIONS) || typeof window === "undefined" || typeof window.gtag !== "function") {
    return false;
  }
  window.gtag("event", `vendor_${kind}_tap`);
  if (conversions[kind]) window.gtag("event", "conversion", { send_to: conversions[kind] });
  return true;
}
