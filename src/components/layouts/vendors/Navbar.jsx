import React, { useEffect, useState, useMemo } from "react";
import axiosInstance from "../../../services/api/axiosInstance";
import { useSelector } from "react-redux";
import { FaGift, FaStore, FaEnvelope, FaStar, FaCog } from "react-icons/fa";
import { LiaHomeSolid } from "react-icons/lia";
import { FaRegStar } from "react-icons/fa";
import { PiBroomLight, PiAddressBookLight, PiInstagramLogoLight, PiMapPinLight, PiOfficeChairLight, PiUsersThreeLight, PiWhatsappLogoLight } from "react-icons/pi";
import { GoMail } from "react-icons/go";
import { FiLock } from "react-icons/fi";
import { IoSettingsOutline } from "react-icons/io5";
import { IoStorefrontOutline } from "react-icons/io5";
import { Link, useNavigate, useParams } from "react-router-dom";
import vendorServicesApi from "../../../services/api/vendorServicesApi";
import { useVendorAccess } from "../../../context/VendorAccessContext";
import { API_BASE_URL, STORE_ORIGIN } from "../../../config/constants";
import VendorTrialFunnel from "../../pages/adminVendor/subscription/VendorTrialFunnel";
import "../../pages/adminVendor/subscription/VendorTrialFunnel.css";

