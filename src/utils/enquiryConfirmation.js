import Swal from "sweetalert2";
import { telHref, vendorPhone, vendorWhatsapp, whatsappHref } from "./vendorPhone";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));

const button = (href, color, label, newTab) =>
  href
    ? `<a href="${escapeHtml(href)}"${newTab ? ' target="_blank" rel="noopener noreferrer"' : ""} style="padding:9px 14px;border-radius:6px;background:${color};color:#fff;text-decoration:none;font-weight:600">${label}</a>`
    : "";

/** Stays on screen until the couple closes it. `listing` is the vendor's listing, if loaded. */
export const showEnquiryConfirmation = ({ vendorName, listing, phone }) => {
  const buttons =
    button(telHref(vendorPhone(listing)), "#d81167", "Call vendor") +
    button(
      whatsappHref(vendorWhatsapp(listing), "Hi, I just sent an enquiry on HappyWedz and would like to discuss my requirements."),
      "#12833e", "WhatsApp vendor", true,
    );
  const actions = buttons
    ? `<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px">${buttons}</div>`
    : "";
  return Swal.fire({
    icon: "success",
    title: "Enquiry sent",
    html: `<p style="margin-bottom:0">${escapeHtml(vendorName || "The vendor")} will contact you${phone ? ` at <strong>${escapeHtml(phone)}</strong>` : ""}.</p>${actions}`,
    allowOutsideClick: false,
    showConfirmButton: true,
    confirmButtonText: "Done",
  });
};
