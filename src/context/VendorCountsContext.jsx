import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import axiosInstance from "../services/api/axiosInstance";
import vendorMessagesApi from "../services/api/vendorMessagesApi";

/**
 * Unread counts for the vendor dashboard: the sidebar badges and the header bell.
 *
 *  - enquiries: unread inbox entries (GET /inbox → unreadCount).
 *  - messages:  the sum of vendorUnreadCount over the vendor's conversations;
 *               the server resets a conversation's count when it is opened.
 *  - reviews:   reviews posted since the vendor last opened the Reviews page.
 *               Reviews have no read flag on the server, so "last opened" is
 *               remembered in this browser (per vendor).
 *
 * The Enquiries badge respects Settings → "Show Enquiry Count Badge".
 * Counts refresh every minute and whenever the page changes.
 */

const VendorCountsContext = createContext(null);

const POLL_MS = 60000;
const seenKey = (vendorId) => `vendorReviewsSeenAt:${vendorId}`;

const readBadgeSetting = () => {
  const stored = localStorage.getItem("showEnquiryCountBadge");
  return stored !== null ? stored === "true" : true;
};

export const VendorCountsProvider = ({ children }) => {
  const { vendor, token } = useSelector((state) => state.vendorAuth || {});
  const { pathname } = useLocation();
  const [enquiries, setEnquiries] = useState(0);
  const [messages, setMessages] = useState(0);
  const [reviews, setReviews] = useState(0);
  const [showEnquiryBadge, setShowEnquiryBadge] = useState(readBadgeSetting);

  const authHeader = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  const refresh = useCallback(async () => {
    if (!vendor?.id || !token) return;
    const [inbox, convos, myReviews] = await Promise.allSettled([
      axiosInstance.get("/inbox", { headers: authHeader }),
      vendorMessagesApi.getConversations(),
      axiosInstance.get("/reviews/my-reviews", { headers: authHeader }),
    ]);

    if (inbox.status === "fulfilled") setEnquiries(Number(inbox.value.data?.unreadCount) || 0);

    if (convos.status === "fulfilled") {
      const list = Array.isArray(convos.value) ? convos.value : convos.value?.conversations || [];
      setMessages(list.reduce((sum, c) => sum + (Number(c.vendorUnreadCount) || 0), 0));
    }

    if (myReviews.status === "fulfilled") {
      const list = myReviews.value.data?.reviews || [];
      const seen = localStorage.getItem(seenKey(vendor.id));
      if (!seen) {
        // First visit on this browser: start counting from now rather than
        // calling every review ever written "new".
        localStorage.setItem(seenKey(vendor.id), new Date().toISOString());
        setReviews(0);
      } else {
        const since = new Date(seen).getTime();
        setReviews(
          list.filter((r) => new Date(r.created_at || r.createdAt || 0).getTime() > since).length,
        );
      }
    }
  }, [vendor?.id, token, authHeader]);

  /** Called by the Reviews page when it opens. */
  const markReviewsSeen = useCallback(() => {
    if (!vendor?.id) return;
    localStorage.setItem(seenKey(vendor.id), new Date().toISOString());
    setReviews(0);
  }, [vendor?.id]);

  useEffect(() => {
    refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // Settings → "Show Enquiry Count Badge" changes in this tab or another.
  useEffect(() => {
    const sync = () => setShowEnquiryBadge(readBadgeSetting());
    window.addEventListener("storage", sync);
    window.addEventListener("enquiryBadgeSettingChanged", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("enquiryBadgeSettingChanged", sync);
    };
  }, []);

  const value = useMemo(() => {
    const counts = { enquiries: showEnquiryBadge ? enquiries : 0, messages, reviews };
    return {
      counts,
      total: counts.enquiries + counts.messages + counts.reviews,
      refresh,
      markReviewsSeen,
    };
  }, [enquiries, messages, reviews, showEnquiryBadge, refresh, markReviewsSeen]);

  return <VendorCountsContext.Provider value={value}>{children}</VendorCountsContext.Provider>;
};

const FALLBACK = {
  counts: { enquiries: 0, messages: 0, reviews: 0 },
  total: 0,
  refresh: async () => {},
  markReviewsSeen: () => {},
};

export const useVendorCounts = () => useContext(VendorCountsContext) || FALLBACK;
