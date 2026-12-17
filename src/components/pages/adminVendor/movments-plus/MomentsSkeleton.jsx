import React from "react";

/**
 * Placeholder shown inside the section panel while its data loads. The site's
 * full-screen Loader covered the dashboard menu and the page title for what is
 * usually a fraction of a second; this keeps the layout in place instead.
 *
 * variant: "cards" (stat tiles and two panels), "table" (rows) or "grid" (cards).
 */
const Bar = ({ w = "100%", h = 14, className = "" }) => (
  <span className={`mp-skel ${className}`} style={{ width: w, height: h }} />
);

const MomentsSkeleton = ({ variant = "cards", label = "Loading…", head = true }) => (
  <div className="mp-skeleton" role="status" aria-live="polite" aria-busy="true">
    <span className="visually-hidden">{label}</span>
    {head && (
      <div className="mp-section-head" aria-hidden="true">
        <div style={{ flex: 1 }}>
          <Bar w="180px" h={22} />
          <Bar w="260px" h={12} className="mt-2" />
        </div>
        <Bar w="130px" h={38} />
      </div>
    )}
    {variant === "table" ? (
      <div className="mp-skel-card" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="mp-skel-row" key={i}>
            <Bar w="18%" />
            <Bar w="14%" />
            <Bar w="24%" />
            <Bar w="12%" />
            <Bar w="16%" />
          </div>
        ))}
      </div>
    ) : (
      <div className="mp-skel-grid" aria-hidden="true">
        {[0, 1, 2, 3, ...(variant === "grid" ? [4, 5] : [])].map((i) => (
          <div className="mp-skel-card" key={i}>
            <Bar w="40px" h={40} />
            <Bar w="60%" h={22} className="mt-3" />
            <Bar w="80%" className="mt-2" />
            <Bar w="50%" className="mt-2" />
          </div>
        ))}
      </div>
    )}
  </div>
);

export default MomentsSkeleton;
