import React, { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import {
  claimPayment,
  getPaymentDetails,
} from "../../../../services/api/dealPaymentApi";

/**
 * Paying the vendor directly, shown inside the expanded booking card.
 *
 * The vendor's bank and UPI details are released by the server only once the
 * quotation has been accepted, so before that this just says so. After paying,
 * the couple records it here and the vendor confirms it against their own
 * account — nobody else can.
 */

const rupees = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

const CLAIM_BADGE = {
  claimed: { text: "Waiting for the vendor to confirm", color: "#b45309", bg: "#fef3c7" },
  confirmed: { text: "Confirmed by the vendor", color: "#1b7a43", bg: "#e8f7ee" },
  rejected: { text: "Vendor could not find it", color: "#b91c1c", bg: "#fee2e2" },
};

const MAX_AMOUNT = 100000000;

/**
 * A UPI deep link. On a phone this opens the payment app with the vendor's
 * handle and the amount already in, which is safer than retyping either.
 */
const upiLink = (upiId, vendorName, amount) => {
  const params = new URLSearchParams({ pa: upiId, cu: "INR" });
  if (vendorName) params.set("pn", vendorName);
  if (amount) params.set("am", String(amount));
  return `upi://pay?${params.toString()}`;
};

const copy = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text);
    Swal.fire({
      title: `${label} copied`,
      icon: "success",
      timer: 1200,
      showConfirmButton: false,
    });
  } catch {
    Swal.fire(label, text, "info");
  }
};

