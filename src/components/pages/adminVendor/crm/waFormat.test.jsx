import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WaText } from "./WaText";
import { plainWhatsApp } from "./waFormat";

const html = (text, slot) => renderToStaticMarkup(<WaText text={text} slot={slot} />);

describe("WhatsApp formatting", () => {
  it("bold, italic, strikethrough and inline code", () => {
    expect(html("Booking *confirmed*")).toBe("Booking <strong>confirmed</strong>");
    expect(html("_see you soon_")).toBe("<em>see you soon</em>");
    expect(html("~₹60,000~ ₹50,000")).toBe("<s>₹60,000</s> ₹50,000");
    expect(html("code `AB12`")).toBe('code <code class="wa-fmt-code">AB12</code>');
  });

  it("marks nest", () => {
    expect(html("*_both_*")).toBe("<strong><em>both</em></strong>");
  });

  it("monospace blocks keep their text as typed", () => {
    expect(html("```*not bold*```")).toBe('<code class="wa-fmt-mono">*not bold*</code>');
  });

  it("leaves text WhatsApp would not format", () => {
    for (const text of ["2*3*4 = 24", "snake_case_name", "* item one", "* spaced *", "**", "a * b", "https://x.com/a_b_c"]) {
      expect(html(text)).toBe(text.replace(/&/g, "&amp;"));
    }
  });

  it("does not format across lines", () => {
    expect(html("*one\ntwo*")).toBe("*one\ntwo*");
  });

  it("quotes a line starting with >", () => {
    expect(html("> Your date is held\nThanks")).toBe('<span class="wa-fmt-quote">Your date is held</span>Thanks');
  });

  it("never turns message text into markup", () => {
    expect(html("*<img src=x onerror=alert(1)>*")).toBe("<strong>&lt;img src=x onerror=alert(1)&gt;</strong>");
  });

  it("formats around template blanks and lets the caller draw them", () => {
    const slot = (n) => <i data-slot={n}>{n === 1 ? "Asha" : ""}</i>;
    expect(html("*Hi {{1}}*, see you", slot)).toBe('<strong>Hi <i data-slot="1">Asha</i></strong>, see you');
  });

  it("gives plain text for one-line previews", () => {
    expect(plainWhatsApp("*Confirmed* for _12 Feb_ ~maybe~")).toBe("Confirmed for 12 Feb maybe");
    expect(plainWhatsApp("2*3*4")).toBe("2*3*4");
  });
});
