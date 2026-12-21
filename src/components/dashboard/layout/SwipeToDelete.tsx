"use client";

import { animate, motion, type PanInfo, useMotionValue, useTransform } from "framer-motion";
import { Trash2 } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { cn } from "@/lib/utils";

/** Share of the card's width a drag must pass to delete (a quick flick also counts). */
const DELETE_DISTANCE = 0.35;
const FLICK_VELOCITY = 600;
const FLICK_MIN_DISTANCE = 48;
/** A tap that lands this soon after a drag ends belongs to the drag, not to the card. */
const CLICK_AFTER_DRAG_MS = 350;

/**
 * Phone-style "swipe to delete": drag the card sideways (either way) past a third of its
 * width, or flick it, and it slides out and `onDelete` runs. A shorter drag springs back.
 * Vertical scrolling stays with the list (touch-action: pan-y). Keep a visible delete
 * button inside the card as well: swiping is not discoverable or keyboard accessible.
 */
export function SwipeToDelete({
  children,
  onDelete,
  className,
}: {
  children: ReactNode;
  onDelete: () => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastDragEnd = useRef(0);
  const x = useMotionValue(0);

  const backgroundOpacity = useTransform(x, [-80, -16, 0, 16, 80], [1, 0.35, 0, 0.35, 1]);
  // The icon shows on the side the card uncovers (physical sides: the drag is physical too).
  const leftIconOpacity = useTransform(x, [0, 56], [0, 1]);
  const rightIconOpacity = useTransform(x, [-56, 0], [1, 0]);

  const handleDragEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    lastDragEnd.current = Date.now();
    const width = containerRef.current?.offsetWidth ?? 320;
    const distance = Math.abs(info.offset.x);
    const isFlick = Math.abs(info.velocity.x) > FLICK_VELOCITY && distance > FLICK_MIN_DISTANCE;

    if (distance > width * DELETE_DISTANCE || isFlick) {
      const direction = Math.sign(info.offset.x || info.velocity.x) || -1;
      void animate(x, direction * width * 1.1, { duration: 0.18, ease: "easeIn" }).then(onDelete);
    } else {
      void animate(x, 0, { type: "spring", stiffness: 520, damping: 38 });
    }
  };

  return (
    <div ref={containerRef} className={cn("relative overflow-hidden rounded-2xl", className)}>
      <motion.div
        aria-hidden="true"
        style={{ opacity: backgroundOpacity }}
        className="absolute inset-0 rounded-2xl bg-destructive text-white"
      >
        <motion.span
          style={{ opacity: leftIconOpacity }}
          className="absolute top-1/2 left-5 -translate-y-1/2"
        >
          <Trash2 className="size-5" />
        </motion.span>
        <motion.span
          style={{ opacity: rightIconOpacity }}
          className="absolute top-1/2 right-5 -translate-y-1/2"
        >
          <Trash2 className="size-5" />
        </motion.span>
      </motion.div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        onClickCapture={(event) => {
          if (Date.now() - lastDragEnd.current < CLICK_AFTER_DRAG_MS) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        style={{ x, touchAction: "pan-y" }}
        // Opaque base: tinted (semi-transparent) cards must not let the red show through.
        className="relative rounded-2xl bg-background"
      >
        {children}
      </motion.div>
    </div>
  );
}
