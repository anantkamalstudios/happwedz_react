import React from "react";

/**
 * The heading of one Moments+ section ("Events", "Access codes", …). It sits
 * under the page title "Moments+", so it is an h2 one size step smaller (20px
 * against 24px); every section uses this one so they all match.
 */
const SectionHead = ({ title, sub, actions }) => (
  <div className="mp-section-head">
    <div>
      <h2 className="mp-section-title">{title}</h2>
      {sub && <p className="mp-section-sub">{sub}</p>}
    </div>
    {actions && <div className="mp-section-actions">{actions}</div>}
  </div>
);

export default SectionHead;
