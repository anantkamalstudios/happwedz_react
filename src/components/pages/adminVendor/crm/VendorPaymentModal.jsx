import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { crmApi, errorMessage } from "./crmApi";
import { toPaise, toRupeeInput } from "./crmFormat";

/**
 * One payment the vendor makes out on a job - the decorator, the caterer, the
 * drone operator.
 *
 * Only a name is required. The client asked for "Amount (if nothing put 0)",
 * so a blank amount is a real answer and saves as zero: a vendor noting who
 * is involved before the price is agreed should not be forced to invent one.
 */
const VendorPaymentModal = ({ clientId, payment, onSaved, onClose, addToast }) => {
  const editing = Boolean(payment?.id);
  const [name, setName] = useState(payment?.name || "");
  const [description, setDescription] = useState(payment?.description || "");
  const [amount, setAmount] = useState(
    payment?.amountPaise != null ? toRupeeInput(payment.amountPaise) : ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Who is being paid?");
      return;
    }
    // Checked here as well as on the server so a typo is caught before the
    // round trip. toPaise answers null for a negative or anything it cannot
    // read, and 0 for blank - which is allowed.
    if (amount.trim() && toPaise(amount) === null) {
      setError("The amount must be a number, and cannot be negative.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const body = { name: trimmed, description: description.trim(), amount: amount.trim() };
      if (editing) await crmApi.updateVendorPayment(payment.id, body);
      else await crmApi.createVendorPayment(clientId, body);
      addToast(editing ? "Payment updated." : "Payment added.", "success");
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Could not save the payment."));
      setBusy(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered className="crm-modal">
      <Modal.Header closeButton>
        <Modal.Title>
          {editing ? "Edit vendor payment" : "Add vendor payment"}
        </Modal.Title>
      </Modal.Header>
      <form onSubmit={submit}>
        <Modal.Body>
          <div className="crm-field">
            <label className="crm-label" htmlFor="vp-name">Name *</label>
            <input
              id="vp-name"
              className="crm-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Who are you paying? e.g. Sharma Decorators"
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="crm-field">
            <label className="crm-label" htmlFor="vp-desc">Description</label>
            <textarea
              id="vp-desc"
              className="crm-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What it is for - stage, lighting, travel"
              maxLength={2000}
            />
          </div>
          <div className="crm-field">
            <label className="crm-label" htmlFor="vp-amount">Amount</label>
            <input
              id="vp-amount"
              className="crm-input"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
            <div className="crm-muted crm-small">
              Leave it blank if you do not know yet - it saves as zero.
            </div>
          </div>
          {error && <div className="crm-error crm-small">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="crm-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="crm-btn crm-btn-primary" disabled={busy}>
            {busy ? "Saving..." : editing ? "Save changes" : "Add payment"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default VendorPaymentModal;