const DealPaymentBox = ({ requestId, onChanged }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notYet, setNotYet] = useState("");
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [qrBroken, setQrBroken] = useState(false);

  const load = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    setLoadError("");
    setNotYet("");
    try {
      const result = await getPaymentDetails(requestId);
      setData(result);
      setQrBroken(false);
      if (result?.amountDue && !amount) setAmount(String(result.amountDue));
    } catch (err) {
      const body = err?.response?.data;
      if (body?.needsAcceptance) {
        setNotYet(body.message);
        setData(null);
      } else {
        setLoadError(
          body?.message ||
            "Could not load the payment details. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
    // `amount` is only read to avoid overwriting what the couple has typed; it
    // must not retrigger the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (event) => {
    event.preventDefault();
    const value = Number(String(amount).replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      Swal.fire("Enter an amount", "Type what you paid.", "info");
      return;
    }
    if (value > MAX_AMOUNT) {
      Swal.fire("Check that figure", "That amount looks like a typing slip.", "info");
      return;
    }

    setSending(true);
    try {
      const result = await claimPayment(requestId, {
        amount: value,
        method,
        reference,
        note,
      });
      setReference("");
      setNote("");
      setShowForm(false);
      await load();
      if (onChanged) onChanged();
      Swal.fire(
        "Noted",
        result?.message ||
          "The vendor has been asked to confirm it against their account.",
        "success"
      );
    } catch (err) {
      Swal.fire(
        "Could not record it",
        err?.response?.data?.message ||
          "Something went wrong. Please try again.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  const details = data?.payoutDetails;
  const claims = Array.isArray(data?.claims) ? data.claims : [];
  const pending = claims.find((claim) => claim.status === "claimed");
  const confirmedTotal = claims
    .filter((claim) => claim.status === "confirmed")
    .reduce((sum, claim) => sum + Number(claim.amount), 0);
  const outstanding = data?.amountDue
    ? Math.max(0, Number(data.amountDue) - confirmedTotal)
    : null;
  // Everything agreed has been confirmed. Nothing here should offer to take
  // money again: a Pay button at this point is an invitation to pay twice.
  const settled = outstanding === 0;
  // Written out rather than `outstanding || data.amountDue`, which fell back
  // to the full agreed price in the one case it must not: when outstanding
  // is 0, i.e. the booking is already paid for.
  const payNow = outstanding === null ? data?.amountDue : outstanding;
  // Only a phone has a UPI app registered against the upi:// scheme. On a
  // computer the browser has nothing to hand the link to, so it does
  // nothing at all - no app, no error, no message - and the couple is left
  // clicking a button that looks broken. A coarse pointer is the honest
  // test for "this is a phone or tablet"; where it cannot be answered we
  // assume a phone, because a working link is a better wrong guess than a
  // dead one.
  const onPhone =
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function" ||
    window.matchMedia("(pointer: coarse)").matches;

  return (
    <div className="hw-bk-negotiate">
      <p className="hw-bk-expand-title">Paying the vendor</p>

      {loading && <p className="hw-bk-negotiate-note">Loading…</p>}

      {!loading && notYet && <p className="hw-bk-negotiate-note">{notYet}</p>}

      {!loading && loadError && (
        <p className="hw-bk-negotiate-note hw-bk-negotiate-note--error">
          {loadError}{" "}
          <button type="button" className="hw-bk-negotiate-link" onClick={load}>
            Try again
          </button>
        </p>
      )}

      {!loading && data && (
        <>
          {data.amountDue && (
            <p className="hw-bk-negotiate-note">
              Agreed price {rupees(data.amountDue)}
              {confirmedTotal > 0 && (
                <>
                  {" · "}
                  {rupees(confirmedTotal)} confirmed
                  {outstanding > 0 && ` · ${rupees(outstanding)} still to pay`}
                  {outstanding === 0 && " · fully paid"}
                </>
              )}
            </p>
          )}

          {!data.hasPayoutDetails && (
            <p className="hw-bk-negotiate-note">
              {data.vendorName || "This vendor"} has not added their payment
              details yet. Please contact them directly to arrange payment.
            </p>
          )}

          {data.hasPayoutDetails && (
            <div className="hw-bk-negotiate-round">
              {details.instructions && (
                <p className="hw-bk-negotiate-msg">{details.instructions}</p>
              )}

              {details.upiId && (
                <div className="hw-bk-pay-row">
                  <span className="hw-bk-negotiate-from">UPI</span>
                  <strong>{details.upiId}</strong>
                  <div className="hw-bk-negotiate-actions">
                    {!settled && onPhone && (
                      <a
                        className="hw-bk-btn hw-bk-btn--primary"
                        href={upiLink(details.upiId, data.vendorName, payNow)}
                      >
                        Pay {rupees(payNow)} by UPI
                      </a>
                    )}
                    <button
                      type="button"
                      className={
                        !settled && onPhone
                          ? "hw-bk-btn hw-bk-btn--ghost"
                          : "hw-bk-btn hw-bk-btn--primary"
                      }
                      onClick={() => copy(details.upiId, "UPI ID")}
                    >
                      Copy UPI ID
                    </button>
                  </div>
                  {!settled && (
                    <p className="hw-bk-negotiate-note">
                      {onPhone
                        ? "The Pay button opens your UPI app with the amount already filled in."
                        : "UPI apps run on a phone, so there is nothing here for a computer to open. Copy the ID into your UPI app, or scan the QR below with your phone."}
                    </p>
                  )}
                </div>
              )}

              {details.qrImage && !qrBroken && !settled && (
                <div className="hw-bk-pay-row">
                  <span className="hw-bk-negotiate-from">Scan to pay</span>
                  <img
                    src={details.qrImage}
                    alt={`${data.vendorName || "Vendor"} payment QR`}
                    className="hw-bk-pay-qr"
                    onError={() => setQrBroken(true)}
                  />
                </div>
              )}

              {details.accountNumber && details.ifsc && (
                <div className="hw-bk-pay-row">
                  <span className="hw-bk-negotiate-from">Bank transfer</span>
                  <dl className="hw-bk-rows">
                    {details.accountName && (
                      <div className="hw-bk-row">
                        <dt>Name</dt>
                        <dd>{details.accountName}</dd>
                      </div>
                    )}
                    {details.bankName && (
                      <div className="hw-bk-row">
                        <dt>Bank</dt>
                        <dd>{details.bankName}</dd>
                      </div>
                    )}
                    <div className="hw-bk-row">
                      <dt>Account</dt>
                      <dd>{details.accountNumber}</dd>
                    </div>
                    <div className="hw-bk-row">
                      <dt>IFSC</dt>
                      <dd>{details.ifsc}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="hw-bk-btn hw-bk-btn--ghost"
                    onClick={() =>
                      copy(
                        [
                          details.accountName,
                          details.bankName,
                          `A/c ${details.accountNumber}`,
                          `IFSC ${details.ifsc}`,
                        ]
                          .filter(Boolean)
                          .join("\n"),
                        "Bank details"
                      )
                    }
                  >
                    Copy bank details
                  </button>
                </div>
              )}

              <p className="hw-bk-negotiate-note">
                You pay the vendor directly. HappyWedz does not hold this money,
                so please check the details above against what the vendor has
                told you before sending anything.
              </p>
            </div>
          )}

          {claims.map((claim) => {
            const badge = CLAIM_BADGE[claim.status] || CLAIM_BADGE.claimed;
            return (
              <div className="hw-bk-negotiate-round" key={claim.id}>
                <div className="hw-bk-negotiate-head">
                  <strong>
                    You paid {rupees(claim.amount)}{" "}
                    {claim.method === "upi" ? "by UPI" : "by bank transfer"}
                  </strong>
                  <span
                    className="hw-bk-negotiate-badge"
                    style={{ background: badge.bg, color: badge.color }}
                  >
                    {badge.text}
                  </span>
                </div>
                {claim.reference && (
                  <p className="hw-bk-negotiate-note">
                    Reference: {claim.reference}
                  </p>
                )}
                {claim.note && (
                  <p className="hw-bk-negotiate-msg">{claim.note}</p>
                )}
                {claim.vendorNote && (
                  <p className="hw-bk-negotiate-msg hw-bk-negotiate-msg--vendor">
                    <span className="hw-bk-negotiate-from">Vendor said:</span>
                    {claim.vendorNote}
                  </p>
                )}
              </div>
            );
          })}

          {data.hasPayoutDetails && !pending && !showForm && (
            <button
              type="button"
              className="hw-bk-btn hw-bk-btn--ghost"
              onClick={() => setShowForm(true)}
            >
              I have paid — tell the vendor
            </button>
          )}

          {pending && (
            <p className="hw-bk-negotiate-note">
              The vendor has been asked to confirm the payment above. You can
              record another once they have.
            </p>
          )}

          {data.hasPayoutDetails && !pending && showForm && (
            <form className="hw-bk-negotiate-form" onSubmit={handleSend}>
              <label
                className="hw-bk-negotiate-label"
                htmlFor={`paid-amount-${requestId}`}
              >
                How much did you pay? (₹)
              </label>
              <input
                id={`paid-amount-${requestId}`}
                type="number"
                min="1"
                className="hw-bk-negotiate-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <label
                className="hw-bk-negotiate-label"
                htmlFor={`paid-method-${requestId}`}
              >
                How did you pay?
              </label>
              <select
                id={`paid-method-${requestId}`}
                className="hw-bk-negotiate-input"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <option value="bank_transfer">Bank transfer</option>
                <option value="upi">UPI</option>
              </select>
              <label
                className="hw-bk-negotiate-label"
                htmlFor={`paid-ref-${requestId}`}
              >
                Reference number (optional, but it helps them find it)
              </label>
              <input
                id={`paid-ref-${requestId}`}
                className="hw-bk-negotiate-input"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="UTR, UPI transaction ID or cheque number"
              />
              <label
                className="hw-bk-negotiate-label"
                htmlFor={`paid-note-${requestId}`}
              >
                A note for the vendor (optional)
              </label>
              <textarea
                id={`paid-note-${requestId}`}
                className="hw-bk-negotiate-input"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. This is the booking deposit."
              />
              <div className="hw-bk-negotiate-actions">
                <button
                  type="submit"
                  className="hw-bk-btn hw-bk-btn--primary"
                  disabled={sending}
                >
                  {sending ? "Sending…" : "Tell the vendor"}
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
        </>
      )}
    </div>
  );
};

export default DealPaymentBox;
