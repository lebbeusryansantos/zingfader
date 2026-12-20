"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Disc3,
  Link2,
  Moon,
  Pause,
  Play,
  Square,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useGlobalAudio } from "@/context/AudioEngineContext";

const THEME_STORAGE_KEY = "zingfader:theme";

export function AboutThemeToggle() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/90 text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/70 dark:hover:bg-zinc-800 active:scale-95"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function CopyLiveUrlButton() {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const shareUrl =
      typeof window !== "undefined" ? window.location.href : "";
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const temp = document.createElement("input");
        temp.value = shareUrl;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // Ignore
      }
    }
  }, []);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={[
        "inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-medium transition-all active:scale-95",
        copied
          ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : "border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/80 dark:hover:bg-zinc-700",
      ].join(" ")}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4" />
          <span>Link Copied!</span>
        </>
      ) : (
        <>
          <Link2 className="h-4 w-4" />
          <span>Copy Page URL</span>
        </>
      )}
    </button>
  );
}

/**
 * Floating bottom-right stack for /about:
 * 1. Smooth "Back to Top" button once scrolled down
 * 2. Subtle frosted-glass "Now Playing" mini-pill ONLY while audio/SFX is playing
 */
export function AboutFloatingControls() {
  const { audio } = useGlobalAudio();
  const [showBackToTop, setShowBackToTop] = useState(false);

  const isAnythingPlaying = audio.isPlayerPlaying || Boolean(audio.activeSfx);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 280);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  if (!showBackToTop && !isAnythingPlaying) {
    return null;
  }

  const label = audio.activeSfx
    ? audio.activeSfx.title
    : audio.currentTrack?.title ?? "Audio Playing";

  return (
    <div className="pointer-events-none fixed bottom-5 right-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2.5 sm:right-6">
      {/* Back to Top Pill */}
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200/85 dark:border-zinc-700/80 bg-white/85 dark:bg-zinc-900/85 px-3.5 text-[12.5px] font-semibold text-zinc-700 dark:text-zinc-200 shadow-lg backdrop-blur-xl transition-all hover:bg-white dark:hover:bg-zinc-800 active:scale-95"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          <span>Back to Top</span>
        </button>
      )}

      {/* Floating Now Playing Mini-Pill (shown only while audio is actively playing) */}
      {isAnythingPlaying && (
        <div
          role="region"
          aria-label="Now playing mini controls"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl border border-zinc-200/85 dark:border-zinc-700/80 bg-white/90 dark:bg-zinc-900/90 p-2 pl-3 shadow-2xl backdrop-blur-2xl"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            {audio.activeSfx ? (
              <Volume2 className="h-4 w-4 animate-pulse" />
            ) : (
              <Disc3 className="h-4 w-4 animate-spin [animation-duration:4s]" />
            )}
          </span>

          <div className="min-w-0 max-w-[140px] sm:max-w-[190px]">
            <div className="truncate text-[12px] font-semibold leading-tight text-zinc-900 dark:text-zinc-50">
              {label}
            </div>
            <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
              {audio.activeSfx && audio.isPlayerPlaying
                ? "SFX + Soundtrack"
                : audio.activeSfx
                  ? "SFX playing"
                  : "Playing in background"}
            </div>
          </div>

          <div className="ml-1 flex shrink-0 items-center gap-1">
            {audio.activeSfx && (
              <button
                type="button"
                onClick={audio.stopSfxOnly}
                aria-label="Stop active sound effect only"
                title="Stop SFX only — keeps soundtrack playing (Backspace)"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-500/45 bg-amber-500/15 px-2 text-[11px] font-semibold text-amber-800 dark:text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
              >
                <VolumeX className="h-3.5 w-3.5 shrink-0" />
                <span>SFX</span>
              </button>
            )}

            <button
              type="button"
              onClick={audio.togglePlayIntermission}
              aria-label={
                audio.isPlayerPlaying ? "Pause soundtrack" : "Play soundtrack"
              }
              title="Play / Pause"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-100/90 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 transition hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-95"
            >
              {audio.isPlayerPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={audio.stopAll}
              aria-label="Stop all audio"
              title="Stop All (Esc)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-red-600 text-white transition hover:bg-red-500 active:scale-95"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>

            <Link
              href="/"
              title="Return to Soundboard"
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-100/90 dark:bg-zinc-800 px-2.5 text-[11.5px] font-semibold text-zinc-700 dark:text-zinc-200 transition hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-95"
            >
              <ArrowLeft className="h-3 w-3" />
              <span className="hidden xs:inline sm:inline">Deck</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
