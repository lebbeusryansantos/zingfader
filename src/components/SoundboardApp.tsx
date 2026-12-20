"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronUp, Disc3, Search, X } from "lucide-react";
import { BottomDock } from "@/components/BottomDock";
import { DjMixerPanel } from "@/components/DjMixerPanel";
import { Header } from "@/components/Header";
import { IntermissionPlayer } from "@/components/IntermissionPlayer";
import { SoundPad } from "@/components/SoundPad";
import { isRiskyPad, useGlobalAudio } from "@/context/AudioEngineContext";
import type { EventConfig, SoundPadItem } from "@/types/audio";

const THEME_STORAGE_KEY = "zingfader:theme";

interface SoundboardAppProps {
  config: EventConfig;
}

function getGroupDotClass(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("comedy") || lower.includes("reaction")) {
    return "bg-amber-500 dark:bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.65)]";
  }
  if (lower.includes("crowd") || lower.includes("hype")) {
    return "bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.65)]";
  }
  if (lower.includes("game") || lower.includes("suspense")) {
    return "bg-indigo-500 dark:bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.65)]";
  }
  if (lower.includes("special")) {
    return "bg-rose-500 dark:bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.65)]";
  }
  return "bg-sky-500 dark:bg-sky-400 shadow-[0_0_8px_rgba(14,165,233,0.65)]";
}

function formatHotkeyRange(pads: SoundPadItem[]): string | null {
  const keys = pads
    .map((p) => p.hotkey?.toUpperCase())
    .filter((k): k is string => Boolean(k));
  if (keys.length === 0) return null;
  if (keys.length === 1) return `Key ${keys[0]}`;
  const allSingleDigits = keys.every((k) => /^[1-9]$/.test(k));
  if (allSingleDigits) {
    const nums = keys.map((k) => Number.parseInt(k, 10));
    const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
    if (isContiguous) {
      return `Keys ${keys[0]}–${keys[keys.length - 1]}`;
    }
  }
  return `Keys ${keys.join(", ")}`;
}

