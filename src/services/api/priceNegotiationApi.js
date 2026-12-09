import axiosInstance from "./axiosInstance";
import { API_BASE_URL } from "../../config/constants";

/**
 * Price negotiation on a vendor quotation.
 *
 * Both sides of the conversation live here: the couple's half is reached with
 * their own login, the vendor's half with the vendor login, and the endpoints
 * are separate so a token for one can never act as the other.
 *
 * URLs are absolute for the same reason the quotations list is: a relative
 * "/request-pricing/..." is served the SPA's index.html with a 200, which then
 * fails at JSON parsing and looks like an empty result instead of a mistake.
 */
const BASE = `${API_BASE_URL}/request-pricing/negotiation`;

// ── Couple ───────────────────────────────────────────────────────────────────

/** The rounds on one request, as the couple sees them. */
export const getMyRounds = async (requestId) => {
  const res = await axiosInstance.get(`${BASE}/${requestId}/rounds`);
  return res.data;
};

/** Offer a price against the vendor's quote. */
export const proposePrice = async (requestId, { amount, message }) => {
  const res = await axiosInstance.post(`${BASE}/${requestId}/offer`, {
    amount,
    message,
  });
  return res.data;
};

/** Accept or decline a price the vendor sent back. */
export const respondToVendorPrice = async (requestId, roundId, { action, message }) => {
  const res = await axiosInstance.post(`${BASE}/${requestId}/rounds/${roundId}/respond`, {
    action,
    message,
  });
  return res.data;
};

/** Take back an offer the vendor has not answered yet. */
export const withdrawOffer = async (requestId, roundId) => {
  const res = await axiosInstance.post(
    `${BASE}/${requestId}/rounds/${roundId}/withdraw`
  );
  return res.data;
};

// ── Vendor ───────────────────────────────────────────────────────────────────
//
// The vendor token has to be passed in and set as a header. axiosInstance only
// prefers the vendor token on paths beginning /vendor, /inbox, /token or
// /events; these live under /request-pricing, so a browser signed into both a
// customer and a vendor account would otherwise send the customer token and
// the endpoint would answer "Not a vendor token".

const vendorAuth = (vendorToken) =>
  vendorToken ? { headers: { Authorization: `Bearer ${vendorToken}` } } : {};

/** Every offer waiting on this vendor, across all their leads. */
export const getOpenOffers = async (vendorToken) => {
  const res = await axiosInstance.get(
    `${BASE}/vendor/open`,
    vendorAuth(vendorToken)
  );
  return res.data;
};

/** The rounds on one request, as the vendor sees them. */
export const getVendorRounds = async (requestId, vendorToken) => {
  const res = await axiosInstance.get(
    `${BASE}/vendor/${requestId}/rounds`,
    vendorAuth(vendorToken)
  );
  return res.data;
};

/**
 * Ask for a reply to be drafted. Returns { draft, source } where source is
 * "ai" or "template" — a template means the AI was unavailable and the wording
 * is generic, so the vendor should read it before sending.
 */
export const draftReply = async (requestId, roundId, action, vendorToken) => {
  const res = await axiosInstance.post(
    `${BASE}/vendor/${requestId}/rounds/${roundId}/draft`,
    { action },
    vendorAuth(vendorToken)
  );
  return res.data;
};

/** Accept or decline the couple's price. Nothing is sent until this call. */
export const respondToOffer = async (
  requestId,
  roundId,
  { action, message, draftedByAi, amount },
  vendorToken
) => {
  const res = await axiosInstance.post(
    `${BASE}/vendor/${requestId}/rounds/${roundId}/respond`,
    { action, message, draftedByAi, amount },
    vendorAuth(vendorToken)
  );
  return res.data;
};

export default {
  getMyRounds,
  proposePrice,
  withdrawOffer,
  respondToVendorPrice,
  getOpenOffers,
  getVendorRounds,
  draftReply,
  respondToOffer,
};
