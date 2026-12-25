const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "hr",
  "div",
  "span",
  "a",
]);

/**
 * Sanitizes user-authored HTML rules by stripping dangerous tags, inline event
 * handlers, and unsafe URL protocols while preserving safe rich-text markup.
 */
export function sanitizeTournamentHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) {
    return "";
  }

  let cleaned = rawHtml
    // Remove script, style, iframe, object, embed, svg, math blocks completely
    .replace(
      /<\s*(script|style|iframe|object|embed|svg|math|form|input|button|textarea)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      ""
    )
    // Remove self-closing dangerous tags
    .replace(
      /<\s*(script|style|iframe|object|embed|meta|link|base|input)[^>]*\/?\s*>/gi,
      ""
    )
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, "");

  cleaned = cleaned.replace(
    /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g,
    (_match, slash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }

      if (slash === "/") {
        return `</${tag}>`;
      }

      if (tag === "br" || tag === "hr") {
        return `<${tag} />`;
      }

      if (tag === "a") {
        const hrefMatch = rawAttrs.match(
          /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
        );
        const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "").trim();
        if (/^(https?:\/\/|mailto:)/i.test(href)) {
          const safeHref = href.replace(/"/g, "&quot;");
          return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">`;
        }
        return "<a>";
      }

      return `<${tag}>`;
    }
  );

  return cleaned.trim();
}
