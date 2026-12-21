"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export interface NavbarLink {
  label: string;
  href: string;
  isExternal?: boolean;
}

const GAP_PX = 4;

const linkClass = (active: boolean) =>
  cn(
    "relative flex h-full shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors hover:border-primary hover:text-primary",
    active
      ? "border-primary font-semibold text-primary"
      : "border-transparent text-muted-foreground",
  );

/**
 * Desktop header links that never run into the search box: as many links as fit are shown
 * and the rest move into a "More" menu. Widths are measured from an invisible copy of the row,
 * so the split follows the real labels in both languages.
 */
export function NavbarLinks({
  links,
  pathname,
  getLabel,
}: {
  links: NavbarLink[];
  pathname: string;
  getLabel: (label: string) => string;
}) {
  const t = useTranslations("nav");
  const containerRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(links.length);
  const [measured, setMeasured] = useState(false);
  const [moreWidth, setMoreWidth] = useState(0);
  // Re-measure only when the links themselves change (the array is rebuilt on every render).
  const linksKey = links.map((l) => `${l.href}|${getLabel(l.label)}`).join(",");

  useEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    // ResizeObserver also fires once right after observe(), which gives the first measurement.
    const observer = new ResizeObserver(() => {
      const available = container.clientWidth;
      const widths = Array.from(
        measure.querySelectorAll<HTMLElement>("[data-measure-item]"),
        (el) => el.offsetWidth,
      );
      const moreWidth = measure.querySelector<HTMLElement>("[data-measure-more]")?.offsetWidth ?? 0;

      const total = widths.reduce((sum, w, i) => sum + w + (i > 0 ? GAP_PX : 0), 0);
      let count = widths.length;
      if (total > available) {
        let used = moreWidth;
        count = 0;
        for (const w of widths) {
          if (used + GAP_PX + w > available) break;
          used += GAP_PX + w;
          count += 1;
        }
      }
      setVisibleCount(count);
      setMoreWidth(moreWidth);
      setMeasured(true);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [linksKey]);

  const shown = links.slice(0, visibleCount);
  const overflow = links.slice(visibleCount);
  const overflowActive = overflow.some((l) => !l.isExternal && pathname === l.href);

  const renderLink = (link: NavbarLink, className: string) =>
    link.isExternal || link.href.startsWith("http") ? (
      <a
        key={link.href}
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {getLabel(link.label)}
      </a>
    ) : (
      <Link key={link.href} href={link.href} className={className}>
        {getLabel(link.label)}
      </Link>
    );

  return (
    <nav
      ref={containerRef}
      // Never squeeze the row below the "More" button itself; the search box gives way instead.
      // inline-size containment makes that min-width the row's whole intrinsic width, so the
      // header group around it can only shrink down to the logo plus the "More" button.
      style={overflow.length > 0 ? { minWidth: moreWidth } : undefined}
      className={cn(
        "relative hidden h-16 min-w-0 flex-1 items-center gap-1 overflow-hidden [contain:inline-size] lg:flex",
        !measured && "opacity-0",
      )}
    >
      {/* Invisible copy of the full row, used only to measure each link. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-y-0 start-0 flex items-center gap-1"
      >
        {links.map((link) => (
          <span key={link.href} data-measure-item="" className={linkClass(false)}>
            {getLabel(link.label)}
          </span>
        ))}
        <span data-measure-more="" className={cn(linkClass(false), "gap-1")}>
          {t("more")}
          <ChevronDown className="size-4" />
        </span>
      </div>

      {shown.map((link) => renderLink(link, linkClass(!link.isExternal && pathname === link.href)))}

      {overflow.length > 0 && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger className={cn(linkClass(overflowActive), "gap-1 outline-none")}>
            {t("more")}
            <ChevronDown className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={4} className="w-52 rounded-xl p-1.5">
            {overflow.map((link) => {
              const active = !link.isExternal && pathname === link.href;
              return (
                <DropdownMenuItem
                  key={link.href}
                  asChild
                  className={cn(
                    "h-9 cursor-pointer rounded-lg px-3",
                    active && "bg-primary/10 font-semibold text-primary",
                  )}
                >
                  {renderLink(link, "")}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  );
}
