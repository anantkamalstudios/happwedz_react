import React from "react";
import { formatRupees } from "../../utils/guestPricing";

/** Every line of a priced option, then offer, GST and the final amount. */
const PriceBreakdown = ({ quote, compact = false }) => {
  const row = (label, amount, extra = {}) => (
    <div className={`d-flex justify-content-between gap-3 fs-14 py-1 ${extra.className || ""}`} style={extra.style} key={label}>
      <span>{label}</span>
      <span className="text-nowrap">{amount}</span>
    </div>
  );
  const hasGst = quote.gstPercent !== null && quote.gstPercent !== undefined;
  if (compact) {
    return (
      <div className="d-flex justify-content-between gap-3 fw-bold fs-16" style={{ color: "#ed1173" }}>
        <span>Estimated total</span>
        <span className="text-nowrap">{formatRupees(quote.total)}</span>
      </div>
    );
  }
  return (
    <div>
      {quote.lines.map((line, index) => (
        <div className="d-flex justify-content-between gap-3 fs-14 py-1" key={`${line.label}-${index}`}>
          <span>
            {line.label}
            {line.quantity > 1 && (
              <span className="text-secondary"> {line.quantity.toLocaleString("en-IN")} × {formatRupees(line.rate)}</span>
            )}
          </span>
          <span className="text-nowrap">{line.amount ? formatRupees(line.amount) : "No charge"}</span>
        </div>
      ))}
      {row("Subtotal", formatRupees(quote.subtotal), { className: "border-top mt-1 pt-2" })}
      {quote.offer && row(quote.offer.label, `−${formatRupees(quote.offer.amount)}`, { style: { color: "#1b7a43" } })}
      {hasGst && quote.gstPercent > 0 && row("Total before GST", formatRupees(quote.beforeGst))}
      {hasGst && quote.gstPercent > 0 && row(`GST (${quote.gstPercent}%)`, formatRupees(quote.gst))}
      <div className="d-flex justify-content-between gap-3 border-top mt-1 pt-2 fw-bold fs-18" style={{ color: "#ed1173" }}>
        <span>{hasGst ? "Final amount" : "Total before GST"}</span>
        <span className="text-nowrap">{formatRupees(quote.total)}</span>
      </div>
      {!hasGst && <p className="fs-12 text-muted mb-0 mt-1">GST is not included. The vendor will confirm it.</p>}
      {quote.deposit > 0 && (
        <p className="fs-13 mb-0 mt-2">Refundable deposit: <strong>{formatRupees(quote.deposit)}</strong>, paid separately.</p>
      )}
    </div>
  );
};

export default PriceBreakdown;