export function SoundboardApp({ config }: SoundboardAppProps) {
  const {
    audio,
    wakeLock,
    allTracks,
    safeMode,
    setSafeMode,
    triggerSfx,
    stopSfxOnly,
    handleAddLocalFiles,
    handleRemoveLocalTrack,
    setVisibleSfxPads,
  } = useGlobalAudio();

  // Theme state (defaults to dark for dim venues, synced with localStorage)
  const [isDark, setIsDark] = useState(true);

  // Floating Audio Queue + DJ Mixer Sheet for Phones ONLY (< 720px)
  const [deckSheetOpen, setDeckSheetOpen] = useState(false);

  // Soundboard category & search filters
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Hydrate theme from DOM / localStorage
  useEffect(() => {
    const currentlyDark = document.documentElement.classList.contains("dark");
    setIsDark(currentlyDark);
  }, []);

  // Dismiss the floating mobile Quick-Deck sheet cleanly on Esc (before global Stop All)
  // and auto-close if viewport widens past 720px (e.g. rotating iPad out of narrow Split View)
  useEffect(() => {
    if (!deckSheetOpen) return;
    const handleSheetEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDeckSheetOpen(false);
      }
    };
    const mq = window.matchMedia("(min-width: 720px)");
    const handleResize = (e: MediaQueryListEvent) => {
      if (e.matches) setDeckSheetOpen(false);
    };
    window.addEventListener("keydown", handleSheetEsc, true);
    mq.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("keydown", handleSheetEsc, true);
      mq.removeEventListener("change", handleResize);
    };
  }, [deckSheetOpen]);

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
        // Ignore
      }
      return next;
    });
  }, []);

  // Pads allowed under current Safe Mode setting
  const availablePads = useMemo(
    () =>
      safeMode
        ? config.sfxPads.filter((pad) => !isRiskyPad(pad))
        : config.sfxPads,
    [config.sfxPads, safeMode]
  );

  // Dynamic category pills generated strictly from currently allowed pads
  const categories = useMemo(() => {
    const padCategorySet = new Set(
      availablePads.map((pad) => pad.category).filter(Boolean)
    );
    const ordered: string[] = ["All"];
    const seen = new Set<string>(["All"]);

    if (config.categories) {
      for (const cat of config.categories) {
        if (cat && padCategorySet.has(cat) && !seen.has(cat)) {
          seen.add(cat);
          ordered.push(cat);
        }
      }
    }

    for (const pad of availablePads) {
      if (pad.category && !seen.has(pad.category)) {
        seen.add(pad.category);
        ordered.push(pad.category);
      }
    }

    return ordered;
  }, [availablePads, config.categories]);

  // If Safe Mode hides the currently selected category (e.g. "Special"), reset to "All"
  useEffect(() => {
    if (selectedCategory !== "All" && !categories.includes(selectedCategory)) {
      setSelectedCategory("All");
    }
  }, [categories, selectedCategory]);

  // Visible SFX pads matching Safe Mode + selected category + search query
  const visiblePads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availablePads.filter((pad) => {
      const catMatch =
        selectedCategory === "All" || pad.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        pad.title.toLowerCase().includes(q) ||
        (pad.subtitle?.toLowerCase().includes(q) ?? false) ||
        pad.category.toLowerCase().includes(q) ||
        (pad.hotkey?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [availablePads, selectedCategory, searchQuery]);

  // Sync visible pads into global audio context (clear on unmount so hotkeys don't fire on /about)
  useEffect(() => {
    setVisibleSfxPads(visiblePads);
  }, [visiblePads, setVisibleSfxPads]);

  useEffect(() => {
    return () => {
      setVisibleSfxPads([]);
    };
  }, [setVisibleSfxPads]);

  // Grouped view when "All" is selected and search is empty
  const showGroupedView =
    selectedCategory === "All" && searchQuery.trim().length === 0;

  const { coreGroups, specialPads } = useMemo(() => {
    if (!showGroupedView) {
      return {
        coreGroups: [] as Array<{ category: string; pads: SoundPadItem[] }>,
        specialPads: [] as SoundPadItem[],
      };
    }
    const special = availablePads.filter((pad) => isRiskyPad(pad));
    const core = categories
      .filter((cat) => cat !== "All")
      .map((category) => ({
        category,
        pads: availablePads.filter(
          (pad) => pad.category === category && !isRiskyPad(pad)
        ),
      }))
      .filter((group) => group.pads.length > 0);
    return { coreGroups: core, specialPads: special };
  }, [availablePads, categories, showGroupedView]);

  const isOnAir = audio.isPlayerPlaying || Boolean(audio.activeSfx);
  const isDuckedLive = audio.isPlayerPlaying && audio.isPlayerDucked;

  const mixerProps = {
    sfxVolume: audio.sfxVolume,
    onSfxVolumeChange: audio.setSfxVolume,
    sfxMuted: audio.sfxMuted,
    onToggleSfxMute: audio.toggleSfxMute,
    musicVolume: audio.playerVolume,
    onMusicVolumeChange: audio.setPlayerVolume,
    musicMuted: audio.musicMuted,
    onToggleMusicMute: audio.toggleMusicMute,
    masterVolume: audio.masterVolume,
    onMasterVolumeChange: audio.setMasterVolume,
    masterMuted: audio.masterMuted,
    onToggleMasterMute: audio.toggleMasterMute,
    crossfade: audio.crossfade,
    onCrossfadeChange: audio.setCrossfade,
    onResetMixer: audio.resetMixer,
    isSfxActive: Boolean(audio.activeSfx),
    isMusicPlaying: audio.isPlayerPlaying,
    isMusicDucked: isDuckedLive,
  };

  const intermissionProps = {
    tracks: allTracks,
    currentTrack: audio.currentTrack,
    currentTrackIndex: audio.currentTrackIndex,
    onSelectTrack: audio.selectTrack,
    onPreviousTrack: audio.previousTrack,
    onNextTrack: audio.nextTrack,
    isPlaying: audio.isPlayerPlaying,
    isDucked: audio.isPlayerDucked,
    isFadingOut: audio.isFadingOut,
    currentTime: audio.playerCurrentTime,
    duration: audio.playerDuration,
    playerError: audio.playerError,
    onTogglePlay: audio.togglePlayIntermission,
    onSeek: audio.seekIntermission,
    onSkipBy: audio.skipIntermissionBy,
    shuffle: audio.shuffle,
    onToggleShuffle: () => audio.setShuffle((v) => !v),
    loopTrack: audio.loopTrack,
    onToggleLoopTrack: () => audio.setLoopTrack((v) => !v),
    loopPlaylist: audio.loopPlaylist,
    onToggleLoopPlaylist: () => audio.setLoopPlaylist((v) => !v),
    autoNext: audio.autoNext,
    onToggleAutoNext: () => audio.setAutoNext((v) => !v),
    onAddLocalFiles: handleAddLocalFiles,
    onRemoveLocalTrack: handleRemoveLocalTrack,
    spotifyPlaylists: config.spotifyPlaylists ?? [],
  };

  return (
    <div className="console-chassis relative flex min-h-dvh flex-col overflow-x-clip min-[720px]:h-[100dvh] min-[720px]:overflow-hidden">
      {/* Subtle Reactive Ambient Top Lighting */}
      <div
        aria-hidden="true"
        className={[
          "pointer-events-none fixed inset-x-0 top-0 z-0 h-64 transition-all duration-700",
          isDuckedLive
            ? "bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(6,182,212,0.16),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(34,211,238,0.14),transparent_72%)]"
            : audio.activeSfx
              ? "bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(245,158,11,0.13),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(251,191,36,0.12),transparent_72%)]"
              : audio.isPlayerPlaying
                ? "bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(14,165,233,0.11),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(56,189,248,0.11),transparent_72%)]"
                : "bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,rgba(148,163,184,0.08),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,rgba(99,102,241,0.07),transparent_72%)]",
        ].join(" ")}
      />

      <Header
        eventTitle={config.eventTitle}
        eventSubtitle={config.eventSubtitle}
        channelMode={audio.channelMode}
        onChannelModeChange={audio.setChannelMode}
        masterVolume={audio.masterVolume}
        onMasterVolumeChange={audio.setMasterVolume}
        sfxVolume={audio.sfxVolume}
        onSfxVolumeChange={audio.setSfxVolume}
        playerVolume={audio.playerVolume}
        onPlayerVolumeChange={audio.setPlayerVolume}
        onResetMixer={audio.resetMixer}
        fallbackSynthEnabled={audio.fallbackSynthEnabled}
        onFallbackSynthChange={audio.setFallbackSynthEnabled}
        safeMode={safeMode}
        onSafeModeChange={setSafeMode}
        wakeLockSupported={wakeLock.isSupported}
        wakeLockEnabled={wakeLock.isEnabled}
        wakeLockActive={wakeLock.isActive}
        onToggleWakeLock={() => void wakeLock.toggleWakeLock()}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        isOnAir={isOnAir}
        isDucked={isDuckedLive}
      />

      {/* Main Responsive Zero-Scroll Split Console Workspace
          - Phone (<720px): Universal 3-across Launchpad grid + floating Quick-Deck pill (Audio Queue + Portrait DJ Mixer sheet)
          - iPad Portrait (720px–1023px): Locked 100dvh split deck — 3-across 4-row Launchpad left + Audio Queue & Portrait DJ Mixer right
          - iPad Landscape & Desktop (1024px+): Locked 100dvh two-pane studio console */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-2.5 pb-36 pt-3 sm:px-4 min-[720px]:grid min-[720px]:min-h-0 min-[720px]:grid-cols-[minmax(0,1fr)_290px] min-[720px]:gap-3.5 min-[720px]:overflow-hidden min-[720px]:pb-3 min-[720px]:pt-3 md:grid-cols-[minmax(0,1fr)_310px] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-4 lg:px-5 xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-5">
        {/* Left Pane: Universal 3-Column Launchpad Grid (fits all 4 rows cleanly without scroll on 720px+ tall screens) */}
        <section
          aria-label="Soundboard pads"
          className="console-scroll flex min-w-0 flex-col min-[720px]:h-full min-[720px]:min-h-0 min-[720px]:overflow-y-auto min-[720px]:overscroll-y-contain min-[720px]:pr-0.5"
        >
          {/* Ultra-Compact Single-Row Toolbar: Category Pills + Search */}
          <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
              {categories.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={[
                      "shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all active:scale-95 lg:px-3 lg:text-[12px]",
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-white/90 dark:bg-white dark:text-zinc-950 shadow-xs"
                        : "border-zinc-200/90 dark:border-white/[0.08] bg-white/85 dark:bg-[#131620]/90 text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-[#1a1e2b]",
                    ].join(" ")}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {/* Compact Search */}
            <div className="relative w-32 shrink-0 sm:w-40 lg:w-48">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SFX..."
                aria-label="Search sound effects"
                className="h-8 w-full rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#131620]/90 pl-7.5 pr-7 text-[11.5px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-sky-500/60 focus:outline-none focus:ring-2 focus:ring-sky-500/20 lg:text-[12px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Universal 3-Column Launchpad Grid (3 core rows + Special · Risky row, natural compact height) */}
          {visiblePads.length > 0 ? (
            showGroupedView ? (
              <div className="flex flex-col justify-start gap-3 pb-2">
                {coreGroups.map((group) => {
                  const keyRange = formatHotkeyRange(group.pads);
                  return (
                    <div key={group.category}>
                      <div className="mb-1.5 flex items-center justify-between px-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className={`inline-block h-1.5 w-1.5 rounded-full ${getGroupDotClass(group.category)}`}
                          />
                          <h3 className="text-[10px] font-bold leading-none uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                            {group.category}
                          </h3>
                        </div>
                        <span className="font-mono text-[9.5px] leading-none font-medium text-zinc-400 dark:text-zinc-500">
                          {keyRange ? `${keyRange} · ` : ""}
                          {group.pads.length}
                        </span>
                      </div>

                      <div className="grid content-start grid-cols-3 gap-2 sm:gap-2.5 lg:gap-3">
                        {group.pads.map((pad) => (
                          <SoundPad
                            key={pad.id}
                            pad={pad}
                            activeSfx={audio.activeSfx}
                            loadStatus={audio.sfxLoadStatus[pad.id]}
                            onTrigger={triggerSfx}
                            onStopSfx={stopSfxOnly}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}

                {/* Separate Special · Risky Row below the 3x3 core grid */}
                {specialPads.length > 0 && (
                  <div className="border-t border-dashed border-amber-500/35 dark:border-rose-500/30 pt-3">
                    <div className="mb-1.5 flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="inline-block h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.75)]"
                        />
                        <h3 className="text-[10px] font-bold leading-none uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">
                          SPECIAL · RISKY
                        </h3>
                      </div>
                      <span className="font-mono text-[9.5px] leading-none font-medium text-amber-700/80 dark:text-amber-300/80">
                        {formatHotkeyRange(specialPads)
                          ? `${formatHotkeyRange(specialPads)} · `
                          : ""}
                        {specialPads.length}
                      </span>
                    </div>

                    <div className="grid content-start grid-cols-3 gap-2 sm:gap-2.5 lg:gap-3">
                      {specialPads.map((pad) => (
                        <SoundPad
                          key={pad.id}
                          pad={pad}
                          activeSfx={audio.activeSfx}
                          loadStatus={audio.sfxLoadStatus[pad.id]}
                          onTrigger={triggerSfx}
                          onStopSfx={stopSfxOnly}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid content-start grid-cols-3 gap-2 sm:gap-2.5 lg:gap-3">
                {visiblePads.map((pad) => (
                  <SoundPad
                    key={pad.id}
                    pad={pad}
                    activeSfx={audio.activeSfx}
                    loadStatus={audio.sfxLoadStatus[pad.id]}
                    onTrigger={triggerSfx}
                    onStopSfx={stopSfxOnly}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/40 py-14 text-center">
              <p className="text-[14px] font-semibold text-zinc-700 dark:text-zinc-300">
                No matching sound pads
              </p>
              <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                Try another category or clear your search filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="mt-3 rounded-xl bg-zinc-900 dark:bg-white px-3.5 py-1.5 text-[12px] font-semibold text-white dark:text-zinc-950"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>

        {/* Right Pane: Full-Height Audio Queue + Docked Long-Throw Portrait DJ Mixer (720px+) */}
        <aside className="hidden min-[720px]:flex min-[720px]:h-full min-[720px]:min-h-0 min-[720px]:flex-col min-[720px]:pb-1">
          <IntermissionPlayer
            {...intermissionProps}
            pinnedLayout
            mixerSlot={<DjMixerPanel {...mixerProps} compact />}
          />
        </aside>
      </main>

      {/* Floating Quick-Deck Pop-Up Trigger for Phones ONLY (< 720px) */}
      {!deckSheetOpen && (
        <div className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 sm:right-5 min-[720px]:hidden">
          <button
            type="button"
            onClick={() => setDeckSheetOpen(true)}
            aria-expanded={deckSheetOpen}
            aria-label="Open Audio Queue deck and DJ Mixer"
            className={[
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-semibold shadow-2xl backdrop-blur-2xl transition-all active:scale-95",
              isDuckedLive
                ? "border-cyan-400/55 bg-white/92 dark:bg-[#101622]/92 text-cyan-800 dark:text-cyan-200 shadow-[0_8px_28px_rgba(6,182,212,0.28)]"
                : audio.isPlayerPlaying
                  ? "border-sky-500/45 bg-white/92 dark:bg-[#111521]/92 text-zinc-900 dark:text-white shadow-[0_8px_28px_rgba(14,165,233,0.24)]"
                  : "border-zinc-300/90 dark:border-white/15 bg-white/90 dark:bg-[#131722]/90 text-zinc-800 dark:text-zinc-100 shadow-[0_8px_24px_rgba(0,0,0,0.2)]",
            ].join(" ")}
          >
            <span
              className={[
                "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                isDuckedLive
                  ? "bg-cyan-500/20 text-cyan-600 dark:text-cyan-300"
                  : audio.isPlayerPlaying
                    ? "bg-sky-500/20 text-sky-600 dark:text-sky-300"
                    : "bg-zinc-200/80 dark:bg-white/10 text-zinc-500 dark:text-zinc-300",
              ].join(" ")}
            >
              {audio.isPlayerPlaying ? (
                <span
                  aria-hidden="true"
                  className="flex h-3 items-end gap-[2px]"
                >
                  <span className="w-[2px] rounded-full bg-current animate-eq-1" />
                  <span className="w-[2px] rounded-full bg-current animate-eq-2" />
                  <span className="w-[2px] rounded-full bg-current animate-eq-3" />
                </span>
              ) : (
                <Disc3 className="h-3.5 w-3.5" />
              )}
            </span>

            <span className="max-w-[140px] truncate sm:max-w-[200px]">
              {audio.isPlayerPlaying && audio.currentTrack
                ? audio.currentTrack.title
                : "Deck & Mixer"}
            </span>

            <ChevronUp className="h-3.5 w-3.5 shrink-0 opacity-75" />
          </button>
        </div>
      )}

      {/* Frosted-Glass Floating Audio Queue + DJ Mixer Sheet (Phones ONLY < 720px) */}
      {deckSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Audio Queue Deck and DJ Mixer"
          className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-end min-[720px]:hidden"
        >
          {/* Dimmed Frosted Backdrop — tap anywhere outside to dismiss */}
          <div
            onClick={() => setDeckSheetOpen(false)}
            aria-hidden="true"
            className="animate-backdrop-fade absolute inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Sheet Chassis */}
          <div className="animate-sheet-up relative z-10 mx-auto w-full max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-zinc-200/85 dark:border-white/12 bg-white/95 dark:bg-[#0d1018]/95 px-3 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-2xl sm:mb-4 sm:max-w-[460px] sm:rounded-3xl sm:border sm:px-3.5">
            {/* Tactile Drag Handle Pill */}
            <div
              onClick={() => setDeckSheetOpen(false)}
              title="Tap to close"
              className="mx-auto mb-2.5 h-1.5 w-11 cursor-pointer rounded-full bg-zinc-300/90 dark:bg-white/20"
            />

            <IntermissionPlayer
              {...intermissionProps}
              onCloseSheet={() => setDeckSheetOpen(false)}
              mixerSlot={<DjMixerPanel {...mixerProps} />}
            />
          </div>
        </div>
      )}

      <BottomDock
        activeSfx={audio.activeSfx}
        currentTrack={audio.currentTrack}
        isPlayerPlaying={audio.isPlayerPlaying}
        isPlayerDucked={audio.isPlayerDucked}
        isFadingOut={audio.isFadingOut}
        onTogglePlay={audio.togglePlayIntermission}
        onStopSfx={stopSfxOnly}
        onFadeOut={() => audio.fadeOutPlayer(1500)}
        onStopAll={audio.stopAll}
      />
    </div>
  );
}
