import React, { useEffect, useRef, useState } from "react";
import "./SectionTabs.css";

const SectionTabs = ({ scrollToSection, hasMenus = false, hasPricing = false, hasShop = false }) => {
  const [active, setActive] = useState("");
  const isProgrammaticScroll = useRef(false);
  const scrollTimer = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(58);

  const tabs = [
    { id: "about", label: "About" },
    ...(hasPricing ? [{ id: "pricing-packages", label: "Pricing & Packages" }] : []),
    ...(hasMenus ? [{ id: "menus", label: "Menus" }] : []),
    { id: "venue-faq", label: "FAQ" },
    { id: "reviews", label: "Reviews" },
    ...(hasShop ? [{ id: "shop", label: "Shop" }] : []),
    { id: "map", label: "Map" },
  ];

  const sectionIds = tabs.map((t) => t.id);

  const handleClick = (sectionId) => {
    // Immediately highlight clicked tab
    setActive(sectionId);
    // Pause observer updates during smooth scroll
    isProgrammaticScroll.current = true;
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    if (typeof scrollToSection === "function") {
      scrollToSection(sectionId);
    }
    // Resume observer after smooth scroll likely completed
    scrollTimer.current = setTimeout(() => {
      isProgrammaticScroll.current = false;
    }, 700);
  };

  // Auto-activate tab based on section visibility while scrolling
  useEffect(() => {
    const targets = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (targets.length === 0) return;

    // Account for sticky header/tabs by shifting the top root margin
    const observer = new IntersectionObserver(
      (entries) => {
        if (isProgrammaticScroll.current) return; // keep clicked tab active during smooth scroll
        // Find the most visible intersecting section
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.id;
          if (id && id !== active) setActive(id);
          return;
        }
        // Fallback: pick the section closest to top when none intersect (rare)
        const byTop = entries
          .slice()
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const nearTop =
          byTop.find((e) => e.boundingClientRect.top >= 0) || byTop[0];
        if (nearTop) {
          const id = nearTop.target.id;
          if (id && id !== active) setActive(id);
        }
      },
      {
        // Shift viewport to trigger earlier/later as needed
        root: null,
        rootMargin: "-110px 0px -60% 0px", // top offset for header/tabs; favor upper sections
        threshold: [0.15, 0.35, 0.55, 0.75],
      },
    );

    targets.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIds.join("|")]);

  // The site header is sticky too, and taller on a desktop: stay right below it.
  useEffect(() => {
    const header = document.querySelector(".hw-site-header");
    if (!header) {
      setHeaderHeight(0);
      return undefined;
    }
    const measure = () => setHeaderHeight(Math.round(header.getBoundingClientRect().height));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // Where a section stops when its tab is clicked: below the header and the tabs.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--section-offset", `${headerHeight + 66}px`);
    return () => root.style.removeProperty("--section-offset");
  }, [headerHeight]);

  // On a phone the row scrolls sideways: keep the current tab in view.
  const rowRef = useRef(null);
  useEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector(".section-tab.active");
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  return (
    <>
      <div className="section-tabs-sticky" style={{ top: headerHeight }}>
        <div className="d-flex flex-wrap gap-2 mb-0" ref={rowRef}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`section-tab btn btn-sm ${active === tab.id ? "active" : ""}`}
              onClick={() => handleClick(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

export default SectionTabs;
