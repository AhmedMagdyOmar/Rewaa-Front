"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

export interface LightboxImage {
  src: string;
  alt?: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  index: number;
  open: boolean;
  onClose: () => void;
}

/**
 * While the viewer is open the page must not scroll. The viewer's own lock makes up for the hidden
 * scrollbar by adding its width as padding inside every fixed element on the page, so the desktop
 * sidebar shrank (and on Arabic pages on the wrong side). Instead the scrollbar's space stays
 * reserved while it is hidden: nothing on the page moves and nothing is touched.
 */
function useLockPageScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const { overflow, scrollbarGutter } = root.style;
    // Only reserve the space if there was a scrollbar taking it.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
      root.style.scrollbarGutter = scrollbarGutter;
    };
  }, [locked]);
}

/**
 * Full-screen photo viewer: pinch / double-tap / wheel to zoom, drag to pan, swipe between
 * photos, pull down or tap outside to close. Loaded on demand by ImagePreview.
 */
export default function ImageLightbox({ images, index, open, onClose }: ImageLightboxProps) {
  const t = useTranslations("common.imageViewer");
  const single = images.length < 2;
  useLockPageScroll(open);

  return (
    <Lightbox
      open={open}
      close={onClose}
      index={index}
      slides={images.map(({ src, alt }) => ({ src, alt }))}
      plugins={[Zoom]}
      noScroll={{ disabled: true }}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      carousel={{ finite: single, padding: "16px" }}
      controller={{ closeOnPullDown: true, closeOnBackdropClick: true }}
      render={single ? { buttonPrev: () => null, buttonNext: () => null } : undefined}
      labels={{
        Close: t("close"),
        Previous: t("previous"),
        Next: t("next"),
        "Zoom in": t("zoomIn"),
        "Zoom out": t("zoomOut"),
        Lightbox: t("label"),
        "Photo gallery": t("label"),
      }}
      styles={{ container: { backgroundColor: "rgb(0 0 0 / 0.92)" } }}
    />
  );
}
