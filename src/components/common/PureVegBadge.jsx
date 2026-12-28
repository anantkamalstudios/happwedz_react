import React from "react";

/** The green square-and-dot mark, for venues and caterers that serve only veg food. */
const PureVegBadge = () => (
  <span
    className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded fs-12 fw-semibold text-nowrap"
    style={{ background: "#e8f7ee", color: "#1b7a43", border: "1px solid #b7e2c7" }}
  >
    <span
      aria-hidden="true"
      className="d-inline-flex align-items-center justify-content-center"
      style={{ width: 13, height: 13, border: "1.5px solid #1b7a43", background: "#fff" }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#1b7a43" }} />
    </span>
    Pure Veg
  </span>
);

export default PureVegBadge;
