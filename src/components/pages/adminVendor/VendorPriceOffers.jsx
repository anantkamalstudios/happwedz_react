import React, { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import {
  draftReply as fetchDraft,
  getOpenOffers,
  respondToOffer,
} from "../../../services/api/priceNegotiationApi";

/**
 * Price offers waiting on this vendor.
 *
 * A couple who thinks the quote is too high sends their own figure; this is
 * where the vendor answers it. The reply can be drafted for them — a decline
 * still has to read warmly, because the same couple may book at a different
 * price — but nothing is sent until they press the button themselves.
 *
 * Renders nothing when there are no offers, so it stays out of the way on a
 * leads page that has none.
 */

const rupees = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

const VendorPriceOffers = ({ vendorToken, onAnswered }) => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // The offer currently being answered: { id, action }
  const [answering, setAnswering] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [draftSource, setDraftSource] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [counterAmount, setCounterAmount] = useState("");

  const load = useCallback(async () => {
    if (!vendorToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const data = await getOpenOffers(vendorToken);
      setOffers(Array.isArray(data?.rounds) ? data.rounds : []);
    } catch (err) {
      setLoadError(
        err?.response?.data?.message ||
          "Could not load price offers. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [vendorToken]);

  useEffect(() => {
    load();
  }, [load]);

  const start = (offer, action) => {
    setAnswering({ id: offer.id, requestId: offer.requestId, action });
    setReplyText("");
    setDraftSource("");
    setCounterAmount("");
  };

  const cancel = () => {
    setAnswering(null);
    setReplyText("");
    setDraftSource("");
  };

  const handleDraft = async () => {
    if (!answering) return;
    setDrafting(true);
    try {
      const data = await fetchDraft(
        answering.requestId,
        answering.id,
        answering.action,
        vendorToken
      );
      setReplyText(data?.draft || "");
      setDraftSource(data?.source || "");
    } catch (err) {
      Swal.fire(
        "Could not draft a reply",
        err?.response?.data?.message ||
          "Something went wrong. You can still type your own reply.",
        "error"
      );
    } finally {
      setDrafting(false);
    }
  };

  const handleSend = async () => {
    if (!answering) return;
    const counterValue = Number(String(counterAmount).replace(/,/g, ""));
    if (answering.action === "counter" && (!Number.isFinite(counterValue) || counterValue <= 0)) {
      Swal.fire("Enter your price", "Type the new price you want to offer the couple.", "info");
      return;
    }
    if (answering.action === "decline" && !replyText.trim()) {
      Swal.fire(
        "Add a few words",
        "A refusal with no message reads badly. Write a line, or have one drafted for you.",
        "info"
      );
      return;
    }

    setSending(true);
    try {
      const data = await respondToOffer(
        answering.requestId,
        answering.id,
        {
          action: answering.action,
          message: replyText.trim(),
          // True when the text started as a draft, even if it was edited.
          draftedByAi: !!draftSource,
          ...(answering.action === "counter" ? { amount: counterValue } : {}),
        },
        vendorToken
      );
      cancel();
      await load();
      if (onAnswered) onAnswered();
      Swal.fire(
        answering.action === "accept"
          ? "Price accepted"
          : answering.action === "counter"
            ? "New price sent"
            : "Reply sent",
        data?.message || "The couple has been told.",
        "success"
      );
    } catch (err) {
      Swal.fire(
        "Could not send",
        err?.response?.data?.message ||
          "Something went wrong sending your reply. Please try again.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) return null;

  if (loadError) {
    return (
      <div className="vpo-wrap">
        <p className="vpo-error">
          {loadError}{" "}
          <button type="button" className="vpo-link" onClick={load}>
            Try again
          </button>
        </p>
      </div>
    );
  }

  if (offers.length === 0) return null;

  return (
    <div className="vpo-wrap">
      <style>{`
        .vpo-wrap {
          background: #fff;
          border: 1px solid #fbcfe8;
          border-radius: 12px;
          padding: 1rem 1.1rem;
          margin-bottom: 1.25rem;
        }
        .vpo-title {
          font-size: 1rem;
          font-weight: 700;
          margin: 0 0 0.25rem;
          color: #111;
        }
        .vpo-sub {
          font-size: 0.82rem;
          color: #6b7280;
          margin: 0 0 0.85rem;
        }
        .vpo-card {
          border: 1px solid #eef2f6;
          border-radius: 10px;
          padding: 0.8rem 0.9rem;
          margin-bottom: 0.7rem;
        }
        .vpo-card:last-child { margin-bottom: 0; }
        .vpo-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: 0.6rem;
          flex-wrap: wrap;
        }
        .vpo-name { font-weight: 700; font-size: 0.95rem; }
        .vpo-amount { font-weight: 700; font-size: 1.05rem; color: #ed1173; }
        .vpo-meta { font-size: 0.78rem; color: #6b7280; margin: 0.15rem 0 0; }
        .vpo-msg {
          font-size: 0.84rem;
          color: #374151;
          background: #f9fafb;
          border-radius: 8px;
          padding: 0.5rem 0.65rem;
          margin: 0.55rem 0 0;
          white-space: pre-line;
        }
        .vpo-actions { display: flex; gap: 0.5rem; margin-top: 0.7rem; flex-wrap: wrap; }
        .vpo-btn {
          font-size: 0.82rem;
          font-weight: 600;
          padding: 0.42rem 0.9rem;
          border-radius: 8px;
          border: 1px solid #ed1173;
          background: #fff;
          color: #ed1173;
          cursor: pointer;
        }
        .vpo-btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .vpo-btn--accept { background: #ed1173; color: #fff; }
        .vpo-btn--ghost { border-color: #d1d5db; color: #4b5563; }
        .vpo-reply { margin-top: 0.75rem; }
        .vpo-label {
          display: block;
          font-size: 0.78rem;
          font-weight: 600;
          color: #4b5563;
          margin-bottom: 0.25rem;
        }
        .vpo-textarea {
          width: 100%;
          font-size: 0.86rem;
          padding: 0.55rem 0.7rem;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          resize: vertical;
        }
        .vpo-textarea:focus { outline: none; border-color: #ed1173; }
        .vpo-hint { font-size: 0.75rem; color: #6b7280; margin: 0.3rem 0 0; }
        .vpo-error { font-size: 0.85rem; color: #b91c1c; margin: 0; }
        .vpo-link {
          background: none; border: none; padding: 0;
          color: #ed1173; font-weight: 600; cursor: pointer; text-decoration: underline;
        }
      `}</style>

      <h3 className="vpo-title">
        Price offers waiting on you ({offers.length})
      </h3>
      <p className="vpo-sub">
        A couple has offered their own price. Accept it, send a new price, or decline with a reply.
      </p>

      {offers.map((offer) => {
        const open = answering && answering.id === offer.id;
        return (
          <div className="vpo-card" key={offer.id}>
            <div className="vpo-head">
              <span className="vpo-name">
                {offer.customerName || "A couple"}
              </span>
              <span className="vpo-amount">{rupees(offer.amount)}</span>
            </div>
            <p className="vpo-meta">
              {offer.quotedPrice
                ? `You quoted ${rupees(offer.quotedPrice)}`
                : "No quote on record"}
              {offer.eventDate ? ` · Event ${offer.eventDate}` : ""}
            </p>
            {offer.message && <p className="vpo-msg">{offer.message}</p>}

            {!open && (
              <div className="vpo-actions">
                <button
                  type="button"
                  className="vpo-btn vpo-btn--accept"
                  onClick={() => start(offer, "accept")}
                >
                  Accept {rupees(offer.amount)}
                </button>
                <button
                  type="button"
                  className="vpo-btn"
                  onClick={() => start(offer, "counter")}
                >
                  Send a new price
                </button>
                <button
                  type="button"
                  className="vpo-btn vpo-btn--ghost"
                  onClick={() => start(offer, "decline")}
                >
                  Decline with a reply
                </button>
              </div>
            )}

            {open && (
              <div className="vpo-reply">
                {answering.action === "counter" && (
                  <>
                    <label className="vpo-label" htmlFor={`vpo-amount-${offer.id}`}>
                      Your new price (₹)
                    </label>
                    <input
                      id={`vpo-amount-${offer.id}`}
                      type="number"
                      min="1"
                      className="vpo-textarea"
                      style={{ marginBottom: "0.6rem" }}
                      value={counterAmount}
                      onChange={(e) => setCounterAmount(e.target.value)}
                      placeholder={offer.quotedPrice ? String(Math.round((Number(offer.quotedPrice) + Number(offer.amount)) / 2)) : ""}
                    />
                  </>
                )}
                <label className="vpo-label" htmlFor={`vpo-reply-${offer.id}`}>
                  {answering.action === "decline"
                    ? "Your reply to the couple"
                    : "Message to the couple (optional)"}
                </label>
                <textarea
                  id={`vpo-reply-${offer.id}`}
                  className="vpo-textarea"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={answering.action === "counter" ? 3 : 6}
                  placeholder={
                    answering.action === "accept"
                      ? "e.g. Happy to confirm at this price. We will share the booking details shortly."
                      : answering.action === "counter"
                        ? "e.g. We can include the pre-wedding shoot at this price."
                        : "Write a line, or have one drafted for you below."
                  }
                />
                {draftSource === "template" && (
                  <p className="vpo-hint">
                    This is a standard wording — the AI was not available. Do
                    read it over and change anything that does not sound like
                    you.
                  </p>
                )}
                {draftSource === "ai" && (
                  <p className="vpo-hint">
                    A draft, not a final message. Edit it freely before sending.
                  </p>
                )}
                <div className="vpo-actions">
                  {answering.action !== "counter" && (
                    <button
                      type="button"
                      className="vpo-btn vpo-btn--ghost"
                      onClick={handleDraft}
                      disabled={drafting || sending}
                    >
                      {drafting ? "Drafting…" : "Draft a reply for me"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`vpo-btn ${
                      answering.action !== "decline" ? "vpo-btn--accept" : ""
                    }`}
                    onClick={handleSend}
                    disabled={sending || drafting}
                  >
                    {sending
                      ? "Sending…"
                      : answering.action === "accept"
                        ? `Confirm ${rupees(offer.amount)}`
                        : answering.action === "counter"
                          ? `Send ${counterAmount ? rupees(counterAmount) : "new price"}`
                          : "Send reply"}
                  </button>
                  <button
                    type="button"
                    className="vpo-btn vpo-btn--ghost"
                    onClick={cancel}
                    disabled={sending}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default VendorPriceOffers;
