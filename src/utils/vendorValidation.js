// Address and contact checks shared by the vendor dashboard forms
// (Business details, Storefront → Location, CRM). One list and one set of
// rules, so a value accepted in one form is never rejected in another.

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

// Spellings vendors have typed that mean one of the states above.
const STATE_ALIASES = {
  "new delhi": "Delhi",
  "nct of delhi": "Delhi",
  "orissa": "Odisha",
  "pondicherry": "Puducherry",
  "uttaranchal": "Uttarakhand",
  "j&k": "Jammu and Kashmir",
  "jammu & kashmir": "Jammu and Kashmir",
  "andaman & nicobar islands": "Andaman and Nicobar Islands",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "mp": "Madhya Pradesh",
  "up": "Uttar Pradesh",
  "tn": "Tamil Nadu",
};

const squash = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The state as it appears in INDIAN_STATES ("maharashtra" → "Maharashtra").
 * A value that is not an Indian state is returned trimmed, with each word
 * capitalised, so it still displays neatly; isIndianState tells them apart.
 */
export function normaliseState(value) {
  const key = squash(value);
  if (!key) return "";
  const exact = INDIAN_STATES.find((s) => s.toLowerCase() === key);
  if (exact) return exact;
  if (STATE_ALIASES[key]) return STATE_ALIASES[key];
  return key.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

export const isIndianState = (value) => INDIAN_STATES.includes(normaliseState(value));

/** Indian PIN code: six digits, never starting with 0. */
export const isValidPin = (value) => /^[1-9]\d{5}$/.test(String(value ?? "").replace(/\s+/g, ""));

/**
 * A 10-digit Indian mobile number, starting 6-9. Spaces, dashes and a
 * leading +91 / 91 / 0 are allowed and ignored.
 */
export function normaliseIndianMobile(value) {
  let digits = String(value ?? "").replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export const isValidIndianMobile = (value) => normaliseIndianMobile(value) !== null;

/**
 * GSTIN format: 2-digit state code, 10-character PAN, entity number, "Z",
 * check character — 15 characters. Format only; the checksum is the server's job.
 */
export const isValidGstin = (value) =>
  /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(value ?? "").trim().toUpperCase());

/**
 * Field errors for an address/contact block. Only fields that are present in
 * `fields` are checked; `required` lists the ones that may not be empty.
 * Returns { field: message } — empty when everything is fine.
 */
export function validateVendorContact(fields, { required = [] } = {}) {
  const errors = {};
  const has = (k) => String(fields[k] ?? "").trim() !== "";
  for (const k of required) if (!has(k)) errors[k] = "This field is required.";

  if (has("email") && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(fields.email).trim())) {
    errors.email = "Enter a valid email address, e.g. name@example.com.";
  }
  if (has("phone") && !isValidIndianMobile(fields.phone)) {
    errors.phone = "Enter a 10-digit mobile number, e.g. 98765 43210.";
  }
  if (has("state") && !isIndianState(fields.state)) {
    errors.state = "Choose a state from the list.";
  }
  for (const k of ["zip", "pincode"]) {
    if (has(k) && !isValidPin(fields[k])) errors[k] = "Enter a 6-digit PIN code.";
  }
  if (has("gstin") && !isValidGstin(fields.gstin)) {
    errors.gstin = "A GSTIN has 15 characters, e.g. 27ABCDE1234F1Z5.";
  }
  return errors;
}

/**
 * Text typed in capitals ("NASHIK, MAHARASHTRA") shown in normal case
 * ("Nashik, Maharashtra"). Text that already has lower-case letters is left
 * alone, so "McLeod Road" or "IIT Gate" are not mangled.
 */
export function tidyCase(value) {
  const s = String(value ?? "").trim();
  if (!s || /\p{Ll}/u.test(s)) return s;
  return s.toLowerCase().replace(/(^|[\s,./(-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
}

const words = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Whether a street address says more than the city, state, PIN and country
 * it sits beside. "NASHIK, MAHARASHTRA" next to city Nashik and state
 * Maharashtra is not a street address; "12 College Road, Nashik" is.
 */
export function isRealStreetAddress(address, { city = "", state = "", pincode = "" } = {}) {
  let rest = ` ${words(address)} `;
  const strip = [city, state, normaliseState(state), pincode, "india"].map(words).filter(Boolean);
  // Longest first, so "navi mumbai" goes before "mumbai".
  for (const part of strip.sort((a, b) => b.length - a.length)) {
    rest = rest.split(` ${part} `).join(" ");
  }
  rest = rest.replace(/\s+/g, " ").trim();
  // Something meaningful must be left: a house number or at least a short word.
  return /\d/.test(rest) || rest.replace(/\s/g, "").length >= 3;
}

/**
 * A website the vendor can be found at: http(s), a host with a dot, and a
 * top-level domain of at least two letters ("happywedz.c" is not one).
 * A missing scheme is fine — "happywedz.com" is accepted.
 */
export function isValidWebsite(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return false;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(url.protocol)) return false;
  const host = url.hostname;
  if (/\s/.test(raw) || !host.includes(".")) return false;
  const tld = host.split(".").pop();
  return /^[a-z]{2,}$/i.test(tld) || /^xn--[a-z0-9-]+$/i.test(tld);
}

/** Great-circle distance in km between two { lat, lng } points. */
export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
