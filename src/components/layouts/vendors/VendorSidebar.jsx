import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { FiExternalLink, FiLock } from "react-icons/fi";
import { PiXLight } from "react-icons/pi";
import axiosInstance from "../../../services/api/axiosInstance";
import vendorSubscriptionApi from "../../../services/api/vendorSubscriptionApi";
import { useVendorAccess } from "../../../context/VendorAccessContext";
import { useStorefrontStatus } from "../../../context/StorefrontStatusContext";
import { useVendorCounts } from "../../../context/VendorCountsContext";
import { NAV_GROUPS, NAV_ITEMS, SITE_LINKS, dashboardPath, followSiteLink } from "../../pages/adminVendor/vendorNav";
import { planCardState } from "../../pages/adminVendor/planCard";
import { storefrontLink } from "../../pages/adminVendor/storefront/storefrontChecklist";
import VendorTrialFunnel from "../../pages/adminVendor/subscription/VendorTrialFunnel";
import "../../pages/adminVendor/subscription/VendorTrialFunnel.css";
import { useVendorChrome } from "./vendorChrome";

const PLANS_PATH = "/vendor-dashboard/upgrade/vendor-plan";

/**
 * The dashboard navigation: grouped, sticky, and the plan card always at the
 * bottom. On a desktop it is a rail beside the page that scrolls internally
 * when the window is short; below 992px it is a drawer the header's menu
 * button opens.
 */
