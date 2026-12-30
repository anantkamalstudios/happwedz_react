/**
 * The section being read: the last one whose top has passed `line` (px from the
 * top of the window). "" above the first section.
 * @param {{ id: string, top: number }[]} sections  in any order
 */
export const currentSection = (sections, line) =>
  sections.filter((s) => s.top <= line).sort((a, b) => b.top - a.top)[0]?.id || "";
