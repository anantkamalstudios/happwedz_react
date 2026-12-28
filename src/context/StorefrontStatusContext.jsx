import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import axiosInstance from "../services/api/axiosInstance";
import vendorServicesApi from "../services/api/vendorServicesApi";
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
  const { vendor, token } = useSelector((state) => state.vendorAuth || {});
  const [service, setService] = useState(null);
  const [faqAnswers, setFaqAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const savedPercentRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!vendor?.id || !token) {
      setService(null);
      setFaqAnswers([]);
      setLoading(false);
      return null;
    }
    try {
      const [data, answers] = await Promise.all([
        vendorServicesApi.getVendorServiceByVendorId(vendor.id, token),
        // FAQ answers have their own table. null: could not be read just now,
        // so what was read before stands.
        axiosInstance
          .get(`/faq-answers/${vendor.id}`)
          .then((res) => (Array.isArray(res.data) ? res.data : []))
          .catch(() => null),
      ]);
      if (answers) setFaqAnswers(answers);
      const actual = Array.isArray(data) ? data[0] || null : data || null;
      setService(actual);
      if (actual && savedPercentRef.current === null) {
        savedPercentRef.current = Number(actual.storefront_completion);
      }
      return actual;
    } catch (err) {
      console.error("Storefront status: could not load the listing", err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [vendor?.id, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const status = useMemo(() => evaluateStorefront({ vendor, service, faqAnswers }), [vendor, service, faqAnswers]);

  // Keep the stored figure in step with the one shown.
  useEffect(() => {
    if (loading || !service?.id || !token) return;
    if (savedPercentRef.current === status.percent) return;
    savedPercentRef.current = status.percent;
    axiosInstance
      .put(
        `/vendor-services/${service.id}/storefront-completion`,
        { completion: status.percent },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      .catch((err) => console.error("Storefront status: could not save completion", err));
  }, [loading, service?.id, status.percent, token]);

  const value = useMemo(
    () => ({ ...status, loading, service, refresh }),
    [status, loading, service, refresh],
  );

  return <StorefrontStatusContext.Provider value={value}>{children}</StorefrontStatusContext.Provider>;
};

const FALLBACK = { percent: 0, items: [], requiredLeft: 0, loading: false, service: null, refresh: async () => null };

/** Outside the provider (e.g. a page rendered on its own) it reads as empty rather than throwing. */
export const useStorefrontStatus = () => useContext(StorefrontStatusContext) || FALLBACK;
