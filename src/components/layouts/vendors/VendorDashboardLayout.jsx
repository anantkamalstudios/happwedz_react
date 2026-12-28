import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  PiArrowSquareOutLight,
  PiBellLight,
  PiCaretDownLight,
  PiCompassLight,
  PiGearSixLight,
  PiListLight,
  PiSignOutLight,
} from "react-icons/pi";
import axiosInstance from "../../../services/api/axiosInstance";
import { vendorLogout } from "../../../redux/vendorAuthSlice";
import { VendorAccessProvider } from "../../../context/VendorAccessContext";
import { StorefrontStatusProvider, useStorefrontStatus } from "../../../context/StorefrontStatusContext";
import { VendorCountsProvider, useVendorCounts } from "../../../context/VendorCountsContext";
import { SITE_LINKS, dashboardPath, followSiteLink } from "../../pages/adminVendor/vendorNav";
import { ChromeContext, publicListingPath, useVendorChrome } from "./vendorChrome";
import "./vendorDashboard.css";
import "./storefrontScrollFix.css";

/**
 * Everything under /vendor-dashboard: a slim vendor header and a minimal
 * footer instead of the public site's mega-menu, city picker, app badges and
 * pink footer — plus the data the dashboard shares (plan access, storefront
 * completion, unread counts). The public site's Header and Footer are not
 * touched; MainLayout picks this instead of them on dashboard paths.
 */

function useDismiss(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);
  return ref;
}

const BELL_ITEMS = [
  { key: "enquiries", label: "New enquiries", slug: "vendor-enquiries" },
  { key: "messages", label: "Unread messages", slug: "vendor-messages" },
  { key: "reviews", label: "New reviews", slug: "vendor-reviews" },
];

function NotificationsBell() {
  const { counts, total } = useVendorCounts();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="vd-menu" ref={ref}>
      <button
        type="button"
        className="vd-icon-btn"
        aria-label={total ? `Notifications, ${total} new` : "Notifications, nothing new"}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <PiBellLight size={22} aria-hidden="true" />
        {total > 0 && <span className="vd-dot-count">{total > 99 ? "99+" : total}</span>}
      </button>
      {open && (
        <div className="vd-popover" role="menu" aria-label="Notifications">
          <div className="vd-popover-title">What&apos;s new</div>
          {BELL_ITEMS.map((item) => (
            <Link key={item.key} to={dashboardPath(item.slug)} className="vd-popover-row" role="menuitem">
              <span>{item.label}</span>
              <span className={`vd-count${counts[item.key] ? "" : " is-zero"}`}>{counts[item.key]}</span>
            </Link>
          ))}
          {total === 0 && <p className="vd-popover-empty">You&apos;re all caught up.</p>}
        </div>
      )}
    </div>
  );
}

