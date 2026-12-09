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
 * Two things fix it, and they are worth having together. Each box is labelled
 * with the words around its own blank, which orients you without reading
 * anything else. And the whole message is shown as the client will receive it,
 * filling in as you type - which is what Wapzio's own screen does, and the
 * reason that screen is legible.
 *
 * A blank nobody has filled stays visibly a blank in the preview. A preview
 * that quietly renders "{{3}}" as empty space looks finished when it is not,
 * and the message goes out with a hole in it.
 */
export const TemplatePreviewBubble = ({ body, values, activeSlot }) => {
  const pieces = templatePreview(body, values);
  if (!pieces.length) return null;

  return (
    <div className="crm-tpl-preview">
      <div className="crm-tpl-preview-label">As your client will see it</div>
      <div className="crm-tpl-bubble">
        {pieces.map((piece, i) => {
          if (piece.type === "text") return <span key={i}>{piece.text}</span>;
          const live = activeSlot === piece.slot;
          return (
            <span
              key={i}
              className={`crm-tpl-slot${piece.type === "blank" ? " crm-tpl-slot-empty" : ""}${live ? " crm-tpl-slot-live" : ""}`}
            >
              {piece.type === "blank" ? "—" : piece.text}
            </span>
          );
        })}
      </div>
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
export const TemplateSlots = ({ body, count, values, onChange, onFocusSlot }) => (
  <>
    {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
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
            template went out with it blank. */}
        <input
          className="crm-input"
          value={values[n] || ""}
          onFocus={() => onFocusSlot?.(n)}
          onBlur={() => onFocusSlot?.(null)}
          onChange={(e) => onChange(n, e.target.value)}
        />
      </div>
    ))}
  </>
);
