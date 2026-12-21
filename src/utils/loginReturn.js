import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import { isInternalPath } from "./bookingDraft";

/**
 * Sending someone to log in, and bringing them back to the page that asked.
 *
 * The page they came from travels two ways: as router state (`state.from`, the whole
 * location, so history state such as a hotel search survives), and as a `?redirect=`
 * query param, which survives a hard reload, a new tab, and `window.location` jumps.
 */

// Pages that must never be returned to: coming back to them after signing in loops.
const AUTH_PAGES = [
  "/customer-login",
  "/customer-register",
  "/user-forgot-password",
  "/vendor-login",
  "/vendor-register",
  "/vendor-forgot-password",
  "/vendor-team/login",
];

const isAuthPage = (path) =>
  AUTH_PAGES.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));

/** A safe path inside this site to return to, or null. */
export const safeReturnPath = (value) => {
  if (!isInternalPath(value)) return null;
  const path = value.split("#")[0].split("?")[0];
  return isAuthPage(path) ? null : value;
};

const pathOf = (loc) =>
  loc ? `${loc.pathname || ""}${loc.search || ""}${loc.hash || ""}` : "";

/**
 * The login (or other auth) page URL that returns to `from` afterwards.
 * `from` defaults to the page the browser is on, for code outside React.
 */
export const authUrlWithReturn = (
  page = "/customer-login",
  from = typeof window !== "undefined" ? window.location : null,
  extra = {},
) => {
  const params = new URLSearchParams();
  const back = safeReturnPath(typeof from === "string" ? from : pathOf(from));
  if (back && back !== "/") params.set("redirect", back);
  Object.entries(extra).forEach(([k, v]) => v != null && params.set(k, v));
  const query = params.toString();
  return `${page}${query ? `?${query}` : ""}`;
};

/** For <Link>/<Navigate>/navigate(): the login link that returns here. */
export const loginLinkProps = (location, page = "/customer-login") => ({
  to: authUrlWithReturn(page, location),
  state: location ? { from: location } : undefined,
});

/**
 * On an auth page: where to go once signed in.
 * Returns { to, state, path } — `path` is the plain string, for passing onwards.
 */
export const useReturnTarget = (fallback = "/") => {
  const location = useLocation();
  return useMemo(() => {
    const raw = location.state?.from;

    if (raw && typeof raw === "object" && raw.pathname) {
      const path = safeReturnPath(pathOf(raw));
      if (path) {
        return {
          to: { pathname: raw.pathname, search: raw.search || "", hash: raw.hash || "" },
          state: raw.state,
          path,
        };
      }
    }

    const fromString = safeReturnPath(raw);
    if (fromString) return { to: fromString, state: undefined, path: fromString };

    const redirect = safeReturnPath(new URLSearchParams(location.search).get("redirect"));
    if (redirect) return { to: redirect, state: undefined, path: redirect };

    return { to: fallback, state: undefined, path: null };
  }, [location.state, location.search, fallback]);
};
