"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { Slot } from "radix-ui";
import * as React from "react";
import type { LightboxImage } from "./image-lightbox";

// The viewer (and its styles) is only downloaded the first time someone opens a photo.
const ImageLightbox = dynamic(() => import("./image-lightbox"), { ssr: false });

interface ImagePreviewProps {
  /** One photo, or a gallery to swipe through. */
  images: LightboxImage | LightboxImage[];
  /** Photo of the gallery shown first. */
  index?: number;
  /** The element that opens the viewer: its own markup and styles are kept. */
  children: React.ReactElement;
  className?: string;
}

/**
 * Makes a photo (avatar, teacher picture, course cover…) open full screen on tap, where it can
 * be zoomed. Wraps its child without adding markup.
 */
export function ImagePreview({ images, index = 0, children, className }: ImagePreviewProps) {
  const t = useTranslations("common.imageViewer");
  const list = Array.isArray(images) ? images : [images];
  const [open, setOpen] = React.useState(false);
  const [everOpened, setEverOpened] = React.useState(false);

  if (list.length === 0 || !list[0]?.src) return children;

  const show = (e: React.SyntheticEvent) => {
    // The photo may sit inside a link or a clickable card: open the photo, not the page.
    e.preventDefault();
    e.stopPropagation();
    setEverOpened(true);
    setOpen(true);
  };

  return (
    <>
      <Slot.Root
        role="button"
        tabIndex={0}
        aria-label={t("open")}
        onClick={show}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") show(e);
        }}
        className={cn("cursor-zoom-in", className)}
      >
        {children}
      </Slot.Root>
      {everOpened && (
        <ImageLightbox images={list} index={index} open={open} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
