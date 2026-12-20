import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  CheckCircle2,
  Code2,
  Cpu,
  FileJson,
  GitBranch,
  Github,
  HardDrive,
  Layers,
  Palette,
  Radio,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  Wand2,
  XCircle,
} from "lucide-react";
import {
  AboutFloatingControls,
  AboutThemeToggle,
  CopyLiveUrlButton,
} from "@/components/AboutClientControls";
import soundsData from "@/data/sounds.json";
import type { EventConfig } from "@/types/audio";

const REPO_URL = "https://github.com/lebbeusryansantos/zingfader";
const LIVE_URL = "https://zingfader.vercel.app";

const config = soundsData as EventConfig;

export const metadata: Metadata = {
  title: `About · ${config.eventTitle || "ZingFader"}`,
  description:
    "How ZingFader was built: a zero-backend, config-driven Next.js & TypeScript live event soundboard and audio queue player with dual-channel auto-ducking and instant Web Audio playback.",
  openGraph: {
    title: "ZingFader — Zero-Backend Live Event Soundboard & Audio Deck",
    description:
      "Built for every live event — family gatherings, board game nights, school assemblies, trivia nights, org programs, and parties. Zero YouTube tabs, zero lag.",
    url: `${LIVE_URL}/about`,
    type: "website",
  },
};

const STACK_ITEMS = [
  {
    name: "Next.js (App Router)",
    role: "Static pre-rendering & routing",
    detail:
      "Serves both the live soundboard (/) and this showcase (/about) as ultra-fast static pages with zero server runtime or cold starts.",
    icon: Layers,
    tint: "bg-zinc-900/10 text-zinc-900 dark:bg-white/10 dark:text-white",
  },
  {
    name: "TypeScript",
    role: "Strict end-to-end safety",
    detail:
      "Interfaces in src/types/audio.ts validate pads, audio tracks, cues, color tokens, and synth presets at build time so live events stay bug-free.",
    icon: Code2,
    tint: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  },
  {
    name: "Tailwind CSS v4",
    role: "iOS-inspired responsive UI",
    detail:
      "Powers frosted-glass headers and docks (backdrop-blur-xl), tactile squircle pads, mobile 2-column / desktop 3×3 grids, and dark mode.",
    icon: Palette,
    tint: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
  },
  {
    name: "Lucide React",
    role: "Crisp tree-shaken icons",
    detail:
      "Provides clean iconography across the dock, mixer, audio queue player, and 21 explicitly mapped pad icons in PadIcon.tsx.",
    icon: Sparkles,
    tint: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  },
  {
    name: "Web Audio API",
    role: "Eager AudioBuffer SFX + synth",
    detail:
      "Fetches and decodes all SFX MP3s in parallel into RAM with automatic leading-silence skipping for instant playback, plus powers fallbackSynth.ts.",
    icon: AudioLines,
    tint: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  },
  {
    name: "HTML5 Audio + Media Session + Wake Lock",
    role: "Background & lock-screen playback",
    detail:
      "Routes soundtracks natively to device output with full Media Session Lock Screen controls, native loop sync for locked iPads, Screen Wake Lock over HTTPS, and Android haptics.",
    icon: Smartphone,
    tint: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  },
  {
    name: "Antigravity IDE",
    role: "AI-assisted engineering",
    detail:
      "Accelerated clean modular scaffolding, strict TypeScript verification, audio latency forensics, and rapid iteration from concept to live deploy.",
    icon: Wand2,
    tint: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
  },
  {
    name: "GitHub + Vercel",
    role: "Zero-config CI/CD",
    detail:
      "Every push to lebbeusryansantos/zingfader automatically lints, builds, and deploys globally over HTTPS with zero environment variables.",
    icon: GitBranch,
    tint: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
  },
  {
    name: "localStorage",
    role: "Client-side preference memory",
    detail:
      "Persists Dark/Light theme, channel mode, SFX/Player master volumes, and placeholder synth preference across refreshes with no database.",
    icon: HardDrive,
    tint: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
  },
];

