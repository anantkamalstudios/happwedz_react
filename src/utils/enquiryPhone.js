/**
 * The WhatsApp number a couple types: a 10-digit Indian mobile, with or without
 * 0 or +91, or a number from abroad written with "+" and its country code.
 * Returns { ok, phone } with the number to send, or { ok: false, error }.
 */
export function checkEnquiryPhone(value) {
  const typed = String(value ?? "").trim();
  if (!typed) return { ok: false, error: "Please enter your WhatsApp number." };
  const digits = typed.replace(/\D/g, "");
  const letters = /[^\d\s()+.-]/.test(typed);
  if (!letters && typed.startsWith("+") && !digits.startsWith("91") && digits.length >= 8 && digits.length <= 15) {
    return { ok: true, phone: `+${digits}` };
  }
  const mobile = digits.replace(/^(?:0091|91|0)(?=\d{10}$)/, "");
  if (!letters && /^[6-9]\d{9}$/.test(mobile)) return { ok: true, phone: mobile };
  return { ok: false, error: "Please enter a 10-digit mobile number. Outside India, start with + and your country code." };
}
