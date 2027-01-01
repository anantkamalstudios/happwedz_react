// Google Ads conversions. The Google tag itself is loaded in index.html.

// The ads are for Nahata Lawns (vendor 99448), so only what couples do for this
// venue is counted. Enquiries to other vendors are saved as usual, not counted.
const ADVERTISED_VENDOR_ID = "99448";
const isAdvertised = (vendorId) => String(vendorId) === ADVERTISED_VENDOR_ID;

const ENQUIRY_CONVERSION = "AW-18143448809/r7nQCJHvndEdEOmdvMtD";

// Call only after the server has saved the enquiry. Sends no personal data.
export function trackEnquiryConversion(vendorId) {
  if (!isAdvertised(vendorId) || typeof window === "undefined" || typeof window.gtag !== "function") {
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

/** Someone tapped Call or WhatsApp for a vendor. `kind`: "call" | "whatsapp". */
export function trackContactTap(kind, vendorId, conversions = TAP_CONVERSIONS) {
  if (!(kind in TAP_CONVERSIONS) || !isAdvertised(vendorId) || typeof window === "undefined" || typeof window.gtag !== "function") {
    return false;
  }
  window.gtag("event", `vendor_${kind}_tap`);
  if (conversions[kind]) window.gtag("event", "conversion", { send_to: conversions[kind] });
  return true;
}
