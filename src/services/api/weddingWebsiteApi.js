// import axios from "axios";

// // Read from env, default to production API. Ensure exactly one trailing slash.
// const RAW_API_BASE =
//   import.meta?.env?.VITE_API_URL || "https://happywedz.com/api";
// const API_BASE_URL = `${RAW_API_BASE.replace(/\/+$/, "")}/`;

// const getAuthHeader = (token) =>
//   token ? { Authorization: `Bearer ${token}` } : {};

// export const createWebsite = async (formData, token) => {
//   try {
//     const res = await axios.post(
//       `${API_BASE_URL}weddingwebsite/wedding-websites`,
//       formData,
//       {
//         headers: {
//           ...getAuthHeader(token),
//           "Content-Type": "multipart/form-data",
//         },
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error creating wedding website:",
//       err.response?.data || err.message
//     );
//     throw new Error(
//       `Failed to create website: ${JSON.stringify(
//         err.response?.data || err.message
//       )}`
//     );
//   }
// };

// export const getMyWebsites = async (token) => {
//   try {
//     const res = await axios.get(
//       `${API_BASE_URL}weddingwebsite/wedding-websites`,
//       {
//         headers: getAuthHeader(token),
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error fetching websites:",
//       err.response?.data || err.message
//     );
//     throw err;
//   }
// };

// export const getWebsiteById = async (id, token) => {
//   try {
//     const res = await axios.get(
//       `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
//       {
//         headers: getAuthHeader(token),
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error fetching website:",
//       err.response?.data || err.message
//     );
//     throw err;
//   }
// };

// export const updateWebsite = async (id, formData, token) => {
//   try {
//     const res = await axios.put(
//       `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
//       formData,
//       {
//         headers: {
//           ...getAuthHeader(token),
//           "Content-Type": "multipart/form-data",
//         },
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error updating website:",
//       err.response?.data || err.message
//     );
//     throw new Error(
//       `Failed to update website: ${JSON.stringify(
//         err.response?.data || err.message
//       )}`
//     );
//   }
// };

// export const deleteWebsite = async (id, token) => {
//   try {
//     const res = await axios.delete(
//       `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
//       {
//         headers: getAuthHeader(token),
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error deleting website:",
//       err.response?.data || err.message
//     );
//     throw err;
//   }
// };

// export const publishWebsite = async (id, token) => {
//   try {
//     const res = await axios.post(
//       `${API_BASE_URL}weddingwebsite/wedding-websites/${id}/publish`,
//       {},
//       {
//         headers: getAuthHeader(token),
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error publishing website:",
//       err.response?.data || err.message
//     );
//     throw err;
//   }
// };

// export const viewPublicWebsite = async (websiteUrl, token) => {
//   try {
//     const res = await axios.get(
//       `${API_BASE_URL}weddingwebsite/wedding/${websiteUrl}`,
//       {
//         headers: getAuthHeader(token),
//       }
//     );
//     return res.data;
//   } catch (err) {
//     console.error(
//       "❌ Error loading public website:",
//       err.response?.data || err.message
//     );
//     throw err;
//   }
// };

// export const weddingWebsiteApi = {
//   createWebsite,
//   getMyWebsites,
//   getWebsiteById,
//   updateWebsite,
//   deleteWebsite,
//   publishWebsite,
//   viewPublicWebsite,
// };

import axios from "axios";
import { API_BASE_URL as SHARED_API_BASE_URL } from "../../config/constants";

// Read from env, default to production API. Ensure exactly one trailing slash.
const RAW_API_BASE = SHARED_API_BASE_URL;
const API_BASE_URL = `${RAW_API_BASE.replace(/\/+$/, "")}/`;

const getAuthHeader = (token) =>
  token ? { Authorization: `Bearer ${token}` } : {};

/**
 * The sentence to put in front of the couple when a save fails.
 *
 * The server goes to real trouble over these: "Your love story was not valid
 * data. Please re-enter it and save again.", "That image is larger than 10 MB",
 * "iPhone photos are often HEIC - save or export them as JPG first." Every one
 * of them used to be JSON.stringify'd into `Failed to create website:
 * {"message":"..."}` and then wrapped a second time by the form, so what the
 * couple actually read was punctuation. They could not act on it and they
 * could not tell us what it said - which is how "tried multiple times, website
 * creation is not happening" reaches us with no detail attached.
 *
 * So: the server's own message wins. A network failure or a proxy error page
 * has no message to use, and those get a sentence that says which of the two
 * it was, because "try again" is right for one and pointless for the other.
 */
const saveErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  const status = err?.response?.status;

  // Sign-in failures are the exception to "the server's message wins": it
  // says "Token expired" or "No token provided", which are notes to a
  // developer. A couple sitting on this form for an hour and then pressing
  // Save is the ordinary way to meet one, and nothing in those three words
  // tells them to log in again - so they press Save again, and again.
  if (status === 401 || status === 403) {
    return "You have been signed out, so your website could not be saved. Please open HappyWedz in a new tab and log in, then come back here and press Save again - your details are still on this page.";
  }

  // A 5xx is our fault, not theirs, and the message on it says so in our
  // words rather than theirs - "Failed to create website" gives a couple
  // nothing to do next. The 4xx messages are the opposite: each one names
  // the thing to change, so those are passed through below untouched.
  if (status >= 500) {
    return `${fallback} Something went wrong at our end, not yours - nothing you typed caused this. Please try again in a minute, and tell us if it keeps happening.`;
  }

  // A JSON error body from our own API. Anything else - an HTML error page
  // from a proxy, say - is not for the couple to read.
  if (data && typeof data === "object" && typeof data.message === "string") {
    return data.message;
  }

  if (err?.response) {
    return `${fallback} The server answered ${err.response.status}. Please try again, and tell us if it keeps happening.`;
  }

  return `${fallback} We could not reach the server - please check your internet connection and try again.`;
};

/**
 * The error to throw, carrying the two things a caller can act on.
 *
 * `existingId` is the useful one. Creating refuses with 400 when this couple
 * already has a website on this template, and the server names the id it
 * should have been editing instead. The form normally knows that id already -
 * it looks the website up on mount - but when that lookup fails, or has not
 * finished, the form believes it is creating something new and the save dies
 * on a message about a website the couple cannot see. Passing the id up means
 * the form can just carry on editing the right one.
 */
const saveError = (err, fallback) => {
  const error = new Error(saveErrorMessage(err, fallback));
  error.status = err?.response?.status;
  error.existingId = err?.response?.data?.existingId;
  return error;
};

export const createWebsite = async (formData, token) => {
  try {
    const res = await axios.post(
      `${API_BASE_URL}weddingwebsite/wedding-websites`,
      formData,
      {
        headers: {
          ...getAuthHeader(token),
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error creating wedding website:",
      err.response?.data || err.message
    );
    throw saveError(err, "Your wedding website could not be created.");
  }
};

export const getMyWebsites = async (token) => {
  try {
    const res = await axios.get(
      `${API_BASE_URL}weddingwebsite/wedding-websites`,
      {
        headers: getAuthHeader(token),
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error fetching websites:",
      err.response?.data || err.message
    );
    throw err;
  }
};

export const getWebsiteById = async (id, token) => {
  try {
    const res = await axios.get(
      `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
      {
        headers: getAuthHeader(token),
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error fetching website:",
      err.response?.data || err.message
    );
    throw err;
  }
};

export const updateWebsite = async (id, formData, token) => {
  try {
    const res = await axios.put(
      `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
      formData,
      {
        headers: {
          ...getAuthHeader(token),
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error updating website:",
      err.response?.data || err.message
    );
    throw saveError(err, "Your changes could not be saved.");
  }
};

export const deleteWebsite = async (id, token) => {
  try {
    const res = await axios.delete(
      `${API_BASE_URL}weddingwebsite/wedding-websites/${id}`,
      {
        headers: getAuthHeader(token),
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error deleting website:",
      err.response?.data || err.message
    );
    throw err;
  }
};

export const publishWebsite = async (id, token) => {
  try {
    const res = await axios.post(
      `${API_BASE_URL}weddingwebsite/wedding-websites/${id}/publish`,
      {},
      {
        headers: getAuthHeader(token),
      }
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error publishing website:",
      err.response?.data || err.message
    );
    throw err;
  }
};

// ✅ PUBLIC VIEW - No authentication required
export const viewPublicWebsite = async (websiteUrl) => {
  try {
    const res = await axios.get(
      `${API_BASE_URL}weddingwebsite/wedding/${websiteUrl}`
    );
    return res.data;
  } catch (err) {
    console.error(
      "❌ Error loading public website:",
      err.response?.data || err.message
    );
    throw err;
  }
};

// ✅ Get shareable public URL for a website
export const getPublicUrl = (websiteUrl) => {
  // This will be your frontend public route
  return `${window.location.origin}/wedding/${websiteUrl}`;
};

export const weddingWebsiteApi = {
  createWebsite,
  getMyWebsites,
  getWebsiteById,
  updateWebsite,
  deleteWebsite,
  publishWebsite,
  viewPublicWebsite,
  getPublicUrl,
};
