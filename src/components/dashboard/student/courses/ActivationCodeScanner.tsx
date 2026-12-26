"use client";

import { Button } from "@/components/ui/button";
import { readScannedCode } from "@/lib/activation-code";
import { ImageIcon, Keyboard, Loader2, VideoOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

type Decode = (image: ImageData) => string | null;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}
interface NativeDetectorClass {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

/** The phone's own QR reader where there is one (Android); null elsewhere. */
async function createNativeDetector(): Promise<NativeDetector | null> {
  const Detector = (window as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = await Detector.getSupportedFormats();
    return formats.includes("qr_code") ? new Detector({ formats: ["qr_code"] }) : null;
  } catch {
    return null;
  }
}

async function loadDecoder(): Promise<Decode> {
  const { default: jsQR } = await import("jsqr");
  return (image) => jsQR(image.data, image.width, image.height)?.data || null;
}

/** The picture drawn no larger than `maxSide`, as pixels for the decoder. */
function readPixels(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide: number,
  canvas: HTMLCanvasElement,
): ImageData | null {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

async function readFile(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const decode = await loadDecoder();
    const canvas = document.createElement("canvas");
    // A small symbol needs the large size; a noisy photo often reads only when made smaller.
    for (const maxSide of [1000, 1800, 600]) {
      const pixels = readPixels(image, image.naturalWidth, image.naturalHeight, maxSide, canvas);
      const text = pixels && decode(pixels);
      if (text) return text;
    }
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface ActivationCodeScannerProps {
  onCode: (code: string) => void;
  /** Back to typing the code. */
  onCancel: () => void;
}

/**
 * Reads an activation code's QR with the camera, or from a saved picture: a code received on
 * WhatsApp is on the same phone, where the camera cannot see it.
 */
export function ActivationCodeScanner({ onCode, onCancel }: ActivationCodeScannerProps) {
  const t = useTranslations("studentDashboard.activationCodeRedemption.scanner");
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [camera, setCamera] = React.useState<"starting" | "on" | "blocked" | "none">("starting");
  const [message, setMessage] = React.useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = React.useState(false);

  const accept = React.useEffectEvent((text: string): boolean => {
    const code = readScannedCode(text);
    if (code) onCode(code);
    else setMessage(t("notACode"));
    return code !== null;
  });

  React.useEffect(() => {
    const video = videoRef.current;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: MediaStream | undefined;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("none");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        });
      } catch (error) {
        const name = (error as DOMException)?.name;
        if (!stopped) setCamera(name === "NotAllowedError" ? "blocked" : "none");
        return;
      }
      if (stopped || !video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const native = await createNativeDetector();
      const decode = native ? null : await loadDecoder().catch(() => null);
      if (stopped) return;
      setCamera("on");

      const canvas = document.createElement("canvas");
      const look = async () => {
        if (stopped) return;
        let text: string | null = null;
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
          try {
            if (native) {
              text = (await native.detect(video))[0]?.rawValue ?? null;
            } else if (decode) {
              const pixels = readPixels(video, video.videoWidth, video.videoHeight, 720, canvas);
              text = pixels && decode(pixels);
            }
          } catch {
            // One unreadable frame: the next one is tried.
          }
        }
        if (stopped || (text && accept(text))) return;
        timer = setTimeout(look, 160);
      };
      void look();
    };
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, []);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMessage(null);
    setIsReadingFile(true);
    const text = await readFile(file).catch(() => null);
    setIsReadingFile(false);
    const code = text && readScannedCode(text);
    if (code) onCode(code);
    else setMessage(text ? t("notACode") : t("notFound"));
  };

  const cameraOff = camera === "blocked" || camera === "none";

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-2xl bg-[#0b1220] text-white">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label={t("title")}
          className="absolute inset-0 size-full object-cover"
        />
        {camera === "on" && (
          <span
            aria-hidden="true"
            className="absolute inset-10 rounded-2xl border-3 border-white/90 shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]"
          />
        )}
        {camera === "starting" && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="size-7 animate-spin" />
          </span>
        )}
        {cameraOff && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <VideoOff className="size-8 text-white/70" />
            <p className="text-sm leading-relaxed font-semibold">
              {camera === "blocked" ? t("blocked") : t("noCamera")}
            </p>
          </div>
        )}
      </div>

      <p
        role="status"
        className={
          message
            ? "text-center text-sm font-semibold text-destructive"
            : "text-center text-sm leading-relaxed text-muted-foreground"
        }
      >
        {message ?? (cameraOff ? t("useImage") : t("hint"))}
      </p>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant={cameraOff ? "default" : "outline"}
          disabled={isReadingFile}
          onClick={() => fileRef.current?.click()}
          className="h-11 gap-2 rounded-xl font-semibold"
        >
          {isReadingFile ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ImageIcon className="size-4" />
          )}
          {t("fromImage")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-11 gap-2 rounded-xl font-semibold"
        >
          <Keyboard className="size-4" />
          {t("typeInstead")}
        </Button>
      </div>
    </div>
  );
}
