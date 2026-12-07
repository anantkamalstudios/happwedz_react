import React, { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import {
  getMyRounds,
  proposePrice,
  withdrawOffer,
} from "../../../../services/api/priceNegotiationApi";

/**
 * The couple's half of the price conversation on one quotation.
 *
 * Shown inside the expanded booking card: the vendor's quote, any price the
 * couple has offered, and the vendor's reply. A vendor who has not quoted yet
 * has nothing to negotiate against, so the form only appears once a quote is
 * on record.
 */

const rupees = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

const STATUS_LABEL = {
  proposed: { text: "Waiting for the vendor", color: "#b45309", bg: "#fef3c7" },
  accepted: { text: "Accepted", color: "#1b7a43", bg: "#e8f7ee" },
  declined: { text: "Declined", color: "#b91c1c", bg: "#fee2e2" },
  withdrawn: { text: "You withdrew this", color: "#6b7280", bg: "#f3f4f6" },
};

// Offers above this are almost certainly a slipped digit.
const MAX_AMOUNT = 100000000;

const PriceNegotiationBox = ({ requestId, quotePrice, status, onChanged }) => {
  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [busyRound, setBusyRound] = useState(null);

  const load = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    setLoadError("");
    try {
      const data = await getMyRounds(requestId);
      setRounds(Array.isArray(data?.rounds) ? data.rounds : []);
    } catch (err) {
      setLoadError(
        err?.response?.data?.message ||
          "Could not load the price conversation. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    load();
  }, [load]);

  const openOffer = rounds.find((round) => round.status === "proposed");
  // "accepted" and "plan_selected" belong here as much as the rest: once a
  // price is agreed there is nothing left to negotiate, and leaving the
  // button up invited the couple into a round the server would refuse.
  const closed = ["cancelled", "declined", "paid", "booked", "accepted", "plan_selected"].includes(status);
  const canOffer = !!quotePrice && !openOffer && !closed;

  const handleSend = async (event) => {
    event.preventDefault();
    const value = Number(String(amount).replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      Swal.fire("Enter a price", "Type the amount you would like to offer.", "info");
      return;
    }
    if (value > MAX_AMOUNT) {
      Swal.fire(
        "Check that figure",
        "That amount looks like a typing slip. Please check it.",
        "info"
      );
      return;
    }

    setSending(true);
    try {
      await proposePrice(requestId, { amount: value, message });
      setAmount("");
      setMessage("");
      setShowForm(false);
      await load();
      if (onChanged) onChanged();
      Swal.fire(
        "Price sent",
        "The vendor has been told. You will get an email when they reply.",
        "success"
      );
    } catch (err) {
      Swal.fire(
        "Could not send",
        err?.response?.data?.message ||
          "Something went wrong sending your price. Please try again.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  const handleWithdraw = async (roundId) => {
    const confirmed = await Swal.fire({
      title: "Withdraw this price?",
      text: "The vendor will no longer see it, and you can send a different figure.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, withdraw",
      cancelButtonText: "Keep it",
      confirmButtonColor: "#d33",
    });
    if (!confirmed.isConfirmed) return;

    setBusyRound(roundId);
    try {
      await withdrawOffer(requestId, roundId);
      await load();
      if (onChanged) onChanged();
    } catch (err) {
      Swal.fire(
        "Could not withdraw",
        err?.response?.data?.message ||
          "Something went wrong. Please try again.",
        "error"
      );
    } finally {
      setBusyRound(null);
    }
  };

  return (
    <div className="hw-bk-negotiate">
      <p className="hw-bk-expand-title">Price Conversation</p>

      {loading && <p className="hw-bk-negotiate-note">Loading…</p>}

      {!loading && loadError && (
        <p className="hw-bk-negotiate-note hw-bk-negotiate-note--error">
          {loadError}{" "}
          <button type="button" className="hw-bk-negotiate-link" onClick={load}>
            Try again
          </button>
        </p>
      )}

      {!loading && !loadError && (
        <>
          {rounds.length === 0 && (
            <p className="hw-bk-negotiate-note">
              {quotePrice
                ? `The vendor has quoted ${rupees(
                    quotePrice
                  )}. If that does not fit your budget, you can offer your own price.`
                : "The vendor has not sent a quote yet. Once they do, you can offer your own price."}
            </p>
          )}

          {rounds.map((round) => {
            const badge = STATUS_LABEL[round.status] || STATUS_LABEL.proposed;
            return (
              <div className="hw-bk-negotiate-round" key={round.id}>
                <div className="hw-bk-negotiate-head">
                  <strong>You offered {rupees(round.amount)}</strong>
                  <span
                    className="hw-bk-negotiate-badge"
                    style={{ background: badge.bg, color: badge.color }}
                  >
                    {badge.text}
                  </span>
                </div>
                {round.message && (
                  <p className="hw-bk-negotiate-msg">{round.message}</p>
                )}
                {round.responseMessage && (
                  <p className="hw-bk-negotiate-msg hw-bk-negotiate-msg--vendor">
                    <span className="hw-bk-negotiate-from">Vendor replied:</span>
                    {round.responseMessage}
                  </p>
                )}
                {round.status === "accepted" && (
                  <p className="hw-bk-negotiate-note">
                    This is now the price on your quotation. Go ahead and
                    confirm the booking.
                  </p>
                )}
                {round.status === "proposed" && (
                  <button
                    type="button"
                    className="hw-bk-btn hw-bk-btn--ghost"
                    onClick={() => handleWithdraw(round.id)}
                    disabled={busyRound === round.id}
                  >
                    {busyRound === round.id ? "Withdrawing…" : "Withdraw"}
                  </button>
                )}
              </div>
            );
          })}

          {canOffer && !showForm && (
            <button
              type="button"
              className="hw-bk-btn hw-bk-btn--ghost"
              onClick={() => setShowForm(true)}
            >
              Offer your price
            </button>
          )}

          {canOffer && showForm && (
            <form className="hw-bk-negotiate-form" onSubmit={handleSend}>
              <label className="hw-bk-negotiate-label" htmlFor={`offer-${requestId}`}>
                Your price (₹)
              </label>
              <input
                id={`offer-${requestId}`}
                type="number"
                min="1"
                className="hw-bk-negotiate-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={quotePrice ? String(Math.round(quotePrice * 0.8)) : ""}
              />
              <label
                className="hw-bk-negotiate-label"
                htmlFor={`offer-msg-${requestId}`}
              >
                A note for the vendor (optional)
              </label>
              <textarea
                id={`offer-msg-${requestId}`}
                className="hw-bk-negotiate-input"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. This is the budget we have set aside for photography."
              />
              <div className="hw-bk-negotiate-actions">
                <button
                  type="submit"
                  className="hw-bk-btn hw-bk-btn--primary"
                  disabled={sending}
                >
                  {sending ? "Sending…" : "Send price"}
                </button>
                <button
                  type="button"
                  className="hw-bk-btn hw-bk-btn--ghost"
                  onClick={() => setShowForm(false)}
                  disabled={sending}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {openOffer && !closed && (
            <p className="hw-bk-negotiate-note">
              Withdraw the price above if you want to offer a different figure.
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default PriceNegotiationBox;
