import { useLayoutEffect, useState } from "react";

/**
 * Makes an element exactly as tall as the window has room for below it, so
 * a chat's message box sits at the bottom of the screen without the page
 * scrolling.
 *
 * A fixed height can't do it: how much sits above the chat (page title,
 * banners, tabs) differs by page and by screen. WhatsApp used min(78vh,
 * 760px) and Messages 100vh - 75px; on a laptop both put the message box
 * below the fold. This measures where the element starts and fills the rest.
 *
 * Measured from the top of the document, so scrolling does not change it.
 * Re-measured when the window resizes and when anything above it changes
 * size (a banner loading). Never shorter than `min`, so a short window gets
 * a usable chat and the page scrolls instead.
 *
 * Off below `minWidth` (phones), where the pages have layouts of their own.
 *
 * The floating AI assistant button sits in the bottom-right corner, exactly
 * where a chat's Send button lands once the chat reaches the bottom of the
 * window. When the two would overlap, the element stops just above the
 * button instead (`avoid`).
 *
 * Returns a ref callback: <div ref={fillRef}>. A callback rather than a ref
 * object because the element often appears after a loading state, and an
 * effect on a ref object would have run once, found nothing, and stopped.
 */
const ASSISTANT = ".vd-assistant .hw-gennie-launcher, .vd-assistant-show";

export default function useFillHeight({ min = 420, gap = 16, minWidth = 768, enabled = true, avoid = ASSISTANT } = {}) {
  const [el, setEl] = useState(null);

  useLayoutEffect(() => {
    if (!el || !enabled || typeof window === "undefined") return undefined;

    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (window.innerWidth < minWidth) {
          el.style.removeProperty("height");
          return;
        }
        const box = el.getBoundingClientRect();
        const top = box.top + window.scrollY;
        // Room the corner button needs, if it overlaps this element's column.
        let bottom = gap;
        for (const other of avoid ? document.querySelectorAll(avoid) : []) {
          const r = other.getBoundingClientRect();
          if (r.width && r.height && r.left < box.right && r.right > box.left) {
            bottom = Math.max(bottom, window.innerHeight - r.top + 8);
          }
        }
        const height = `${Math.max(min, Math.floor(window.innerHeight - top - bottom))}px`;
        if (el.style.height !== height) el.style.height = height;
      });
    };

    fit();
    // The assistant button mounts on its own schedule, and showing or hiding
    // it changes no size anything observes, so look again shortly, and
    // whenever it is clicked.
    const later = [setTimeout(fit, 800), setTimeout(fit, 2500)];
    const onClick = (event) => {
      if (event.target.closest?.(".vd-assistant")) setTimeout(fit, 50);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("resize", fit);
    // Anything above changing size moves the top. The body grows with the
    // element itself too, but the same height is not set twice, so this
    // settles at once.
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(document.body);

    return () => {
      cancelAnimationFrame(frame);
      later.forEach(clearTimeout);
      document.removeEventListener("click", onClick);
      window.removeEventListener("resize", fit);
      observer?.disconnect();
      el.style.removeProperty("height");
    };
  }, [el, min, gap, minWidth, enabled, avoid]);

  return setEl;
}
