import React, { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import {
  getOpenClaims,
  respondToClaim,
} from "../../../services/api/dealPaymentApi";

/**
 * Payments a couple says they have made, waiting on this vendor.
 *
 * Only the vendor can see money arrive in their own account, so nothing is
 * marked paid until they say it has. Saying it has NOT arrived needs a reason:
 * a bare refusal leaves the couple with no idea what to do next.
 *
 * Renders nothing when there is nothing waiting.
 */

const rupees = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

const VendorPaymentClaims = ({ vendorToken, onAnswered }) => {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    if (!vendorToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const data = await getOpenClaims(vendorToken);
      setClaims(Array.isArray(data?.claims) ? data.claims : []);
    } catch (err) {
      setLoadError(
        err?.response?.data?.message ||
          "Could not load waiting payments. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [vendorToken]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (claim, action, note) => {
    setBusy(claim.id);
    try {
      const data = await respondToClaim(claim.id, { action, note }, vendorToken);
      setRejecting(null);
      setReason("");
      await load();
      if (onAnswered) onAnswered();
      Swal.fire(
        action === "confirm" ? "Payment confirmed" : "The couple has been told",
        data?.message || "Done.",
        "success"
      );
    } catch (err) {
      Swal.fire(
        "Could not save",
        err?.response?.data?.message ||
          "Something went wrong. Please try again.",
        "error"
      );
    } finally {
      setBusy(null);
    }
  };

  const handleConfirm = async (claim) => {
    const confirmed = await Swal.fire({
      title: "Has the money arrived?",
      text: `Only confirm ${rupees(
        claim.amount
      )} once you can see it in your account. The couple's booking is marked paid off this.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, it has arrived",
      cancelButtonText: "Not yet",
    });
    if (!confirmed.isConfirmed) return;
    answer(claim, "confirm", "");
  };

  const handleReject = (claim) => {
    if (!reason.trim()) {
      Swal.fire(
        "Add a reason",
        "Tell the couple what is wrong, or they will not know what to do next.",
        "info"
      );
      return;
    }
    answer(claim, "reject", reason.trim());
  };

  if (loading) return null;

  if (loadError) {
    return (
      <div className="vpc-wrap">
        <p className="vpc-error">
          {loadError}{" "}
          <button type="button" className="vpc-link" onClick={load}>
            Try again
          </button>
        </p>
      </div>
    );
  }

  if (claims.length === 0) return null;

  return (
    <div className="vpc-wrap">
      <style>{`
        .vpc-wrap {
          background: #fff;
          border: 1px solid #bbf7d0;
          border-radius: 12px;
          padding: 1rem 1.1rem;
          margin-bottom: 1.25rem;
        }
        .vpc-title { font-size: 1rem; font-weight: 700; margin: 0 0 0.25rem; color: #111; }
        .vpc-sub { font-size: 0.82rem; color: #6b7280; margin: 0 0 0.85rem; }
        .vpc-card {
          border: 1px solid #eef2f6;
          border-radius: 10px;
          padding: 0.8rem 0.9rem;
          margin-bottom: 0.7rem;
        }
        .vpc-card:last-child { margin-bottom: 0; }
        .vpc-head {
          display: flex; justify-content: space-between; align-items: baseline;
          gap: 0.6rem; flex-wrap: wrap;
        }
        .vpc-name { font-weight: 700; font-size: 0.95rem; }
        .vpc-amount { font-weight: 700; font-size: 1.05rem; color: #1b7a43; }
        .vpc-meta { font-size: 0.78rem; color: #6b7280; margin: 0.15rem 0 0; }
        .vpc-msg {
          font-size: 0.84rem; color: #374151; background: #f9fafb;
          border-radius: 8px; padding: 0.5rem 0.65rem; margin: 0.55rem 0 0;
          white-space: pre-line;
        }
        .vpc-actions { display: flex; gap: 0.5rem; margin-top: 0.7rem; flex-wrap: wrap; }
        .vpc-btn {
          font-size: 0.82rem; font-weight: 600; padding: 0.42rem 0.9rem;
          border-radius: 8px; border: 1px solid #1b7a43; background: #fff;
          color: #1b7a43; cursor: pointer;
        }
        .vpc-btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .vpc-btn--confirm { background: #1b7a43; color: #fff; }
        .vpc-btn--ghost { border-color: #d1d5db; color: #4b5563; }
        .vpc-label {
          display: block; font-size: 0.78rem; font-weight: 600;
          color: #4b5563; margin: 0.7rem 0 0.25rem;
        }
        .vpc-textarea {
          width: 100%; font-size: 0.86rem; padding: 0.55rem 0.7rem;
          border: 1px solid #d1d5db; border-radius: 8px; resize: vertical;
        }
        .vpc-textarea:focus { outline: none; border-color: #1b7a43; }
        .vpc-error { font-size: 0.85rem; color: #b91c1c; margin: 0; }
        .vpc-link {
          background: none; border: none; padding: 0; color: #ed1173;
          font-weight: 600; cursor: pointer; text-decoration: underline;
        }
      `}</style>

      <h3 className="vpc-title">
        Payments waiting for your confirmation ({claims.length})
      </h3>
      <p className="vpc-sub">
        Check each one against your own account before confirming. Only you can
        see the money arrive.
      </p>

      {claims.map((claim) => {
        const open = rejecting === claim.id;
        const working = busy === claim.id;
        return (
          <div className="vpc-card" key={claim.id}>
            <div className="vpc-head">
              <span className="vpc-name">
                {claim.customerName || "A couple"}
              </span>
              <span className="vpc-amount">{rupees(claim.amount)}</span>
            </div>
            <p className="vpc-meta">
              {claim.method === "upi" ? "By UPI" : "By bank transfer"}
              {claim.reference ? ` · Ref ${claim.reference}` : ""}
              {claim.agreedPrice
                ? ` · Agreed ${rupees(claim.agreedPrice)}`
                : ""}
              {claim.eventDate ? ` · Event ${claim.eventDate}` : ""}
            </p>
            {claim.note && <p className="vpc-msg">{claim.note}</p>}

            {!open && (
              <div className="vpc-actions">
                <button
                  type="button"
                  className="vpc-btn vpc-btn--confirm"
                  onClick={() => handleConfirm(claim)}
                  disabled={working}
                >
                  {working ? "Saving…" : "It has arrived"}
                </button>
                <button
                  type="button"
                  className="vpc-btn vpc-btn--ghost"
                  onClick={() => {
                    setRejecting(claim.id);
                    setReason("");
                  }}
                  disabled={working}
                >
                  I cannot find it
                </button>
              </div>
            )}

            {open && (
              <>
                <label className="vpc-label" htmlFor={`vpc-reason-${claim.id}`}>
                  What should the couple do? They will see this.
                </label>
                <textarea
                  id={`vpc-reason-${claim.id}`}
                  className="vpc-textarea"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Nothing has reached our account yet. Could you send us the UTR number from your bank?"
                />
                <div className="vpc-actions">
                  <button
                    type="button"
                    className="vpc-btn"
                    onClick={() => handleReject(claim)}
                    disabled={working}
                  >
                    {working ? "Sending…" : "Send"}
                  </button>
                  <button
                    type="button"
                    className="vpc-btn vpc-btn--ghost"
                    onClick={() => {
                      setRejecting(null);
                      setReason("");
                    }}
                    disabled={working}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default VendorPaymentClaims;
