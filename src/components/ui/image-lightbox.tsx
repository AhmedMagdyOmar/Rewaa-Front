"use client";

import { useTranslations } from "next-intl";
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
 * Full-screen photo viewer: pinch / double-tap / wheel to zoom, drag to pan, swipe between
 * photos, pull down or tap outside to close. Loaded on demand by ImagePreview.
 */
export default function ImageLightbox({ images, index, open, onClose }: ImageLightboxProps) {
  const t = useTranslations("common.imageViewer");
  const single = images.length < 2;

  return (
    <Lightbox
      open={open}
      close={onClose}
      index={index}
      slides={images.map(({ src, alt }) => ({ src, alt }))}
      plugins={[Zoom]}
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
