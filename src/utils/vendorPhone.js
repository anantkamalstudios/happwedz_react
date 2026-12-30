// The number couples should use to reach a vendor.
// The listing's own `attributes.Phone` comes first: imported vendors keep their
// real number there while the account record often holds the `0000000000`
// placeholder. Anything with fewer than 7 digits, or only zeros, is no number.
function usable(value) {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  const digits = text.replace(/\D/g, "");
  if (digits.length < 7 || /^0+$/.test(digits)) return "";
  return text;
}

export function vendorPhone(service) {
  const attributes = service?.attributes || {};
  return (
    usable(attributes.contact?.phone) ||
    usable(attributes.Phone) ||
    usable(attributes.contact_phone) ||
    usable(service?.vendor?.phone)
  );
}

/** The number for WhatsApp: the one saved for it in Contact Details, else the phone. */
export function vendorWhatsapp(service) {
  return usable(service?.attributes?.contact?.whatsapp) || vendorPhone(service);
}

/** The first number in "98765 43210 / 91234 56789". */
const firstNumber = (value) => String(value ?? "").split(/[,/;|]|\bor\b/i).map((s) => s.trim()).find(usable) || "";

/** tel: link, or "" without a number. */
export function telHref(value) {
  const first = firstNumber(value);
  const digits = first.replace(/\D/g, "");
  if (!digits) return "";
  const withCode = first.startsWith("+") || /^91[6-9]\d{9}$/.test(digits);
  return `tel:${withCode ? "+" : ""}${digits}`;
}

/**
 * A number as wa.me needs it: country code first, digits only. Vendors save
 * Indian mobiles as 10 digits, and wa.me/9876543210 does not open that chat.
 * "" for a landline or anything else WhatsApp cannot reach.
 */
export function whatsappDigits(value) {
  const first = firstNumber(value);
  let digits = first.replace(/\D/g, "");
  if (first.startsWith("+") && !digits.startsWith("91")) return digits.length >= 8 && digits.length <= 15 ? digits : "";
  if (digits.startsWith("0091")) digits = digits.slice(4);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : "";
}

/** wa.me link with the message filled in, or "" when there is no usable number. */
export function whatsappHref(value, message = "") {
  const digits = whatsappDigits(value);
  if (!digits) return "";
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
