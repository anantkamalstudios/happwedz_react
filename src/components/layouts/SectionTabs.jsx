import React, { useEffect, useRef, useState } from "react";
import { currentSection } from "./currentSection";
import "./SectionTabs.css";

const SectionTabs = ({ scrollToSection, hasMenus = false, hasPricing = false, hasShop = false }) => {
  const [active, setActive] = useState("");
  // Set while the page is on its way to a clicked section.
  const settling = useRef(null);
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

  const settleIn = (ms) => {
    clearTimeout(settling.current);
    settling.current = setTimeout(() => {
      settling.current = null;
    }, ms);
  };

  // The clicked tab stays highlighted, however long the smooth scroll takes and
  // whichever sections it passes; the next scroll by hand takes over again.
  const handleClick = (sectionId) => {
    setActive(sectionId);
    settleIn(500);
    scrollToSection?.(sectionId);
  };

  // While scrolling, highlight the section being read.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (settling.current) return;
      const tops = sectionIds
        .map((id) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top }))
        .filter((s) => s.top !== undefined);
      // A little below where a clicked section stops (--section-offset).
      setActive(currentSection(tops, headerHeight + 66 + 40));
    };
    const onScroll = () => {
      if (settling.current) settleIn(200);
      else if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIds.join("|"), headerHeight]);

  useEffect(() => () => clearTimeout(settling.current), []);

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