/** The public site's sections, one click from the dashboard. */
function ExploreMenu() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="vd-menu vd-explore" ref={ref}>
      <button
        type="button"
        className="vd-explore-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <PiCompassLight size={18} aria-hidden="true" />
        Explore HappyWedz
        <PiCaretDownLight size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="vd-popover vd-popover-left" role="menu" aria-label="Explore HappyWedz">
          {SITE_LINKS.map((link) =>
            link.href ? (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="vd-popover-row"
                role="menuitem"
                onClick={() => setOpen(false)}
              >
                <span>{link.label}</span>
                <PiArrowSquareOutLight aria-label="opens in a new tab" />
              </a>
            ) : (
              <Link
                key={link.label}
                to={link.to}
                className="vd-popover-row"
                role="menuitem"
                onClick={() => {
                  followSiteLink(link);
                  setOpen(false);
                }}
              >
                <span>{link.label}</span>
              </Link>
            ),
          )}
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { vendor } = useSelector((state) => state.vendorAuth || {});
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  const name = vendor?.businessName || vendor?.name || "Your account";
  const avatar = vendor?.logo || vendor?.profileImage || null;

  const logout = async () => {
    try {
      await axiosInstance.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed", error);
    }
    dispatch(vendorLogout());
    // The same keys the public header's log out clears.
    ["user", "token", "tokenTimestamp", "vendor", "vendorToken", "vendorTokenExpiry"].forEach((k) =>
      localStorage.removeItem(k),
    );
    navigate("/vendor-login");
  };

  return (
    <div className="vd-menu" ref={ref}>
      <button
        type="button"
        className="vd-profile-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="vd-avatar" aria-hidden="true">
          {avatar ? <img src={avatar} alt="" /> : name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="vd-profile-name">{name}</span>
        <PiCaretDownLight size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="vd-popover vd-popover-right" role="menu" aria-label="Account">
          <div className="vd-popover-title">
            {name}
            {vendor?.email && <small>{vendor.email}</small>}
          </div>
          <Link to={dashboardPath("vendor-setting")} className="vd-popover-row" role="menuitem" onClick={() => setOpen(false)}>
            <span>
              <PiGearSixLight aria-hidden="true" /> Settings
            </span>
          </Link>
          <button type="button" className="vd-popover-row" role="menuitem" onClick={logout}>
            <span>
              <PiSignOutLight aria-hidden="true" /> Log out
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

function VendorHeader() {
  const { navOpen, setNavOpen } = useVendorChrome();
  const { service } = useStorefrontStatus();
  const listing = publicListingPath(service);

  return (
    <header className="vd-header">
      <div className="vd-header-inner">
        <button
          type="button"
          className="vd-icon-btn vd-menu-toggle"
          aria-label={navOpen ? "Close menu" : "Open menu"}
          aria-expanded={navOpen}
          aria-controls="vd-sidebar"
          onClick={() => setNavOpen(!navOpen)}
        >
          <PiListLight size={24} aria-hidden="true" />
        </button>
        <Link to={dashboardPath("vendor-home")} className="vd-logo" aria-label="HappyWedz vendor dashboard home">
          {/* The site's wordmark is white (made for the pink public header), so
              it is drawn here as a mask filled with the brand pink. */}
          <span className="vd-logo-mark" aria-hidden="true" />
          <span className="vd-logo-tag">for vendors</span>
        </Link>
        <ExploreMenu />
        <div className="vd-header-actions">
          {listing ? (
            <a
              className="vd-btn vd-btn-outline vd-hide-sm"
              href={listing}
              target="_blank"
              rel="noopener noreferrer"
              title="Opens your public listing in a new tab"
            >
              View my storefront <PiArrowSquareOutLight aria-hidden="true" />
            </a>
          ) : null}
          <NotificationsBell />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}

function VendorFooter() {
  return (
    <footer className="vd-footer">
      <span>© {new Date().getFullYear()} HappyWedz</span>
      <nav aria-label="Legal and support">
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/contact-us">Contact &amp; support</Link>
      </nav>
    </footer>
  );
}

export default function VendorDashboardLayout({ children }) {
  const [navOpen, setNavOpenState] = useState(false);
  const setNavOpen = useCallback((v) => setNavOpenState(Boolean(v)), []);
  const { pathname } = useLocation();
  useEffect(() => setNavOpenState(false), [pathname]);

  return (
    <VendorAccessProvider>
      <StorefrontStatusProvider>
        <VendorCountsProvider>
          <ChromeContext.Provider value={{ navOpen, setNavOpen }}>
            <div className="vd-app">
              <a href="#vd-content" className="vd-skip">
                Skip to content
              </a>
              <VendorHeader />
              <main id="vd-content" className="vd-app-main" tabIndex={-1}>
                {children}
              </main>
              <VendorFooter />
            </div>
          </ChromeContext.Provider>
        </VendorCountsProvider>
      </StorefrontStatusProvider>
    </VendorAccessProvider>
  );
}
