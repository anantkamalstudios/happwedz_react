import Swal from "sweetalert2";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));

const digits = (value) => String(value || "").replace(/\D/g, "");

export const showEnquiryConfirmation = ({ vendorName, vendorPhone, phone }) => {
  const contactDigits = digits(vendorPhone);
  const whatsapp = contactDigits
    ? `https://wa.me/${contactDigits}?text=${encodeURIComponent("Hi, I just sent an enquiry on HappyWedz and would like to discuss my requirements.")}`
    : "";
  const actions = contactDigits
    ? `<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px">
        <a href="tel:${contactDigits}" style="padding:9px 14px;border-radius:6px;background:#ed1173;color:#fff;text-decoration:none;font-weight:600">Call vendor</a>
        <a href="${whatsapp}" target="_blank" rel="noopener noreferrer" style="padding:9px 14px;border-radius:6px;background:#159447;color:#fff;text-decoration:none;font-weight:600">WhatsApp vendor</a>
      </div>`
    : "";
  return Swal.fire({
    icon: "success",
    title: "Enquiry sent",
    html: `<p style="margin-bottom:0">${escapeHtml(vendorName || "The vendor")} will contact you${phone ? ` at <strong>${escapeHtml(phone)}</strong>` : ""}.</p>${actions}`,
    timer: 5000,
    timerProgressBar: true,
    showConfirmButton: true,
    confirmButtonText: "Done",
  });
};
