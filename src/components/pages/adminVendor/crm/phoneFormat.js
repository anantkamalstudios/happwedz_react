/**
 * Phone numbers as people write them, and never an internal id in their place.
 *
 * WhatsApp hands us numbers as bare digits ("917757872473"), clients type
 * them any way they like ("07757 872473"), and Wapzio sometimes sends an id
 * of its own instead of a number ("IN.1449…"). Screens showed all three as
 * they came. Now an Indian number reads +91 77578 72473 wherever it appears,
 * any other number keeps its + and digits, and an id is not shown at all.
 */

/** True for something that is a phone number and not an id. */
export const isPhoneNumber = (value) => {
  const raw = String(value ?? "").trim();
  // A phone number has no letters in it; "IN.1449…" is Wapzio's own id.
  if (!raw || /[a-z]/i.test(raw)) return false;
  return raw.replace(/\D/g, "").length >= 7;
};

/**
 * "+91 77578 72473" for an Indian number, "+<digits>" for any other, "" for
 * an id or nothing. Anything else that does not look like a number (too
 * short to tell) is shown as typed.
 */
export const formatPhone = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/[a-z]/i.test(raw)) return "";
  const digits = raw.replace(/\D/g, "");
  let local = null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) local = digits;
  else if (digits.length === 11 && digits.startsWith("0")) local = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  if (local) return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  if (digits.length > 10) return `+${digits}`;
  return raw;
};

/**
 * What to call someone in a list: their name, else their number, else (an id
 * and no name) "Unknown number".
 */
export const contactLabel = (name, number) => {
  const given = String(name ?? "").trim();
  // A WhatsApp profile name can itself be just a number.
  if (given && !/^[+\d\s()-]+$/.test(given)) return given;
  return formatPhone(given) || formatPhone(number) || "Unknown number";
};
