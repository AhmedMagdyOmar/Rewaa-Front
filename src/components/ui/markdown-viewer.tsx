import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { isHtml, sanitizeRichHtml, textDirection } from "@/lib/rich-content";

// Markdown from MDXEditor may embed inline HTML (e.g. <u> for underline): parse it, then sanitize.
const markdownSanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u"],
};

interface MarkdownViewerProps {
  content: string;
  className?: string;
  /** The interface direction: used when the content itself does not lean to one script. */
  isRtl?: boolean;
}

export function MarkdownViewer({ content, className, isRtl = false }: MarkdownViewerProps) {
  const html = isHtml(content);
  const dir = textDirection(content, isRtl ? "rtl" : "ltr");
  const classes = cn(
    "font-[inherit]",
    "prose max-w-none p-0",
    "prose-pre:p-0 prose-pre:bg-transparent prose-pre:m-0 prose-code:text-foreground",
    "prose-ul:list-disc prose-ol:list-decimal prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5",
    "prose-blockquote:border-s-4 prose-blockquote:ps-4 prose-blockquote:italic",
    "[&_u]:underline [&_s]:line-through [&_del]:line-through [&_strike]:line-through",
    "text-start",
    className,
  );
  if (html) {
    return (
      <div
        dir={dir}
        className={classes}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }}
      />
    );
  }
  return (
    <div dir={dir} className={classes}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
