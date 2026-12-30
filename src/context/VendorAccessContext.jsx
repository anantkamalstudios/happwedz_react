import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSelector } from "react-redux";
import axiosInstance from "../services/api/axiosInstance";
import { retryLoad, useReloadOnReturn } from "../utils/retryLoad";
import { safeGetItem } from "../utils/safeStorage";

/**
 * Holds the vendor's onboarding and subscription state for the whole dashboard.
 *
 * Fetched fresh from the server on every mount and never derived from the `vendor`
 * object in localStorage: that copy can be days old, and a stale copy must never be what
 * decides whether a tab is editable. The server enforces the same rules independently —
 * this only decides what the UI shows.
 */

const VendorAccessContext = createContext(null);

const EMPTY_ACCESS = {
  stage: null,
  verificationStatus: null,
  canEditBusinessDetails: true,
  canSubmitVerification: false,
  canPurchase: false,
  editableTabs: [],
  lockedTabs: [],
  modules: [],
  allTabs: [],
  tabLabels: {},
  subscription: null,
  headline: null,
  message: null,
  nextAction: null,
};

export const VendorAccessProvider = ({ children }) => {
  const { vendor, token: storeToken } = useSelector((state) => state.vendorAuth || {});
  // Every other request reads the saved token, so this must not give up without the store's.
  const token = storeToken || safeGetItem("vendorToken");
  const [access, setAccess] = useState(null);
  // { statusEnforced, accountApproved }: whether hiding a listing takes effect
  // on the site at all, and whether the account is approved. Null until loaded.
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    latest.current += 1;
    const run = latest.current;
    if (!vendor?.id || !token) {
      setAccess(null);
      setError(vendor?.id ? "Please log in again to load your plan." : "");
      setLoading(false);
      return null;
    }

    try {
      const { data } = await retryLoad(() => axiosInstance.get("/vendor/me/access"));
      if (run !== latest.current) return data.access;
      setAccess(data.access || null);
      setListing(data.listing || null);
      setError("");
      return data.access;
    } catch (err) {
      // Failing open would be worse than useless: the server rejects the write anyway,
      // so the vendor would fill in a whole form and then lose it. Failing closed with a
      // visible error is the honest outcome.
      if (run === latest.current) setError(
        err.response?.data?.message || "Could not load your account status."
      );
      return null;
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, [vendor?.id, token]);

  useEffect(() => {
    // Another vendor's plan must not stay on screen while this one loads.
    setAccess(null);
    setLoading(true);
    refresh();
  }, [refresh]);

  // Nothing loaded at all: the plan is unknown, which is not the same as "no plan".
  const failed = Boolean(error) && !access && !loading;
  const retry = useCallback(() => {
    setLoading(true);
    return refresh();
  }, [refresh]);
  useReloadOnReturn(failed, refresh);

  const value = useMemo(() => {
    const resolved = access || EMPTY_ACCESS;

    return {
      ...resolved,
      listing,
      loading,
      error,
      failed,
      refresh,
      retry,
      /** Is this storefront tab editable right now? */
      canEditTab: (tabId) => {
        if (!access) return false;
        if (tabId === "business") return access.canEditBusinessDetails;
        return access.editableTabs.includes(tabId);
      },
      /**
       * Does the vendor's plan include this dashboard feature (crm, instagram)?
       * False while access is still loading, so a tab never flashes into view
       * and then disappears.
       */
      hasModule: (moduleId) => Boolean(access) && (access.modules || []).includes(moduleId),
      isLocked: Boolean(access) && access.stage !== "active" && access.stage !== "legacy_grace",
    };
  }, [access, listing, loading, error, failed, refresh, retry]);

  return (
    <VendorAccessContext.Provider value={value}>
      {children}
    </VendorAccessContext.Provider>
  );
};

/**
 * Access state for the current vendor.
 * Safe to call outside the provider — returns the closed-by-default shape.
 */
export const useVendorAccess = () => {
  const ctx = useContext(VendorAccessContext);
  if (!ctx) {
    return {
      ...EMPTY_ACCESS,
      loading: false,
      error: "",
      failed: false,
      refresh: async () => null,
      retry: async () => null,
      canEditTab: () => true,
      // Closed, not open: outside the provider nothing knows what the plan
      // includes, and a module tab that flashes on and then locks is worse
      // than one that appears a moment late. Every caller already guards with
      // `hasModule?.()`, but a missing function here would throw inside
      // FeatureGuard, which does not.
      hasModule: () => false,
      isLocked: false,
    };
  }
  return ctx;
};

export default VendorAccessContext;
