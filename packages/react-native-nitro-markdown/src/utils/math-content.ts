/** Inline math source without `$` delimiters around it. */
export function normalizeInlineMathContent(content: string): string {
  if (content.startsWith("$") || content.endsWith("$")) {
    return content.replace(/^\$+|\$+$/g, "").trim();
  }
  return content;
}
