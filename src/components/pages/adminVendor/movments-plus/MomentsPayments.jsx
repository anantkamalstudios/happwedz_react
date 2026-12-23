import React, { useCallback, useEffect, useState } from "react";
import axiosInstance from "../../../../services/api/axiosInstance";
import InvoiceViewerModal from "../subscription/InvoiceViewerModal";

/**
 * The vendor's paid Moments+ packages, each with its invoice.
 *
 * Only completed payments are listed: an invoice for one that never went
 * through would claim money changed hands. Shows nothing at all until the
 * vendor has paid for a package, so a new vendor's page is unchanged.
 */

const fetchMomentsInvoice = (paymentId) =>
  axiosInstance
    .get(`/vendor/package/invoice/${paymentId}`, {
      params: { disposition: "inline" },
      responseType: "blob",
    })
    .then((res) => ({
      blob: res.data,
      fileName:
        /filename="?([^"]+)"?/.exec(res.headers["content-disposition"] || "")?.[1] ||
        `HappyWedz_Invoice_${paymentId}.pdf`,
    }));

const date = (v) =>
  v
    ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "—";

const money = (amount, currency = "INR") =>
  Number(amount).toLocaleString("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const MomentsPayments = () => {
  const [payments, setPayments] = useState([]);
  const [invoiceFor, setInvoiceFor] = useState(null);

  useEffect(() => {
    axiosInstance
      .get("/vendor/package/history")
      .then((res) => {
        const list = Array.isArray(res.data?.payments) ? res.data.payments : [];
        setPayments(list.filter((p) => p.status === "paid"));
      })
      // The plan cards are the point of the page; a missing list is not an error.
      .catch(() => setPayments([]));
  }, []);

  const fetchInvoice = useCallback(() => fetchMomentsInvoice(invoiceFor.id), [invoiceFor]);

  if (payments.length === 0) return null;

  return (
    <section className="moments-payments inter" aria-labelledby="moments-payments-title">
      <h3 id="moments-payments-title" className="moments-payments__title">
        Payments and invoices
      </h3>
      <div className="moments-payments__scroll">
        <table className="moments-payments__table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Package</th>
              <th>Invoice No.</th>
              <th className="num">Amount</th>
              <th className="num">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{date(p.paidAt)}</td>
                <td>{p.packageName}</td>
                <td className="mono">{p.invoiceNo || "—"}</td>
                <td className="num">{money(p.amount, p.currency || "INR")}</td>
                <td className="num">
                  <button type="button" className="moments-payments__link" onClick={() => setInvoiceFor(p)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <InvoiceViewerModal
        show={Boolean(invoiceFor)}
        onClose={() => setInvoiceFor(null)}
        title={invoiceFor?.invoiceNo ? `Invoice ${invoiceFor.invoiceNo}` : "Invoice"}
        fetchInvoice={fetchInvoice}
      />
    </section>
  );
};

export default MomentsPayments;
