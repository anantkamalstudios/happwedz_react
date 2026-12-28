/**
 * Reads the simple marks people type in a description: "# Heading",
 * "- item" / "* item" / "• item", and "**bold**". Everything else is a
 * paragraph with its line breaks kept. Numbered lines ("1. Venue") stay as
 * typed, so their numbers are never changed.
 */
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^\s*[-*•]\s+(.*\S)\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

export function parseBlocks(value) {
  const blocks = [];
  let para = [];
  const endPara = () => {
    if (para.length) blocks.push({ type: "text", text: para.join("\n") });
    para = [];
  };
  let gap = false;
  for (const line of String(value ?? "").split(/\r\n|\r|\n/)) {
    if (!line.trim() || RULE.test(line)) {
      endPara();
      gap = true;
      continue;
    }
    const heading = HEADING.exec(line);
    const bullet = heading ? null : BULLET.exec(line);
    if (heading) {
      endPara();
      if (heading[2]) blocks.push({ type: "heading", level: Math.min(3, heading[1].length), text: heading[2] });
    } else if (bullet) {
      endPara();
      const last = blocks[blocks.length - 1];
      if (last?.type === "list" && !gap) last.items.push(bullet[1]);
      else blocks.push({ type: "list", items: [bullet[1]] });
    } else {
      para.push(line.trimEnd());
    }
    gap = false;
  }
  endPara();
  return blocks;
}

/** "a **b** c" → [{a}, {b, bold}, {c}]. A lone "**" is left as it is. */
export function splitBold(text) {
  return String(text ?? "")
    .split(/(\*\*[^*\n]+\*\*)/)
    .filter(Boolean)
    .map((part) =>
      /^\*\*[^*\n]+\*\*$/.test(part) ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }
    );
}
