"use client";

import {
  AlertTriangle,
  Download,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  RotateCw,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";

/**
 * pdf.js runtime files, copied from the installed pdfjs-dist into public/pdfjs before every
 * dev and build (scripts/copy-pdfjs-assets.mjs), so the worker always matches the library.
 * The legacy build is used: it also runs on older phones.
 */
const PDFJS_ASSETS = "/pdfjs";
const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5];
/** Pages this far (px) outside the screen are drawn ahead; farther ones release their canvas. */
const RENDER_MARGIN = "900px 0px";
const PAGE_GAP = 12;
const SIDE_PADDING = 12;

type Status = "loading" | "ready" | "error";

interface PdfViewerDialogProps {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
}

/**
 * Full-screen PDF viewer for phones and tablets. Mobile browsers do not show PDFs inside a
 * page (Chrome on Android only offers an "Open" button), so the pages are drawn here with
 * pdf.js: sharp at the screen's pixel density, drawn only near the screen, with the page
 * count, zoom, download and open-in-browser.
 */
export function PdfViewerDialog({ open, onClose, url, title }: PdfViewerDialogProps) {
  const t = useTranslations("pdfViewer");
  const [status, setStatus] = React.useState<Status>("loading");
  const [progress, setProgress] = React.useState<number | null>(null);
  const [doc, setDoc] = React.useState<PDFDocumentProxy | null>(null);
  const [ratios, setRatios] = React.useState<number[]>([]);
  const [attempt, setAttempt] = React.useState(0);
  const [zoomIndex, setZoomIndex] = React.useState(0);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [width, setWidth] = React.useState(0);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  // Load the document (again on retry); every page's shape is read up front so the
  // placeholders already have the right height and scrolling does not jump.
  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    // Destroying the loading task also stops the download and frees the document and worker.
    let loadingTask: { destroy(): Promise<void> } | null = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setProgress(null);
    setDoc(null);
    setRatios([]);
    setCurrentPage(1);
    setZoomIndex(0);

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_ASSETS}/pdf.worker.min.mjs`;
        const task = pdfjs.getDocument({
          url,
          disableRange: true,
          disableStream: true,
          // Fonts the file does not embed, legacy encodings and JPEG 2000 / JBIG2 images.
          standardFontDataUrl: `${PDFJS_ASSETS}/standard_fonts/`,
          cMapUrl: `${PDFJS_ASSETS}/cmaps/`,
          cMapPacked: true,
          wasmUrl: `${PDFJS_ASSETS}/wasm/`,
        });
        loadingTask = task;
        task.onProgress = ({ loaded: done, total }: { loaded: number; total: number }) => {
          if (!cancelled && total > 0) setProgress(Math.min(1, done / total));
        };
        const loaded = await task.promise;
        const shapes: number[] = [];
        for (let i = 1; i <= loaded.numPages; i++) {
          const page = await loaded.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          shapes.push(viewport.height / viewport.width);
        }
        if (cancelled) return;
        setRatios(shapes);
        setDoc(loaded);
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        console.warn("PDF preview failed", error);
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
  }, [open, url, attempt]);

  // The pages fill the screen's width (less the side padding), and follow rotation.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el || status !== "ready") return;
    const measure = () => setWidth(Math.max(0, el.clientWidth - SIDE_PADDING * 2));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [status]);

  const zoom = ZOOM_STEPS[zoomIndex];
  const pageWidth = Math.round(width * zoom);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const middle = el.scrollTop + el.clientHeight / 3;
    let page = 1;
    pageRefs.current.forEach((node, index) => {
      if (node && node.offsetTop <= middle) page = index + 1;
    });
    setCurrentPage(page);
  };

  // Zooming keeps the page being read in view.
  const changeZoom = (next: number) => {
    const el = scrollRef.current;
    const share = el && el.scrollHeight > 0 ? el.scrollTop / el.scrollHeight : 0;
    setZoomIndex(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.scrollTop = share * el.scrollHeight;
      // Sideways, start from the middle of the page (scrollLeft runs negative in RTL).
      const middle = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollLeft = getComputedStyle(el).direction === "rtl" ? -middle : middle;
    });
  };

  const total = doc?.numPages ?? 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="theme-fixed fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white outline-none"
        >
          {/* Top bar */}
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-neutral-900 px-3 pt-[max(env(safe-area-inset-top),0.625rem)] pb-2.5">
            <DialogPrimitive.Close
              aria-label={t("close")}
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 transition-colors active:bg-white/20"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
            <div className="min-w-0 flex-1 px-1">
              <DialogPrimitive.Title dir="auto" className="truncate text-sm font-bold">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[11px] text-white/60 tabular-nums">
                {status === "ready"
                  ? t("pageOf", { page: currentPage, total })
                  : status === "loading"
                    ? t("loading")
                    : t("errorTitle")}
              </DialogPrimitive.Description>
            </div>
            <a
              href={url}
              download
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("download")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity active:opacity-80"
            >
              <Download className="size-[1.125rem]" />
            </a>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("open")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors active:bg-white/20"
            >
              <ExternalLink className="size-[1.125rem]" />
            </a>
          </div>

          {/* Pages */}
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="relative min-h-0 flex-1 overflow-auto overscroll-contain"
            style={{ padding: `${PAGE_GAP + 4}px ${SIDE_PADDING}px 6rem` }}
          >
            {status === "loading" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
                <Loader2 className="size-9 animate-spin text-primary" />
                <p className="text-sm font-semibold text-white/85">{t("loading")}</p>
                {progress !== null && (
                  <div className="w-48">
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-white/55 tabular-nums">
                      {Math.round(progress * 100)}%
                    </p>
                  </div>
                )}
              </div>
            )}

            {status === "error" && (
              <div className="absolute inset-0 flex items-center justify-center px-6">
                <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-neutral-900 p-6 text-center">
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                    <AlertTriangle className="size-7" />
                  </span>
                  <h3 className="mt-4 text-base font-bold">{t("errorTitle")}</h3>
                  <p className="mt-1.5 text-sm text-white/65">{t("errorDesc")}</p>
                  <div className="mt-5 grid gap-2">
                    <a
                      href={url}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground"
                    >
                      <Download className="size-4" />
                      {t("download")}
                    </a>
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-white/10 text-sm font-semibold"
                      >
                        <ExternalLink className="size-4" />
                        {t("open")}
                      </a>
                      <button
                        type="button"
                        onClick={() => setAttempt((n) => n + 1)}
                        className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white/10 text-sm font-semibold"
                      >
                        <RotateCw className="size-4" />
                        {t("retry")}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {status === "ready" && doc && pageWidth > 0 && (
              // As wide as the widest page: zoomed pages scroll sideways to both edges.
              <div
                className="flex w-max min-w-full flex-col items-center"
                style={{ gap: PAGE_GAP }}
              >
                {ratios.map((ratio, index) => (
                  <PdfPage
                    key={index}
                    ref={(node) => {
                      pageRefs.current[index] = node;
                    }}
                    doc={doc}
                    pageNumber={index + 1}
                    width={pageWidth}
                    height={Math.round(pageWidth * ratio)}
                    root={scrollRef}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Page count and zoom */}
          {status === "ready" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] flex justify-center">
              <div
                dir="ltr"
                className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-neutral-900/95 p-1.5 shadow-2xl backdrop-blur"
              >
                <button
                  type="button"
                  aria-label={t("zoomOut")}
                  disabled={zoomIndex === 0}
                  onClick={() => changeZoom(zoomIndex - 1)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors active:bg-white/15 disabled:cursor-default disabled:opacity-35"
                >
                  <Minus className="size-4" />
                </button>
                <span
                  dir="ltr"
                  className="min-w-16 px-1 text-center text-sm font-bold tabular-nums"
                >
                  {currentPage} / {total}
                </span>
                <button
                  type="button"
                  aria-label={t("zoomIn")}
                  disabled={zoomIndex === ZOOM_STEPS.length - 1}
                  onClick={() => changeZoom(zoomIndex + 1)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors active:bg-white/15 disabled:cursor-default disabled:opacity-35"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

interface PdfPageProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  height: number;
  root: React.RefObject<HTMLDivElement | null>;
  ref: React.Ref<HTMLDivElement>;
}

/** One page: a white sheet of the right size, drawn while it is near the screen. */
function PdfPage({ doc, pageNumber, width, height, root, ref }: PdfPageProps) {
  const holderRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [near, setNear] = React.useState(false);
  const [drawn, setDrawn] = React.useState(false);

  React.useImperativeHandle(ref, () => holderRef.current as HTMLDivElement);

  React.useEffect(() => {
    const node = holderRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: root.current,
      rootMargin: RENDER_MARGIN,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [root]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!near) {
      // Far from the screen: give the memory back (large documents on small phones).
      canvas.width = 0;
      canvas.height = 0;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDrawn(false);
      return;
    }
    let task: RenderTask | null = null;
    let cancelled = false;
    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const density = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({ scale: (width / base.width) * density });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        task = page.render({ canvas, viewport });
        await task.promise;
        if (!cancelled) setDrawn(true);
      } catch {
        // Cancelled by a newer draw (zoom, rotation) or scrolled away: nothing to do.
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, width, near]);

  return (
    <div
      ref={holderRef}
      className="relative shrink-0 overflow-hidden rounded-md bg-[#fff] shadow-lg shadow-black/40"
      style={{ width, height }}
    >
      {/* The canvas takes its text direction from the page; right to left
          shifts every glyph pdf.js draws, so it has to stay left to right. */}
      <canvas ref={canvasRef} dir="ltr" className="block size-full" />
      {!drawn && (
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-neutral-300">
          {pageNumber}
        </span>
      )}
    </div>
  );
}
