import React from "react";
import { Link } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import Breadcrumbs from "./Breadcrumbs";
import "./BackHome.css";

/**
 * A visible way back to the home page.
 *
 * The client's report was that several pages have no way home at all, or only a logo
 * and a footer link. The site logo in the header does link to "/", but it is a 120x30
 * image next to a burger on a phone and nobody reads it as "Home".
 *
 * Two shapes, because the pages that need this are not alike:
 *
 *  - the default trail, a thin wrapper over the shared Breadcrumbs so pages that sit
 *    inside the normal site chrome all look the same and get the SEO markup for free;
 *  - variant="button", a labelled pill for the handful of routes that render outside
 *    MainLayout and so have no header, no footer and no exit at all.
 *
 * Breadcrumbs renders nothing for an empty list, and SubSection hides a trail shorter
 * than two entries. Neither rule applies here: a lone "Home" link is the entire point,
 * so the trail always carries Home and is always shown.
 */
export default function BackHome({ trail = [], variant = "trail", sticky = false, className = "" }) {
  if (variant === "button") {
    return (
      <div
        className={`hw-backhome-bar ${sticky ? "hw-backhome-bar--sticky" : ""} ${className}`.trim()}
      >
        <Link to="/" className="hw-backhome-btn" aria-label="Go to the HappyWedz home page">
          <FiArrowLeft size={16} aria-hidden="true" />
          <span>Home</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={`container px-3 px-md-0 ${className}`.trim()}>
      <Breadcrumbs items={[{ label: "Home", url: "/" }, ...trail]} />
    </div>
  );
}