const TIMELINE = [
  {
    date: "Dec 17, 2026",
    title: "Concept & Feature Scoping",
    badge: "Milestone 1",
    upcoming: false,
    description:
      "Defined the real-world live-host requirements: single-channel SFX override, background audio with named timestamp cues, panic Stop All, and a mobile-first iOS look for both Android phones and laptops.",
  },
  {
    date: "Dec 17, 2026",
    title: "Full Scaffold & Static Build",
    badge: "d8115ae",
    upcoming: false,
    description:
      "Built 26 project files with zero backend: dual-channel useAudioEngine, smooth auto-ducking (25% dip / 140 ms down / 380 ms recovery), Strict Cut, Fade 1.5s, keyboard shortcuts, and Wake Lock. Passed tsc, lint, and next build cleanly, pushed to GitHub, and deployed to Vercel.",
  },
  {
    date: "Dec 17, 2026",
    title: "Complete Beginner Docs",
    badge: "4a55446",
    upcoming: false,
    description:
      "Authored a full beginner-friendly README.md documenting every file, hook, component, control, audio scenario, and step-by-step tutorials.",
  },
  {
    date: "Dec 18, 2026",
    title: "9-Pad 3×3 Deck & Low-Latency Web Audio Engine",
    badge: "0d9b6c5",
    upcoming: false,
    description:
      "Trimmed SFX to 9 real MP3 pads (1–9 hotkeys), audited all 9 files (discovering 159–1,952 ms of leading silence), and upgraded SFX playback to pre-decoded Web Audio AudioBuffers with non-destructive silence trimming.",
  },
  {
    date: "Dec 18, 2026",
    title: "All-Events Identity, Audio-Only Queue & Eager Preload",
    badge: "22b3792",
    upcoming: false,
    description:
      "Framed the deck for all live events, removed all video/TV-mode bloat, upgraded to a Spotify-style audio queue (Prev/Next, Shuffle, Loop, multi-file local audio drop), and added eager parallel AudioBuffer preloading with per-pad readiness indicators.",
  },
  {
    date: "Dec 18, 2026",
    title: "3-Group Pad Deck & Live 1h 49m Main Soundtrack",
    badge: "e2ed361",
    upcoming: false,
    description:
      "Organized all 9 SFX pads into 3 color-coded groups of 3 (Comedy & Reactions 1–3, Crowd & Hype 4–6, Games & Suspense 7–9), added H:MM:SS formatting, and wired up the 57 MB continuous main soundtrack with bandwidth-safe preload=\"metadata\" streaming.",
  },
  {
    date: "Dec 18, 2026",
    title: "Structured Audio Library (sfx/ & soundtracks/)",
    badge: "e8a6acb",
    upcoming: false,
    description:
      "Reorganized public/audio/ into clean Linux/Vercel-safe subfolders — sfx/reactions, sfx/hype, sfx/games, and soundtracks — removed redundant .gitkeep files, and verified 1-to-1 case-sensitive path integrity across all 10 audio assets.",
  },
  {
    date: "Dec 18, 2026",
    title: "Persistent Cross-Route Audio & iPad Lock-Screen Support",
    badge: "f8b7740",
    upcoming: false,
    description:
      "Hoisted the audio engine into a root AudioEngineProvider so music keeps playing across / and /about, added full Media Session Lock Screen / Control Center controls + native single-track looping for locked iPads, clean pagehide shutdown on tab close, and floating Now Playing + Back to Top controls on /about.",
  },
  {
    date: "Dec 18, 2026",
    title: "Special / Risky SFX Guard & Safe Mode Toggle",
    badge: "62a8175",
    upcoming: false,
    description:
      "Added a dedicated Special · Risky SFX section with a frosted confirmation warning modal and a persisted Safe Mode toggle in the Mixer to hide risky pads for formal or school events.",
  },
  {
    date: "Dec 18, 2026",
    title: "3-Pad Special Row (Keys 0, -, =) & Per-Pad Safety Skip",
    badge: "1383791",
    upcoming: false,
    description:
      "Expanded the Special · Risky row to 3 pads (hahaha-gago, Kill This Love Prank, Military Alarm Prank) with custom RISKY / LOUD PRANK badges, per-pad session skip memory, and smart >1.5 MB streaming playback.",
  },
  {
    date: "Dec 18, 2026",
    title: "Multi-Track Built-In Audio Queue (Main Soundtrack + Kiss the Rain)",
    badge: "ae55ad6",
    upcoming: false,
    description:
      "Added Kiss the Rain (Dramatic Piano) alongside the 1h 49m Main Event Soundtrack in public/audio/soundtracks/ for instant one-click or Shift+Arrow mood switching with Media Session Lock Screen metadata sync.",
  },
  {
    date: "Dec 18, 2026",
    title: "Dedicated Stop SFX Only Controls (On-Pad, Bottom Dock & Backspace)",
    badge: "663e6cc",
    upcoming: false,
    description:
      "Added stopSfxOnly() with an inline top-right Stop pill on active pads, an amber Stop SFX button in the sticky Bottom Dock (plus /about mini-pill), and Backspace shortcut — cutting any SFX immediately while letting background music smoothly recover from auto-ducking.",
  },
  {
    date: "Dec 18, 2026",
    title: "iOS × Live DJ Launchpad Console & Floating Quick-Deck",
    badge: "d26eea1",
    upcoming: false,
    description:
      "Elevated the UI into a tactile backlit Launchpad console (obsidian dark & brushed silver light studio chassis, LED edge strips, ON AIR/DUCKED status pill, spinning vinyl jog-wheel & 11-band CSS VU spectrum) with a locked split-deck layout.",
  },
  {
    date: "Dec 18, 2026",
    title: "Zero-Scroll 3-Across Launchpad & Docked Vertical-Fader DJ Mixer",
    badge: "Current Release",
    upcoming: false,
    description:
      "Unified every viewport on a zero-scroll 3-column Launchpad grid (1–9 core + 0, -, = special) and built a Pioneer-style Portrait DJ Mixer with pointer-captured vertical SFX/MUSIC/MASTER faders, 7-segment LED VU bars, hardware channel mutes, and a center-detent horizontal crossfader wired live to the Web Audio gain bus.",
  },
  {
    date: "Next Milestone",
    title: "Live Event Field Testing & Portfolio Launch",
    badge: "Upcoming",
    upcoming: true,
    description:
      "Field-testing live audio balance, crowd timing, and real event soundtracks across gatherings and school/org programs — followed by sharing lessons learned.",
  },
];

