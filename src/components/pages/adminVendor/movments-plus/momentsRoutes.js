/** Addresses of the Moments+ sections (issue 14). */
export const MOMENTS_BASE = "/vendor-dashboard/moments-plus";

// Section id (used by the components) -> its address under MOMENTS_BASE. Each
// section has its own URL so the back button, a refresh and a shared link land
// on the same section; Dashboard is the bare address.
export const SECTION_PATHS = {
  dashboard: "",
  events: "events",
  "tokens-sharing": "access-codes",
  "upload-media": "upload",
  galleries: "galleries",
  analytics: "analytics",
  "packages-storage": "plans",
};
export const SECTION_BY_PATH = Object.fromEntries(
  Object.entries(SECTION_PATHS).map(([id, path]) => [path, id]),
);
export const sectionUrl = (tabId) =>
  SECTION_PATHS[tabId] ? `${MOMENTS_BASE}/${SECTION_PATHS[tabId]}` : MOMENTS_BASE;
