/**
 * WhatsApp's own text formatting, shown the way the client's phone shows it.
 *
 * Messages and templates carried *bold*, _italic_, ~struck~ and ```code```
 * as raw marks, so the dashboard showed "*Confirmed*" where the couple saw
 * Confirmed in bold. The rules follow WhatsApp's:
 *
 *   *bold*   _italic_   ~strikethrough~   `inline code`   ```monospace```
 *   "> " at the start of a line quotes it.
 *
 * A mark only counts where WhatsApp would count it: it opens at the start of
 * a word and closes at the end of one, the text inside does not start or end
 * with a space, and it does not cross a line. So 2*3*4, snake_case_name and
 * "* item" stay as typed. Marks nest (*_both_*); code shows its text as is.
 *
 * This file reads the marks; WaText.jsx draws them, from React elements only
 * and never HTML, so a message can contain anything without it being run as
 * markup.
 *
 * Template blanks: {{n}} is swapped for a placeholder character before
 * formatting, so "*Hi {{1}}*" still bolds, and `slot(n)` draws each blank
 * (filled value, empty marker) wherever it lands.
 */

export const SLOT_BASE = 0xe000;
const SLOT_MAX = 0xe3ff;
export const isSlotChar = (c) => c !== undefined && c.charCodeAt(0) >= SLOT_BASE && c.charCodeAt(0) <= SLOT_MAX;
const isSpace = (c) => c !== undefined && /\s/.test(c);
// A letter, digit or blank: what a mark may not sit directly against on its
// outer side ("2*3*4" is not bold).
const isWord = (c) => c !== undefined && (/[\p{L}\p{N}]/u.test(c) || isSlotChar(c));

const MARKS = { "*": "b", _: "i", "~": "s", "`": "code" };

/** {{n}} → one placeholder character, so a blank is a single "letter". */
export const withSlots = (text) =>
  String(text ?? "").replace(/\{\{\s*(\d+)\s*\}\}/g, (whole, n) =>
    Number(n) <= SLOT_MAX - SLOT_BASE ? String.fromCharCode(SLOT_BASE + Number(n)) : whole
  );

/** The text of one line, as nodes: { t: "text" | "b" | "i" | "s" | "code", … }. */
function parseInline(text) {
  const out = [];
  let buf = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (MARKS[c] && !isWord(text[i - 1]) && next !== undefined && !isSpace(next) && next !== c) {
      let close = -1;
      for (let j = i + 2; j < text.length; j += 1) {
        if (text[j] === c && !isSpace(text[j - 1]) && !isWord(text[j + 1])) {
          close = j;
          break;
        }
      }
      if (close > 0) {
        if (buf) out.push({ t: "text", v: buf });
        buf = "";
        const inner = text.slice(i + 1, close);
        out.push(MARKS[c] === "code" ? { t: "code", c: [{ t: "text", v: inner }] } : { t: MARKS[c], c: parseInline(inner) });
        i = close + 1;
        continue;
      }
    }
    buf += c;
    i += 1;
  }
  if (buf) out.push({ t: "text", v: buf });
  return out;
}

/** The whole message as nodes. Line breaks are kept as { t: "br" }. */
export function parseWhatsApp(text) {
  const src = String(text ?? "");
  const nodes = [];
  // ```blocks``` first: nothing inside them is formatting.
  src.split(/```([\s\S]+?)```/).forEach((part, index) => {
    if (index % 2 === 1) {
      nodes.push({ t: "mono", c: [{ t: "text", v: part }] });
      return;
    }
    part.split("\n").forEach((line, n, lines) => {
      const quote = /^> ?/.exec(line);
      if (quote && line.length > quote[0].length) {
        nodes.push({ t: "quote", c: parseInline(line.slice(quote[0].length)) });
        return; // a quote is a block of its own; no extra break after it
      }
      nodes.push(...parseInline(line));
      if (n < lines.length - 1) nodes.push({ t: "br" });
    });
  });
  return nodes;
}

/** Plain text with the marks taken off: for one-line previews in lists. */
export function plainWhatsApp(text) {
  const walk = (list) =>
    list
      .map((node) => {
        if (node.t === "text") return node.v;
        if (node.t === "br") return "\n";
        if (node.t === "quote") return `${walk(node.c)}\n`;
        return walk(node.c);
      })
      .join("");
  return walk(parseWhatsApp(text)).replace(/\n+$/, "");
}
