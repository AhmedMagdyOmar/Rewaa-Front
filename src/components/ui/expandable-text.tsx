"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

interface ExpandableTextProps {
  text: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Tailwind line-clamp class used while collapsed. */
  clampClassName?: string;
  className?: string;
}

/**
 * Text clamped to a few lines, with a "show more / show less" toggle that only appears when
 * the text is actually cut off. The toggle doesn't bubble, so it works inside clickable cards.
 */
export function ExpandableText({
  text,
  expanded,
  onExpandedChange,
  clampClassName = "line-clamp-2",
  className,
}: ExpandableTextProps) {
  const t = useTranslations("common");
  const ref = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);

  // Measured while collapsed only: expanded text never overflows, and the toggle must stay
  // visible so the text can be collapsed again.
  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const observer = new ResizeObserver(() => setClamped(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, text]);

  return (
    <div className={className}>
      <p ref={ref} dir="auto" className={cn("whitespace-pre-line", !expanded && clampClassName)}>
        {text}
      </p>
      {(clamped || expanded) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandedChange(!expanded);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="mt-1 text-xs font-semibold text-primary hover:underline"
        >
          {expanded ? t("showLess") : t("showMore")}
        </button>
      )}
    </div>
  );
}
