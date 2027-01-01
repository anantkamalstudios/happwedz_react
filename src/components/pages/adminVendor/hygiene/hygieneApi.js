// HygieneTrack through the HappyWedz bridge. Every HygieneTrack API path
// (relative to /api/v1) is called as /vendor/hygiene/api/<path> with the
// vendor's normal login; see happywedz-backend-new/docs/HYGIENE_BRIDGE.md and
// OpsPilot/opspilot-api/docs/MOBILE_API_NOTES.md for the routes themselves.
import axiosInstance from "../../../../services/api/axiosInstance";

const BRIDGE = "/vendor/hygiene/api";

/** "/api/v1/runs/1/photo" or "runs/1/photo" -> "/vendor/hygiene/api/runs/1/photo". */
export const bridgePath = (path) =>
  `${BRIDGE}/${String(path || "").replace(/^\/?(api\/v1\/)?/, "").replace(/^\/+/, "")}`;

/** HygieneTrack answers { data } or { error: { code, message, details } }. */
const unwrap = (res) => (res?.data && "data" in res.data ? res.data.data : res?.data);

/** A readable message from any failed call. */
export const hygieneError = (err, fallback = "Something went wrong. Please try again.") =>
  err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || fallback;

/** Field errors from a 400 validation_error, as { "path": "message" }. */
export const fieldErrors = (err) =>
  Object.fromEntries(
    (err?.response?.data?.error?.details?.fields || []).map((f) => [String(f.path), f.message])
  );

const hygieneApi = {
  status: () => axiosInstance.get("/vendor/hygiene/status").then((r) => r.data),
  activate: () => axiosInstance.post("/vendor/hygiene/activate").then((r) => r.data),

  get: (path, params) => axiosInstance.get(bridgePath(path), { params }).then(unwrap),
  post: (path, body, config) => axiosInstance.post(bridgePath(path), body, config).then(unwrap),
  put: (path, body) => axiosInstance.put(bridgePath(path), body).then(unwrap),
  patch: (path, body) => axiosInstance.patch(bridgePath(path), body).then(unwrap),
  del: (path, body) => axiosInstance.delete(bridgePath(path), { data: body }).then(unwrap),

  /** Raw upload (photo, CSV, PDF) with its own content type. */
  upload: (path, file, method = "post") =>
    axiosInstance
      .request({
        url: bridgePath(path),
        method,
        data: file,
        headers: { "Content-Type": file?.type || "application/octet-stream" },
      })
      .then(unwrap),

  /** multipart/form-data upload. */
  uploadForm: (path, formData) => axiosInstance.post(bridgePath(path), formData).then(unwrap),

  /**
   * A photo or file the browser cannot fetch by itself (it needs the login
   * header): returns an object URL. Revoke it with URL.revokeObjectURL when done.
   */
  blobUrl: (path) =>
    axiosInstance
      .get(bridgePath(path), { responseType: "blob" })
      .then((r) => URL.createObjectURL(r.data)),

  /** Download a file (PDF/CSV export) with its own file name. */
  download: async (path, fallbackName = "download") => {
    const r = await axiosInstance.get(bridgePath(path), { responseType: "blob" });
    const cd = r.headers?.["content-disposition"] || "";
    const name = decodeURIComponent((cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i) || [])[1] || fallbackName);
    const url = URL.createObjectURL(r.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
};

export default hygieneApi;
