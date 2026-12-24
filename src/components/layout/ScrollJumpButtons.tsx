"use client";

import { usePathname } from "@/i18n/routing";
import { useIsSupportWhatsAppHidden } from "@/lib/support-whatsapp-visibility";
import { cn } from "@/lib/utils";
import { ChevronsDown, ChevronsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

/** Scrolled this far, the page has clearly been left: offer the way down. */
const SHOW_AFTER = 96;
/** Within this distance of the end there is nothing left to jump down to. */
const NEAR_END = 240;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface ScrollJumpButtonsProps {
  besideWhatsApp?: boolean;
}

/**
 * Floating "to the top" / "to the end" control for long pages, in the bottom corner next to the
 * WhatsApp bubble: one pill with the two jumps and, between them, how much of the page is read.
 * The way down shows after a little scrolling, the way up once the start is well out of sight; at
 * the very end only the way up is left. Pages shorter than about a screen and a half never show it.
 *
 * Phones and tablets show one jump at a time, the one matching the scroll direction. The student
 * home goes without it.
 */
export function ScrollJumpButtons(props: ScrollJumpButtonsProps) {
  const pathname = usePathname();
  return pathname === "/student-dashboard" ? null : <JumpPill {...props} />;
}

function JumpPill({ besideWhatsApp = false }: ScrollJumpButtonsProps) {
  const t = useTranslations("scrollJump");
  const whatsAppHidden = useIsSupportWhatsAppHidden();
  const percentRef = React.useRef<HTMLSpanElement>(null);
  const [state, setState] = React.useState({ up: false, down: false, goingUp: false });

  React.useEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;
    let goingUp = false;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const view = window.innerHeight;
      const max = document.documentElement.scrollHeight - view;
      // Ignore the tiny back-and-forth of a resting finger.
      if (Math.abs(y - lastY) > 6) {
        goingUp = y < lastY;
        lastY = y;
      }
      const long = max > view * 0.6;
      const down = long && y > SHOW_AFTER && y < max - NEAR_END;
      const up = long && (y > view * 0.6 || (y > SHOW_AFTER && !down));
      // Written straight to the page: re-rendering for every percent would be waste.
      if (percentRef.current) {
        percentRef.current.textContent = `${Math.round(Math.min(1, Math.max(0, y / Math.max(1, max))) * 100)}%`;
      }
      setState((prev) =>
        prev.up === up && prev.down === down && prev.goingUp === goingUp
          ? prev
          : { up, down, goingUp },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Data arriving or a filter changes the page's length without a scroll.
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, []);

  const jump = (to: "top" | "end") =>
    window.scrollTo({
      top: to === "top" ? 0 : document.documentElement.scrollHeight,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });

  const { up, down, goingUp } = state;
  const shown = up || down;
  const button =
    "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground/75 transition-colors duration-200 hover:bg-primary hover:text-white focus-visible:bg-primary focus-visible:text-white focus-visible:outline-none active:scale-95";

  return (
    <div
      data-scroll-jump
      className={cn(
        "fixed z-40 flex h-11 items-center gap-0.5 rounded-full border border-border/70 bg-card/90 p-[3px] shadow-lg shadow-black/12 backdrop-blur-md transition-[opacity,translate,visibility] duration-200 motion-reduce:transition-none dark:border-white/10 dark:shadow-black/40 print:hidden",
        besideWhatsApp && !whatsAppHidden ? "end-20" : "end-2 lg:end-4",
        !shown && "invisible translate-y-3 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={() => jump("top")}
        aria-label={t("top")}
        title={t("top")}
        className={cn(button, !up && "hidden", down && !goingUp && "max-lg:hidden")}
      >
        <ChevronsUp className="size-[1.125rem]" strokeWidth={2.25} />
      </button>
      <span
        ref={percentRef}
        aria-hidden
        dir="ltr"
        className="min-w-10 text-center text-xs font-bold text-muted-foreground tabular-nums select-none max-lg:hidden"
      />
      <button
        type="button"
        onClick={() => jump("end")}
        aria-label={t("end")}
        title={t("end")}
        className={cn(button, !down && "hidden", up && goingUp && "max-lg:hidden")}
      >
        <ChevronsDown className="size-[1.125rem]" strokeWidth={2.25} />
      </button>
    </div>
  );
}
