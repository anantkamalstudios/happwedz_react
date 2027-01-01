// "Set up templates" sends every WhatsApp template to Wapzio in one call, which
// can take longer than the browser or the web server waits for an answer. The
// server keeps sending and saves each template as it goes, so the list is read
// every few seconds: it shows the progress, and it says when the work is done
// if the call itself was cut off.
const LIST = "whatsapp/templates";
const POLL_MS = 3000;
const CALL_TIMEOUT_MS = 100 * 1000;
// One template takes at most 15 seconds, so this long without a change means the server has stopped.
const QUIET_MS = 45 * 1000;
const MAX_MISSES = 3;

const idOf = (t) => `${t.key}:${t.language}`;
const isSent = (t) => t.status === "pending" || t.status === "approved";
const marks = (list) => list.templates.map((t) => `${idOf(t)}:${t.status}:${t.last_error || ""}`).join("|");

/** The call was cut off, but the server may still be sending. */
const cutOff = (err) => (err?.response ? err.response.status === 504 : err?.code !== "ERR_CANCELED");

/** How many of the templates that had to be sent are with Wapzio now. */
export function sendProgress(start, now) {
  const todo = new Set(start.templates.filter((t) => !isSent(t)).map(idOf));
  // Rejected at the start means it has to go again; rejected now, having been
  // anything else, means that it was sent and already decided.
  const before = new Map(start.templates.map((t) => [idOf(t), t.status]));
  const sent = now.templates.filter(
    (t) => todo.has(idOf(t)) && (isSent(t) || (t.status === "rejected" && before.get(idOf(t)) !== "rejected"))
  ).length;
  return { sent, total: todo.size };
}

/** The sentence for templates that did not go, or "" when all went. */
export const unsentText = ({ sent, total }) =>
  sent >= total
    ? ""
    : `${total - sent} of ${total} templates could not be sent. Please try again in a minute; the ones already sent will not be sent twice.`;

/**
 * Sends the templates and resolves to { sent, total } when the server is done,
 * or to null when `stopped()` says that the page was left. Rejects only when
 * the server refused, or cannot be reached at all.
 */
export async function sendTemplates({
  api,
  start,
  onList,
  stopped = () => false,
  pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  clock = Date.now,
}) {
  let reply = null;
  let failure = null;
  let quietSince = clock();
  const call = api.post("whatsapp/templates/setup", {}, { timeout: CALL_TIMEOUT_MS }).then(
    (list) => {
      reply = list;
    },
    (err) => {
      failure = err;
      quietSince = clock();
    }
  );

  let latest = start;
  let misses = 0;
  for (;;) {
    await (failure ? pause(POLL_MS) : Promise.race([call, pause(POLL_MS)]));
    if (stopped()) return null;
    if (reply) {
      onList(reply);
      return sendProgress(start, reply);
    }
    if (failure && !cutOff(failure)) throw failure;

    let list;
    try {
      list = await api.get(LIST);
      misses = 0;
    } catch {
      misses += 1;
      if (failure && misses >= MAX_MISSES) throw failure;
      continue;
    }
    if (stopped()) return null;
    if (reply) continue;
    if (marks(list) !== marks(latest)) quietSince = clock();
    latest = list;
    onList(list);

    if (failure && cutOff(failure)) {
      const progress = sendProgress(start, list);
      // The server reads the statuses once, after the last template.
      const finished = progress.sent >= progress.total || list.synced_at !== start.synced_at;
      if (finished || clock() - quietSince >= QUIET_MS) return progress;
    }
  }
}
