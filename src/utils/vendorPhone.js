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
    usable(attributes.Phone) ||
    usable(attributes.contact_phone) ||
    usable(service?.vendor?.phone)
  );
}
