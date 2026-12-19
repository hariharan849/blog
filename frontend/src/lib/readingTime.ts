/**
 * Estimated reading time for a Markdown body. Prose is read at about 220 words a
 * minute; code is read more slowly, so fenced code counts at half that speed.
 * Images add a few seconds each.
 */
const PROSE_WPM = 220;
const CODE_WPM = 110;
const SECONDS_PER_IMAGE = 10;

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function readingMinutes(markdown: string): number {
  let code = 0;
  const prose = markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, (block) => {
    code += words(block);
    return " ";
  });
  const images = (prose.match(/!\[[^\]]*\]\([^)]*\)/g) ?? []).length;
  const minutes = words(prose) / PROSE_WPM + code / CODE_WPM + (images * SECONDS_PER_IMAGE) / 60;
  return Math.max(1, Math.round(minutes));
}

/** Plain-text word count (for HTML that has already been reduced to text). */
export const minutesForWords = (count: number) => Math.max(1, Math.round(count / PROSE_WPM));
