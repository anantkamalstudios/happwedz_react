// Labels, formatting and the same GST arithmetic the server uses, so the
// quotation builder shows exactly the totals that will be saved.

export const LEAD_SOURCES = [
  { id: "happywedz", label: "HappyWedz" },
  // Kept in step with LEAD_SOURCES in services/crm/crmMath.js on the server,
  // which rejects any id that is not on its own copy of this list.
  { id: "wedmegood", label: "WedMeGood" },
  { id: "weddingwire", label: "WeddingWire" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "google", label: "Google" },
  { id: "referral", label: "Referral" },
  { id: "website", label: "Website" },
  { id: "walk_in", label: "Walk-in" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "other", label: "Other" },
];

export const CLIENT_STATUSES = [
  { id: "lead", label: "Lead" },
  { id: "quoted", label: "Quoted" },
  { id: "booked", label: "Booked" },
  { id: "completed", label: "Completed" },
  { id: "lost", label: "Lost" },
  { id: "cancelled", label: "Cancelled" },
];

// Why a client was lost. Same ids as the server (services/crm/crmPipeline.js);
// the board uses the list the API sends and falls back to this one.
export const LOST_REASONS = [
  { id: "budget", label: "Budget too high" },
  { id: "no_response", label: "No response" },
  { id: "date_unavailable", label: "Date not available" },
  { id: "other_vendor", label: "Chose another vendor" },
  { id: "postponed", label: "Event postponed" },
  { id: "other", label: "Other" },
];

export const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "upi", label: "UPI" },
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "card", label: "Card" },
  { id: "cheque", label: "Cheque" },
  { id: "other", label: "Other" },
];

export const GST_RATES = [0, 5, 12, 18, 28];

export const EVENT_SUGGESTIONS = ["Roka", "Engagement", "Mehendi", "Haldi", "Sangeet", "Cocktail", "Wedding", "Reception", "Pre-wedding shoot"];

// One list for the whole vendor dashboard; see utils/vendorValidation.
export { INDIAN_STATES } from "../../../../utils/vendorValidation";

export const labelOf = (list, id) => list.find((item) => item.id === id)?.label || id || "";

export const rupees = (paise, { decimals = false } = {}) => {
  const value = Math.round(Number(paise) || 0) / 100;
  return (
    "₹" +
    value.toLocaleString("en-IN", {
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : value % 1 ? 2 : 0,
    })
  );
};

// Paise → the plain number a rupee input shows ("12500.5").
export const toRupeeInput = (paise) => {
  if (paise === null || paise === undefined || paise === "") return "";
  return String(Math.round(Number(paise)) / 100);
};

export const toPaise = (rupeeText) => {
  if (rupeeText === "" || rupeeText === null || rupeeText === undefined) return 0;
  const n = Number(String(rupeeText).replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};

export const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export const todayIso = () => new Date().toLocaleDateString("en-CA");

export const addDaysIso = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
};

// Same rules as the server (services/crm/crmMath.js).
export const taxModeFor = (profile, clientState) => {
  if (!profile?.gstin) return "none";
  if (!clientState) return "intra";
  return String(profile.state || "").trim().toLowerCase() === String(clientState).trim().toLowerCase() ? "intra" : "inter";
};

