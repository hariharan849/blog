/** Words that say nothing about the topic of a query or a page. */
const STOP_WORDS = new Set(
  ("a an and are as at be been but by can could did do does for from get had has have how if in into is it its my " +
    "not of on or our should so than that the their them then there these they this to use using vs was we were " +
    "what when where which who why will with would you your").split(" "),
);

export const isStopWord = (w: string) => STOP_WORDS.has(w);

/** Cuts common endings, so "evaluate", "evaluating" and "evaluation" share a start. Short words stay whole. */
export function stem(word: string): string {
  for (const end of ["ations", "ation", "ings", "ing", "ed", "es", "e", "s"]) {
    if (word.endsWith(end) && word.length - end.length >= 4) {
      const cut = word.slice(0, -end.length);
      return end.startsWith("ation") ? `${cut}at` : cut;
    }
  }
  return word;
}

/** Plain text from rendered Markdown. */
export const stripHtml = (html: string) =>
  html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
