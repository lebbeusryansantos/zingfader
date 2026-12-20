"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { RotateCcw } from "lucide-react";
import { clamp } from "@/utils/format";

interface DjMixerPanelProps {
  sfxVolume: number;
  onSfxVolumeChange: (v: number) => void;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  musicVolume: number;
  onMusicVolumeChange: (v: number) => void;
  musicMuted: boolean;
  onToggleMusicMute: () => void;
  masterVolume: number;
  onMasterVolumeChange: (v: number) => void;
  masterMuted: boolean;
  onToggleMasterMute: () => void;
  crossfade: number;
  onCrossfadeChange: (v: number) => void;
  onResetMixer: () => void;
  isSfxActive: boolean;
  isMusicPlaying: boolean;
  isMusicDucked: boolean;
  compact?: boolean;
}

type ChannelTone = "amber" | "cyan" | "emerald";

const DB_TICKS = [0, 25, 50, 75, 100];
const VU_SEGMENTS = [6, 5, 4, 3, 2, 1, 0]; // top (peak) -> bottom

interface VerticalDjFaderProps {
  label: string;
  value: number; // 0..1
  muted: boolean;
  tone: ChannelTone;
  isSignalActive: boolean;
  effectiveSignalLevel: number; // 0..1
  onChange: (next: number) => void;
  onSnapDefault: () => void;
  compact?: boolean;
}