export default function VendorSidebar() {
  const { vendor } = useSelector((state) => state.vendorAuth || {});
  const access = useVendorAccess();
  const storefront = useStorefrontStatus();
  const { percent, items: checklist } = storefront;
  const { counts } = useVendorCounts();
  const { navOpen, setNavOpen } = useVendorChrome();

  // Moments+ is photographer-only (vendor type 1 or 12). Number(): registration
  // stores the <select> value, which is the string "1".
  const isPhotographer = [1, 12].includes(Number(vendor?.vendor_type_id ?? vendor?.vendorType?.id));

  // Hygiene (HygieneTrack) is for venues only; the server decides who counts as one.
  const [isVenue, setIsVenue] = useState(false);
  useEffect(() => {
    if (!vendor?.id) return undefined;
    let live = true;
    axiosInstance
      .get("/vendor/hygiene/status")
      .then((r) => live && setIsVenue(Boolean(r.data?.eligible)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [vendor?.id]);

  // To know whether a higher plan exists (the card offers Upgrade only then).
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    if (!vendor?.id) return undefined;
    let live = true;
    vendorSubscriptionApi
      .getPlans()
      .then((d) => live && setPlans(Array.isArray(d?.plans) ? d.plans : []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [vendor?.id]);

  // Close the drawer with Escape.
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setNavOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen, setNavOpen]);

  const visible = useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (item.only === "photographer") return isPhotographer;
        if (item.only === "venue") return isVenue;
        return true;
      }),
    [isPhotographer, isVenue],
  );

  const planUnknown = access.failed || (access.loading && !access.stage);
  const plan = planCardState({ subscription: access.subscription, stage: access.stage, plans, loading: planUnknown && !access.failed, failed: access.failed });
  const setupUnknown = storefront.failed || (storefront.loading && !storefront.service);
  const tryAgain = () => {
    if (access.failed) access.retry();
    if (storefront.failed) storefront.retry();
  };
  const nextStep = checklist.find((s) => s.required && !s.done) || checklist.find((s) => !s.done);

  return (
    <>
      <div
        className={`vd-scrim${navOpen ? " is-open" : ""}`}
        aria-hidden="true"
        onClick={() => setNavOpen(false)}
      />
      <aside id="vd-sidebar" className={`vd-sidebar${navOpen ? " is-open" : ""}`} aria-label="Dashboard">
        <div className="vd-sidebar-top">
          <span className="vd-sidebar-heading">Menu</span>
          <button type="button" className="vd-icon-btn vd-drawer-close" aria-label="Close menu" onClick={() => setNavOpen(false)}>
            <PiXLight size={22} aria-hidden="true" />
          </button>
        </div>

        <VendorTrialFunnel />

        <nav className="vd-nav" aria-label="Dashboard pages">
          {NAV_GROUPS.map((group) => {
            const items = visible.filter((i) => i.group === group.id);
            if (!items.length) return null;
            return (
              <div className="vd-nav-group" key={group.id} role="group" aria-labelledby={`vd-group-${group.id}`}>
                <span className="vd-nav-label" id={`vd-group-${group.id}`}>
                  {group.label}
                </span>
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>
                      <NavItem item={item} locked={item.module && !planUnknown ? !access.hasModule?.(item.module) : false} count={item.badge ? counts[item.badge] : 0} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          {/* On a phone the header has no room for the Explore menu, so the
              public site's sections sit at the foot of the drawer. */}
          <div className="vd-nav-group vd-nav-site" role="group" aria-labelledby="vd-group-site">
            <span className="vd-nav-label" id="vd-group-site">
              Explore HappyWedz
            </span>
            <ul>
              {SITE_LINKS.map((link) => (
                <li key={link.label}>
                  {link.href ? (
                    <a className="vd-nav-item" href={link.href} target="_blank" rel="noopener noreferrer">
                      <span className="vd-nav-text">{link.label}</span>
                      <FiExternalLink size={12} aria-label="opens in a new tab" />
                    </a>
                  ) : (
                    <Link className="vd-nav-item" to={link.to} onClick={() => followSiteLink(link)}>
                      <span className="vd-nav-text">{link.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="vd-plan">
          <Link to={nextStep && !setupUnknown ? storefrontLink(nextStep) : dashboardPath("vendor-store-front")} className="vd-plan-meter">
            <ProgressRing percent={setupUnknown ? null : percent} />
            <span className="vd-plan-meter-text">
              <span className="vd-plan-meter-title">Storefront setup</span>
              <span className="vd-plan-next">
                {setupUnknown
                  ? storefront.failed ? "Could not load" : "Loading…"
                  : nextStep && percent < 100 ? `Next: ${nextStep.todo}` : "All sections filled in"}
              </span>
            </span>
          </Link>
          <div className="vd-plan-info">
            <span className="vd-plan-name">{plan.title}</span>
            {plan.detail && <span className="vd-plan-detail">{plan.detail}</span>}
            {plan.action && (
              <Link to={PLANS_PATH} className="vd-btn vd-btn-primary vd-btn-block">
                {plan.action.label}
              </Link>
            )}
            {(access.failed || storefront.failed) && (
              <button type="button" className="vd-btn vd-btn-outline vd-btn-block" onClick={tryAgain}>
                Try again
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

const RING_R = 20;
const RING_C = 2 * Math.PI * RING_R;

/** Storefront completion as a ring, the percentage in the middle. null: not known yet. */
function ProgressRing({ percent }) {
  const known = percent !== null;
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <span
      className="vd-ring"
      role="progressbar"
      aria-label="Storefront setup"
      aria-valuenow={known ? value : undefined}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
        <circle className="vd-ring-track" cx="24" cy="24" r={RING_R} />
        <circle
          className="vd-ring-fill"
          cx="24"
          cy="24"
          r={RING_R}
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - value / 100)}
        />
      </svg>
      <span className="vd-ring-label">{known ? `${value}%` : "–"}</span>
    </span>
  );
}

function NavItem({ item, locked, count }) {
  const content = (
    <>
      <item.Icon size={20} aria-hidden="true" className="vd-nav-icon" />
      <span className="vd-nav-text">{item.label}</span>
      {item.external && <FiExternalLink size={12} aria-hidden="true" />}
      {locked && <FiLock size={12} className="vd-nav-lock" aria-hidden="true" />}
      {count > 0 && (
        <span className="vd-badge" aria-label={`${count} new`}>
          {count > 99 ? "99+" : count}
        </span>
      )}
    </>
  );

  if (item.href) {
    return (
      <a
        className="vd-nav-item"
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        title={item.external}
        aria-label={`${item.label} (${item.external.toLowerCase()})`}
      >
        {content}
      </a>
    );
  }
  return (
    <NavLink
      to={dashboardPath(item.slug)}
      className={({ isActive }) => `vd-nav-item${isActive ? " is-active" : ""}`}
      title={locked ? `${item.label} — not in your plan` : undefined}
      aria-label={locked ? `${item.label}, not in your plan` : undefined}
    >
      {content}
    </NavLink>
  );
}
