import React from "react";
import { parseBlocks, splitBold } from "../../utils/formattedText";

const HEADING_SIZE = { 1: "1.15em", 2: "1.08em", 3: "1em" };

const Inline = ({ text }) =>
  splitBold(text).map((part, i) =>
    part.bold ? <strong key={i}>{part.text}</strong> : <React.Fragment key={i}>{part.text}</React.Fragment>
  );

/**
 * Text a vendor typed (or pasted from an AI tool) with simple marks: "##"
 * headings, "-" or "*" lists, "**bold**". Shown as headings, lists and bold
 * instead of the raw marks. Built from React elements, so nothing in the text
 * can become HTML. Plain text keeps its line breaks.
 */
const FormattedText = ({ text, className = "", style }) => (
  <div className={className} style={style}>
    {parseBlocks(text).map((block, i) => {
      if (block.type === "heading") {
        return (
          <div
            key={i}
            role="heading"
            aria-level={Math.min(6, block.level + 3)}
            className={`fw-semibold text-dark mb-1${i ? " mt-3" : ""}`}
            style={{ fontSize: HEADING_SIZE[block.level] || HEADING_SIZE[3] }}
          >
            <Inline text={block.text} />
          </div>
        );
      }
      if (block.type === "list") {
        return (
          <ul key={i} className="mb-2 ps-4" style={{ listStyle: "disc" }}>
            {block.items.map((item, j) => (
              <li key={j} style={{ listStyle: "disc" }}>
                <Inline text={item} />
              </li>
            ))}
          </ul>
        );
      }
      return (
        <p key={i} className="mb-2" style={{ whiteSpace: "pre-line" }}>
          <Inline text={block.text} />
        </p>
      );
    })}
  </div>
);

export default FormattedText;
