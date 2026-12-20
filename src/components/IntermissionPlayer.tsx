"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  AlertCircle,
  ExternalLink,
  ListEnd,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  X,
} from "lucide-react";
import type { IntermissionTrack, SpotifyPlaylistLink } from "@/types/audio";
import { clamp, formatRemaining, formatTime } from "@/utils/format";

interface IntermissionPlayerProps {
  tracks: IntermissionTrack[];
  currentTrack: IntermissionTrack | null;
  currentTrackIndex: number;
  onSelectTrack: (index: number, autoStart?: boolean) => void;
  onPreviousTrack: () => void;
  onNextTrack: () => void;
  isPlaying: boolean;
  isDucked: boolean;
  isFadingOut: boolean;
  currentTime: number;
  duration: number;
  playerError: string | null;
  onTogglePlay: () => void;
  onSeek: (seconds: number, autoStart?: boolean) => void;
  onSkipBy: (deltaSeconds: number) => void;
  shuffle: boolean;
  onToggleShuffle: () => void;
  loopTrack: boolean;
  onToggleLoopTrack: () => void;
  loopPlaylist: boolean;
  onToggleLoopPlaylist: () => void;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  onAddLocalFiles: (files: FileList | File[]) => void;
  onRemoveLocalTrack: (trackId: string) => void;
  spotifyPlaylists?: SpotifyPlaylistLink[];
  onCloseSheet?: () => void;
  pinnedLayout?: boolean;
  mixerSlot?: ReactNode;
}

const SPECTRUM_BANDS = [
  { maxH: 6, anim: "animate-vu-c", delay: "0ms" },
  { maxH: 9, anim: "animate-vu-a", delay: "90ms" },
  { maxH: 11, anim: "animate-vu-b", delay: "40ms" },
  { maxH: 13, anim: "animate-vu-d", delay: "140ms" },
  { maxH: 14, anim: "animate-vu-a", delay: "20ms" },
  { maxH: 14, anim: "animate-vu-b", delay: "110ms" },
  { maxH: 13, anim: "animate-vu-c", delay: "60ms" },
  { maxH: 12, anim: "animate-vu-a", delay: "170ms" },
  { maxH: 10, anim: "animate-vu-d", delay: "30ms" },
  { maxH: 8, anim: "animate-vu-b", delay: "120ms" },
  { maxH: 6, anim: "animate-vu-c", delay: "80ms" },
];

