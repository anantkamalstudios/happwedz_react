import React, { useEffect, useRef, useState } from "react";

/**
 * Long text folded to a few lines, with a "Read more" button. The whole text
 * stays in the page, so search engines and "find in page" still see it. Text
 * only a little longer than the fold is shown in full.
 */
const ReadMore = ({ height = 160, background = "#fff", as = "div", children }) => {
  const Box = as;
  const inner = useRef(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = inner.current;
    if (!el) return undefined;
    const measure = () => setLong(el.scrollHeight > height * 1.35);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [height]);

  const folded = long && !open;
  return (
    <Box style={{ display: "block" }}>
      <Box style={{ display: "block", position: "relative", ...(folded ? { maxHeight: height, overflow: "hidden" } : {}) }}>
        <Box ref={inner} style={{ display: "block" }}>{children}</Box>
        {folded && (
          <Box
            aria-hidden="true"
            style={{ display: "block", position: "absolute", inset: "auto 0 0 0", height: 48, pointerEvents: "none", background: `linear-gradient(to bottom, transparent, ${background})` }}
          />
        )}
      </Box>
      {long && (
        <button
          type="button"
          className="btn btn-link p-0 mt-1 fw-semibold text-decoration-underline fs-14"
          style={{ color: "#c2185b", width: "auto" }}
          aria-expanded={open}
          onClick={(e) => {
            // Inside a package card, reading more must not also pick the package.
            e.preventDefault();
            e.stopPropagation();
            setOpen((was) => !was);
          }}
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </Box>
  );
};

export default ReadMore;
