import React from "react";
import { templatePreview, unfilledMessage } from "./crmFormat";
import { WaText } from "./WaText";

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
      {/* WhatsApp's *bold* / _italic_ applied, as the client's phone does. */}
      <div className="crm-tpl-bubble">
        <WaText
          text={body}
          slot={(n) => {
            const typed = String(values?.[n] ?? values?.[String(n)] ?? "");
            const blank = !typed.trim();
            const eg = blank ? exampleFor(examples, n) : "";
            return (
              <span
                title={eg ? `Example from the template: ${eg}` : undefined}
                className={`crm-tpl-slot${blank ? " crm-tpl-slot-empty" : ""}${eg ? " crm-tpl-slot-eg" : ""}${activeSlot === n ? " crm-tpl-slot-live" : ""}`}
              >
                {blank ? eg || "—" : typed}
              </span>
            );
          }}
        />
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
 * Which blanks still stop the send, said next to the Send button. The button
 * is off until there are none: a template that goes out with a blank in it
 * reaches the client with a hole in the sentence, and cannot be taken back.
 */
export const UnfilledNote = ({ missing }) => {
  const text = unfilledMessage(missing);
  return text ? (
    <div className="crm-hint crm-tpl-missing" role="status">
      {text}
    </div>
  ) : null;
};

/**
 * The boxes themselves.
 *
 * `count` is how many the template takes. Where the provider does not report
 * the wording we cannot know, and three blanks with a word about why beats
 * pretending to know - that is the caller's decision, passed in.
 */
export const TemplateSlots = ({ count, values, onChange, onFocusSlot, examples }) => (
  <>
    {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
      const eg = exampleFor(examples, n);
      return (
        <div className="crm-field" key={n}>
          {/* Just the number. The example under the box says what goes in
              it, and the preview below shows where it lands. */}
          <label className="crm-label">{`{{${n}}}`}</label>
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

/**
 * The link on a template's button, when its address ends in {{1}} - "Tap
 * below to view it" on quotation_ready, invoice_sent and payment_received.
 * WhatsApp refuses the whole message without it. The vendor can paste the
 * document's full link; the server keeps only the ending.
 */
export const ButtonLinkField = ({ urlButton, value, onChange }) => {
  if (!urlButton?.takesParam) return null;
  if (urlButton.document) {
    // HappyWedz's own quotation/invoice/receipt: the server finds the
    // document from its number in the message, so nothing to paste.
    return (
      <div className="crm-field">
        <label className="crm-label">Link on the button</label>
        <div className="crm-hint">
          Filled in for you - the button opens this client&apos;s {urlButton.document} with the number you
          typed in <strong>{`{{${urlButton.numberSlot}}}`}</strong>. Make sure that number is a real{" "}
          {urlButton.document} in your CRM.
        </div>
      </div>
    );
  }
  return (
    <div className="crm-field">
      <label className="crm-label">Link on the button</label>
      <input
        className="crm-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${urlButton.prefix || "https://"}…`}
      />
      <div className="crm-hint">
        The button opens <strong>{urlButton.prefix}…</strong> - paste the full link or just its end.
        {urlButton.example ? (
          <>
            {" "}Example in Wapzio: <strong>{urlButton.example}</strong>
          </>
        ) : null}{" "}
        For a real quotation, invoice or receipt, sending it from the document in the client&apos;s page
        fills this in for you.
      </div>
    </div>
  );
};
