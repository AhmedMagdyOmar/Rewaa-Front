import DOMPurify from "isomorphic-dompurify";
import TurndownService from "turndown";

/**
 * Rich fields are stored in two formats: HTML (Filament RichEditor in the admin panel)
 * and Markdown (MDXEditor in the teacher dashboard). These helpers let every render
 * site handle both.
 */

// Block-level tags only: inline HTML (e.g. <u>) can legitimately appear in MDXEditor markdown.
const HTML_TAG_RE = /<\/?(?:p|div|br|ul|ol|li|h[1-6]|blockquote|hr|table)(?:\s[^>]*)?\/?>/i;

export function isHtml(value: unknown): boolean {
  return typeof value === "string" && HTML_TAG_RE.test(value);
}

const ALLOWED_TAGS = [
  "p",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "ul",
  "ol",
  "li",
  "a",
  "br",
  "span",
  "div",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "code",
  "pre",
  "table",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
  "img",
];
const ALLOWED_ATTR = [
  "href",
  "target",
  "rel",
  "dir",
  "class",
  "style",
  "src",
  "alt",
  "colspan",
  "rowspan",
];

let hookInstalled = false;
function ensureHook() {
  if (hookInstalled) return;
  hookInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A" && node.getAttribute("target") === "_blank") {
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

export function sanitizeRichHtml(html: string): string {
  ensureHook();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS: ["script", "iframe", "object", "embed", "style"],
    FORBID_ATTR: ["onerror", "onclick", "onload"],
  });
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  hellip: "...",
  laquo: "«",
  raquo: "»",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g: string) => {
    if (g[0] === "#") {
      const code = g[1].toLowerCase() === "x" ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      try {
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      } catch {
        return m;
      }
    }
    return ENTITIES[g.toLowerCase()] ?? m;
  });
}

const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_LETTER = /[A-Za-z\u00C0-\u024F]/g;

/**
 * The direction a piece of written content reads in: that of whichever script most of its letters
 * are in. A teacher's text keeps its own direction whatever the interface language is (Arabic
 * notes on the English interface, English questions on the Arabic one); `fallback` decides when
 * the letters are even or there are none.
 */
export function textDirection(
  value: string | null | undefined,
  fallback: "rtl" | "ltr",
): "rtl" | "ltr" {
  const text = toPlainText(value).replace(/https?:\/\/\S+/g, " ");
  const arabic = text.match(ARABIC_LETTER)?.length ?? 0;
  const latin = text.match(LATIN_LETTER)?.length ?? 0;
  if (arabic === latin) return fallback;
  return arabic > latin ? "rtl" : "ltr";
}

/** Strip HTML/markdown to plain text. Server-safe (regex only, no DOM). */
export function toPlainText(value: string | null | undefined): string {
  if (!value) return "";
  let s = String(value);
  s = s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>|<br\s*\/?>/gi, " ");
  s = s.replace(/<[^>]*>/g, "");
  s = decodeEntities(s);
  s = s
    .replace(/```[a-z]*\n?([\s\S]*?)```/gi, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,!?:;]|$)/g, "$1$2")
    .replace(/\*\*|__/g, "");
  return s.replace(/\s+/g, " ").trim();
}

let turndown: TurndownService | null = null;
function getTurndown(): TurndownService {
  if (turndown) return turndown;
  const td = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    emDelimiter: "*",
    strongDelimiter: "**",
    codeBlockStyle: "fenced",
  });
  td.addRule("underline", {
    filter: ["u"],
    replacement: (content) => (content.trim() ? `<u>${content}</u>` : content),
  });
  td.addRule("strikethrough", {
    filter: (node) => ["S", "DEL", "STRIKE"].includes(node.nodeName),
    replacement: (content) => (content.trim() ? `~~${content}~~` : content),
  });
  // Empty paragraphs (<p></p>, <p><br></p>, <p>&nbsp;</p>) would otherwise yield junk blank blocks.
  td.addRule("emptyParagraph", {
    filter: (node) =>
      node.nodeName === "P" &&
      (node.textContent ?? "").replace(/[\s\u00a0]+/g, "") === "" &&
      !node.querySelector("img"),
    replacement: () => "",
  });
  turndown = td;
  return td;
}

/**
 * Convert admin-authored (Filament) HTML to Markdown for MDXEditor.
 * Needs a DOM: call from client components only. dir/style/class attributes are dropped.
 */
export function htmlToMarkdown(html: string): string {
  if (!html) return "";
  const prepared = html.replace(/&nbsp;|\u00a0/g, " ");
  return getTurndown()
    .turndown(prepared)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
