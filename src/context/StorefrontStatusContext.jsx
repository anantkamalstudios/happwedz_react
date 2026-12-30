import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import axiosInstance from "../services/api/axiosInstance";
import vendorServicesApi from "../services/api/vendorServicesApi";
import { retryLoad, useReloadOnReturn } from "../utils/retryLoad";
import { safeGetItem } from "../utils/safeStorage";
import { evaluateStorefront } from "../components/pages/adminVendor/storefront/storefrontChecklist";

/**
 * Storefront completion for the whole vendor dashboard: the sidebar card, the
 * Home checklist and the Storefront tab marks all read it from here.
 *
 * Computed from what is saved — the vendor account in Redux (Business details
 * dispatches setVendor on save, so that part updates by itself) and the
 * service record, which Storefront re-fetches through refresh() after a save.
 * The result is also written to the service's storefront_completion, which
 * search ranking and the admin panel read; it used to be written only while
 * the Storefront page was open, so most vendors were stuck at 0 there too.
 */

const StorefrontStatusContext = createContext(null);

export const StorefrontStatusProvider = ({ children }) => {
  const { vendor, token: storeToken } = useSelector((state) => state.vendorAuth || {});
  const token = storeToken || safeGetItem("vendorToken");
  const [service, setService] = useState(null);
  const [faqAnswers, setFaqAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  // The vendor whose listing has been read. Until then the percentage is not known.
  const [loadedFor, setLoadedFor] = useState(null);
  const latest = useRef(0);
  const savedPercentRef = useRef(null);

  const refresh = useCallback(async () => {
    latest.current += 1;
    const run = latest.current;
    if (!vendor?.id || !token) {
      setService(null);
      setFaqAnswers([]);
      setLoading(false);
      return null;
    }
    try {
      const [data, answers] = await Promise.all([
        retryLoad(() => vendorServicesApi.getVendorServiceByVendorId(vendor.id, token)),
        // FAQ answers have their own table. null: could not be read just now,
        // so what was read before stands.
        retryLoad(() => axiosInstance.get(`/faq-answers/${vendor.id}`))
          .then((res) => (Array.isArray(res.data) ? res.data : []))
          .catch(() => null),
      ]);
      const actual = Array.isArray(data) ? data[0] || null : data || null;
      if (run !== latest.current) return actual;
      if (answers) setFaqAnswers(answers);
      setService(actual);
      // Without the FAQ answers the percentage would be too low: count it as not
      // loaded, unless they were read before.
      if (answers) setLoadedFor(vendor.id);
      if (actual && savedPercentRef.current === null) {
        savedPercentRef.current = Number(actual.storefront_completion);
      }
      return actual;
    } catch (err) {
      console.error("Storefront status: could not load the listing", err);
      return null;
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, [vendor?.id, token]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  const loaded = Boolean(vendor?.id) && loadedFor === vendor.id;
  const failed = Boolean(vendor?.id) && !loading && !loaded;
  const retry = useCallback(() => {
    setLoading(true);
    return refresh();
  }, [refresh]);
  useReloadOnReturn(failed, refresh);

  const status = useMemo(() => evaluateStorefront({ vendor, service, faqAnswers }), [vendor, service, faqAnswers]);

  // Keep the stored figure in step with the one shown.
  useEffect(() => {
    if (!loaded || loading || !service?.id || !token) return;
    if (savedPercentRef.current === status.percent) return;
    savedPercentRef.current = status.percent;
    axiosInstance
      .put(
        `/vendor-services/${service.id}/storefront-completion`,
        { completion: status.percent },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      .catch((err) => console.error("Storefront status: could not save completion", err));
  }, [loaded, loading, service?.id, status.percent, token]);

  const value = useMemo(
    () => ({ ...status, loading, failed, service, refresh, retry }),
    [status, loading, failed, service, refresh, retry],
  );

  return <StorefrontStatusContext.Provider value={value}>{children}</StorefrontStatusContext.Provider>;
};

const FALLBACK = { percent: 0, items: [], requiredLeft: 0, loading: false, failed: false, service: null, refresh: async () => null, retry: async () => null };

/** Outside the provider (e.g. a page rendered on its own) it reads as empty rather than throwing. */
export const useStorefrontStatus = () => useContext(StorefrontStatusContext) || FALLBACK;
