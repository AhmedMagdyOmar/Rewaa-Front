"use client";

import { cn } from "@/lib/utils";
import { getDrivePreviewUrl } from "@/lib/video-utils";
import {
  FullscreenButton,
  Gesture,
  LocalMediaStorage,
  MediaPlayer,
  type MediaPlayerInstance,
  MediaProvider,
  MuteButton,
  PlayButton,
  Poster,
  SeekButton,
  Time,
  TimeSlider,
  VolumeSlider,
  useMediaRemote,
  useMediaState,
} from "@vidstack/react";
import "@vidstack/react/player/styles/base.css";
import "@vidstack/react/player/styles/default/sliders.css";
import {
  AlertTriangle,
  Check,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCcw as SeekBackward,
  RotateCw as SeekForward,
  Settings,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState } from "react";

/**
 * Remembers where each video was left (and speed / volume) in localStorage. A video watched to
 * the end starts over next time instead of reopening on its end screen.
 */
class ResumeStorage extends LocalMediaStorage {
  #youtube = false;
  #heldTime: number | null = null;

  override onChange(...args: Parameters<LocalMediaStorage["onChange"]>) {
    this.#youtube = args[0].type === "video/youtube";
    this.#heldTime = null;
    super.onChange(...args);
  }

  /**
   * The player jumps to the saved position as soon as the video is ready. YouTube starts playing
   * when told to jump, and the player then stops that unrequested playback and swallows the
   * student's next tap on play (he has to tap twice, or the video never starts). For YouTube the
   * position is held back and applied once the student's own play has begun (takeHeldTime).
   */
  override async getTime() {
    const time = await super.getTime();
    if (!this.#youtube) return time;
    this.#heldTime = time !== null && time > 0 ? time : null;
    return null;
  }

  takeHeldTime() {
    const time = this.#heldTime;
    this.#heldTime = null;
    return time;
  }

  override async setTime(time: number, ended?: boolean) {
    return super.setTime(ended ? -1 : time, Boolean(ended));
  }
}

/**
 * Play was asked for but has not begun. A YouTube video reports "paused" until YouTube answers,
 * which can take a second or two on the first play: without this the play button stays and
 * nothing seems to happen.
 */
const PlayPendingContext = createContext(false);

/** Longest we show a pending play as loading if the video never answers. */
const PLAY_PENDING_MAX_MS = 15_000;

export interface CustomVideoPlayerProps {
  url?: string | null;
  title?: string;
  poster?: string;
  autoPlay?: boolean;
  className?: string;
  onEnded?: () => void;
  onTimeUpdate?: (time: number) => void;
  /** Remember position (resume where the student stopped), speed and volume per video. */
  rememberProgress?: boolean;
  /** Text drifting over the video (e.g. the student's phone): discourages screen recording. */
  watermark?: string;
  /** Main action of the end screen, e.g. go to the next lesson. */
  endAction?: { label: string; onClick: () => void };
}

export function CustomVideoPlayer({
  url,
  title,
  poster,
  autoPlay = false,
  className,
  onEnded,
  onTimeUpdate,
  rememberProgress = false,
  watermark,
  endAction,
}: CustomVideoPlayerProps) {
  const [storage] = useState(() => (rememberProgress ? new ResumeStorage() : null));
  // "Try again" after an error mounts a fresh player.
  const [attempt, setAttempt] = useState(0);
  const [playPending, setPlayPending] = useState(false);
  const playerRef = useRef<MediaPlayerInstance>(null);
  const drivePreview = getDrivePreviewUrl(url);

  useEffect(() => {
    if (!playPending) return;
    const id = window.setTimeout(() => setPlayPending(false), PLAY_PENDING_MAX_MS);
    return () => window.clearTimeout(id);
  }, [playPending]);
  const t = useTranslations("common.videoPlayer");

  if (!url) {
    return (
      <div
        className={cn(
          "theme-fixed w-full aspect-video rounded-xl bg-slate-900/60 border border-slate-700/50 flex flex-col items-center justify-center text-slate-400 gap-2 p-4 text-center",
          className,
        )}
      >
        <div className="w-12 h-12 rounded-full bg-slate-800/80 flex items-center justify-center">
          <Play className="w-5 h-5 text-slate-400 ms-0.5" />
        </div>
        <p className="text-sm font-medium">{t("noVideo")}</p>
      </div>
    );
  }

  if (drivePreview) {
    return (
      <div
        className={cn(
          "theme-fixed relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-lg border border-slate-800",
          className,
        )}
      >
        <iframe
          src={drivePreview}
          title={title || "video"}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
        {watermark && <Watermark text={watermark} />}
      </div>
    );
  }

  return (
    <div
      className={cn(
        // theme-fixed: the player keeps its dark look in both themes.
        "theme-fixed relative w-full aspect-video rounded-xl overflow-hidden bg-black/95 shadow-lg border border-slate-800 group/player select-none",
        className,
      )}
      dir="ltr"
      // No "Save video as…" from the browser menu.
      onContextMenu={(e) => e.preventDefault()}
    >
      <MediaPlayer
        key={attempt}
        ref={playerRef}
        src={url}
        title={title}
        autoPlay={autoPlay}
        playsInline
        storage={storage}
        fullscreenOrientation="landscape"
        onEnded={() => {
          setPlayPending(false);
          onEnded?.();
        }}
        onTimeUpdate={(detail) => onTimeUpdate?.(detail.currentTime)}
        // Only a play from pause starts something to wait for (the time slider also asks to play
        // when a drag ends, while the video is already playing).
        onMediaPlayRequest={() => setPlayPending(Boolean(playerRef.current?.state.paused))}
        onPlay={() => setPlayPending(false)}
        // YouTube: once the video is really playing, go to where the student stopped last time
        // (jumping while YouTube is still starting up leaves it stuck at the start).
        onPlaying={() => {
          const resumeAt = storage?.takeHeldTime();
          if (resumeAt && playerRef.current) playerRef.current.currentTime = resumeAt;
        }}
        onPause={() => setPlayPending(false)}
        onPlayFail={() => setPlayPending(false)}
        onError={() => setPlayPending(false)}
        className="w-full h-full object-contain relative flex items-center justify-center font-sans text-white ring-0 outline-none"
      >
        <PlayPendingContext.Provider value={playPending}>
          <MediaProvider className="w-full h-full"></MediaProvider>
          <StartCover poster={poster} title={title} />
          <LoadingIndicator />

          {/* Center Play/Pause Overlay Button (shows on pause / hover) */}
          <CenterPlayOverlay />
          {/* Click to Play/Pause (Desktop Only) */}
          <PlayerGestures />
          {/* Controls Bar Overlay */}
          <PlayerControls />
          {watermark && <Watermark text={watermark} />}
          <EndScreen action={endAction} />
          <ErrorOverlay
            onRetry={() => {
              setPlayPending(false);
              setAttempt((n) => n + 1);
            }}
          />
        </PlayPendingContext.Provider>
      </MediaPlayer>
    </div>
  );
}

function PlayerControls() {
  const isPaused = useMediaState("paused");
  const isFullscreen = useMediaState("fullscreen");
  const controlsVisible = useMediaState("controlsVisible");
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const t = useTranslations("common.videoPlayer");

  const visible = controlsVisible || isPaused || speedMenuOpen || volumeOpen;

  // The gradient itself never takes taps: on a phone-sized player it reaches the middle, where
  // it would swallow taps meant for the center play button. Only the slider and buttons do.
  const interactive = visible ? "pointer-events-auto" : "pointer-events-none";

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col justify-end bg-linear-to-t from-black/90 via-black/50 to-transparent p-3 pt-8 transition-opacity duration-300",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      <div className={cn("w-full mb-2", interactive)}>
        <TimeSlider.Root className="group/slider relative flex h-6 w-full cursor-pointer items-center touch-none outline-none">
          <TimeSlider.Track className="relative h-1.5 w-full rounded-full bg-white/20 transition-all group-hover/slider:h-2">
            <TimeSlider.TrackFill className="absolute h-full w-(--slider-fill) rounded-full bg-primary" />
            <TimeSlider.Progress className="absolute h-full w-(--slider-progress) rounded-full bg-white/30" />
          </TimeSlider.Track>
          {/* Always shown on touch screens: there is no hover to reveal it there. */}
          <TimeSlider.Thumb className="absolute top-1/2 left-(--slider-fill) -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-primary ring-2 ring-white/80 shadow transition-transform scale-0 group-hover/slider:scale-100 group-data-dragging/slider:scale-125 pointer-coarse:scale-100" />
          <TimeSlider.Preview className="pointer-events-none flex flex-col items-center opacity-0 transition-opacity duration-150 data-visible:opacity-100">
            {/* Hex colours: in dark mode bg-white becomes a dark card colour and the time vanished. */}
            <TimeSlider.Value className="mb-3 rounded-md bg-[#fff] px-2 py-0.5 text-xs font-bold tabular-nums text-[#0f172a] shadow-lg" />
          </TimeSlider.Preview>
        </TimeSlider.Root>
      </div>
      {/* Bottom Controls Row */}
      <div className={cn("flex items-center justify-between gap-2 text-white/90", interactive)}>
        {/* Left Controls: Play, Seek, Volume, Time */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Play / Pause */}
          <PlayButton
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
            aria-label={isPaused ? t("play") : t("pause")}
          >
            {isPaused ? (
              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
            ) : (
              <Pause className="w-4 h-4 fill-white text-white" />
            )}
          </PlayButton>

          {/* Seek Backward 10s */}
          <SeekButton
            seconds={-10}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
            title={t("seekBackward", { seconds: 10 })}
          >
            <SeekBackward className="w-4 h-4" />
          </SeekButton>

          {/* Seek Forward 10s */}
          <SeekButton
            seconds={10}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
            title={t("seekForward", { seconds: 10 })}
          >
            <SeekForward className="w-4 h-4" />
          </SeekButton>

          {/* Volume & Mute */}
          <VolumeControl onOpenChange={setVolumeOpen} />

          {/* Time Display */}
          <div className="flex items-center text-xs font-mono font-medium tracking-tight text-white/80 gap-1 ml-1">
            <Time type="current" className="text-white" />
            <span>/</span>
            <Time type="duration" />
          </div>
        </div>

        {/* Right Controls: Playback Rate, PIP, Fullscreen */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Speed Menu */}
          <PlaybackSpeedMenu onOpenChange={setSpeedMenuOpen} />
          {/* Picture in Picture */}
          <PipButton />

          {/* Fullscreen */}
          <FullscreenButton
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
            aria-label={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </FullscreenButton>
        </div>
      </div>
    </div>
  );
}

function CenterPlayOverlay() {
  const isPaused = useMediaState("paused");
  const controlsVisible = useMediaState("controlsVisible");
  const started = useMediaState("started");
  const ended = useMediaState("ended");
  const isTouch = useMediaState("pointer") === "coarse";
  const remote = useMediaRemote();
  const loading = usePlayerLoading();
  const failed = useMediaState("error") !== null;

  // Show center button when paused, or when controls are visible (hover/tap on video); the
  // loading spinner and the error message take its place.
  const isVisible = (isPaused || controlsVisible) && !ended && !loading && !failed;
  const seekClass = cn(
    "absolute top-1/2 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-opacity duration-200 active:scale-90",
    isVisible ? "opacity-100" : "pointer-events-none opacity-0",
  );

  return (
    <>
      {isTouch && started && (
        <>
          <SeekButton
            seconds={-10}
            className={cn(seekClass, "left-[calc(50%-6.5rem)]")}
            aria-label="-10s"
          >
            <SeekBackward className="size-5" />
          </SeekButton>
          <SeekButton
            seconds={10}
            className={cn(seekClass, "right-[calc(50%-6.5rem)]")}
            aria-label="+10s"
          >
            <SeekForward className="size-5" />
          </SeekButton>
        </>
      )}
      <CenterPlayButton
        isPaused={isPaused}
        isVisible={isVisible}
        onToggle={() => (isPaused ? remote.play() : remote.pause())}
      />
    </>
  );
}

function CenterPlayButton({
  isPaused,
  isVisible,
  onToggle,
}: {
  isPaused: boolean;
  isVisible: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("common.videoPlayer");
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={isPaused ? t("playVideo") : t("pause")}
      className={cn(
        "absolute left-1/2 top-1/2 z-20 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/90 text-white shadow-2xl backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:bg-primary active:scale-95",
        isVisible
          ? "opacity-100 scale-100 pointer-events-auto cursor-pointer"
          : "opacity-0 scale-90 pointer-events-none",
      )}
    >
      {isPaused ? (
        <Play className="ml-0.5 h-6 w-6 fill-current pointer-events-none" />
      ) : (
        <Pause className="h-6 w-6 fill-current pointer-events-none" />
      )}
    </button>
  );
}

/**
 * Volume. With a mouse: the mute button, and a slider that slides out on hover. A touch screen
 * has no hover, so a tap on the speaker opens a small panel above it with mute and a larger
 * slider. Where a page cannot set the volume (iPhone: only the device buttons can), only mute.
 */
function VolumeControl({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const isMuted = useMediaState("muted");
  const volume = useMediaState("volume");
  const pointer = useMediaState("pointer");
  const canSetVolume = useMediaState("canSetVolume");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const isTouch = pointer === "coarse";
  const t = useTranslations("common.videoPlayer");

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const silent = isMuted || volume === 0;
  const icon = silent ? (
    <VolumeX className="w-4 h-4 text-red-400" />
  ) : volume < 0.5 ? (
    <Volume1 className="w-4 h-4" />
  ) : (
    <Volume2 className="w-4 h-4" />
  );
  const muteLabel = isMuted ? t("unmute") : t("mute");
  const buttonClass =
    "flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition";

  if (!isTouch || !canSetVolume) {
    return (
      <div className="flex items-center group/volume">
        <MuteButton className={buttonClass} aria-label={muteLabel}>
          {icon}
        </MuteButton>
        {canSetVolume && (
          <div className="flex w-0 group-hover/volume:w-16 overflow-hidden transition-all duration-200 items-center">
            <VolumeSlider.Root className="relative flex h-6 w-14 cursor-pointer items-center touch-none outline-none">
              <VolumeSlider.Track className="relative h-1 w-full rounded-full bg-white/20">
                <VolumeSlider.TrackFill className="absolute h-full w-(--slider-fill) rounded-full bg-primary" />
              </VolumeSlider.Track>
              <VolumeSlider.Thumb className="absolute top-1/2 left-(--slider-fill) -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-white shadow" />
            </VolumeSlider.Root>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("volume")}
        className={cn(buttonClass, open && "bg-white/15")}
      >
        {icon}
      </button>

      {open && (
        <div className="absolute bottom-full left-0 mb-2 z-50 flex items-center gap-1.5 rounded-2xl bg-slate-900/95 backdrop-blur-md p-1.5 pe-3 shadow-2xl border border-slate-700/80">
          <MuteButton
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl hover:bg-white/10 active:scale-95 transition"
            aria-label={muteLabel}
          >
            {icon}
          </MuteButton>
          <VolumeSlider.Root className="relative flex h-9 w-36 cursor-pointer items-center touch-none outline-none">
            <VolumeSlider.Track className="relative h-1.5 w-full rounded-full bg-white/20">
              <VolumeSlider.TrackFill className="absolute h-full w-(--slider-fill) rounded-full bg-primary" />
            </VolumeSlider.Track>
            <VolumeSlider.Thumb className="absolute top-1/2 left-(--slider-fill) -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-white shadow" />
          </VolumeSlider.Root>
          <span className="w-7 shrink-0 text-end text-xs font-semibold tabular-nums text-white/80">
            {silent ? 0 : Math.round(volume * 100)}
          </span>
        </div>
      )}
    </div>
  );
}

function PlaybackSpeedMenu({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const playbackRate = useMediaState("playbackRate");
  const remote = useMediaRemote();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rates = [0.75, 1, 1.25, 1.5, 2];
  const t = useTranslations("common.videoPlayer");
  const dir = useLocale() === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t("playbackSpeed")}
        className="flex h-8 px-2 items-center gap-1 rounded-lg text-xs font-medium hover:bg-white/15 active:scale-95 transition"
      >
        <span>{playbackRate}x</span>
        <Settings className="w-3.5 h-3.5 opacity-70" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute bottom-full right-0 mb-2 z-50 min-w-32 rounded-xl bg-slate-900/95 backdrop-blur-md p-1 text-white shadow-2xl border border-slate-700/80"
          dir={dir}
        >
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            {t("playbackSpeed")}
          </div>
          {rates.map((rate) => (
            <button
              key={rate}
              type="button"
              role="menuitemradio"
              aria-checked={playbackRate === rate}
              onClick={() => {
                remote.changePlaybackRate(rate);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between px-2.5 py-1.5 text-xs rounded-lg hover:bg-white/10 transition-colors text-start"
            >
              <span>{rate === 1 ? t("normalSpeed") : `${rate}x`}</span>
              {playbackRate === rate && <Check className="w-3.5 h-3.5 text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PlayerGestures() {
  const pointer = useMediaState("pointer");
  const isTouch = pointer === "coarse";

  return (
    <>
      <Gesture
        className="absolute inset-0 z-10 block h-full w-full"
        event="pointerup"
        action={isTouch ? "toggle:controls" : "toggle:paused"}
      />
      {isTouch && (
        <>
          {/* Double-tap left/right edges to seek */}
          <Gesture
            className="absolute left-0 top-0 z-10 h-full w-1/5"
            event="dblpointerup"
            action="seek:-10"
          />
          <Gesture
            className="absolute right-0 top-0 z-10 h-full w-1/5"
            event="dblpointerup"
            action="seek:10"
          />
        </>
      )}
    </>
  );
}

function PipButton() {
  const remote = useMediaRemote();
  const canPip = useMediaState("canPictureInPicture");
  const isPip = useMediaState("pictureInPicture");
  const t = useTranslations("common.videoPlayer");

  if (!canPip) return null;

  return (
    <button
      type="button"
      onClick={(e) =>
        isPip
          ? remote.exitPictureInPicture(e.nativeEvent)
          : remote.enterPictureInPicture(e.nativeEvent)
      }
      title={t("pip")}
      aria-label={t("pip")}
      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
    >
      <PictureInPicture className="w-4 h-4" />
    </button>
  );
}

function StartCover({ poster, title }: { poster?: string; title?: string }) {
  const started = useMediaState("started");

  if (started) return null;

  return (
    <div className="absolute inset-0 z-[5] bg-black pointer-events-none">
      {poster && (
        <Poster
          src={poster}
          alt={title || "Video thumbnail"}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}

/** Low-contrast text that moves to a new spot every few seconds: a recorded or photographed
 *  lesson always carries the viewer's identity, which a fixed watermark could be cropped from. */
function Watermark({ text }: { text: string }) {
  const [spot, setSpot] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setSpot((i) => (i + 1) % WATERMARK_SPOTS.length), 8000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[25] select-none text-[11px] font-semibold tracking-wider text-white/25 transition-all duration-1000 sm:text-sm [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]"
      style={WATERMARK_SPOTS[spot]}
    >
      {text}
    </div>
  );
}

const WATERMARK_SPOTS: React.CSSProperties[] = [
  { top: "12%", left: "8%" },
  { top: "62%", left: "58%" },
  { top: "30%", left: "40%" },
  { top: "70%", left: "12%" },
  { top: "18%", left: "62%" },
  { top: "45%", left: "22%" },
];

/** Loading the video, starting playback, or playback stalled waiting for data (slow connection). */
function usePlayerLoading() {
  const canPlay = useMediaState("canPlay");
  const waiting = useMediaState("waiting");
  const paused = useMediaState("paused");
  const error = useMediaState("error");
  const playPending = useContext(PlayPendingContext);
  return !error && (!canPlay || playPending || (waiting && !paused));
}

function LoadingIndicator() {
  const t = useTranslations("videoPlayer");
  const loading = usePlayerLoading();

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-300",
        loading ? "opacity-100 delay-200" : "opacity-0",
      )}
    >
      <span className="size-12 animate-spin rounded-full border-4 border-white/25 border-t-white" />
      <span className="sr-only">{loading ? t("loading") : ""}</span>
    </div>
  );
}

/** How long a video may take to become playable before we say something is wrong. */
const LOAD_TIMEOUT_MS = 25_000;

/** The video could not be played (bad or private link, no connection): say so and offer a retry,
 *  instead of a silent black box. Also shown when it never becomes playable. */
function ErrorOverlay({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("videoPlayer");
  // The player itself is laid out left-to-right; the message follows the page language.
  const dir = useLocale() === "ar" ? "rtl" : "ltr";
  const error = useMediaState("error");
  const canPlay = useMediaState("canPlay");
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (canPlay) return;
    const id = window.setTimeout(() => setTimedOut(true), LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [canPlay]);

  if (!error && !(timedOut && !canPlay)) return null;

  return (
    <div
      dir={dir}
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 bg-black/85 p-4 text-center text-white"
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-white/10">
        <AlertTriangle className="size-5 text-amber-300" />
      </span>
      <p className="text-sm font-bold sm:text-base">{t("errorTitle")}</p>
      <p className="max-w-xs text-xs text-white/70 sm:text-sm">{t("errorHint")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 flex h-9 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold ring-1 ring-white/25 transition hover:bg-white/25 active:scale-95"
      >
        <RefreshCw className="size-4" />
        {t("retry")}
      </button>
    </div>
  );
}

/** Shown when the video ends: watch again, and the caller's next step (e.g. next lesson). */
function EndScreen({ action }: { action?: { label: string; onClick: () => void } }) {
  const t = useTranslations("videoPlayer");
  const ended = useMediaState("ended");
  const remote = useMediaRemote();

  if (!ended) return null;

  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/70 p-4 text-white backdrop-blur-[2px]">
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            remote.seek(0);
            remote.play();
          }}
          className="flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold ring-1 ring-white/25 transition hover:bg-white/25 active:scale-95"
        >
          <RotateCcw className="size-4" />
          {t("replay")}
        </button>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold shadow-lg transition hover:bg-primary/90 active:scale-95"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