export const computeTotals = (items, discountPaise, taxMode) => {
  const lines = items.map((item) => {
    const quantity = Number(item.quantity) || 0;
    const ratePaise = toPaise(item.rate);
    return {
      amountPaise: Math.round(quantity * (Number.isNaN(ratePaise) ? 0 : ratePaise)),
      gstRate: taxMode === "none" ? 0 : Number(item.gstRate) || 0,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.amountPaise, 0);
  const discount = Math.min(Math.max(0, discountPaise || 0), subtotal);
  let spread = 0;
  let cgst = 0;
  let igst = 0;
  lines.forEach((line, index) => {
    const share = index === lines.length - 1 ? discount - spread : subtotal ? Math.round((discount * line.amountPaise) / subtotal) : 0;
    spread += share;
    const taxable = line.amountPaise - share;
    if (taxMode === "intra") cgst += Math.round((taxable * line.gstRate) / 200);
    if (taxMode === "inter") igst += Math.round((taxable * line.gstRate) / 100);
  });
  const tax = cgst * 2 + igst;
  return { subtotal, discount, cgst, sgst: cgst, igst, tax, total: subtotal - discount + tax, lines };
};

export const STATUS_TONES = {
  lead: "blue",
  quoted: "violet",
  booked: "green",
  completed: "grey",
  lost: "red",
  cancelled: "red",
  draft: "grey",
  sent: "blue",
  accepted: "green",
  rejected: "red",
  expired: "amber",
  unpaid: "amber",
  part_paid: "blue",
  paid: "green",
};

export const QUOTATION_STATUS_LABELS = { draft: "Draft", sent: "Sent", accepted: "Accepted", rejected: "Declined", expired: "Expired" };
export const INVOICE_STATE_LABELS = { unpaid: "Unpaid", part_paid: "Part paid", paid: "Paid", cancelled: "Cancelled" };

// ---- Sharing on WhatsApp (plain wa.me links; no WhatsApp Business API) ----

// Indian numbers: 10 digits get the 91 country code.
export const whatsappNumber = (phone) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 ? digits : "";
};

// With no usable number WhatsApp asks which chat to send it to.
export const whatsappLink = (phone, text = "") => {
  const number = whatsappNumber(phone);
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${number}${query}`;
};

export const publicLinks = {
  quotation: (token) => `${window.location.origin}/crm/quote/${token}`,
  invoice: (token) => `${window.location.origin}/crm/doc/invoice/${token}`,
  receipt: (token) => `${window.location.origin}/crm/doc/receipt/${token}`,
};

const firstName = (name) => String(name || "").split(/[\s&,]+/)[0] || "there";

// Paragraphs of a WhatsApp message, skipping empty ones.
const paragraphs = (...parts) => parts.filter(Boolean).join("\n\n");

export const whatsappText = {
  quotation: ({ client, seller, quotation }) =>
    paragraphs(
      `Hi ${firstName(client.name)}, here is your quotation ${quotation.number} from ${seller} for ${rupees(quotation.totalPaise)}.`,
      `View and accept it here: ${publicLinks.quotation(quotation.publicToken)}`,
    ),
  invoice: ({ client, seller, invoice }) =>
    paragraphs(
      `Hi ${firstName(client.name)}, please find invoice ${invoice.number} from ${seller} for ${rupees(invoice.totalPaise)}.` +
        (invoice.paidPaise
          ? ` Received so far: ${rupees(invoice.paidPaise)}. Balance: ${rupees(Math.max(0, invoice.totalPaise - invoice.paidPaise))}.`
          : ""),
      publicLinks.invoice(invoice.publicToken),
    ),
  receipt: ({ client, seller, payment }) =>
    paragraphs(
      `Hi ${firstName(client.name)}, we have received ${rupees(payment.amountPaise)} on ${formatDate(payment.paidOn)}. Thank you!`,
      `Receipt ${payment.receiptNumber}: ${publicLinks.receipt(payment.publicToken)}`,
      `– ${seller}`,
    ),
  reminder: ({ client, seller, due, amountPaise, upiId }) =>
    paragraphs(
      `Hi ${firstName(client.name)}, a gentle reminder that ${rupees(amountPaise)} is pending${due?.date ? `, due on ${formatDate(due.date)}` : ""}.`,
      due?.invoiceToken ? `Invoice ${due.invoiceNumber}: ${publicLinks.invoice(due.invoiceToken)}` : "",
      upiId ? `UPI: ${upiId}` : "",
      `If you've already paid, please ignore this. Thank you!\n– ${seller}`,
    ),
};

// ---------------------------------------------------------------------------
// Filling in a WhatsApp template.
//
// Meta numbers a template's blanks {{1}}, {{2}}, {{3}} and that is all the API
// ever says about them. Put those numbers on a form and nobody can tell what
// goes where - a vendor looking at four empty boxes labelled {{1}} to {{4}}
// has to go and find the template's wording somewhere else and count. Wapzio's
// own screen avoids this by showing the message as the client will see it.
//
// So: label each box with the words that surround its blank, and render the
// whole message underneath as it fills in.

