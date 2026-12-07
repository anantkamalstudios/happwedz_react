import axiosInstance from "./axiosInstance";
import { API_BASE_URL } from "../../config/constants";

/**
 * Paying a vendor directly, once a price has been agreed.
 *
 * URLs are absolute: a relative path is served the SPA's index.html with a
 * 200, which then fails at JSON parsing and looks like an empty result rather
 * than a mistake.
 *
 * The vendor calls pass the vendor token as a header. axiosInstance does prefer
 * the vendor token on /vendor paths, but passing it explicitly keeps these
 * working for a browser signed into both a couple and a vendor account, the
 * same as the negotiation calls.
 */
const VENDOR_BASE = `${API_BASE_URL}/vendor/me`;
const COUPLE_BASE = `${API_BASE_URL}/request-pricing/payment`;

const vendorAuth = (vendorToken) =>
  vendorToken ? { headers: { Authorization: `Bearer ${vendorToken}` } } : {};

// ── Vendor ───────────────────────────────────────────────────────────────────

export const getMyPayoutDetails = async (vendorToken) => {
  const res = await axiosInstance.get(
    `${VENDOR_BASE}/payout-details`,
    vendorAuth(vendorToken)
  );
  return res.data;
};

/**
 * Save the payout details. Sent as multipart because a QR image may come with
 * them; `removeQr` clears a saved image without uploading a new one, and a
 * save with neither leaves the existing image alone.
 */
export const saveMyPayoutDetails = async (details, vendorToken) => {
  const body = new FormData();
  body.append("upiId", details.upiId || "");
  body.append("bankName", details.bankName || "");
  body.append("accountName", details.accountName || "");
  body.append("accountNumber", details.accountNumber || "");
  body.append("ifsc", details.ifsc || "");
  body.append("instructions", details.instructions || "");
  if (details.qrFile) body.append("qrImage", details.qrFile);
  else if (details.removeQr) body.append("removeQr", "true");

  const res = await axiosInstance.put(`${VENDOR_BASE}/payout-details`, body, {
    ...vendorAuth(vendorToken),
    headers: {
      ...(vendorAuth(vendorToken).headers || {}),
      // Left to the browser so it can add the multipart boundary; the
      // instance's default application/json would break the upload.
      "Content-Type": "multipart/form-data",
    },
  });
  return res.data;
};

/** Payments waiting for this vendor to confirm against their account. */
export const getOpenClaims = async (vendorToken) => {
  const res = await axiosInstance.get(
    `${VENDOR_BASE}/payment-claims`,
    vendorAuth(vendorToken)
  );
  return res.data;
};

/** action is "confirm" or "reject"; a rejection must carry a reason. */
export const respondToClaim = async (
  claimId,
  { action, note },
  vendorToken
) => {
  const res = await axiosInstance.post(
    `${VENDOR_BASE}/payment-claims/${claimId}/respond`,
    { action, note },
    vendorAuth(vendorToken)
  );
  return res.data;
};

// ── Couple ───────────────────────────────────────────────────────────────────

/**
 * How to pay this vendor, plus any payments already recorded. Answers 409 with
 * needsAcceptance when the quotation has not been accepted yet.
 */
export const getPaymentDetails = async (requestId) => {
  const res = await axiosInstance.get(`${COUPLE_BASE}/${requestId}/details`);
  return res.data;
};

/** Tell the vendor a payment has been made, for them to confirm. */
export const claimPayment = async (requestId, { amount, method, reference, note }) => {
  const res = await axiosInstance.post(`${COUPLE_BASE}/${requestId}/claim`, {
    amount,
    method,
    reference,
    note,
  });
  return res.data;
};

export default {
  getMyPayoutDetails,
  saveMyPayoutDetails,
  getOpenClaims,
  respondToClaim,
  getPaymentDetails,
  claimPayment,
};