const DUCK_ENVELOPE_BARS = [
  { h: 84, ducked: false },
  { h: 86, ducked: false },
  { h: 82, ducked: false },
  { h: 56, ducked: true },
  { h: 25, ducked: true },
  { h: 25, ducked: true },
  { h: 25, ducked: true },
  { h: 25, ducked: true },
  { h: 25, ducked: true },
  { h: 48, ducked: true },
  { h: 68, ducked: false },
  { h: 84, ducked: false },
  { h: 86, ducked: false },
  { h: 82, ducked: false },
];

export default function AboutPage() {
  const sfxCount = config.sfxPads.length;
  const trackCount = config.intermissionTracks.length;

  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      {/* Sticky Frosted Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/75 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-100/75 dark:bg-zinc-900/90 px-3 py-1.5 text-[13px] font-medium text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/75 dark:hover:bg-zinc-800 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Soundboard</span>
          </Link>

          <div className="hidden items-center gap-2 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-xs">
              <Radio className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
            <span className="text-[13.5px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {config.eventTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/90 px-2.5 text-[12.5px] font-medium text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/70 dark:hover:bg-zinc-800 active:scale-95"
            >
              <Github className="h-4 w-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
            <AboutThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 pb-28 pt-10 sm:gap-14 sm:px-6 sm:pb-32 sm:pt-14">
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/75 p-6 shadow-sm sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-rose-500/15 via-amber-500/15 to-sky-500/10 blur-3xl"
          />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[12px] font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Case Study · Zero-Backend Audio Web App</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Built to kill awkward live-event silences — zero YouTube tabs, zero lag.
            </h1>

            <p className="mt-4 text-[15.5px] leading-relaxed text-zinc-600 dark:text-zinc-300 sm:text-[16.5px]">
              <strong>{config.eventTitle}</strong> is a pure-audio,
              config-driven live event soundboard and audio queue deck built for
              family gatherings, board game nights, school assemblies, trivia
              nights, org programs, and parties. Fire instant pre-decoded SFX
              over background music with smooth auto-ducking, queue local MP3s
              on the fly, and re-theme the entire deck by editing one JSON file.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link
                href="/"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-zinc-900 dark:bg-white px-5 text-[13.5px] font-semibold text-white dark:text-zinc-950 shadow-sm transition-all hover:opacity-90 active:scale-95"
              >
                <Volume2 className="h-4 w-4" />
                <span>Open Live Soundboard</span>
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-100/80 dark:bg-zinc-800/80 px-4 text-[13.5px] font-semibold text-zinc-800 dark:text-zinc-100 transition-all hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-95"
              >
                <Github className="h-4 w-4" />
                <span>View Source on GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
              </a>
            </div>
          </div>

          {/* At-a-Glance Metric Strip (100% real project stats) */}
          <div className="relative z-10 mt-8 grid grid-cols-2 gap-3 border-t border-zinc-200/75 dark:border-zinc-800/80 pt-6 sm:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3.5">
              <div className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                0
              </div>
              <div className="mt-0.5 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                Backend Servers
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3.5">
              <div className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                0
              </div>
              <div className="mt-0.5 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                Env Vars / Video Bloat
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3.5">
              <div className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                1
              </div>
              <div className="mt-0.5 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                JSON Config File
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3.5">
              <div className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {sfxCount} + {trackCount}
              </div>
              <div className="mt-0.5 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                SFX Pads + Built-In Soundtracks
              </div>
            </div>
          </div>
        </section>

        {/* 2. The Problem -> The Solution */}
        <section>
          <div className="mb-5">
            <h2 className="text-[20px] font-bold tracking-tight text-zinc-950 dark:text-white sm:text-[22px]">
              The Problem → The Solution
            </h2>
            <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
              Hosting a live program, trivia night, or family game shouldn&apos;t
              feel like defusing a bomb across ten browser tabs.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Before */}
            <div className="rounded-2xl border border-rose-500/20 bg-white/90 dark:bg-zinc-900/80 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <XCircle className="h-5 w-5" />
                <h3 className="text-[15px] font-semibold">
                  Before: Tab-Juggling Chaos
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500/70" />
                  <span>
                    Flipping through 10 browser tabs just to find a drumroll or
                    wrong-answer buzzer after the moment already passed.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500/70" />
                  <span>
                    Surprise YouTube ads blasting mid-break or abrupt cuts
                    killing the room energy between segments.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500/70" />
                  <span>
                    Squinting at tiny players on a phone screen that keeps
                    auto-locking every 30 seconds.
                  </span>
                </li>
              </ul>
            </div>

            {/* After */}
            <div className="rounded-2xl border border-emerald-500/25 bg-white/90 dark:bg-zinc-900/80 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <h3 className="text-[15px] font-semibold">
                  After: One Thumb-Friendly Audio Deck
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span>
                    Dual-channel audio with instant pre-decoded SFX override,
                    smooth 25% auto-ducking, independent{" "}
                    <strong>Stop SFX</strong> cutting (on-pad, dock, or{" "}
                    <code className="rounded bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 text-[11.5px]">
                      Backspace
                    </code>
                    ), and a clean 1.5s fade-out.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span>
                    Spotify-style local audio queue (Prev/Next, Shuffle, Loop,
                    multi-file `.mp3` / `.wav` drop) with optional named cues.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span>
                    Screen Wake Lock over HTTPS, Android haptic taps, Dark Mode
                    for dim venues, and an always-pinned red{" "}
                    <strong>Stop All</strong> panic button.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 3. How It Works: Tools, Stack & Exact Function */}
        <section>
          <div className="mb-5">
            <h2 className="text-[20px] font-bold tracking-tight text-zinc-950 dark:text-white sm:text-[22px]">
              How It Works — Stack &amp; Architecture
            </h2>
            <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
              Every tool chosen intentionally to keep the bundle lean, pure
              audio, and maintenance-free.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {STACK_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.name}
                  className="flex flex-col rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-4 shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tint}`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
                        {item.name}
                      </h3>
                      <p className="truncate text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                        {item.role}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Real-Life Evolution Log (Since Day 1) */}
        <section>
          <div className="mb-5">
            <h2 className="text-[20px] font-bold tracking-tight text-zinc-950 dark:text-white sm:text-[22px]">
              Real-Life Evolution Log
            </h2>
            <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
              From initial live-host scoping to ZingFader — verified against
              actual Git history.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/75 p-5 sm:p-7">
            <ol className="relative space-y-6 border-l border-zinc-200 dark:border-zinc-800 pl-6">
              {TIMELINE.map((entry) => (
                <li key={entry.title} className="relative">
                  <span
                    aria-hidden="true"
                    className={[
                      "absolute -left-[31px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white dark:ring-zinc-900",
                      entry.upcoming
                        ? "bg-amber-500"
                        : "bg-sky-500 dark:bg-sky-400",
                    ].join(" ")}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11.5px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {entry.date}
                    </span>
                    <span
                      className={[
                        "rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold",
                        entry.upcoming
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300",
                      ].join(" ")}
                    >
                      {entry.badge}
                    </span>
                  </div>
                  <h3 className="mt-1 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
                    {entry.title}
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {entry.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 5. Under the Hood: Favorite Engineering Touches */}
        <section>
          <div className="mb-5">
            <h2 className="text-[20px] font-bold tracking-tight text-zinc-950 dark:text-white sm:text-[22px]">
              Under the Hood — Engineering Highlights
            </h2>
            <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
              Small details that separate a quick demo from a deck you trust in
              front of a live crowd.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Touch 1: Auto-Ducking Visual Envelope */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-5">
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                  <Cpu className="h-[18px] w-[18px]" />
                </div>
                <h3 className="mt-3 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
                  Dual-Channel Auto-Ducking
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  When an SFX fires in{" "}
                  <code className="rounded bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 text-[11.5px]">
                    auto-duck
                  </code>{" "}
                  mode, background music smoothly curves to{" "}
                  <strong>25%</strong> over 140 ms, then ramps back to{" "}
                  <strong>100%</strong> over 380 ms once the clip ends.
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-3">
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  <span>100% Music</span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                    SFX Active → 25%
                  </span>
                  <span>100%</span>
                </div>
                <div
                  aria-hidden="true"
                  className="flex h-14 items-end justify-between gap-1"
                >
                  {DUCK_ENVELOPE_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${bar.h}%` }}
                      className={[
                        "flex-1 rounded-t-sm transition-all",
                        bar.ducked
                          ? "bg-amber-500/75 dark:bg-amber-400/80"
                          : "bg-sky-500/75 dark:bg-sky-400/80",
                      ].join(" ")}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Touch 2: Config-Driven Reusability */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-5">
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <FileJson className="h-[18px] w-[18px]" />
                </div>
                <h3 className="mt-3 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
                  Config-Driven Reusability
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  Re-theme ZingFader for Trivia Nights, School Assemblies, Game
                  Nights, or Org Programs by editing{" "}
                  <code className="rounded bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 text-[11.5px]">
                    src/data/sounds.json
                  </code>{" "}
                  — zero component edits required.
                </p>
              </div>

              <pre className="mt-4 overflow-x-auto rounded-xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
{`{
  "eventTitle": "ZingFader",
  "sfxPads": [{ "id": "airhorn", "hotkey": "6" }],
  "intermissionTracks": [{
    "src": "/audio/soundtracks/main-soundtrack.mp3",
    "cues": [{ "label": "Beat Drop", "time": 75 }]
  }]
}`}
              </pre>
            </div>

            {/* Touch 3: Event-Proof Safety Nets */}
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-5">
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-[18px] w-[18px]" />
                </div>
                <h3 className="mt-3 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
                  Event-Proof Safety Nets
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  Designed around everything that usually goes wrong during live
                  programs and parties:
                </p>
              </div>

              <ul className="mt-4 space-y-2 rounded-xl border border-zinc-200/75 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-3 text-[12px] leading-snug text-zinc-600 dark:text-zinc-300">
                <li>
                  • <strong>Input-safe hotkeys:</strong> Typing in{" "}
                  <em>Search SFX...</em> pauses shortcuts so you never blast an
                  airhorn mid-search.
                </li>
                <li>
                  • <strong>Auto silence trim:</strong> Skips 159–1,952 ms of
                  baked-in MP3 dead air non-destructively at decode time.
                </li>
                <li>
                  • <strong>Audio-only local queue:</strong> Drop multiple MP3s
                  mid-event while cleanly blocking accidental video drops.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 6. Roadmap & Creator Card */}
        <section className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          {/* Roadmap */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
              <Rocket className="h-5 w-5" />
              <h2 className="text-[16px] font-bold tracking-tight text-zinc-950 dark:text-white">
                What&apos;s Next (Roadmap)
              </h2>
            </div>
            <ul className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              <li className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <span>
                  <strong>Full PWA Installability:</strong> Web manifest &amp;
                  offline asset caching for instant home-screen launch without
                  Wi-Fi drops.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <span>
                  <strong>Live Event Audio Pack Tuning:</strong> Refining
                  per-pad loudness and named cue points after real crowd tests.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <span>
                  <strong>Reusable Event Preset Switcher:</strong> One-click
                  presets (Game Night, School Assembly, Trivia, Party) built on
                  the same JSON schema.
                </span>
              </li>
            </ul>
          </div>

          {/* Creator Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/80 p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-rose-500 text-[15px] font-bold text-white shadow-sm">
                  LS
                </div>
                <div>
                  <h2 className="text-[16px] font-bold tracking-tight text-zinc-950 dark:text-white">
                    Lebbeus Ryan V. Santos
                  </h2>
                  <p className="text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    BS Computer Science · Mapúa University
                  </p>
                </div>
              </div>

              <p className="mt-4 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                Computer Science student and aspiring Data Scientist building
                practical, user-first web tools that solve real everyday
                friction cleanly — with minimal dependencies and thoughtful UX.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-200/75 dark:border-zinc-800/80 pt-4">
              <Link
                href="/"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 dark:bg-white px-4 text-[13px] font-semibold text-white dark:text-zinc-950 transition-all hover:opacity-90 active:scale-95"
              >
                <Volume2 className="h-4 w-4" />
                <span>Try Live Deck</span>
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-zinc-100/80 dark:bg-zinc-800/80 px-3.5 text-[13px] font-medium text-zinc-700 dark:text-zinc-200 transition-all hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-95"
              >
                <Github className="h-4 w-4" />
                <span>GitHub Repo</span>
              </a>
              <CopyLiveUrlButton />
            </div>
          </div>
        </section>
      </main>

      <AboutFloatingControls />
    </div>
  );
}