/** The highest {{n}} the body uses, which is how many values it needs. */
export const templateSlotCount = (body) => {
  if (!body) return 0;
  const numbers = [...String(body).matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
  return numbers.length ? Math.max(...numbers) : 0;
};

const squash = (text) => String(text || "").replace(/\s+/g, " ").trim();

/**
 * A label for one blank, made of the words on either side of it.
 *
 * "Hi {{1}}, we have received {{2}} towards your booking" labels {{2}} as
 * "… we have received ___ towards your …", which is enough to know an amount
 * goes there. Short on purpose: the point is to orient, and the full wording
 * is in the preview below.
 *
 * The OTHER blanks are replaced with "…" rather than printed. A label reading
 * "{{1}}, we have received ___" puts back the very numbering this is here to
 * get rid of.
 *
 * Cut by characters and then back to a word boundary, not by words: splitting
 * on spaces and rejoining detaches punctuation, so "Hi ___," came out as
 * "Hi ___ ,".
 */
const BEFORE_CHARS = 26;
const AFTER_CHARS = 20;

const withoutOtherSlots = (text) => squash(String(text).replace(/\{\{\s*\d+\s*\}\}/g, "…"));

export const templateSlotLabel = (body, n) => {
  if (!body) return `{{${n}}}`;
  const pattern = new RegExp(`\\{\\{\\s*${n}\\s*\\}\\}`);
  const match = pattern.exec(String(body));
  if (!match) return `{{${n}}}`;

  const before = withoutOtherSlots(String(body).slice(0, match.index));
  const after = withoutOtherSlots(String(body).slice(match.index + match[0].length));

  let left = before;
  if (left.length > BEFORE_CHARS) {
    left = left.slice(-BEFORE_CHARS);
    // Start at the next whole word, so a label never opens mid-word.
    const space = left.indexOf(" ");
    left = `…${space === -1 ? left : left.slice(space)}`;
  }

  let right = after;
  if (right.length > AFTER_CHARS) {
    right = right.slice(0, AFTER_CHARS);
    const space = right.lastIndexOf(" ");
    right = `${space === -1 ? right : right.slice(0, space)}…`;
  }

  // A space before the blank, none before the punctuation that follows it:
  // "Hi ___, we have received", not "Hi___ , we have received".
  const gapBefore = left ? " " : "";
  const gapAfter = right && !/^[,.!?;:]/.test(right) ? " " : "";
  const tidy = squash(`${left}${gapBefore}___${gapAfter}${right}`);
  return tidy === "___" ? `{{${n}}}` : tidy;
};

/**
 * The message as the client will receive it, with whatever has been typed.
 *
 * Returns pieces rather than a string so the screen can show a blank that has
 * not been filled in differently from one that has - a half-finished preview
 * that looks finished is worse than no preview.
 */
/**
 * The blanks of a template still to fill, as numbers: [2, 3].
 *
 * A template sent with a blank empty reaches the client as "Hi , your
 * booking for  is confirmed", and there is no taking it back. Send buttons
 * stay off until this is empty; the server refuses the same cases.
 *
 * Where the wording (or the count) is known, every blank in it must be
 * filled. Where it is not, we cannot know how many there are, so the highest
 * box filled is taken as the last blank and only gaps below it count: values
 * in {{1}} and {{3}} with {{2}} empty would shift into the wrong places.
 * {name} counts as filled; it becomes the client's name.
 */
export const unfilledBlanks = (body, count, values = {}) => {
  const read = (n) => String(values[n] ?? values[String(n)] ?? "").trim();
  const filled = (v) => v !== "" && !/\{\{\s*\d+\s*\}\}/.test(v);
  const inBody = [...String(body || "").matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
  let total = Math.max(0, Number(count) || 0, ...inBody);
  if (!total) {
    // Nothing says how many: pass the template's real count, never the number
    // of boxes drawn while guessing.
    total = Math.max(
      0,
      ...Object.keys(values)
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0 && filled(read(n)))
    );
  }
  const missing = [];
  for (let n = 1; n <= total; n += 1) if (!filled(read(n))) missing.push(n);
  return missing;
};

/** "Fill in {{2}} and {{3}} to send." - or "" when nothing is missing. */
export const unfilledMessage = (missing) => {
  if (!missing?.length) return "";
  const list = missing.map((n) => `{{${n}}}`);
  const named = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  return `Fill in ${named} to send.`;
};

export const templatePreview = (body, values = {}) => {
  if (!body) return [];
  const pieces = [];
  const text = String(body);
  const pattern = /\{\{\s*(\d+)\s*\}\}/g;
  let last = 0;
  let match = pattern.exec(text);

  while (match) {
    if (match.index > last) pieces.push({ type: "text", text: text.slice(last, match.index) });
    const n = Number(match[1]);
    const value = values[n] ?? values[String(n)] ?? "";
    pieces.push(
      String(value).trim()
        ? { type: "filled", slot: n, text: String(value) }
        : { type: "blank", slot: n, text: `{{${n}}}` }
    );
    last = match.index + match[0].length;
    match = pattern.exec(text);
  }

  if (last < text.length) pieces.push({ type: "text", text: text.slice(last) });
  return pieces;
};
