import React from "react";
import { SLOT_BASE, isSlotChar, parseWhatsApp, withSlots } from "./waFormat";

/** Draws a message with WhatsApp's formatting. The rules are in waFormat.js. */
const TAGS = { b: "strong", i: "em", s: "s", code: "code", mono: "code", quote: "span" };
const CLASSES = { code: "wa-fmt-code", mono: "wa-fmt-mono", quote: "wa-fmt-quote" };

function render(list, slot, key) {
  return list.map((node, n) => {
    const k = `${key}.${n}`;
    if (node.t === "br") return "\n";
    if (node.t === "text") {
      // Blanks inside the text, drawn by the caller.
      const pieces = node.v.split(/([\uE000-\uE3FF])/).filter((p) => p !== "");
      return (
        <React.Fragment key={k}>
          {pieces.map((p, m) =>
            isSlotChar(p) ? (
              <React.Fragment key={m}>{slot ? slot(p.charCodeAt(0) - SLOT_BASE) : `{{${p.charCodeAt(0) - SLOT_BASE}}}`}</React.Fragment>
            ) : (
              p
            )
          )}
        </React.Fragment>
      );
    }
    return React.createElement(TAGS[node.t], { key: k, className: CLASSES[node.t] }, render(node.c, slot, k));
  });
}

/**
 * A message with WhatsApp's formatting applied.
 *
 *   <WaText text={m.body} />
 *   <WaText text={template.body} slot={(n) => <span className="slot">{values[n]}</span>} />
 *
 * The parent keeps `white-space: pre-wrap`, as the bubbles already do, so
 * line breaks show as sent.
 */
export const WaText = ({ text, slot }) => <>{render(parseWhatsApp(slot ? withSlots(text) : text), slot, "w")}</>;
