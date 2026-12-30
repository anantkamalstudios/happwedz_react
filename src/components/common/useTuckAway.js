import { useEffect, useRef, useState } from "react";

const CONTROLS = "a, button, input, select, textarea, label, summary, [role='button'], [role='tab']";
const PEEK = 18; // px that stay visible at the screen edge
const PEEK_LISTING = 24; // the same on a phone listing, a little easier to tap
const BIG = 96; // taller than this (a card, a map) can still be used around the button

/** Is something the visitor can click or type in lying under this box? */
const coversControl = (box, launcher) => {
  const steps = [0.05, 0.28, 0.5, 0.72, 0.95];
  const own = launcher.closest(".vd-assistant") || launcher;
  return steps.some((x) =>
    steps.some((y) => {
      const under = document
        .elementsFromPoint(box.left + box.width * x, box.top + box.height * y)
        .find((el) => !own.contains(el));
      const control = under?.closest(CONTROLS);
      return Boolean(control) && control.getBoundingClientRect().height <= BIG;
    })
  );
};

/**
 * Where the button sits when it is not moved aside. Taken from where it is now
 * less its own shift: a page's scrollbar can make the window width misleading.
 */
const homeBox = (el) => {
  const css = getComputedStyle(el);
  const [right, width, height] = [css.right, css.width, css.height].map(parseFloat);
  if (![right, width, height].every(Number.isFinite)) return null;
  const now = el.getBoundingClientRect();
  const moved = css.transform === "none" ? 0 : new DOMMatrixReadOnly(css.transform).m41;
  return {
    left: now.left + now.width / 2 - moved - width / 2,
    top: now.top + now.height / 2 - height / 2,
    width,
    height,
    right,
  };
};

/** A vendor's page on a phone: its Call / WhatsApp / Get price bar is showing. */
const onPhoneListing = () =>
  Boolean(document.querySelector(".mobile-public-contact-bar")?.getClientRects().length);

/**
 * Moves a floating corner button to the screen edge while it would cover a
 * button, link or field, and brings it back when the spot is free again. On a
 * phone listing it stays there: the text runs the full width of the screen.
 * Returns [ref, shift]: `shift` is how many px to move it right (0 = at home).
 */
export default function useTuckAway(enabled) {
  const ref = useRef(null);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let waiting = null;
    let clearSince = 0;

    const check = () => {
      waiting = null;
      const el = ref.current;
      const box = el && !document.hidden ? homeBox(el) : null;
      if (!box) return;
      if (onPhoneListing()) {
        clearSince = 0;
        setShift(Math.max(0, box.right + box.width - PEEK_LISTING));
        return;
      }
      if (coversControl(box, el)) {
        clearSince = 0;
        setShift(Math.max(0, box.right + box.width - PEEK));
        return;
      }
      // Come back only once the spot has stayed free, so it does not jump
      // in and out while the page scrolls.
      const now = Date.now();
      if (!clearSince) clearSince = now;
      if (now - clearSince >= 500) setShift(0);
    };
    const soon = () => {
      if (!waiting) waiting = setTimeout(check, 120);
    };

    soon();
    window.addEventListener("scroll", soon, { passive: true, capture: true });
    window.addEventListener("resize", soon);
    // Tabs, pop-ups and loading change the page without a scroll.
    const timer = setInterval(check, 800);
    return () => {
      clearTimeout(waiting);
      clearInterval(timer);
      window.removeEventListener("scroll", soon, { capture: true });
      window.removeEventListener("resize", soon);
    };
  }, [enabled]);

  return [ref, shift];
}
