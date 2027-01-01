// Words for the WhatsApp salesperson screen.

const dayText = (iso, options) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", ...options });

/** "Sun, 10 Jan at 11:00 am" */
export const visitLabel = (visit) => {
  if (!visit?.date || !visit?.time) return "a time to be agreed";
  const time = new Date(`2000-01-01T${visit.time}:00Z`)
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
  return `${dayText(visit.date, { weekday: "short" })} at ${time}`;
};

/** How long somebody has been waiting. */
export const waitedText = (since, now = Date.now()) => {
  const minutes = Math.max(0, Math.round((now - new Date(since).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} hours`;
  return `${Math.round(minutes / 1440)} days`;
};

const STYLES = { 1: "Simple and elegant", 2: "Grander", 3: "The grandest" };
const WORDS = { photo: "Photos", photo_video: "Photos and video", veg: "Veg", non_veg: "Veg and non-veg" };

/** What the client told the salesperson, in one line. */
export const answersText = (answers) => {
  const a = answers || {};
  return [
    a.date ? dayText(a.date, { year: "numeric" }) : a.date === null ? "Date not fixed" : "",
    a.guests && `${Number(a.guests).toLocaleString("en-IN")} guests`,
    a.people && `${a.people} ${a.people === 1 ? "person" : "people"}`,
    a.package || STYLES[a.style],
    a.place, a.functions, a.occasion, a.need, WORDS[a.service], WORDS[a.food], a.city,
    a.budget ? `up to ₹${Number(a.budget).toLocaleString("en-IN")}` : "",
  ].filter(Boolean).join(", ");
};

/** What is left to do before the switch works. */
export const setupSteps = (data, templates) => {
  const waiting = (templates || []).filter((t) => t.needed && (t.status !== "approved" || !t.linked));
  const { prices } = data;
  const untagged = prices.untagged || [];
  return [
    { key: "connect", title: "Connect WhatsApp", done: data.connected, text: data.connected ? "" : "Your clients get the messages from your own number.", link: "settings", linkText: "Open Settings" },
    {
      key: "replies", title: "Receive clients’ replies", done: data.webhookReady, link: "settings", linkText: "Open Settings",
      text: data.webhookReady ? "" : "Finish the webhook step under WhatsApp in Settings. Without it the salesperson can't read what clients answer.",
    },
    {
      // Without prices it still asks the questions and passes the chat to you.
      key: "prices", title: "Prices", optional: true, done: prices.canQuote && !untagged.length, link: "pricing", linkText: "Open Pricing & Packages",
      text: !prices.canQuote
        ? `${prices.why} Until you add it, the salesperson asks the questions and passes every price to you.`
        : untagged.length
          ? `Mark these as simple, grander or grandest, or they are never offered: ${untagged.join(", ")}.`
          : "",
    },
    { key: "templates", title: "Messages approved by WhatsApp", done: Boolean(templates) && !waiting.length, text: "WhatsApp checks each message before it can be sent to somebody who has not written to you first." },
  ];
};