const Navbar = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { token, vendor } = useSelector((state) => state.vendorAuth || {});
  const vendorAccess = useVendorAccess();
  const [activeTab, setActiveTab] = useState("home");
  const [storedCompletion, setStoredCompletion] = useState(0);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= 576 : false
  );
  const [unreadEnquiryCount, setUnreadEnquiryCount] = useState(0);
  const [showEnquiryBadge, setShowEnquiryBadge] = useState(() => {
    const stored = localStorage.getItem("showEnquiryCountBadge");
    return stored !== null ? stored === "true" : true;
  });

  useEffect(() => {
    const stored = localStorage.getItem("storefrontCompletion");
    if (stored) {
      setStoredCompletion(parseInt(stored, 10));
    }
  }, []);

  // listen for resize to adapt navbar for small screens
  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth <= 576);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Fetch storefront completion from backend API
  useEffect(() => {
    const fetchCompletion = async () => {
      // Always resolve service ID from logged-in vendor (avoid stale localStorage)
      let serviceId = null;
      if (vendor?.id && token) {
        serviceId = await vendorServicesApi.getServiceIdByVendorId(
          vendor.id,
          token
        );
        if (serviceId) {
          localStorage.setItem("vendorServiceId", serviceId.toString());
        }
      }

      if (!serviceId || !token) return;

      try {
        const response = await fetch(
          `${API_BASE_URL}/vendor-services/${serviceId}/storefront-completion`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (response.ok) {
          const data = await response.json();

          // Handle both response formats and coerce to a safe numeric value
          let completionValue = undefined;
          if (data && typeof data === "object") {
            if (
              data.service &&
              typeof data.service === "object" &&
              data.service.storefront_completion !== undefined
            ) {
              completionValue = Number(data.service.storefront_completion);
            } else if (data.storefront_completion !== undefined) {
              completionValue = Number(data.storefront_completion);
            }
          }

          if (!Number.isFinite(completionValue)) {
            console.log(
              "Navbar: invalid completion value, defaulting to 0",
              completionValue
            );
            completionValue = 0;
          }

          // Clamp to 0..100
          completionValue = Math.max(
            0,
            Math.min(100, Math.round(completionValue))
          );

          setStoredCompletion(completionValue);
          localStorage.setItem(
            "storefrontCompletion",
            completionValue.toString()
          );
        }
      } catch (error) {
        console.error("Failed to fetch storefront completion:", error);
        // Fall back to localStorage if API fails
        const stored = localStorage.getItem("storefrontCompletion");
        if (stored) {
          setStoredCompletion(parseInt(stored, 10));
        }
      }
    };
    fetchCompletion();
  }, [vendor?.id, token]);

  // Fetch unread enquiry count
  useEffect(() => {
    const fetchUnreadCount = async () => {
      if (!token) return;

      try {
        const response = await fetch(`${API_BASE_URL}/inbox`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setUnreadEnquiryCount(data.unreadCount || 0);
        }
      } catch (error) {
        console.error("Failed to fetch unread enquiry count:", error);
      }
    };

    fetchUnreadCount();

    // Refresh count every 30 seconds
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [token]);

  // Listen for changes in the badge setting
  useEffect(() => {
    const handleStorageChange = () => {
      const stored = localStorage.getItem("showEnquiryCountBadge");
      setShowEnquiryBadge(stored !== null ? stored === "true" : true);
    };

    // Listen for custom event when setting changes in same tab
    const handleCustomStorageChange = () => {
      handleStorageChange();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      "enquiryBadgeSettingChanged",
      handleCustomStorageChange
    );
    // Also check periodically in case localStorage was changed in same tab
    const interval = setInterval(handleStorageChange, 1000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "enquiryBadgeSettingChanged",
        handleCustomStorageChange
      );
      clearInterval(interval);
    };
  }, []);

  // Moments+ is photographer-only (vendor type 1 or 12).
  //
  // Coerced with Number() because the id is not reliably a number: registration stores
  // whatever the <select> produced, which is the string "1", while the API returns 1.
  // A strict === against the string silently hid the Moments+ tab for every vendor who
  // had just signed up. The dependency list also watched vendor.vendorType.id while the
  // value read vendor.vendor_type_id, so it never recomputed when the vendor refreshed.
  const isPhotographer = useMemo(() => {
    const vendorTypeId = Number(vendor?.vendor_type_id ?? vendor?.vendorType?.id);
    return vendorTypeId === 1 || vendorTypeId === 12;
  }, [vendor?.vendor_type_id, vendor?.vendorType?.id]);

  // Read outside the memo: the tab list must rebuild when access finishes loading.
  const hasCrm = Boolean(vendorAccess?.hasModule?.("crm"));
  // Sold apart from the rest of the CRM since 2026-12-09. Every plan that had
  // CRM before then was granted it by migration 20261209120000, so no vendor
  // saw this tab lock on the day of the split.
  const hasWhatsapp = Boolean(vendorAccess?.hasModule?.("whatsapp"));
  const hasInstagram = Boolean(vendorAccess?.hasModule?.("instagram"));
  const hasGoogleProfile = Boolean(vendorAccess?.hasModule?.("google_profile"));
  const hasHygiene = Boolean(vendorAccess?.hasModule?.("hygiene"));

  // Hygiene (HygieneTrack) is for venues only; the server decides who counts as one.
  const [isVenue, setIsVenue] = useState(false);
  useEffect(() => {
    if (!vendor?.id) return undefined;
    let cancelled = false;
    axiosInstance
      .get("/vendor/hygiene/status")
      .then((r) => !cancelled && setIsVenue(Boolean(r.data?.eligible)))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [vendor?.id]);

  const tabs = useMemo(() => {
    const baseTabs = [
      {
        id: "home",
        slug: "vendor-home",
        label: "Home",
        icon: "/images/vendorsDashboard/homeico.png",
      },
      {
        id: "storefront",
        slug: "vendor-store-front",
        label: "Storefront",
        icon: "/images/vendorsDashboard/storefrontico.png",
      },
      {
        id: "enquiries",
        slug: "vendor-enquiries",
        label: "Enquiries",
        icon: "/images/vendorsDashboard/enquireico.png",
      },
      {
        // The leads page had no entry here at all - it was reachable only by
        // clicking the Total Leads card on the dashboard, so a vendor working
        // anywhere else could not get to it, and the price offers waiting on
        // them sat unseen.
        id: "leads",
        slug: "total-leads",
        label: "Leads",
        Icon: PiUsersThreeLight,
      },
      {
        id: "message",
        slug: "vendor-messages",
        label: "Messages",
        icon: "/images/vendorsDashboard/chat.png",
      },
      {
        id: "reviews",
        slug: "vendor-reviews",
        label: "Reviews",
        icon: "/images/vendorsDashboard/reviewico.png",
      },
    ];

    // CRM, Google Profile and Instagram are sold with a subscription plan.
    // They are listed for everyone all the same: hiding them meant the only way
    // to find out they existed was to read the pricing page. Opening one is
    // safe — Main.jsx wraps each in FeatureGuard, which shows what the feature
    // does instead of the tool, and the API refuses it either way.
    baseTabs.push({
      id: "crm",
      slug: "vendor-crm",
      label: "CRM",
      Icon: PiAddressBookLight,
      locked: !hasCrm,
    });

    // WhatsApp was a button on the CRM's own header, which put a whole
    // workspace — conversations, templates, broadcasts — one click inside
    // another tool. It is where a vendor spends their day; it belongs in
    // the rail. It carries its own plan module: a vendor can have the CRM
    // without the inbox, and the padlock here is how they find out it exists.
    baseTabs.push({
      id: "whatsapp",
      slug: "vendor-whatsapp",
      label: "WhatsApp",
      Icon: PiWhatsappLogoLight,
      locked: !hasWhatsapp,
    });

    // Google Profile (set up through GrowthOS AI) is also a plan module.
    baseTabs.push({
      id: "google-profile",
      slug: "vendor-google-profile",
      label: "Google Profile",
      Icon: PiMapPinLight,
      locked: !hasGoogleProfile,
    });

    // Only add Movments+ tab for photographers (vendor type id = 1 or 12)
    if (isPhotographer) {
      baseTabs.push({
        id: "movments-plus",
        slug: "movments-plus",
        label: "Moments+",
        icon: "/images/vendorsDashboard/live.png",
      });
    }

    if (isVenue) {
      baseTabs.push({
        id: "hygiene",
        slug: "vendor-hygiene",
        label: "Hygiene",
        Icon: PiBroomLight,
        locked: !hasHygiene,
      });
    }

    baseTabs.push({
      id: "instagram",
      slug: "vendor-instagram",
      label: "Instagram",
      Icon: PiInstagramLogoLight,
      locked: !hasInstagram,
    });

    baseTabs.push({
      id: "settings",
      slug: "vendor-setting",
      label: "Settings",
      icon: "/images/vendorsDashboard/settingsico.png",
    });

    // The vendor's shop on store.happywedz.com. Signing in here already signed
    // them in there (the sellerInfo cookie), so it opens straight into their
    // store dashboard.
    baseTabs.push({
      id: "my-store",
      href: `${STORE_ORIGIN}/vendor`,
      label: "My Store",
      Icon: IoStorefrontOutline,
    });

    return baseTabs;
  }, [isPhotographer, hasCrm, hasWhatsapp, hasInstagram, hasGoogleProfile, isVenue, hasHygiene]);

  useEffect(() => {
    const foundTab = tabs.find((tab) => tab.slug === slug);
    if (foundTab) {
      setActiveTab(foundTab.id);
    }
  }, [slug]);

  const handleTabClick = (tab) => {
    // Another site: open it alongside rather than leaving the HappyWedz dashboard.
    if (tab.href) {
      window.open(tab.href, "_blank", "noopener");
      return;
    }
    setActiveTab(tab.id);
    navigate(`/vendor-dashboard/${tab.slug}`);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };
  return (
    <div className="adminNav">
      <div
        // No mt-2: this sits inside a sticky bar that has its own padding,
        // and the margin only pushed the bar taller.
        className="py-2 vendor-dashboard-navbar"
        style={{
          paddingLeft: isMobile ? 12 : undefined,
          paddingRight: isMobile ? 12 : undefined,
        }}
      >
        <div
          className="vendor-nav-inner d-flex flex-column justify-content-between align-items-start gap-3"
          style={{ minWidth: 0, width: "100%" }}
        >
          <VendorTrialFunnel />

          <div
            // No gap-3: Bootstrap writes `gap: 1rem !important`, which beats
            // the inline value below. Every adjustment made here since
            // October has been silently discarded by it.
            className="d-flex vendor-nav-tabs"
            style={{
              flex: "1 1 auto",
              minWidth: 0,
              flexDirection: isMobile ? "row" : "column",
              flexWrap: "nowrap",
              overflowX: isMobile ? "auto" : "visible",
              WebkitOverflowScrolling: isMobile ? "touch" : undefined,
              paddingBottom: isMobile ? 8 : undefined,
              // 2026-10-27: more room between items (long labels such as "Google Profile" ran into the next one).
              // 2026-11-19: widening this did not fix it, and the reason
              // is below — the space between two LABELS is the gap plus
              // whatever empty box sits around each of them, and that
              // varied wildly. The room now lives inside each item, where
              // it is the same for every one, so this is back to what it
              // was.
              gap: isMobile ? 12 : 22,
              maxWidth: "100%",
            }}
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                // No p-0 either, for the same reason — it is
                // `padding: 0 !important`. The padding is set below, where
                // it can be seen next to the width it works with.
                className={`btn border-0 d-flex align-items-center position-relative vendor-nav-item ${
                  isMobile ? "flex-column" : ""
                } ${activeTab === tab.id ? "active-tab" : ""}`}
                style={{
                  // The space between two labels is this padding twice,
                  // plus the row's gap. Which is why a minimum width was
                  // the problem: "CRM" is 26px of text in a 58px box, so it
                  // carried 16px of empty box on each side, while "Google
                  // Profile" filled its box exactly and had none. Same gap
                  // between the boxes, half the space between the words.
                  //
                  // Padding is the same for every item whatever its label,
                  // so the words are evenly spaced rather than the boxes.
                  // Both axes, because .btn brings its own padding once
                  // p-0 is gone.
                  padding: isMobile ? "0 6px" : "0 12px",
                  background: "transparent",
                  fontSize: isMobile ? 12 : 13,
                  minWidth: isMobile ? 56 : 0,
                  // 2026-10-27: never squeezed narrower than its label (a long label ran into the next item).
                  flexShrink: 0,
                  color:
                    activeTab === tab.id ? "var(--primary-color)" : "#2c3e50",
                  marginRight: isMobile ? 4 : undefined,
                }}
                onClick={() => handleTabClick(tab)}
                title={tab.locked ? `${tab.label} — not in your plan` : undefined}
                aria-label={tab.locked ? `${tab.label}, not in your plan` : undefined}
              >
                <div style={{ position: "relative" }}>
                  {tab.Icon ? (
                    <tab.Icon
                      size={isMobile ? 24 : 22}
                      color="#2c3e50"
                      aria-hidden="true"
                      style={{ display: "block" }}
                    />
                  ) : (
                    <img
                      src={tab.icon}
                      alt={tab.label}
                      style={{
                        width: isMobile ? 24 : 22,
                        height: isMobile ? 24 : 22,
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  )}
                  {tab.locked && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        bottom: -3,
                        right: -5,
                        background: "#fff",
                        borderRadius: "50%",
                        lineHeight: 0,
                        padding: 1,
                        color: "#9aa3ad",
                      }}
                    >
                      <FiLock size={isMobile ? 11 : 10} />
                    </span>
                  )}
                  {tab.id === "enquiries" &&
                    showEnquiryBadge &&
                    unreadEnquiryCount > 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: -6,
                          right: -6,
                          backgroundColor: "#f12d85",
                          color: "white",
                          borderRadius: "50%",
                          minWidth: isMobile ? 16 : 18,
                          height: isMobile ? 16 : 18,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: isMobile ? 9 : 10,
                          fontWeight: "bold",
                          padding: unreadEnquiryCount > 99 ? "0 4px" : "0",
                          border: "2px solid white",
                        }}
                      >
                        {unreadEnquiryCount > 99 ? "99+" : unreadEnquiryCount}
                      </span>
                    )}
                </div>
                <span
                  style={{
                    marginTop: isMobile ? 6 : 6,
                    fontSize: isMobile ? 11 : 13,
                    whiteSpace: "nowrap",
                  }}
                >
                  {tab.label}
                </span>
              </button>
            ))}
          </div>

          {/* The plan and the setup bar, on one line each.
              This box used to be the tallest thing in the navigation — a
              label above its bar, a plan name above its link, and 8px of
              padding around both — so it set the height of the whole bar on
              every page while saying two short things. */}
          <div
            className="d-flex align-items-center bg-light rounded-3 vendor-plan-box"
            style={{
              gap: isMobile ? 12 : 18,
              flexWrap: isMobile ? "wrap" : "nowrap",
              rowGap: isMobile ? 8 : undefined,
              // Never squeezed, and never clipping what it holds. It was
              // doing both: the row took its width for the icons, and
              // overflow: hidden then cut "Change Plan" down to "Chang".
              flexShrink: 0,
              maxWidth: "100%",
            }}
          >
            <div className="vendor-plan-meter" title={`Storefront setup ${storedCompletion}% complete`}>
              <span className="vendor-plan-label">Storefront setup</span>
              <span className="vendor-plan-track">
                <span className="vendor-plan-fill" style={{ width: `${storedCompletion}%` }} />
              </span>
              <span className="vendor-plan-pct">{storedCompletion}%</span>
            </div>

            <span className="vendor-plan-divider" aria-hidden="true" />

            <div className="vendor-plan-side">
              <span className="vendor-plan-name">
                {vendorAccess.subscription
                  ? vendorAccess.subscription.planName + " plan"
                  : "Grow Your Business"}
              </span>
              {/* Was a dead <Link> with no destination. It now goes to the plans
                  page, and says what it will actually do for this vendor. */}
              <Link
                to="/vendor-dashboard/upgrade/vendor-plan"
                className="btn upgrade-btn border-0"
              >
                {vendorAccess.stage === "expired"
                  ? "Renew Plan"
                  : vendorAccess.subscription
                    ? "Change Plan"
                    : "Upgrade Now"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Navbar;