function VerticalDjFader({
  label,
  value,
  muted,
  tone,
  isSignalActive,
  effectiveSignalLevel,
  onChange,
  onSnapDefault,
  compact = false,
}: VerticalDjFaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastTapRef = useRef<number>(0);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const snapped = clamp(Math.round(ratio * 100) / 100, 0, 1);
      onChange(snapped);
    },
    [onChange]
  );

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const now = performance.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      onSnapDefault();
      return;
    }
    lastTapRef.current = now;

    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.preventDefault();
    updateFromClientY(e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      onChange(clamp(Math.round((value + 0.05) * 100) / 100, 0, 1));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(clamp(Math.round((value - 0.05) * 100) / 100, 0, 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(1);
    }
  };

  const pct = Math.round(clamp(value, 0, 1) * 100);
  const fillGradient =
    tone === "amber"
      ? "bg-gradient-to-t from-amber-600 via-amber-400 to-orange-300 shadow-[0_0_8px_rgba(245,158,11,0.55)]"
      : tone === "cyan"
        ? "bg-gradient-to-t from-sky-600 via-cyan-400 to-sky-200 shadow-[0_0_8px_rgba(34,211,238,0.55)]"
        : "bg-gradient-to-t from-emerald-500 via-emerald-300 to-white shadow-[0_0_8px_rgba(52,211,153,0.45)]";

  const notchAccent =
    tone === "amber"
      ? "bg-amber-400"
      : tone === "cyan"
        ? "bg-cyan-400"
        : "bg-emerald-400";

  const activeLitCount =
    !isSignalActive || muted || effectiveSignalLevel <= 0.01
      ? 0
      : Math.max(1, Math.round(effectiveSignalLevel * VU_SEGMENTS.length));

  return (
    <div className="flex items-center justify-center gap-1.5">
      {/* Custom Pointer-Driven Vertical DJ Fader */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} channel fader`}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={muted ? "Muted" : `${pct}%`}
        title={`Drag up/down to adjust ${label} · Double-tap to reset to 100%`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={onSnapDefault}
        onKeyDown={handleKeyDown}
        className={[
          "relative flex w-8 cursor-ns-resize touch-none select-none items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 [--cap-h:14px] [@media(min-height:900px)]:w-9 [@media(min-height:900px)]:[--cap-h:16px]",
          compact
            ? "h-[68px] xl:h-[76px] [@media(min-height:900px)]:h-[148px] [@media(min-height:1100px)]:h-[180px]"
            : "h-[78px] sm:h-[88px]",
        ].join(" ")}
      >
        {/* Subtle dB scale tick marks along both sides */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1.5 inset-x-0.5 flex flex-col justify-between"
        >
          {DB_TICKS.map((tick) => (
            <div
              key={tick}
              className="flex w-full items-center justify-between"
            >
              <span
                className={[
                  "h-[1px] rounded-full bg-zinc-400/50 dark:bg-white/20",
                  tick === 50 || tick === 100 || tick === 0 ? "w-2" : "w-1",
                ].join(" ")}
              />
              <span
                className={[
                  "h-[1px] rounded-full bg-zinc-400/50 dark:bg-white/20",
                  tick === 50 || tick === 100 || tick === 0 ? "w-2" : "w-1",
                ].join(" ")}
              />
            </div>
          ))}
        </div>

        {/* Recessed Vertical Fader Track Slot */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative h-[calc(100%-8px)] w-1.5 overflow-hidden rounded-full bg-zinc-300/90 dark:bg-black/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)] ring-1 ring-black/5 dark:ring-white/[0.07]"
        >
          <div
            style={{ height: `${pct}%` }}
            className={[
              "absolute inset-x-0 bottom-0 rounded-full transition-[opacity] duration-150",
              muted ? "bg-zinc-500/40 opacity-40" : fillGradient,
            ].join(" ")}
          />
        </div>

        {/* Tactile Rectangular Notched DJ Fader Cap */}
        <div
          aria-hidden="true"
          style={{
            bottom: `calc((100% - var(--cap-h, 14px)) * ${clamp(value, 0, 1)})`,
          }}
          className={[
            "pointer-events-none absolute left-1/2 flex h-3.5 w-7 [@media(min-height:900px)]:h-4 [@media(min-height:900px)]:w-8 -translate-x-1/2 items-center justify-center rounded-[3px] border transition-colors",
            muted
              ? "border-zinc-400/60 dark:border-white/15 bg-gradient-to-b from-zinc-300 to-zinc-400 dark:from-zinc-700 dark:to-zinc-800 opacity-75"
              : "border-zinc-400/80 dark:border-white/25 bg-gradient-to-b from-white via-zinc-100 to-zinc-300 dark:from-zinc-600 dark:via-zinc-700 dark:to-zinc-900 shadow-[0_2px_6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.45)]",
          ].join(" ")}
        >
          {/* Crisp Horizontal Center Notch Line */}
          <span
            className={[
              "h-[1.5px] w-4 [@media(min-height:900px)]:w-5 rounded-full",
              muted ? "bg-zinc-500" : notchAccent,
            ].join(" ")}
          />
        </div>
      </div>

      {/* 7-Segment Vertical LED VU Meter (pure CSS/state-driven, zero <audio> routing) */}
      <div
        aria-hidden="true"
        className={[
          "flex flex-col justify-between py-1",
          compact
            ? "h-[68px] xl:h-[76px] [@media(min-height:900px)]:h-[148px] [@media(min-height:1100px)]:h-[180px]"
            : "h-[78px] sm:h-[88px]",
        ].join(" ")}
      >
        {VU_SEGMENTS.map((segIdx) => {
          const isLit = segIdx < activeLitCount;
          const colorClass =
            segIdx >= 6
              ? "bg-rose-500 shadow-[0_0_5px_rgba(244,63,94,0.85)]"
              : segIdx >= 4
                ? "bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.8)]"
                : "bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.8)]";
          return (
            <span
              key={segIdx}
              style={
                isLit
                  ? { animationDelay: `${(6 - segIdx) * 75}ms` }
                  : undefined
              }
              className={[
                "h-[4.5px] w-1.5 [@media(min-height:900px)]:h-[10px] [@media(min-height:900px)]:w-2 [@media(min-height:1100px)]:h-[12px] rounded-[1.5px] transition-opacity duration-150",
                isLit
                  ? `${colorClass} animate-pulse`
                  : "bg-zinc-300/80 dark:bg-white/[0.08]",
              ].join(" ")}
            />
          );
        })}
      </div>
    </div>
  );
}

export function DjMixerPanel({
  sfxVolume,
  onSfxVolumeChange,
  sfxMuted,
  onToggleSfxMute,
  musicVolume,
  onMusicVolumeChange,
  musicMuted,
  onToggleMusicMute,
  masterVolume,
  onMasterVolumeChange,
  masterMuted,
  onToggleMasterMute,
  crossfade,
  onCrossfadeChange,
  onResetMixer,
  isSfxActive,
  isMusicPlaying,
  isMusicDucked,
  compact = false,
}: DjMixerPanelProps) {
  const [isIosDevice, setIsIosDevice] = useState(false);
  const xfadeTrackRef = useRef<HTMLDivElement | null>(null);
  const xfadeDraggingRef = useRef(false);
  const xfadeLastTapRef = useRef<number>(0);

  // Client-only iOS / iPadOS detection (avoids SSR hydration mismatch)
  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const ua = navigator.userAgent || "";
    const isIpadDesktopMode =
      navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    setIsIosDevice(/iPad|iPhone|iPod/.test(ua) || isIpadDesktopMode);
  }, []);

  const updateCrossfadeFromClientX = useCallback(
    (clientX: number) => {
      const el = xfadeTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      let next = ratio * 2 - 1; // -1..+1
      // Gentle magnetic center detent so hitting exact 50/50 feels crisp
      if (Math.abs(next) < 0.055) next = 0;
      onCrossfadeChange(Math.round(next * 100) / 100);
    },
    [onCrossfadeChange]
  );

  const handleXfadePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const now = performance.now();
    if (now - xfadeLastTapRef.current < 280) {
      xfadeLastTapRef.current = 0;
      onCrossfadeChange(0);
      return;
    }
    xfadeLastTapRef.current = now;

    xfadeDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    updateCrossfadeFromClientX(e.clientX);
  };

  const handleXfadePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!xfadeDraggingRef.current) return;
    e.preventDefault();
    updateCrossfadeFromClientX(e.clientX);
  };

  const handleXfadePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!xfadeDraggingRef.current) return;
    xfadeDraggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handleXfadeKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onCrossfadeChange(clamp(Math.round((crossfade - 0.1) * 100) / 100, -1, 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onCrossfadeChange(clamp(Math.round((crossfade + 0.1) * 100) / 100, -1, 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onCrossfadeChange(-1);
    } else if (e.key === "End") {
      e.preventDefault();
      onCrossfadeChange(1);
    } else if (e.key === "0" || e.key === "Enter") {
      e.preventDefault();
      onCrossfadeChange(0);
    }
  };

  // Compute live crossfade-weighted signal levels for the 3 VU meters
  const sfxCrossGain = crossfade > 0 ? clamp(1 - crossfade, 0, 1) : 1;
  const musicCrossGain = crossfade < 0 ? clamp(1 + crossfade, 0, 1) : 1;
  const effectiveSfxLevel =
    sfxMuted || masterMuted ? 0 : sfxVolume * sfxCrossGain * masterVolume;
  const effectiveMusicLevel =
    musicMuted || masterMuted
      ? 0
      : musicVolume * musicCrossGain * masterVolume * (isMusicDucked ? 0.35 : 1);
  const effectiveMasterLevel = masterMuted
    ? 0
    : Math.max(
        isSfxActive ? effectiveSfxLevel : 0,
        isMusicPlaying ? effectiveMusicLevel : 0
      );

  const isDirty =
    Math.abs(masterVolume - 1) > 0.005 ||
    Math.abs(sfxVolume - 1) > 0.005 ||
    Math.abs(musicVolume - 1) > 0.005 ||
    Math.abs(crossfade) > 0.005 ||
    masterMuted ||
    sfxMuted ||
    musicMuted;

  const anySignal = isSfxActive || isMusicPlaying;
  const xfadePct = clamp(((crossfade + 1) / 2) * 100, 0, 100);
  const xfadeReadout =
    Math.abs(crossfade) < 0.02
      ? "50 / 50"
      : crossfade < 0
        ? `SFX ${Math.round(Math.abs(crossfade) * 100)}%`
        : `MUS ${Math.round(crossfade * 100)}%`;

  const channels: Array<{
    key: string;
    label: string;
    value: number;
    muted: boolean;
    tone: ChannelTone;
    isSignalActive: boolean;
    effectiveLevel: number;
    onChange: (v: number) => void;
    onToggleMute: () => void;
  }> = [
    {
      key: "sfx",
      label: "SFX",
      value: sfxVolume,
      muted: sfxMuted,
      tone: "amber",
      isSignalActive: isSfxActive,
      effectiveLevel: effectiveSfxLevel,
      onChange: onSfxVolumeChange,
      onToggleMute: onToggleSfxMute,
    },
    {
      key: "music",
      label: "MUSIC",
      value: musicVolume,
      muted: musicMuted,
      tone: "cyan",
      isSignalActive: isMusicPlaying,
      effectiveLevel: effectiveMusicLevel,
      onChange: onMusicVolumeChange,
      onToggleMute: onToggleMusicMute,
    },
    {
      key: "master",
      label: "MASTER",
      value: masterVolume,
      muted: masterMuted,
      tone: "emerald",
      isSignalActive: anySignal,
      effectiveLevel: effectiveMasterLevel,
      onChange: onMasterVolumeChange,
      onToggleMute: onToggleMasterMute,
    },
  ];

  return (
    <div
      aria-label="Live DJ Mixer"
      className="mt-auto shrink-0 border-t border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/90 dark:bg-[#0b0d14]/95 p-2.5 [@media(min-height:900px)]:p-4"
    >
      {/* Mixer Header Row */}
      <div className="mb-2 flex items-center justify-between gap-2 [@media(min-height:900px)]:mb-3">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={[
              "h-1.5 w-1.5 rounded-full transition-colors",
              masterMuted
                ? "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]"
                : anySignal
                  ? "bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)] animate-pulse"
                  : "bg-zinc-400 dark:bg-zinc-600",
            ].join(" ")}
          />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 dark:text-zinc-300">
            DJ Mixer
          </span>
        </div>

        <button
          type="button"
          onClick={onResetMixer}
          disabled={!isDirty}
          title="Reset all faders to 100%, unmute all channels, and center crossfader"
          className={[
            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider transition-all active:scale-95",
            isDirty
              ? "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-500/25"
              : "border-zinc-200/80 dark:border-white/[0.07] bg-transparent text-zinc-400 dark:text-zinc-600 cursor-default",
          ].join(" ")}
        >
          <RotateCcw className="h-2.5 w-2.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* 3 Side-by-Side Vertical Channel Strips: SFX | MUSIC | MASTER */}
      <div className="grid grid-cols-3 gap-1.5 [@media(min-height:900px)]:gap-2">
        {channels.map((ch) => {
          const pct = Math.round(clamp(ch.value, 0, 1) * 100);
          return (
            <div
              key={ch.key}
              className="flex flex-col items-center rounded-xl border border-zinc-200/85 dark:border-white/[0.07] bg-white/80 dark:bg-[#080a0f] px-1.5 py-1.5 [@media(min-height:900px)]:px-2 [@media(min-height:900px)]:py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              {/* Channel Label & Readout */}
              <div className="mb-1 flex w-full flex-col items-center leading-none [@media(min-height:900px)]:mb-2">
                <span className="font-mono text-[9.5px] font-bold tracking-wider text-zinc-700 dark:text-zinc-200">
                  {ch.label}
                </span>
                <span
                  className={[
                    "mt-0.5 font-mono text-[9.5px] font-semibold tabular-nums",
                    ch.muted
                      ? "text-red-600 dark:text-red-400"
                      : ch.tone === "amber"
                        ? "text-amber-700 dark:text-amber-300"
                        : ch.tone === "cyan"
                          ? "text-sky-700 dark:text-cyan-300"
                          : "text-zinc-500 dark:text-zinc-300",
                  ].join(" ")}
                >
                  {ch.muted ? "MUTE" : `${pct}%`}
                </span>
              </div>

              {/* Vertical Fader + 7-Segment LED VU */}
              <VerticalDjFader
                label={ch.label}
                value={ch.value}
                muted={ch.muted}
                tone={ch.tone}
                isSignalActive={ch.isSignalActive}
                effectiveSignalLevel={ch.effectiveLevel}
                onChange={ch.onChange}
                onSnapDefault={() => ch.onChange(1)}
                compact={compact}
              />

              {/* Hardware Mute Button [M] */}
              <button
                type="button"
                onClick={ch.onToggleMute}
                aria-pressed={ch.muted}
                aria-label={`${ch.muted ? "Unmute" : "Mute"} ${ch.label}`}
                title={`${ch.muted ? "Unmute" : "Mute"} ${ch.label}`}
                className={[
                  "mt-1.5 [@media(min-height:900px)]:mt-2.5 inline-flex h-5.5 [@media(min-height:900px)]:h-8 w-full items-center justify-center rounded-md border font-mono text-[9.5px] [@media(min-height:900px)]:text-[11px] font-bold transition-all active:scale-95",
                  ch.muted
                    ? "border-red-500/65 bg-red-500/20 text-red-700 dark:text-red-300 shadow-[0_0_8px_rgba(239,68,68,0.28)]"
                    : "border-zinc-200/90 dark:border-white/[0.08] bg-zinc-100/85 dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200",
                ].join(" ")}
              >
                M
              </button>
            </div>
          );
        })}
      </div>

      {/* Horizontal DJ Crossfader: SFX ◄───[═]───► MUSIC */}
      <div className="mt-2 [@media(min-height:900px)]:mt-3 rounded-xl border border-zinc-200/85 dark:border-white/[0.07] bg-white/80 dark:bg-[#080a0f] px-2.5 py-1.5 [@media(min-height:900px)]:px-3 [@media(min-height:900px)]:py-3">
        <div className="mb-1 [@media(min-height:900px)]:mb-2 flex items-center justify-between font-mono text-[9px] [@media(min-height:900px)]:text-[10px] font-bold uppercase tracking-wider">
          <span
            className={
              crossfade < -0.05
                ? "text-amber-600 dark:text-amber-300"
                : "text-zinc-500 dark:text-zinc-400"
            }
          >
            SFX
          </span>
          <button
            type="button"
            onClick={() => onCrossfadeChange(0)}
            title="Click to snap crossfader to center (50/50)"
            className="rounded px-1 text-[9px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            {xfadeReadout}
          </button>
          <span
            className={
              crossfade > 0.05
                ? "text-sky-600 dark:text-cyan-300"
                : "text-zinc-500 dark:text-zinc-400"
            }
          >
            MUSIC
          </span>
        </div>

        {/* Custom Pointer-Driven Horizontal Crossfader Track */}
        <div
          ref={xfadeTrackRef}
          role="slider"
          tabIndex={0}
          aria-label="DJ Crossfader between SFX and Music"
          aria-orientation="horizontal"
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(crossfade * 100)}
          aria-valuetext={xfadeReadout}
          title="Drag left for SFX, right for Music · Double-tap or click center to snap to 50/50"
          onPointerDown={handleXfadePointerDown}
          onPointerMove={handleXfadePointerMove}
          onPointerUp={handleXfadePointerUp}
          onPointerCancel={handleXfadePointerUp}
          onDoubleClick={() => onCrossfadeChange(0)}
          onKeyDown={handleXfadeKeyDown}
          className="relative flex h-6 [@media(min-height:900px)]:h-8 w-full cursor-ew-resize touch-none select-none items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          {/* Center detent tick mark */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 bottom-0 w-[1.5px] -translate-x-1/2 bg-zinc-400/70 dark:bg-white/25"
          />

          {/* Recessed Horizontal Crossfader Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-zinc-300/90 dark:bg-black/90 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] ring-1 ring-black/5 dark:ring-white/[0.07]"
          >
            {/* Active directional glow from center to cap */}
            {crossfade < 0 && (
              <div
                style={{
                  left: `${xfadePct}%`,
                  width: `${50 - xfadePct}%`,
                }}
                className="absolute inset-y-0 bg-gradient-to-l from-amber-500/70 to-amber-400"
              />
            )}
            {crossfade > 0 && (
              <div
                style={{
                  left: "50%",
                  width: `${xfadePct - 50}%`,
                }}
                className="absolute inset-y-0 bg-gradient-to-r from-sky-500/70 to-cyan-300"
              />
            )}
          </div>

          {/* Tactile Rectangular Vertical Notched Crossfader Cap */}
          <div
            aria-hidden="true"
            style={{ left: `calc(${xfadePct}% * 0.9 + 5%)` }}
            className="pointer-events-none absolute top-1/2 flex h-5.5 w-3.5 [@media(min-height:900px)]:h-7 [@media(min-height:900px)]:w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[3px] border border-zinc-400/80 dark:border-white/25 bg-gradient-to-b from-white via-zinc-100 to-zinc-300 dark:from-zinc-600 dark:via-zinc-700 dark:to-zinc-900 shadow-[0_2px_6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.45)]"
          >
            <span className="h-3.5 [@media(min-height:900px)]:h-4.5 w-[1.5px] rounded-full bg-zinc-700 dark:bg-white" />
          </div>
        </div>
      </div>

      {/* Conditional Client-Only iPadOS / iOS Hardware Volume Note */}
      {isIosDevice && (
        <p className="mt-1.5 text-center text-[9.5px] leading-tight text-zinc-500 dark:text-zinc-400">
          iPadOS: use device buttons for music vol · Mute &amp; SFX live
        </p>
      )}
    </div>
  );
}
