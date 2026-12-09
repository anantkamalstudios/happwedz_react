// Moments+ on a couple's wedding website: the couple's own album management
// and the public page a printed QR code points at.
//
// Plain axios rather than the shared axiosInstance, and deliberately so. That
// instance sends credentials and redirects to /customer-login on any 401 - the
// right behaviour for a signed-in couple, and exactly wrong for a wedding
// guest, who has no account to be signed out of and would be thrown off the
// upload page the moment anything answered 401.

import axios from "axios";
import { API_BASE_URL } from "../../config/constants";

const API = API_BASE_URL.replace(/\/+$/, "");

const authHeader = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

/**
 * The sentence to put in front of whoever is looking at the screen.
 *
 * The server writes these for guests at a reception - "This album is full, so
 * no more photos can be added", "The couple has closed this album" - and they
 * are the whole point of the refusal reasons, so its message wins. What is
 * left is the cases where there is no message to use.
 */
const albumErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (data && typeof data === "object" && typeof data.message === "string") {
    return data.message;
  }
  if (err?.response) {
    return `${fallback} The server answered ${err.response.status}.`;
  }
  return `${fallback} Please check your internet connection and try again.`;
};

/** An error carrying the reason, because the page draws a different screen per reason. */
const albumError = (err, fallback) => {
  const error = new Error(albumErrorMessage(err, fallback));
  error.status = err?.response?.status;
  error.reason = err?.response?.data?.reason || null;
  return error;
};

// ── The couple ──────────────────────────────────────────────────────────────

export const getAlbum = async (websiteId, token) => {
  try {
    const res = await axios.get(`${API}/wedding-albums/${websiteId}`, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not load your guest photo album.");
  }
};

/** Space packs on sale, the space now, and what has been bought. */
export const getSpacePacks = async (websiteId, token) => {
  try {
    const res = await axios.get(`${API}/wedding-albums/${websiteId}/space`, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not load the space packs.");
  }
};

/** Starts paying for a pack: returns what Razorpay's popup needs. */
export const checkoutSpacePack = async (websiteId, packId, token) => {
  try {
    const res = await axios.post(
      `${API}/wedding-albums/${websiteId}/space/checkout`,
      { packId },
      { headers: authHeader(token) }
    );
    return res.data;
  } catch (err) {
    throw albumError(err, "The payment could not be started.");
  }
};

/** Confirms the popup's response with the server, which checks the signature. */
export const verifySpacePayment = async (websiteId, response, token) => {
  try {
    const res = await axios.post(`${API}/wedding-albums/${websiteId}/space/verify`, response, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "The payment could not be confirmed.");
  }
};

export const updateAlbumSettings = async (websiteId, patch, token) => {
  try {
    const res = await axios.patch(`${API}/wedding-albums/${websiteId}/settings`, patch, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "That setting could not be saved.");
  }
};

/** Mint the QR link, or replace it - which revokes the printed one. */
export const createAlbumLink = async (websiteId, { replace = false } = {}, token) => {
  try {
    const res = await axios.post(
      `${API}/wedding-albums/${websiteId}/link`,
      { replace },
      { headers: authHeader(token) }
    );
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not create your QR code.");
  }
};

/**
 * Read the existing code back.
 *
 * It used to be shown once and never again. That locked a couple out of their
 * own code: the only way back was to issue a new one, which silently cut off
 * the photographer already holding the old one.
 */
export const revealPhotographerCode = async (websiteId, token) => {
  try {
    const res = await axios.get(`${API}/wedding-albums/${websiteId}/photographer-code`, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not read your photographer code.");
  }
};

export const issuePhotographerCode = async (websiteId, token) => {
  try {
    const res = await axios.post(
      `${API}/wedding-albums/${websiteId}/photographer-code`,
      {},
      { headers: authHeader(token) }
    );
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not create a photographer code.");
  }
};

export const clearPhotographerCode = async (websiteId, token) => {
  try {
    const res = await axios.delete(`${API}/wedding-albums/${websiteId}/photographer-code`, {
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not turn photographer access off.");
  }
};

export const listAlbumMedia = async (websiteId, { status = "pending", page = 1, limit = 48 } = {}, token) => {
  try {
    const res = await axios.get(`${API}/wedding-albums/${websiteId}/media`, {
      params: { status, page, limit },
      headers: authHeader(token),
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not load those photos.");
  }
};

/** action is "approve" or "reject". ids may be one photo or a whole queue. */
export const moderateAlbumMedia = async (websiteId, { ids, action, reason }, token) => {
  try {
    const res = await axios.post(
      `${API}/wedding-albums/${websiteId}/media/${action}`,
      { ids, reason },
      { headers: authHeader(token) }
    );
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not update those photos.");
  }
};

// ── Whoever scanned the QR ──────────────────────────────────────────────────

export const resolveAlbumLink = async (linkToken) => {
  try {
    const res = await axios.get(`${API}/album-links/${linkToken}`);
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not open this album.");
  }
};

export const getAlbumPhotos = async (linkToken, { page = 1, limit = 60 } = {}) => {
  try {
    const res = await axios.get(`${API}/album-links/${linkToken}/photos`, {
      params: { page, limit },
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not load the photos.");
  }
};

/** Returns the short-lived token that bulk upload travels with. */
export const unlockPhotographer = async (linkToken, code) => {
  try {
    const res = await axios.post(`${API}/album-links/${linkToken}/unlock`, { code });
    return res.data;
  } catch (err) {
    throw albumError(err, "We could not check that code.");
  }
};

/**
 * Send photos. `photographerToken` switches this to the bulk route, and it
 * travels as a header because the server has to be able to check it before a
 * byte of the body is written to storage.
 *
 * onProgress is given 0-100. A guest on reception wi-fi sending eight phone
 * photos is waiting a long time, and a spinner with no number attached is how
 * people decide the page is broken and start again.
 */
export const uploadAlbumPhotos = async (
  linkToken,
  { files, uploaderName, photographerToken, onProgress, signal } = {}
) => {
  const form = new FormData();
  for (const file of files || []) form.append("photos", file);
  if (uploaderName) form.append("uploaderName", uploaderName);

  const path = photographerToken ? "bulk-upload" : "upload";
  try {
    const res = await axios.post(`${API}/album-links/${linkToken}/${path}`, form, {
      headers: photographerToken ? { "x-photographer-token": photographerToken } : {},
      signal,
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      },
    });
    return res.data;
  } catch (err) {
    throw albumError(err, "Those photos could not be sent.");
  }
};

export const weddingAlbumApi = {
  getAlbum,
  getSpacePacks,
  checkoutSpacePack,
  verifySpacePayment,
  updateAlbumSettings,
  createAlbumLink,
  revealPhotographerCode,
  issuePhotographerCode,
  clearPhotographerCode,
  listAlbumMedia,
  moderateAlbumMedia,
  resolveAlbumLink,
  getAlbumPhotos,
  unlockPhotographer,
  uploadAlbumPhotos,
};
