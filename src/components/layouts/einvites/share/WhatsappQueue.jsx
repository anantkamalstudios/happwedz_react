import React, { useCallback, useMemo, useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { FiCheck, FiChevronRight, FiCopy, FiX } from "react-icons/fi";
import Swal from "sweetalert2";
import { einviteApi } from "../../../../services/api/einviteApi";
import { copyText } from "./shareUtils";

/**
 * Working through a WhatsApp invitation list, one guest at a time.
 *
 * It is one tap per guest rather than one tap for everybody, and that is not
 * a shortcut nobody got round to building. A wedding invitation has to arrive
 * from the couple's own number: from a platform number it reads as spam to
 * the guest, and a few hundred unsolicited sends is how the number everyone's
 * login code depends on gets limited. So WhatsApp opens on their phone, with
 * the message already written, and they press send.
 *
 * What this screen removes is not the tap. It is the deciding - who is next,
 * what to write, which link is theirs - and the forgetting. A couple doing
 * two hundred guests over three evenings only has to recognise one name at a
 * time, and their place is kept on the server, so closing the laptop is safe.
 */
const WhatsappQueue = ({ cardId, event, queue, skipped, onClose, onProgress }) => {
  // Guests already sent to in an earlier sitting. Seeded from the server so
  // the couple resumes rather than restarts.
  const alreadySent = useMemo(
    () => new Set(queue.filter((item) => item.lastSentAt).map((item) => item.guestId)),
    [queue]
  );
  const [sent, setSent] = useState(alreadySent);
  // Guests passed over in this sitting. Deliberately not saved: skipping is
  // "not now", and tomorrow it should be offered again.
  const [skippedNow, setSkippedNow] = useState(() => new Set());
  const [busy, setBusy] = useState(false);

  const remaining = useMemo(
    () => queue.filter((item) => !sent.has(item.guestId) && !skippedNow.has(item.guestId)),
    [queue, sent, skippedNow]
  );
  const current = remaining[0] || null;
  const doneCount = queue.filter((item) => sent.has(item.guestId)).length;

  const record = useCallback(
    async (guestId) => {
      // Marked optimistically: the message window is already open and the
      // couple is reading a name, not waiting on us. If the record fails they
      // are told, because the whole value of this screen is that the record
      // is right.
      setSent((prev) => new Set(prev).add(guestId));
      try {
        await einviteApi.markInvitesSent(cardId, {
          guestIds: [guestId],
          channel: "whatsapp",
          eventId: event ? event.id : null,
        });
        if (onProgress) onProgress();
      } catch {
        setSent((prev) => {
          const next = new Set(prev);
          next.delete(guestId);
          return next;
        });
        Swal.fire({
          icon: "warning",
          title: "Couldn't save your place",
          text: "The message is open, so do send it. We just couldn't tick this guest off - check your connection, or you may be offered them again.",
        });
      }
    },
    [cardId, event, onProgress]
  );

  const openWhatsapp = (item) => {
    if (busy) return;
    setBusy(true);
    // Opened straight from the click, before anything is awaited, or the
    // browser treats the new tab as a popup and blocks it.
    window.open(item.waUrl, "_blank", "noopener,noreferrer");
    record(item.guestId).finally(() => setBusy(false));
  };

  const skip = (item) => setSkippedNow((prev) => new Set(prev).add(item.guestId));

  const undo = (guestId) => {
    setSkippedNow((prev) => {
      const next = new Set(prev);
      next.delete(guestId);
      return next;
    });
  };

  const copyMessage = async (item) => {
    const ok = await copyText(item.text);
    Swal.fire({
      icon: ok ? "success" : "info",
      text: ok ? "Message copied. Paste it into WhatsApp." : item.text,
      timer: ok ? 1500 : undefined,
      showConfirmButton: !ok,
    });
  };

  const total = queue.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className="eiv-wa-queue">
      <div className="eiv-wa-queue-top">
        <div>
          <h3 className="eiv-subheading mb-1">
            {event ? `Invite your ${event.name} guests` : "Invite your guests"} on WhatsApp
          </h3>
          <p className="eiv-status mb-0">
            {doneCount} of {total} done
            {skippedNow.size > 0 && ` · ${skippedNow.size} skipped for now`}
          </p>
        </div>
        <button type="button" className="eiv-chip-btn" onClick={onClose} title="Close">
          <FiX size={16} /> Close
        </button>
      </div>

      <div className="eiv-wa-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </div>

      {current ? (
        <div className="eiv-wa-current">
          <div className="eiv-wa-who">
            <div className="eiv-wa-name">{current.name || "Guest"}</div>
            <div className="eiv-link-sub">+{current.waNumber}</div>
            {current.sendCount > 0 && (
              <div className="eiv-wa-warn">
                Already sent {current.sendCount === 1 ? "once" : `${current.sendCount} times`}
              </div>
            )}
          </div>

          <pre className="eiv-wa-message">{current.text}</pre>

          <div className="eiv-wa-actions">
            <button
              type="button"
              className="eiv-primary-btn"
              disabled={busy}
              onClick={() => openWhatsapp(current)}
            >
              <FaWhatsapp size={17} /> {busy ? "Opening..." : "Open WhatsApp & send"}
            </button>
            <button type="button" className="eiv-chip-btn" onClick={() => copyMessage(current)}>
              <FiCopy size={15} /> Copy message
            </button>
            <button type="button" className="eiv-chip-btn" onClick={() => skip(current)}>
              Skip <FiChevronRight size={15} />
            </button>
          </div>
          <p className="eiv-status mt-2 mb-0">
            WhatsApp opens with the message written. Press send there, and we tick{" "}
            {current.name || "this guest"} off here.
          </p>
        </div>
      ) : (
        <div className="eiv-wa-current eiv-wa-done">
          {doneCount === total && total > 0 ? (
            <>
              <div className="eiv-wa-name">
                <FiCheck size={20} /> That's everybody
              </div>
              <p className="eiv-status mb-0">
                All {total} {total === 1 ? "guest" : "guests"} on this list have had their
                invitation. Come back here any time to see who has been sent to.
              </p>
            </>
          ) : (
            <>
              <div className="eiv-wa-name">Nobody left in the queue</div>
              <p className="eiv-status mb-0">
                {doneCount} sent, {skippedNow.size} skipped. The skipped ones are not recorded, so
                they will be waiting here next time.
              </p>
            </>
          )}
        </div>
      )}

      {skippedNow.size > 0 && (
        <div className="eiv-wa-list">
          <div className="eiv-wa-list-head">Skipped for now</div>
          {queue
            .filter((item) => skippedNow.has(item.guestId))
            .map((item) => (
              <div key={item.guestId} className="eiv-wa-list-row">
                <span>{item.name || "Guest"}</span>
                <button type="button" className="eiv-chip-btn" onClick={() => undo(item.guestId)}>
                  Put back
                </button>
              </div>
            ))}
        </div>
      )}

      {skipped.length > 0 && (
        <div className="eiv-wa-list">
          <div className="eiv-wa-list-head">
            Can't send to {skipped.length} {skipped.length === 1 ? "guest" : "guests"}
          </div>
          {skipped.map((item) => (
            <div key={item.guestId} className="eiv-wa-list-row">
              <span>{item.name || "Guest"}</span>
              <span className="eiv-link-sub">{item.reason}</span>
            </div>
          ))}
          <p className="eiv-status px-3 pb-3 mb-0">
            Add their numbers to your guest list and open this again - they are counted in your
            total but nobody has invited them.
          </p>
        </div>
      )}

      {doneCount > 0 && (
        <div className="eiv-wa-list">
          <div className="eiv-wa-list-head">
            Sent ({doneCount})
          </div>
          {queue
            .filter((item) => sent.has(item.guestId))
            .map((item) => (
              <div key={item.guestId} className="eiv-wa-list-row">
                <span>
                  <FiCheck size={14} className="me-1" />
                  {item.name || "Guest"}
                </span>
                <button type="button" className="eiv-chip-btn" onClick={() => openWhatsapp(item)}>
                  <FaWhatsapp size={14} /> Send again
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export default WhatsappQueue;
