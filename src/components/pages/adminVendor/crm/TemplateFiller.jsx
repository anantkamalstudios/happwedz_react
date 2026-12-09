import React from "react";
import { templatePreview, templateSlotLabel } from "./crmFormat";

/**
 * Filling in a WhatsApp template, without the {{1}} {{2}} {{3}} guessing game.
 *
 * Meta numbers a template's blanks and says nothing else about them, so a form
 * built straight off the API is four boxes labelled {{1}} to {{4}} and no way
 * to tell which is the name and which is the amount. A vendor had to open
 * Wapzio in another tab, read the wording, and count.
 *
 * Three things fix it, and they are worth having together.
 *
 * The example the template's own author typed. Meta will not approve a
 * template without one value per variable - they are what a human reviewer
 * reads to decide whether {{2}} is a rupee amount or an order number - and it
 * keeps them with the template. Wapzio's create screen calls them Variable
 * Examples. So every approved template already carries a description of each
 * blank, written by the person who wrote the template, and it is a far better
 * answer than anything this screen could infer: "ganesh" says what {{1}} wants
 * in a way "{{1}}" never can.
 *
 * The words around the blank, which orient you inside the sentence.
 *
 * And the whole message as the client will receive it, filling in as you type.
 *
 * A blank nobody has filled stays visibly a blank in the preview. A preview
 * that quietly renders "{{3}}" as empty space looks finished when it is not,
 * and the message goes out with a hole in it. An unfilled blank shows its
 * example, faded and underlined, so you can read the sentence - but it never
 * looks like text you typed, and the legend says outright that it is not sent.
 */
const exampleFor = (examples, n) => {
  const text = examples?.[n] ?? examples?.[String(n)];
  return text ? String(text) : "";
};

export const TemplatePreviewBubble = ({ body, values, activeSlot, examples }) => {
  const pieces = templatePreview(body, values);
  if (!pieces.length) return null;

  // Only worth explaining when there is something faded on screen to explain.
  const showingExamples = pieces.some(
    (piece) => piece.type === "blank" && exampleFor(examples, piece.slot)
  );

  return (
    <div className="crm-tpl-preview">
      <div className="crm-tpl-preview-label">As your client will see it</div>
      <div className="crm-tpl-bubble">
        {pieces.map((piece, i) => {
          if (piece.type === "text") return <span key={i}>{piece.text}</span>;
          const live = activeSlot === piece.slot;
          const eg = piece.type === "blank" ? exampleFor(examples, piece.slot) : "";
          return (
            <span
              key={i}
              title={eg ? `Example from the template: ${eg}` : undefined}
              className={`crm-tpl-slot${piece.type === "blank" ? " crm-tpl-slot-empty" : ""}${eg ? " crm-tpl-slot-eg" : ""}${live ? " crm-tpl-slot-live" : ""}`}
            >
              {piece.type === "blank" ? eg || "—" : piece.text}
            </span>
          );
        })}
      </div>
      {showingExamples ? (
        <div className="crm-tpl-preview-note">
          Underlined words are the examples saved with this template in Wapzio. They
          show you what belongs there - they are not sent. Fill every blank.
        </div>
      ) : null}
    </div>
  );
};

/**
 * The boxes themselves.
 *
 * `count` is how many the template takes. Where the provider does not report
 * the wording we cannot know, and three blanks with a word about why beats
 * pretending to know - that is the caller's decision, passed in.
 */
export const TemplateSlots = ({ body, count, values, onChange, onFocusSlot, examples }) => (
  <>
    {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
      const eg = exampleFor(examples, n);
      return (
        <div className="crm-field" key={n}>
          <label className="crm-label">
            {body ? templateSlotLabel(body, n) : `{{${n}}}`}
            {/* The number stays, small and to one side. It is useless for
                knowing what to type and essential when Meta refuses the send
                and names a parameter by it. */}
            <span className="crm-tpl-slot-no">{`{{${n}}}`}</span>
          </label>
          {/* No placeholder text. Grey words in an empty box read as a filled
              one - the client's name sat in {{1}} looking saved, and the
              template went out with it blank. The example goes under the box
              instead, where it cannot be mistaken for a value. */}
          <input
            className="crm-input"
            value={values[n] || ""}
            onFocus={() => onFocusSlot?.(n)}
            onBlur={() => onFocusSlot?.(null)}
            onChange={(e) => onChange(n, e.target.value)}
          />
          {eg ? (
            <div className="crm-tpl-eg">
              Example in Wapzio: <strong>{eg}</strong>
            </div>
          ) : null}
        </div>
      );
    })}
  </>
);
