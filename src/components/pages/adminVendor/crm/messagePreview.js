/**
 * One line that says what a WhatsApp message is, for the chat list and for
 * notifications.
 *
 * A photo arrived as "📎 Attachment", a sticker or a reaction as Wapzio's
 * own "Unsupported message type", and a template as its system name
 * ("invoice_sent"). This reads them the way WhatsApp's own chat list does:
 * "📷 Photo", "🙂 Sticker", "Template: Invoice sent".
 *
 * The same rules are on the server (services/crm/messagePreview.js), which
 * writes the chat list's line; this copy draws the bubbles.
 */

export const KIND_LABELS = {
  image: "📷 Photo",
  video: "🎥 Video",
  audio: "🎤 Voice message",
  voice: "🎤 Voice message",
  ptt: "🎤 Voice message",
  document: "📄 Document",
  file: "📄 Document",
  sticker: "🙂 Sticker",
  location: "📍 Location",
  contacts: "👤 Contact",
  contact: "👤 Contact",
  reaction: "Reacted to a message",
  interactive: "Tapped a button",
  button: "Tapped a button",
  order: "🛒 Order",
};

export const UNKNOWN = "A message WhatsApp can't show here";

/** Wapzio's stand-in text for a message it could not describe. */
export const isPlaceholder = (text) => /^\s*unsupported(\s+message)?(\s+type)?(\s+received)?[.!]?\s*$/i.test(String(text || ""));

/** "invoice_sent" → "Invoice sent"; "cart_recovery_1" → "Cart recovery". */
export const templateLabel = (name) => {
  const words = String(name || "")
    .replace(/[_-]+v?\d+$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
};

/**
 * The kind of file. A specific message kind wins ("image" from a client);
 * otherwise the stored type decides, which is a mime type for files clients
 * send ("image/jpeg") and a plain word for ones the vendor sends ("image",
 * "location") - a vendor's photo is stored as kind "file".
 */
const SPECIFIC = ["image", "video", "audio", "voice", "ptt", "document", "sticker", "location"];
export const mediaKind = (kind, mimeType) => {
  if (SPECIFIC.includes(kind)) return kind;
  const type = String(mimeType || "").toLowerCase();
  if (!type) return null;
  if (type === "location") return "location";
  if (type === "image/webp") return "sticker";
  if (type.startsWith("image")) return "image";
  if (type.startsWith("video")) return "video";
  if (type.startsWith("audio")) return "audio";
  return "document";
};

/**
 * @param {{ body?, kind?, template?, mediaUrl?, mediaType? }} m a stored message
 */
export function messagePreview(m) {
  const body = m?.body && !isPlaceholder(m.body) ? String(m.body).trim() : "";
  const media = m?.mediaUrl || m?.mediaType ? mediaKind(m?.kind, m?.mediaType) : null;

  if (media) return body ? `${KIND_LABELS[media].split(" ")[0]} ${body}` : KIND_LABELS[media];
  if (body) return body;
  if (m?.template) return `Template: ${templateLabel(m.template)}`;
  if (KIND_LABELS[m?.kind]) return KIND_LABELS[m.kind];
  return UNKNOWN;
}