export function IntermissionPlayer({
  tracks,
  currentTrack,
  currentTrackIndex,
  onSelectTrack,
  onPreviousTrack,
  onNextTrack,
  isPlaying,
  isDucked,
  isFadingOut,
  currentTime,
  duration,
  playerError,
  onTogglePlay,
  onSeek,
  onSkipBy,
  shuffle,
  onToggleShuffle,
  loopTrack,
  onToggleLoopTrack,
  loopPlaylist,
  onToggleLoopPlaylist,
  autoNext,
  onToggleAutoNext,
  onAddLocalFiles,
  onRemoveLocalTrack,
  spotifyPlaylists = [],
  onCloseSheet,
  pinnedLayout = false,
  mixerSlot,
}: IntermissionPlayerProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveDuration =
    duration > 0 ? duration : currentTrack?.durationHintSec ?? 0;
  const progressPct =
    effectiveDuration > 0
      ? clamp((currentTime / effectiveDuration) * 100, 0, 100)
      : 0;

  // Determine active cue index (latest cue <= currentTime)
  let activeCueIndex = -1;
  if (currentTrack && currentTrack.cues.length > 0) {
    for (let i = 0; i < currentTrack.cues.length; i++) {
      if (currentTime >= currentTrack.cues[i].time - 0.25) {
        activeCueIndex = i;
      }
    }
  }

  // Drag-and-drop local audio files
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddLocalFiles(e.dataTransfer.files);
    }
  };

  const isDuckedActive = isDucked && isPlaying;
  const hasBadges =
    Boolean(currentTrack?.isLocalTemporary) || isDuckedActive || isFadingOut;

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label="Audio queue player"
      className={[
        "pad-cap console-scroll relative flex flex-col rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#10131b]/95",
        pinnedLayout
          ? "h-full min-h-0 overflow-y-auto overscroll-y-contain"
          : "overflow-hidden",
      ].join(" ")}
    >
      {/* Hidden local audio-only file picker (supports selecting multiple files) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddLocalFiles(e.target.files);
            e.target.value = "";
          }
        }}
        className="hidden"
      />

      {/* Drag & Drop Overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-sky-500 bg-sky-500/15 backdrop-blur-md">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-lg">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-3 text-[15px] font-semibold text-zinc-900 dark:text-white">
            Drop audio files (.mp3, .wav, .m4a, .ogg)
          </p>
          <p className="mt-0.5 text-[12px] text-zinc-600 dark:text-zinc-300">
            Added to your queue in temporary browser memory
          </p>
        </div>
      )}

      {/* Card Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200/75 dark:border-white/[0.07] px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 ring-1 ring-sky-500/20">
            <ListMusic className="h-3.5 w-3.5" />
          </span>
          <h2 className="truncate text-[13px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Audio Queue
          </h2>
          <span className="hidden rounded-md bg-zinc-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 lg:inline">
            DECK A
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Queue one or more local audio files (.mp3, .wav, .m4a, .ogg)"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.11] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline lg:inline">Add Local</span>
          </button>

          {onCloseSheet && (
            <button
              type="button"
              onClick={onCloseSheet}
              aria-label="Close Audio Queue sheet"
              title="Close (Esc)"
              className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.12] active:scale-95"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Horizontal Live DJ Deck Header (reclaims ~120px vertical space on laptops) */}
      <div className="relative flex shrink-0 flex-col overflow-hidden bg-gradient-to-r from-[#0f1320] via-[#0c0f19] to-[#080a11] px-3 py-2.5">
        {/* Subtle ambient deck halo reactive to playing / ducked state */}
        <div
          aria-hidden="true"
          className={[
            "pointer-events-none absolute -left-8 top-1/2 h-28 w-44 -translate-y-1/2 rounded-full blur-2xl transition-all duration-500",
            isDuckedActive
              ? "bg-cyan-500/25 opacity-100"
              : isPlaying
                ? "bg-sky-500/22 opacity-100"
                : "bg-indigo-500/10 opacity-60",
          ].join(" ")}
        />

        {/* Slim Inline Status Badge Row (only takes height when badges are visible, never overlaps disc) */}
        {hasBadges && (
          <div className="relative z-10 mb-2 flex w-full flex-wrap items-center gap-1.5">
            {currentTrack?.isLocalTemporary && (
              <span className="rounded-full bg-amber-500/90 px-2 py-0.5 text-[9.5px] font-semibold text-zinc-950 shadow-xs">
                Local · Resets on refresh
              </span>
            )}
            {isDuckedActive && (
              <span className="rounded-full border border-cyan-300/40 bg-cyan-500/25 px-2 py-0.5 text-[9.5px] font-semibold text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.28)]">
                Auto-Ducked 25%
              </span>
            )}
            {isFadingOut && (
              <span className="rounded-full bg-violet-500/90 px-2 py-0.5 text-[9.5px] font-semibold text-white shadow-xs">
                Fading Out…
              </span>
            )}
          </div>
        )}

        {playerError ? (
          <div className="relative z-10 flex items-center gap-2.5 text-left">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/25">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-white">
                Soundtrack file not added yet
              </p>
              <p className="truncate font-mono text-[10px] text-zinc-400">
                {playerError}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-white/12 px-2 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95"
              >
                <Upload className="h-3 w-3" />
                Queue Local Audio
              </button>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex items-center gap-3 text-left">
            {/* Left: Compact Spinning Vinyl / Jog-Wheel Platter (w-12 h-12, pure CSS spin) */}
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              {/* Outer Ambient Ring Halo */}
              <div
                aria-hidden="true"
                className={[
                  "absolute -inset-1 rounded-full transition-all duration-500",
                  isDuckedActive
                    ? "border-2 border-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.5)] animate-pulse"
                    : isPlaying
                      ? "border border-sky-400/55 shadow-[0_0_16px_rgba(56,189,248,0.35)]"
                      : "border border-white/12",
                ].join(" ")}
              />

              {/* Rotating Platter with Concentric Vinyl Grooves & Rim Cue Marker */}
              <div
                style={{
                  animationPlayState: isPlaying ? "running" : "paused",
                }}
                className="animate-jog-spin relative flex h-full w-full items-center justify-center rounded-full bg-[conic-gradient(from_0deg,rgba(255,255,255,0.12)_0deg,rgba(15,23,42,0.9)_65deg,rgba(255,255,255,0.08)_160deg,rgba(15,23,42,0.95)_240deg,rgba(255,255,255,0.12)_360deg)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_6px_14px_rgba(0,0,0,0.65)] ring-1 ring-white/15"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[4px] rounded-full border border-white/[0.09]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[9px] rounded-full border border-white/[0.06]"
                />
                <span
                  aria-hidden="true"
                  className={[
                    "pointer-events-none absolute top-[2.5px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full transition-colors",
                    isDuckedActive
                      ? "bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.95)]"
                      : isPlaying
                        ? "bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.95)]"
                        : "bg-white/35",
                  ].join(" ")}
                />
              </div>

              {/* Stationary Frosted Center Spindle Hub */}
              <div
                className={[
                  "pointer-events-none absolute flex h-6 w-6 items-center justify-center rounded-full border border-white/20 backdrop-blur-md transition-all duration-300",
                  isDuckedActive
                    ? "bg-cyan-500/25 text-cyan-200"
                    : isPlaying
                      ? "bg-gradient-to-br from-sky-500/35 via-indigo-500/30 to-rose-500/25 text-sky-200"
                      : "bg-zinc-900/85 text-zinc-300",
                ].join(" ")}
              >
                <Music className="h-3 w-3" />
              </div>
            </div>

            {/* Right: Track Title, Subtitle & Compact Inline LED Visualizer Bars */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold leading-tight tracking-tight text-white">
                {currentTrack?.title ?? "No Track Selected"}
              </p>
              {currentTrack?.artist && (
                <p className="mt-0.5 truncate text-[11px] leading-tight text-zinc-400">
                  {currentTrack.artist}
                </p>
              )}

              {/* Compact Inline Animated LED Visualizer Bars */}
              <div
                className={[
                  "mt-1.5 flex h-3.5 items-end gap-[2.5px] transition-opacity duration-300",
                  isPlaying ? "opacity-100" : "opacity-35",
                ].join(" ")}
                aria-hidden="true"
              >
                {SPECTRUM_BANDS.map((band, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: isPlaying
                        ? `${isDuckedActive ? Math.max(4, Math.round(band.maxH * 0.48)) : band.maxH}px`
                        : "3px",
                      animationDelay: band.delay,
                      animationPlayState: isPlaying ? "running" : "paused",
                    }}
                    className={[
                      "w-[2.5px] origin-bottom rounded-full transition-[height,background-color] duration-300",
                      isDuckedActive
                        ? "bg-gradient-to-t from-cyan-500 via-cyan-300 to-sky-200 shadow-[0_0_6px_rgba(34,211,238,0.5)]"
                        : isPlaying
                          ? "bg-gradient-to-t from-sky-500 via-cyan-400 to-emerald-300 shadow-[0_0_6px_rgba(56,189,248,0.45)]"
                          : "bg-zinc-600",
                      isPlaying ? band.anim : "",
                    ].join(" ")}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Controls & Queue Body (expands cleanly on tall iPad portrait; never crushes controls on laptops) */}
      <div
        className={[
          "flex flex-col gap-2.5 p-2.5 sm:p-3",
          pinnedLayout ? "flex-1" : "shrink-0",
        ].join(" ")}
      >
        {/* Interactive DJ Scrub Fader + LED Timecode Readouts */}
        <div className="shrink-0">
          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={Math.max(effectiveDuration, 1)}
              step={effectiveDuration > 600 ? 1 : 0.1}
              value={clamp(currentTime, 0, Math.max(effectiveDuration, 1))}
              onChange={(e) => onSeek(Number.parseFloat(e.target.value), false)}
              aria-label="Seek current audio track"
              style={
                {
                  "--slider-pct": `${progressPct}%`,
                  "--slider-color": isDuckedActive ? "#22d3ee" : "#0ea5e9",
                } as CSSProperties
              }
              className="ios-slider relative z-10 w-full"
            />
            {effectiveDuration > 0 &&
              currentTrack &&
              currentTrack.cues.length > 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2"
                >
                  {currentTrack.cues.map((cue) => {
                    const pct = clamp(
                      (cue.time / effectiveDuration) * 100,
                      0,
                      100
                    );
                    return (
                      <span
                        key={`${cue.label}-${cue.time}`}
                        style={{ left: `${pct}%` }}
                        className="absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
                      />
                    );
                  })}
                </div>
              )}
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums">
            <span className="rounded bg-zinc-100/90 dark:bg-white/[0.05] px-1.5 py-0.5 font-semibold text-zinc-700 dark:text-sky-200">
              {formatTime(currentTime)}
            </span>
            <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {formatTime(effectiveDuration)} · {Math.round(progressPct)}%
            </span>
            <span className="rounded bg-zinc-100/90 dark:bg-white/[0.05] px-1.5 py-0.5 font-semibold text-zinc-600 dark:text-zinc-300">
              {formatRemaining(currentTime, effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Clickable Named Timestamp Cue Chips (rendered whenever a track has cues) */}
        {currentTrack && currentTrack.cues.length > 0 && (
          <div className="flex shrink-0 flex-wrap gap-1">
            {currentTrack.cues.map((cue, idx) => {
              const isCurrentCue = idx === activeCueIndex && isPlaying;
              return (
                <button
                  key={`${cue.label}-${cue.time}`}
                  type="button"
                  onClick={() => onSeek(cue.time, true)}
                  className={[
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-all active:scale-95",
                    isCurrentCue
                      ? "border-sky-500/60 bg-sky-500/15 text-sky-600 dark:text-sky-300"
                      : "border-zinc-200/90 dark:border-white/10 bg-zinc-100/80 dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/80 dark:hover:bg-white/[0.1]",
                  ].join(" ")}
                >
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {formatTime(cue.time)}
                  </span>
                  <span>{cue.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Spotify/DJ-Style Transport Row */}
        <div className="flex shrink-0 items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onSkipBy(-10)}
            aria-label="Rewind 10 seconds"
            title="Rewind 10 seconds"
            className="inline-flex h-8.5 items-center gap-0.5 rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.05] px-2 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-95"
          >
            <RotateCcw className="h-3 w-3" />
            <span>10s</span>
          </button>

          <button
            type="button"
            onClick={onPreviousTrack}
            aria-label="Previous track"
            title="Previous track — restarts at 0:00 if past 3s (Shift+←)"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.05] text-zinc-800 dark:text-zinc-100 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-95"
          >
            <SkipBack className="h-3.5 w-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            title="Play / Pause (Space)"
            className={[
              "inline-flex h-10 w-10 items-center justify-center rounded-2xl transition-all hover:scale-[1.03] active:scale-95",
              isPlaying
                ? "bg-sky-500 text-white shadow-[0_4px_16px_rgba(14,165,233,0.45)] ring-1 ring-sky-300/40"
                : "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-sm",
            ].join(" ")}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            aria-label="Next track"
            title="Next track in queue (Shift+→)"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.05] text-zinc-800 dark:text-zinc-100 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-95"
          >
            <SkipForward className="h-3.5 w-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => onSkipBy(10)}
            aria-label="Forward 10 seconds"
            title="Forward 10 seconds"
            className="inline-flex h-8.5 items-center gap-0.5 rounded-xl border border-zinc-200/90 dark:border-white/10 bg-zinc-100/85 dark:bg-white/[0.05] px-2 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-95"
          >
            <span>10s</span>
            <RotateCw className="h-3 w-3" />
          </button>
        </div>

        {/* Playback Mode Toggles (Shuffle, Loop Track, Loop Queue, Auto-Next) */}
        <div className="grid shrink-0 grid-cols-4 gap-1">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-pressed={shuffle}
            title="Shuffle queue order"
            className={[
              "inline-flex h-7 items-center justify-center gap-1 rounded-lg border px-1.5 text-[10.5px] font-medium transition-all active:scale-95",
              shuffle
                ? "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-zinc-200/85 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200",
            ].join(" ")}
          >
            <Shuffle className="h-3 w-3 shrink-0" />
            <span className="truncate">Shuffle</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoopTrack}
            aria-pressed={loopTrack}
            title="Loop current track"
            className={[
              "inline-flex h-7 items-center justify-center gap-1 rounded-lg border px-1.5 text-[10.5px] font-medium transition-all active:scale-95",
              loopTrack
                ? "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-zinc-200/85 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200",
            ].join(" ")}
          >
            <Repeat1 className="h-3 w-3 shrink-0" />
            <span className="truncate">Loop</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoopPlaylist}
            aria-pressed={loopPlaylist}
            title="Loop entire queue"
            className={[
              "inline-flex h-7 items-center justify-center gap-1 rounded-lg border px-1.5 text-[10.5px] font-medium transition-all active:scale-95",
              loopPlaylist
                ? "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-zinc-200/85 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200",
            ].join(" ")}
          >
            <Repeat className="h-3 w-3 shrink-0" />
            <span className="truncate">Queue</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoNext}
            aria-pressed={autoNext}
            title="Automatically play next track in queue"
            className={[
              "inline-flex h-7 items-center justify-center gap-1 rounded-lg border px-1.5 text-[10.5px] font-medium transition-all active:scale-95",
              autoNext
                ? "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-zinc-200/85 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200",
            ].join(" ")}
          >
            <ListEnd className="h-3 w-3 shrink-0" />
            <span className="truncate">Auto</span>
          </button>
        </div>

        {/* Scrollable Queue / Up Next Track List (expands on tall iPad screens; guaranteed min-h on laptops) */}
        <div
          className={[
            "flex flex-col border-t border-zinc-200/75 dark:border-white/[0.07] pt-2",
            pinnedLayout ? "min-h-[96px] flex-1" : "shrink-0",
          ].join(" ")}
        >
          <div className="mb-1.5 flex shrink-0 items-center justify-between text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
            <span>Up Next ({tracks.length})</span>
            <span className="hidden text-[10px] lg:inline">
              Drop .mp3 / .wav here
            </span>
          </div>

          <div
            className={[
              "console-scroll space-y-1 overflow-y-auto overscroll-contain pr-0.5",
              pinnedLayout ? "min-h-[96px] flex-1" : "min-h-[84px] max-h-36",
            ].join(" ")}
          >
            {tracks.map((track, idx) => {
              const isSelected = idx === currentTrackIndex;
              return (
                <div
                  key={track.id}
                  className={[
                    "group flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition-colors",
                    isSelected
                      ? "bg-sky-500/12 text-sky-900 dark:text-sky-100 ring-1 ring-sky-500/35"
                      : "hover:bg-zinc-100/85 dark:hover:bg-white/[0.05] text-zinc-800 dark:text-zinc-200",
                  ].join(" ")}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(idx, true)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className={[
                        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
                        isSelected
                          ? "bg-sky-500 text-white shadow-[0_0_8px_rgba(14,165,233,0.45)]"
                          : "bg-zinc-200/75 dark:bg-white/[0.07] text-zinc-500 dark:text-zinc-400",
                      ].join(" ")}
                    >
                      <Music className="h-3 w-3" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="truncate text-[12px] font-semibold leading-tight">
                          {track.title}
                        </span>
                        {track.isLocalTemporary && (
                          <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.2 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                            Local
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                        {track.isLocalTemporary
                          ? "Temporary browser audio"
                          : track.artist || "Default soundtrack"}
                      </div>
                    </div>
                  </button>

                  {track.isLocalTemporary && (
                    <button
                      type="button"
                      onClick={() => onRemoveLocalTrack(track.id)}
                      aria-label={`Remove local audio ${track.title}`}
                      title="Remove from queue"
                      className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Spotify Quick Launch (rendered only when playlists are configured) */}
        {spotifyPlaylists.length > 0 && (
          <div className="shrink-0 border-t border-zinc-200/75 dark:border-white/[0.07] pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"
                />
                Spotify Quick Launch
              </span>
              <span
                title="External Spotify tabs play outside the in-app Auto-Duck and Stop All controls."
                className="text-[9.5px] text-zinc-400 dark:text-zinc-500"
              >
                External tab
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {spotifyPlaylists.map((playlist) => (
                <a
                  key={playlist.id}
                  href={playlist.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${playlist.title}${playlist.subtitle ? ` — ${playlist.subtitle}` : ""} (Opens in Spotify outside in-app Auto-Duck / Stop All)`}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 transition-all hover:bg-emerald-500/18 active:scale-95"
                >
                  <span className="max-w-[140px] truncate">{playlist.title}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Docked Portrait DJ Mixer Slot (anchored cleanly at bottom of Audio Queue card) */}
      {mixerSlot}
    </section>
  );
}
