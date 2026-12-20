"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ActiveSfxState,
  ChannelMode,
  IntermissionTrack,
  PadLoadStatus,
  SoundPadItem,
  ToastMessage,
} from "@/types/audio";
import { clamp, describeMissingMediaPath } from "@/utils/format";
import {
  getSharedAudioContext,
  playFallbackSynth,
  unlockWebAudio,
  type FallbackPlaybackHandle,
} from "@/utils/fallbackSynth";

const STORAGE_KEYS = {
  channelMode: "zingfader:channelMode",
  masterVolume: "zingfader:masterVolume",
  masterMuted: "zingfader:masterMuted",
  sfxVolume: "zingfader:sfxVolume",
  sfxMuted: "zingfader:sfxMuted",
  playerVolume: "zingfader:playerVolume",
  musicMuted: "zingfader:musicMuted",
  crossfade: "zingfader:crossfade",
  fallbackSynth: "zingfader:fallbackSynth",
};

const LEGACY_STORAGE_KEYS = {
  channelMode: "soundboard:channelMode",
  sfxVolume: "soundboard:sfxVolume",
  playerVolume: "soundboard:playerVolume",
  fallbackSynth: "soundboard:fallbackSynth",
};

/**
 * Pioneer-style DJ crossfade curve with center-detent hold:
 *  - crossfade === 0  -> sfx = 1, music = 1
 *  - crossfade < 0    -> sfx = 1, music fades down to 0 at -1
 *  - crossfade > 0    -> music = 1, sfx fades down to 0 at +1
 */
function computeCrossfadeGains(crossfade: number): {
  sfx: number;
  music: number;
} {
  const c = clamp(crossfade, -1, 1);
  return {
    sfx: c > 0 ? clamp(1 - c, 0, 1) : 1,
    music: c < 0 ? clamp(1 + c, 0, 1) : 1,
  };
}

const DUCK_LEVEL = 0.25;
const DUCK_DOWN_MS = 140;
const DUCK_UP_MS = 380;
const FADE_OUT_MS = 1500;

// Non-destructive leading silence trim settings (~ -42 dB threshold, 10 ms preroll)
const SILENCE_AMPLITUDE_THRESHOLD = 0.008;
const SILENCE_PREROLL_SEC = 0.01;
// Stream SFX files larger than 1.5 MB directly via HTMLAudioElement to avoid huge PCM RAM spikes & decode timeouts
const MAX_WEB_AUDIO_DECODE_BYTES = 1.5 * 1024 * 1024;

interface DecodedSfxEntry {
  buffer: AudioBuffer;
  startOffset: number;
  playableDuration: number;
}

/**
 * Scans decoded PCM samples across all channels for the first frame whose
 * absolute amplitude exceeds `threshold`, subtracts a short preroll margin so
 * soft attacks (drumroll, applause) never clip, and returns the offset in seconds.
 */
function detectLeadingSilenceOffset(
  buffer: AudioBuffer,
  threshold = SILENCE_AMPLITUDE_THRESHOLD,
  prerollSec = SILENCE_PREROLL_SEC
): number {
  const numChannels = buffer.numberOfChannels;
  const totalFrames = buffer.length;
  const sampleRate = buffer.sampleRate;
  if (numChannels <= 0 || totalFrames <= 0 || sampleRate <= 0) return 0;

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let firstLoudFrame = -1;
  for (let f = 0; f < totalFrames; f++) {
    for (let c = 0; c < numChannels; c++) {
      if (Math.abs(channels[c][f]) > threshold) {
        firstLoudFrame = f;
        break;
      }
    }
    if (firstLoudFrame !== -1) break;
  }

  if (firstLoudFrame <= 0) return 0;

  const rawOffsetSec = firstLoudFrame / sampleRate;
  const maxSafeOffset = Math.max(0, buffer.duration - 0.05);
  return clamp(rawOffsetSec - prerollSec, 0, maxSafeOffset);
}

function buildInitialPadStatus(
  pads: SoundPadItem[]
): Record<string, PadLoadStatus> {
  const map: Record<string, PadLoadStatus> = {};
  for (const pad of pads) {
    map[pad.id] = "loading";
  }
  return map;
}

function resolveMediaUrl(src: string): string {
  if (typeof window === "undefined") return src;
  try {
    return new URL(src, window.location.href).href;
  } catch {
    return src;
  }
}

interface UseAudioEngineParams {
  sfxPads: SoundPadItem[];
  visibleSfxPads: SoundPadItem[];
  tracks: IntermissionTrack[];
  onToast: (toast: Omit<ToastMessage, "id">) => void;
  onBeforeShutdown?: () => void;
  onTriggerSfx?: (pad: SoundPadItem) => void;
  suspendShortcuts?: boolean;
}

export function useAudioEngine({
  sfxPads,
  visibleSfxPads,
  tracks,
  onToast,
  onBeforeShutdown,
  onTriggerSfx,
  suspendShortcuts = false,
}: UseAudioEngineParams) {
  // Channel, DJ mixer & volume settings
  const [channelMode, setChannelModeState] = useState<ChannelMode>("auto-duck");
  const [masterVolume, setMasterVolumeState] = useState<number>(1);
  const [masterMuted, setMasterMutedState] = useState<boolean>(false);
  const [sfxVolume, setSfxVolumeState] = useState<number>(1);
  const [sfxMuted, setSfxMutedState] = useState<boolean>(false);
  const [playerVolume, setPlayerVolumeState] = useState<number>(1);
  const [musicMuted, setMusicMutedState] = useState<boolean>(false);
  const [crossfade, setCrossfadeState] = useState<number>(0);
  const [fallbackSynthEnabled, setFallbackSynthEnabledState] =
    useState<boolean>(true);

  // Per-pad preload readiness ("loading" | "ready" | "missing")
  const [sfxLoadStatus, setSfxLoadStatus] = useState<
    Record<string, PadLoadStatus>
  >(() => buildInitialPadStatus(sfxPads));

  // Active SFX state
  const [activeSfx, setActiveSfx] = useState<ActiveSfxState | null>(null);

  // Audio Queue Player state (strictly native HTML5 <audio> for background/lock-screen playback)
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0);
  const [isPlayerPlaying, setIsPlayerPlaying] = useState<boolean>(false);
  const [mediaSessionState, setMediaSessionState] = useState<
    "none" | "playing" | "paused"
  >("none");
  const [isPlayerDucked, setIsPlayerDucked] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [playerCurrentTime, setPlayerCurrentTime] = useState<number>(0);
  const [playerDuration, setPlayerDuration] = useState<number>(0);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [loopTrack, setLoopTrack] = useState<boolean>(false);
  const [loopPlaylist, setLoopPlaylist] = useState<boolean>(true);
  const [autoNext, setAutoNext] = useState<boolean>(true);

  // Refs for real-time audio engine control without stale closures
  const mediaRef = useRef<HTMLAudioElement | null>(null);

  // Low-latency Web Audio SFX caches
  const rawBytesCacheRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const decodedSfxCacheRef = useRef<Map<string, DecodedSfxEntry>>(new Map());
  const decodePromiseCacheRef = useRef<
    Map<string, Promise<DecodedSfxEntry | null>>
  >(new Map());
  const failedSrcRef = useRef<Set<string>>(new Set());
  const decodeFailedSrcRef = useRef<Set<string>>(new Set());

  // Legacy HTMLAudioElement fallback cache (used only if decodeAudioData fails)
  const htmlAudioFallbackCacheRef = useRef<Map<string, HTMLAudioElement>>(
    new Map()
  );

  // Persistent Web Audio SFX mixer bus: itemGain -> sfxBusGain -> masterBusGain -> destination
  const sfxBusGainRef = useRef<GainNode | null>(null);
  const masterBusGainRef = useRef<GainNode | null>(null);

  // Currently playing SFX references
  const activeBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeSfxGainRef = useRef<GainNode | null>(null);
  const activeAudioElRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioPadRef = useRef<SoundPadItem | null>(null);
  const activeFallbackRef = useRef<FallbackPlaybackHandle | null>(null);
  const sfxRafRef = useRef<number | null>(null);
  const sfxPlayTokenRef = useRef<number>(0);

  const duckMultiplierRef = useRef<number>(1);
  const duckRafRef = useRef<number | null>(null);
  const fadeMultiplierRef = useRef<number>(1);
  const fadeRafRef = useRef<number | null>(null);

  // Shuffle back-history stack, last loaded media src, & throttled Media Session position timer
  const playHistoryRef = useRef<number[]>([]);
  const loadedTrackSrcRef = useRef<string | null>(null);
  const lastPositionSyncMsRef = useRef<number>(0);

  const channelModeRef = useRef(channelMode);
  const masterVolumeRef = useRef(masterVolume);
  const masterMutedRef = useRef(masterMuted);
  const sfxVolumeRef = useRef(sfxVolume);
  const sfxMutedRef = useRef(sfxMuted);
  const playerVolumeRef = useRef(playerVolume);
  const musicMutedRef = useRef(musicMuted);
  const crossfadeRef = useRef(crossfade);
  const fallbackSynthRef = useRef(fallbackSynthEnabled);
  const tracksRef = useRef(tracks);
  const currentTrackIndexRef = useRef(currentTrackIndex);
  const shuffleRef = useRef(shuffle);
  const loopTrackRef = useRef(loopTrack);
  const loopPlaylistRef = useRef(loopPlaylist);
  const autoNextRef = useRef(autoNext);
  const visiblePadsRef = useRef(visibleSfxPads);
  const pendingAutoPlayRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);
  const onToastRef = useRef(onToast);
  const onBeforeShutdownRef = useRef(onBeforeShutdown);
  const onTriggerSfxRef = useRef(onTriggerSfx);
  const suspendShortcutsRef = useRef(suspendShortcuts);

  channelModeRef.current = channelMode;
  masterVolumeRef.current = masterVolume;
  masterMutedRef.current = masterMuted;
  sfxVolumeRef.current = sfxVolume;
  sfxMutedRef.current = sfxMuted;
  playerVolumeRef.current = playerVolume;
  musicMutedRef.current = musicMuted;
  crossfadeRef.current = crossfade;
  fallbackSynthRef.current = fallbackSynthEnabled;
  tracksRef.current = tracks;
  currentTrackIndexRef.current = currentTrackIndex;
  shuffleRef.current = shuffle;
  loopTrackRef.current = loopTrack;
  loopPlaylistRef.current = loopPlaylist;
  autoNextRef.current = autoNext;
  visiblePadsRef.current = visibleSfxPads;
  onToastRef.current = onToast;
  onBeforeShutdownRef.current = onBeforeShutdown;
  onTriggerSfxRef.current = onTriggerSfx;
  suspendShortcutsRef.current = suspendShortcuts;

  const currentTrack: IntermissionTrack | null =
    tracks[currentTrackIndex] ?? tracks[0] ?? null;

  // Keep index valid if temporary tracks are removed
  useEffect(() => {
    if (tracks.length > 0 && currentTrackIndex >= tracks.length) {
      setCurrentTrackIndex(tracks.length - 1);
    }
  }, [tracks.length, currentTrackIndex]);

  // Restore saved preferences from localStorage
  useEffect(() => {
    try {
      const savedMode =
        localStorage.getItem(STORAGE_KEYS.channelMode) ??
        localStorage.getItem(LEGACY_STORAGE_KEYS.channelMode);
      if (savedMode === "auto-duck" || savedMode === "strict-cut") {
        setChannelModeState(savedMode);
      }
      const savedMasterVol = localStorage.getItem(STORAGE_KEYS.masterVolume);
      if (savedMasterVol !== null) {
        const parsed = Number.parseFloat(savedMasterVol);
        if (Number.isFinite(parsed)) {
          const val = clamp(parsed, 0, 1);
          setMasterVolumeState(val);
          masterVolumeRef.current = val;
        }
      }
      const savedMasterMuted = localStorage.getItem(STORAGE_KEYS.masterMuted);
      if (savedMasterMuted === "true" || savedMasterMuted === "false") {
        const val = savedMasterMuted === "true";
        setMasterMutedState(val);
        masterMutedRef.current = val;
      }
      const savedSfxVol =
        localStorage.getItem(STORAGE_KEYS.sfxVolume) ??
        localStorage.getItem(LEGACY_STORAGE_KEYS.sfxVolume);
      if (savedSfxVol !== null) {
        const parsed = Number.parseFloat(savedSfxVol);
        if (Number.isFinite(parsed)) {
          const val = clamp(parsed, 0, 1);
          setSfxVolumeState(val);
          sfxVolumeRef.current = val;
        }
      }
      const savedSfxMuted = localStorage.getItem(STORAGE_KEYS.sfxMuted);
      if (savedSfxMuted === "true" || savedSfxMuted === "false") {
        const val = savedSfxMuted === "true";
        setSfxMutedState(val);
        sfxMutedRef.current = val;
      }
      const savedPlayerVol =
        localStorage.getItem(STORAGE_KEYS.playerVolume) ??
        localStorage.getItem(LEGACY_STORAGE_KEYS.playerVolume);
      if (savedPlayerVol !== null) {
        const parsed = Number.parseFloat(savedPlayerVol);
        if (Number.isFinite(parsed)) {
          const val = clamp(parsed, 0, 1);
          setPlayerVolumeState(val);
          playerVolumeRef.current = val;
        }
      }
      const savedMusicMuted = localStorage.getItem(STORAGE_KEYS.musicMuted);
      if (savedMusicMuted === "true" || savedMusicMuted === "false") {
        const val = savedMusicMuted === "true";
        setMusicMutedState(val);
        musicMutedRef.current = val;
      }
      const savedCrossfade = localStorage.getItem(STORAGE_KEYS.crossfade);
      if (savedCrossfade !== null) {
        const parsed = Number.parseFloat(savedCrossfade);
        if (Number.isFinite(parsed)) {
          const val = clamp(parsed, -1, 1);
          setCrossfadeState(val);
          crossfadeRef.current = val;
        }
      }
      const savedFallback =
        localStorage.getItem(STORAGE_KEYS.fallbackSynth) ??
        localStorage.getItem(LEGACY_STORAGE_KEYS.fallbackSynth);
      if (savedFallback === "true" || savedFallback === "false") {
        setFallbackSynthEnabledState(savedFallback === "true");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Safely push current position/duration to OS Lock Screen / Control Center
  const syncMediaSessionPosition = useCallback((force = false) => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      typeof navigator.mediaSession.setPositionState !== "function"
    ) {
      return;
    }

    const now = performance.now();
    if (!force && now - lastPositionSyncMsRef.current < 900) return;

    const mediaEl = mediaRef.current;
    if (!mediaEl) return;

    const dur = mediaEl.duration;
    const pos = mediaEl.currentTime;
    if (
      !Number.isFinite(dur) ||
      dur <= 0 ||
      !Number.isFinite(pos) ||
      pos < 0
    ) {
      return;
    }

    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate:
          Number.isFinite(mediaEl.playbackRate) && mediaEl.playbackRate > 0
            ? mediaEl.playbackRate
            : 1,
        position: clamp(pos, 0, dur),
      });
      lastPositionSyncMsRef.current = now;
    } catch {
      // Some browsers throw if metadata/duration is still settling
    }
  }, []);

  const hasActiveSfx = useCallback(() => {
    return Boolean(
      activeBufferSourceRef.current ||
        activeAudioElRef.current ||
        activeFallbackRef.current
    );
  }, []);

  // Lazily create & return persistent Web Audio SFX bus: sfxGainNode -> masterGainNode -> destination
  const ensureSfxBus = useCallback(
    (ctx: AudioContext): { sfxBus: GainNode; masterBus: GainNode } => {
      if (!masterBusGainRef.current || masterBusGainRef.current.context !== ctx) {
        const masterBus = ctx.createGain();
        const sfxBus = ctx.createGain();
        const cross = computeCrossfadeGains(crossfadeRef.current);
        const masterTarget = masterMutedRef.current
          ? 0
          : clamp(masterVolumeRef.current, 0, 1);
        const sfxTarget = sfxMutedRef.current
          ? 0
          : clamp(sfxVolumeRef.current * cross.sfx, 0, 1);

        masterBus.gain.setValueAtTime(masterTarget, ctx.currentTime);
        sfxBus.gain.setValueAtTime(sfxTarget, ctx.currentTime);
        sfxBus.connect(masterBus);
        masterBus.connect(ctx.destination);

        masterBusGainRef.current = masterBus;
        sfxBusGainRef.current = sfxBus;
      }
      return {
        sfxBus: sfxBusGainRef.current!,
        masterBus: masterBusGainRef.current!,
      };
    },
    []
  );

  // Immediately sync live SFX Web Audio bus AND any streaming HTMLAudioElement SFX
  const applySfxMixerGain = useCallback(() => {
    const cross = computeCrossfadeGains(crossfadeRef.current);
    const sfxTarget = sfxMutedRef.current
      ? 0
      : clamp(sfxVolumeRef.current * cross.sfx, 0, 1);
    const masterTarget = masterMutedRef.current
      ? 0
      : clamp(masterVolumeRef.current, 0, 1);

    const ctx = getSharedAudioContext();
    if (ctx && sfxBusGainRef.current && masterBusGainRef.current) {
      const t = ctx.currentTime;
      sfxBusGainRef.current.gain.setTargetAtTime(sfxTarget, t, 0.015);
      masterBusGainRef.current.gain.setTargetAtTime(masterTarget, t, 0.015);
    }

    if (activeAudioElRef.current) {
      const itemGain = activeAudioPadRef.current?.defaultVolume ?? 1;
      const effectiveStreamVol = clamp(
        masterTarget * sfxTarget * itemGain,
        0,
        1
      );
      const isStreamMuted =
        masterMutedRef.current || sfxMutedRef.current || effectiveStreamVol === 0;
      activeAudioElRef.current.muted = isStreamMuted;
      activeAudioElRef.current.volume = effectiveStreamVol;
    }
  }, []);

  const applyPlayerVolume = useCallback((overrideTrack?: IntermissionTrack) => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;
    const track =
      overrideTrack ??
      tracksRef.current[currentTrackIndexRef.current] ??
      tracksRef.current[0];
    const itemGain = track?.defaultVolume ?? 1;
    const cross = computeCrossfadeGains(crossfadeRef.current);
    const isEffectivelyMuted = masterMutedRef.current || musicMutedRef.current;
    const effective = isEffectivelyMuted
      ? 0
      : clamp(
          masterVolumeRef.current *
            playerVolumeRef.current *
            itemGain *
            cross.music *
            duckMultiplierRef.current *
            fadeMultiplierRef.current,
          0,
          1
        );
    mediaEl.muted = isEffectivelyMuted || effective === 0;
    mediaEl.volume = effective;
  }, []);

  const cancelDuckAnimation = useCallback(() => {
    if (duckRafRef.current !== null) {
      cancelAnimationFrame(duckRafRef.current);
      duckRafRef.current = null;
    }
  }, []);

  const cancelFadeAnimation = useCallback(() => {
    if (fadeRafRef.current !== null) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
    fadeMultiplierRef.current = 1;
    setIsFadingOut(false);
  }, []);

  const animateDuck = useCallback(
    (target: number, durationMs: number) => {
      cancelDuckAnimation();
      const startVal = duckMultiplierRef.current;
      if (Math.abs(startVal - target) < 0.005 || durationMs <= 0) {
        duckMultiplierRef.current = target;
        applyPlayerVolume();
        setIsPlayerDucked(target < 0.95);
        return;
      }

      const startTime = performance.now();
      setIsPlayerDucked(target < 0.95);

      const step = (now: number) => {
        const t = clamp((now - startTime) / durationMs, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        duckMultiplierRef.current = startVal + (target - startVal) * eased;
        applyPlayerVolume();
        if (t < 1) {
          duckRafRef.current = requestAnimationFrame(step);
        } else {
          duckMultiplierRef.current = target;
          duckRafRef.current = null;
          applyPlayerVolume();
        }
      };

      duckRafRef.current = requestAnimationFrame(step);
    },
    [applyPlayerVolume, cancelDuckAnimation]
  );

  // Persist setters & update live audio gain immediately
  const setChannelMode = useCallback((mode: ChannelMode) => {
    setChannelModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.channelMode, mode);
    } catch {
      // Ignore
    }
  }, []);

  const setMasterVolume = useCallback(
    (vol: number) => {
      const clamped = clamp(vol, 0, 1);
      setMasterVolumeState(clamped);
      masterVolumeRef.current = clamped;
      try {
        localStorage.setItem(STORAGE_KEYS.masterVolume, String(clamped));
      } catch {
        // Ignore
      }
      applySfxMixerGain();
      applyPlayerVolume();
    },
    [applyPlayerVolume, applySfxMixerGain]
  );

  const setMasterMuted = useCallback(
    (muted: boolean) => {
      setMasterMutedState(muted);
      masterMutedRef.current = muted;
      try {
        localStorage.setItem(STORAGE_KEYS.masterMuted, String(muted));
      } catch {
        // Ignore
      }
      applySfxMixerGain();
      applyPlayerVolume();
    },
    [applyPlayerVolume, applySfxMixerGain]
  );

  const toggleMasterMute = useCallback(() => {
    setMasterMuted(!masterMutedRef.current);
  }, [setMasterMuted]);

  const setSfxVolume = useCallback(
    (vol: number) => {
      const clamped = clamp(vol, 0, 1);
      setSfxVolumeState(clamped);
      sfxVolumeRef.current = clamped;
      try {
        localStorage.setItem(STORAGE_KEYS.sfxVolume, String(clamped));
      } catch {
        // Ignore
      }
      applySfxMixerGain();
    },
    [applySfxMixerGain]
  );

  const setSfxMuted = useCallback(
    (muted: boolean) => {
      setSfxMutedState(muted);
      sfxMutedRef.current = muted;
      try {
        localStorage.setItem(STORAGE_KEYS.sfxMuted, String(muted));
      } catch {
        // Ignore
      }
      applySfxMixerGain();
    },
    [applySfxMixerGain]
  );

  const toggleSfxMute = useCallback(() => {
    setSfxMuted(!sfxMutedRef.current);
  }, [setSfxMuted]);

  const setPlayerVolume = useCallback(
    (vol: number) => {
      const clamped = clamp(vol, 0, 1);
      setPlayerVolumeState(clamped);
      playerVolumeRef.current = clamped;
      try {
        localStorage.setItem(STORAGE_KEYS.playerVolume, String(clamped));
      } catch {
        // Ignore
      }
      applyPlayerVolume();
    },
    [applyPlayerVolume]
  );

  const setMusicMuted = useCallback(
    (muted: boolean) => {
      setMusicMutedState(muted);
      musicMutedRef.current = muted;
      try {
        localStorage.setItem(STORAGE_KEYS.musicMuted, String(muted));
      } catch {
        // Ignore
      }
      applyPlayerVolume();
    },
    [applyPlayerVolume]
  );

  const toggleMusicMute = useCallback(() => {
    setMusicMuted(!musicMutedRef.current);
  }, [setMusicMuted]);

  const setCrossfade = useCallback(
    (value: number) => {
      const clamped = clamp(value, -1, 1);
      setCrossfadeState(clamped);
      crossfadeRef.current = clamped;
      try {
        localStorage.setItem(STORAGE_KEYS.crossfade, String(clamped));
      } catch {
        // Ignore
      }
      applySfxMixerGain();
      applyPlayerVolume();
    },
    [applyPlayerVolume, applySfxMixerGain]
  );

  const resetMixer = useCallback(() => {
    setMasterVolumeState(1);
    masterVolumeRef.current = 1;
    setMasterMutedState(false);
    masterMutedRef.current = false;

    setSfxVolumeState(1);
    sfxVolumeRef.current = 1;
    setSfxMutedState(false);
    sfxMutedRef.current = false;

    setPlayerVolumeState(1);
    playerVolumeRef.current = 1;
    setMusicMutedState(false);
    musicMutedRef.current = false;

    setCrossfadeState(0);
    crossfadeRef.current = 0;

    try {
      localStorage.setItem(STORAGE_KEYS.masterVolume, "1");
      localStorage.setItem(STORAGE_KEYS.masterMuted, "false");
      localStorage.setItem(STORAGE_KEYS.sfxVolume, "1");
      localStorage.setItem(STORAGE_KEYS.sfxMuted, "false");
      localStorage.setItem(STORAGE_KEYS.playerVolume, "1");
      localStorage.setItem(STORAGE_KEYS.musicMuted, "false");
      localStorage.setItem(STORAGE_KEYS.crossfade, "0");
    } catch {
      // Ignore
    }

    applySfxMixerGain();
    applyPlayerVolume();
  }, [applyPlayerVolume, applySfxMixerGain]);

  const setFallbackSynthEnabled = useCallback((enabled: boolean) => {
    setFallbackSynthEnabledState(enabled);
    fallbackSynthRef.current = enabled;
    try {
      localStorage.setItem(STORAGE_KEYS.fallbackSynth, String(enabled));
    } catch {
      // Ignore
    }
  }, []);

  const updatePadStatus = useCallback((padId: string, status: PadLoadStatus) => {
    setSfxLoadStatus((prev) =>
      prev[padId] === status ? prev : { ...prev, [padId]: status }
    );
  }, []);

  // Pre-warm a streaming HTMLAudioElement for large (>1.5 MB) SFX files
  const prewarmStreamingSfx = useCallback(
    (pad: SoundPadItem) => {
      decodeFailedSrcRef.current.add(pad.src);
      let audio = htmlAudioFallbackCacheRef.current.get(pad.id);
      if (!audio) {
        audio = new Audio(pad.src);
        audio.preload = "auto";
        htmlAudioFallbackCacheRef.current.set(pad.id, audio);
      }
      updatePadStatus(pad.id, "ready");
    },
    [updatePadStatus]
  );

  // Fetch & decode a single SFX pad into a ready-to-fire AudioBuffer + silence offset
  const decodeSfxPad = useCallback(
    (pad: SoundPadItem): Promise<DecodedSfxEntry | null> => {
      const cached = decodedSfxCacheRef.current.get(pad.src);
      if (cached) {
        updatePadStatus(pad.id, "ready");
        return Promise.resolve(cached);
      }
      if (decodeFailedSrcRef.current.has(pad.src)) {
        updatePadStatus(pad.id, "ready");
        return Promise.resolve(null);
      }

      const inflight = decodePromiseCacheRef.current.get(pad.src);
      if (inflight) return inflight;

      const task = (async (): Promise<DecodedSfxEntry | null> => {
        try {
          let bytes = rawBytesCacheRef.current.get(pad.src);
          if (!bytes) {
            // Check file size first via HEAD so large multi-minute SFX stream via HTMLAudioElement
            try {
              const head = await fetch(pad.src, { method: "HEAD" });
              if (head.status === 404) {
                failedSrcRef.current.add(pad.src);
                updatePadStatus(pad.id, "missing");
                return null;
              }
              const lenHeader = head.headers.get("content-length");
              const contentLen = lenHeader ? Number.parseInt(lenHeader, 10) : 0;
              if (
                head.ok &&
                Number.isFinite(contentLen) &&
                contentLen > MAX_WEB_AUDIO_DECODE_BYTES
              ) {
                failedSrcRef.current.delete(pad.src);
                prewarmStreamingSfx(pad);
                return null;
              }
            } catch {
              // Proceed to GET if HEAD is blocked by host/proxy
            }

            const res = await fetch(pad.src);
            if (!res.ok) {
              if (res.status === 404) {
                failedSrcRef.current.add(pad.src);
                updatePadStatus(pad.id, "missing");
              }
              return null;
            }
            bytes = await res.arrayBuffer();
            failedSrcRef.current.delete(pad.src);

            if (bytes.byteLength > MAX_WEB_AUDIO_DECODE_BYTES) {
              prewarmStreamingSfx(pad);
              return null;
            }
            rawBytesCacheRef.current.set(pad.src, bytes);
          }

          const ctx = getSharedAudioContext();
          if (!ctx) return null;

          try {
            const decodedBuffer = await ctx.decodeAudioData(bytes.slice(0));
            const startOffset = detectLeadingSilenceOffset(decodedBuffer);
            const playableDuration = Math.max(
              0.05,
              decodedBuffer.duration - startOffset
            );
            const entry: DecodedSfxEntry = {
              buffer: decodedBuffer,
              startOffset,
              playableDuration,
            };
            decodedSfxCacheRef.current.set(pad.src, entry);
            updatePadStatus(pad.id, "ready");
            return entry;
          } catch {
            prewarmStreamingSfx(pad);
            return null;
          }
        } catch {
          // Transient network error — do not permanently blacklist; allow HTMLAudioElement attempt on tap
          updatePadStatus(pad.id, "ready");
          return null;
        } finally {
          decodePromiseCacheRef.current.delete(pad.src);
        }
      })();

      decodePromiseCacheRef.current.set(pad.src, task);
      return task;
    },
    [prewarmStreamingSfx, updatePadStatus]
  );

  // Eagerly fetch & decode ALL SFX pads in parallel on initial mount (Promise.allSettled)
  useEffect(() => {
    void Promise.allSettled(sfxPads.map((pad) => decodeSfxPad(pad)));

    const handleFirstGesture = () => {
      unlockWebAudio();
      void Promise.allSettled(
        sfxPads
          .filter(
            (pad) =>
              !decodedSfxCacheRef.current.has(pad.src) &&
              !failedSrcRef.current.has(pad.src) &&
              !decodeFailedSrcRef.current.has(pad.src)
          )
          .map((pad) => decodeSfxPad(pad))
      );
    };

    window.addEventListener("pointerdown", handleFirstGesture, { once: true });
    window.addEventListener("keydown", handleFirstGesture, { once: true });

    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };
  }, [sfxPads, decodeSfxPad]);

  const stopSfxInternal = useCallback(
    (options: { restoreDuck: boolean }) => {
      if (sfxRafRef.current !== null) {
        cancelAnimationFrame(sfxRafRef.current);
        sfxRafRef.current = null;
      }

      if (activeBufferSourceRef.current) {
        try {
          activeBufferSourceRef.current.onended = null;
          activeBufferSourceRef.current.stop();
          activeBufferSourceRef.current.disconnect();
        } catch {
          // Source may have already finished
        }
        activeBufferSourceRef.current = null;
      }

      if (activeSfxGainRef.current) {
        try {
          activeSfxGainRef.current.disconnect();
        } catch {
          // Ignore
        }
        activeSfxGainRef.current = null;
      }

      if (activeAudioElRef.current) {
        try {
          activeAudioElRef.current.pause();
          activeAudioElRef.current.currentTime = 0;
          activeAudioElRef.current.onended = null;
        } catch {
          // Ignore
        }
        activeAudioElRef.current = null;
      }

      if (activeFallbackRef.current) {
        activeFallbackRef.current.stop();
        activeFallbackRef.current = null;
      }

      activeAudioPadRef.current = null;
      setActiveSfx(null);

      if (options.restoreDuck) {
        animateDuck(1, DUCK_UP_MS);
      }
    },
    [animateDuck]
  );

  const triggerFallbackForPad = useCallback(
    (pad: SoundPadItem, token: number, effectiveVol: number) => {
      const missingPath = describeMissingMediaPath(pad.src);
      onToastRef.current({
        title: `Missing audio for "${pad.title}"`,
        detail: pad.src.startsWith("/")
          ? `Add your file at ${missingPath}${
              fallbackSynthRef.current ? " · Playing demo synth" : ""
            }`
          : `Could not load ${missingPath}${
              fallbackSynthRef.current ? " · Playing demo synth" : ""
            }`,
        tone: "warning",
      });

      if (!fallbackSynthRef.current) {
        if (sfxPlayTokenRef.current === token) {
          stopSfxInternal({ restoreDuck: true });
        }
        return;
      }

      const duration = pad.fallbackDurationSec ?? 1.8;
      const ctx = getSharedAudioContext();
      const sfxDest = ctx ? ensureSfxBus(ctx).sfxBus : null;
      const handle = playFallbackSynth(
        pad.fallbackPreset ?? "chime",
        duration,
        sfxDest ? clamp(pad.defaultVolume ?? 1, 0, 1) : effectiveVol,
        sfxDest
      );
      activeFallbackRef.current = handle;
      activeAudioPadRef.current = pad;
      applySfxMixerGain();

      const startedAt = performance.now();
      setActiveSfx({
        id: pad.id,
        title: pad.title,
        currentTime: 0,
        duration: handle.durationSec,
        progress: 0,
        isFallback: true,
      });

      const tick = (now: number) => {
        if (sfxPlayTokenRef.current !== token) return;
        const elapsed = (now - startedAt) / 1000;
        if (elapsed >= handle.durationSec) {
          stopSfxInternal({ restoreDuck: true });
          return;
        }
        setActiveSfx({
          id: pad.id,
          title: pad.title,
          currentTime: elapsed,
          duration: handle.durationSec,
          progress: clamp(elapsed / handle.durationSec, 0, 1),
          isFallback: true,
        });
        sfxRafRef.current = requestAnimationFrame(tick);
      };

      sfxRafRef.current = requestAnimationFrame(tick);
    },
    [applySfxMixerGain, ensureSfxBus, stopSfxInternal]
  );

  const playHtmlAudioFallback = useCallback(
    (pad: SoundPadItem, token: number, effectiveVol: number) => {
      let audio = htmlAudioFallbackCacheRef.current.get(pad.id);
      if (!audio) {
        audio = new Audio(pad.src);
        audio.preload = "auto";
        htmlAudioFallbackCacheRef.current.set(pad.id, audio);
      } else if (
        (audio.src && !audio.src.endsWith(pad.src)) ||
        Boolean(audio.error)
      ) {
        audio.src = pad.src;
        audio.load();
      }

      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if metadata hasn't finished loading yet
      }
      const isStreamMuted =
        masterMutedRef.current || sfxMutedRef.current || effectiveVol === 0;
      audio.muted = isStreamMuted;
      audio.volume = effectiveVol;
      activeAudioElRef.current = audio;
      activeAudioPadRef.current = pad;

      audio.onended = () => {
        if (sfxPlayTokenRef.current !== token) return;
        stopSfxInternal({ restoreDuck: true });
      };

      const startProgressLoop = (el: HTMLAudioElement) => {
        const tick = () => {
          if (sfxPlayTokenRef.current !== token) return;
          if (el.paused || el.ended) return;
          const dur =
            Number.isFinite(el.duration) && el.duration > 0
              ? el.duration
              : pad.fallbackDurationSec ?? 1;
          const cur = el.currentTime || 0;
          setActiveSfx({
            id: pad.id,
            title: pad.title,
            currentTime: cur,
            duration: dur,
            progress: clamp(cur / dur, 0, 1),
            isFallback: false,
          });
          sfxRafRef.current = requestAnimationFrame(tick);
        };
        sfxRafRef.current = requestAnimationFrame(tick);
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (sfxPlayTokenRef.current !== token) {
              audio?.pause();
              return;
            }
            failedSrcRef.current.delete(pad.src);
            const dur =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : pad.fallbackDurationSec ?? 1;
            setActiveSfx({
              id: pad.id,
              title: pad.title,
              currentTime: 0,
              duration: dur,
              progress: 0,
              isFallback: false,
            });
            startProgressLoop(audio);
          })
          .catch((err: unknown) => {
            if (sfxPlayTokenRef.current !== token) return;
            const errName =
              err instanceof DOMException ? err.name : (err as Error)?.name;
            if (errName === "AbortError") return;
            if (errName === "NotAllowedError") {
              stopSfxInternal({ restoreDuck: true });
              onToastRef.current({
                title: `Tap "${pad.title}" again to play`,
                detail: "Browser blocked delayed audio start after download.",
                tone: "info",
              });
              return;
            }
            triggerFallbackForPad(pad, token, effectiveVol);
          });
      }
    },
    [stopSfxInternal, triggerFallbackForPad]
  );

  const startDecodedBufferPlayback = useCallback(
    (
      pad: SoundPadItem,
      decoded: DecodedSfxEntry,
      ctx: AudioContext,
      token: number
    ) => {
      const { sfxBus } = ensureSfxBus(ctx);
      applySfxMixerGain();

      const source = ctx.createBufferSource();
      source.buffer = decoded.buffer;

      // Per-source gain carries only pad.defaultVolume; live faders/mutes/crossfade control sfxBus & masterBus
      const itemGainNode = ctx.createGain();
      itemGainNode.gain.setValueAtTime(
        clamp(pad.defaultVolume ?? 1, 0, 1),
        ctx.currentTime
      );

      source.connect(itemGainNode);
      itemGainNode.connect(sfxBus);

      const startCtxTime = ctx.currentTime;
      const startWallMs = performance.now();
      source.start(0, decoded.startOffset);

      activeBufferSourceRef.current = source;
      activeSfxGainRef.current = itemGainNode;
      activeAudioPadRef.current = pad;

      source.onended = () => {
        if (sfxPlayTokenRef.current !== token) return;
        stopSfxInternal({ restoreDuck: true });
      };

      const playableDuration = decoded.playableDuration;
      setActiveSfx({
        id: pad.id,
        title: pad.title,
        currentTime: 0,
        duration: playableDuration,
        progress: 0,
        isFallback: false,
      });

      const tick = (nowMs: number) => {
        if (sfxPlayTokenRef.current !== token) return;
        const ctxElapsed = Math.max(0, ctx.currentTime - startCtxTime);
        const wallElapsed = Math.max(0, (nowMs - startWallMs) / 1000);
        const elapsed = ctx.state === "running" ? ctxElapsed : wallElapsed;

        if (elapsed >= playableDuration) {
          stopSfxInternal({ restoreDuck: true });
          return;
        }
        setActiveSfx({
          id: pad.id,
          title: pad.title,
          currentTime: elapsed,
          duration: playableDuration,
          progress: clamp(elapsed / playableDuration, 0, 1),
          isFallback: false,
        });
        sfxRafRef.current = requestAnimationFrame(tick);
      };

      sfxRafRef.current = requestAnimationFrame(tick);
    },
    [applySfxMixerGain, ensureSfxBus, stopSfxInternal]
  );

  const applyChannelModeForSfxStart = useCallback(() => {
    const mediaEl = mediaRef.current;
    if (channelModeRef.current === "strict-cut") {
      cancelFadeAnimation();
      if (mediaEl && !mediaEl.paused) {
        mediaEl.pause();
        setIsPlayerPlaying(false);
        setMediaSessionState("paused");
      }
      duckMultiplierRef.current = 1;
      setIsPlayerDucked(false);
      applyPlayerVolume();
    } else if (mediaEl && !mediaEl.paused) {
      animateDuck(DUCK_LEVEL, DUCK_DOWN_MS);
    }
  }, [animateDuck, applyPlayerVolume, cancelFadeAnimation]);

  const playSfx = useCallback(
    (pad: SoundPadItem) => {
      // 1. AUDIO FIRST: synchronously resume AudioContext & fire pre-decoded buffer
      const ctx = getSharedAudioContext();
      if (ctx && ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }

      const token = ++sfxPlayTokenRef.current;
      stopSfxInternal({ restoreDuck: false });

      const cross = computeCrossfadeGains(crossfadeRef.current);
      const effectiveVol =
        masterMutedRef.current || sfxMutedRef.current
          ? 0
          : clamp(
              masterVolumeRef.current *
                sfxVolumeRef.current *
                cross.sfx *
                (pad.defaultVolume ?? 1),
              0,
              1
            );

      const cachedDecoded = decodedSfxCacheRef.current.get(pad.src);
      if (cachedDecoded && ctx) {
        startDecodedBufferPlayback(pad, cachedDecoded, ctx, token);
        // 2. Channel ducking & haptics second
        applyChannelModeForSfxStart();
        if (
          typeof navigator !== "undefined" &&
          typeof navigator.vibrate === "function"
        ) {
          try {
            navigator.vibrate(10);
          } catch {
            // Fail silently
          }
        }
        return;
      }

      // Streaming fast path for large (>1.5 MB) SFX files (fires synchronously inside click gesture)
      if (decodeFailedSrcRef.current.has(pad.src) || !ctx) {
        playHtmlAudioFallback(pad, token, effectiveVol);
        applyChannelModeForSfxStart();
        if (
          typeof navigator !== "undefined" &&
          typeof navigator.vibrate === "function"
        ) {
          try {
            navigator.vibrate(10);
          } catch {
            // Fail silently
          }
        }
        return;
      }

      applyChannelModeForSfxStart();
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.vibrate === "function"
      ) {
        try {
          navigator.vibrate(10);
        } catch {
          // Fail silently
        }
      }

      if (failedSrcRef.current.has(pad.src)) {
        triggerFallbackForPad(pad, token, effectiveVol);
        return;
      }

      void decodeSfxPad(pad).then((decoded) => {
        if (sfxPlayTokenRef.current !== token) return;
        if (decoded) {
          const liveCtx = getSharedAudioContext();
          if (liveCtx) {
            if (liveCtx.state === "suspended") {
              void liveCtx.resume().catch(() => {});
            }
            startDecodedBufferPlayback(pad, decoded, liveCtx, token);
            return;
          }
        }
        const liveCross = computeCrossfadeGains(crossfadeRef.current);
        const liveVol =
          masterMutedRef.current || sfxMutedRef.current
            ? 0
            : clamp(
                masterVolumeRef.current *
                  sfxVolumeRef.current *
                  liveCross.sfx *
                  (pad.defaultVolume ?? 1),
                0,
                1
              );
        if (failedSrcRef.current.has(pad.src)) {
          triggerFallbackForPad(pad, token, liveVol);
        } else {
          playHtmlAudioFallback(pad, token, liveVol);
        }
      });
    },
    [
      applyChannelModeForSfxStart,
      decodeSfxPad,
      playHtmlAudioFallback,
      startDecodedBufferPlayback,
      stopSfxInternal,
      triggerFallbackForPad,
    ]
  );

  // Audio Queue Player controls (native <audio> element directly to device output)
  const playIntermission = useCallback(async () => {
    const mediaEl = mediaRef.current;
    const track =
      tracksRef.current[currentTrackIndexRef.current] ?? tracksRef.current[0];
    if (!mediaEl || !track) return;

    unlockWebAudio();
    cancelFadeAnimation();
    setPlayerError(null);

    // If no SFX is actively playing, ensure we never stay stuck ducked or muted
    if (!hasActiveSfx() && duckRafRef.current === null) {
      duckMultiplierRef.current = 1;
      setIsPlayerDucked(false);
    }

    // Verify the <audio> element's resolved source actually matches the active track
    const expectedUrl = resolveMediaUrl(track.src);
    const currentLoadedUrl = mediaEl.currentSrc || mediaEl.src || "";
    const needsReload =
      loadedTrackSrcRef.current !== track.src ||
      currentLoadedUrl !== expectedUrl ||
      Boolean(mediaEl.error);

    if (needsReload) {
      try {
        mediaEl.pause();
      } catch {
        // Ignore
      }
      mediaEl.src = track.src;
      loadedTrackSrcRef.current = track.src;
      mediaEl.currentTime = 0;
      mediaEl.load();
    }

    mediaEl.loop = loopTrackRef.current;
    applyPlayerVolume(track);

    try {
      await mediaEl.play();
      // Re-apply volume & mute state after play resolves
      applyPlayerVolume(track);
      setIsPlayerPlaying(true);
      setMediaSessionState("playing");
      syncMediaSessionPosition(true);
    } catch (err: unknown) {
      const errName =
        err instanceof DOMException ? err.name : (err as Error)?.name;
      if (errName === "AbortError") return;
      setIsPlayerPlaying(false);
      setMediaSessionState("none");
      const missingPath = describeMissingMediaPath(track.src);
      setPlayerError(missingPath);
      onToastRef.current({
        title: `Couldn't load "${track.title}"`,
        detail: track.src.startsWith("/")
          ? `Add ${missingPath} or drop local .mp3 files into the player.`
          : `Check audio URL or drop local .mp3 files into the player.`,
        tone: "warning",
      });
    }
  }, [
    applyPlayerVolume,
    cancelFadeAnimation,
    hasActiveSfx,
    syncMediaSessionPosition,
  ]);

  const pauseIntermission = useCallback(() => {
    cancelFadeAnimation();
    const mediaEl = mediaRef.current;
    if (mediaEl && !mediaEl.paused) {
      mediaEl.pause();
    }
    setIsPlayerPlaying(false);
    setMediaSessionState("paused");
    syncMediaSessionPosition(true);
  }, [cancelFadeAnimation, syncMediaSessionPosition]);

  const togglePlayIntermission = useCallback(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;
    if (mediaEl.paused) {
      void playIntermission();
    } else {
      pauseIntermission();
    }
  }, [pauseIntermission, playIntermission]);

  const seekIntermission = useCallback(
    (targetSeconds: number, autoStart = false) => {
      const mediaEl = mediaRef.current;
      if (!mediaEl) return;
      const track =
        tracksRef.current[currentTrackIndexRef.current] ?? tracksRef.current[0];
      const maxDur =
        Number.isFinite(mediaEl.duration) && mediaEl.duration > 0
          ? mediaEl.duration
          : track?.durationHintSec ?? 0;
      const clamped =
        maxDur > 0 ? clamp(targetSeconds, 0, maxDur) : Math.max(0, targetSeconds);

      try {
        if (mediaEl.readyState >= 1) {
          mediaEl.currentTime = clamped;
          pendingSeekRef.current = null;
          syncMediaSessionPosition(true);
        } else {
          pendingSeekRef.current = clamped;
        }
      } catch {
        pendingSeekRef.current = clamped;
      }
      setPlayerCurrentTime(clamped);

      if (autoStart && mediaEl.paused) {
        void playIntermission();
      }
    },
    [playIntermission, syncMediaSessionPosition]
  );

  const skipIntermissionBy = useCallback(
    (deltaSeconds: number) => {
      const mediaEl = mediaRef.current;
      const base = mediaEl ? mediaEl.currentTime : playerCurrentTime;
      seekIntermission(base + deltaSeconds, false);
    },
    [playerCurrentTime, seekIntermission]
  );

  const selectTrack = useCallback(
    (index: number, autoStart = false, recordHistory = true) => {
      if (index < 0 || index >= tracksRef.current.length) return;
      if (recordHistory && index !== currentTrackIndexRef.current) {
        playHistoryRef.current = [
          ...playHistoryRef.current.slice(-24),
          currentTrackIndexRef.current,
        ];
      }
      cancelFadeAnimation();
      setPlayerError(null);
      setPlayerCurrentTime(0);
      setPlayerDuration(tracksRef.current[index]?.durationHintSec ?? 0);
      pendingAutoPlayRef.current = autoStart;
      setCurrentTrackIndex(index);
      if (!autoStart) {
        const mediaEl = mediaRef.current;
        if (mediaEl && !mediaEl.paused) {
          mediaEl.pause();
        }
        setIsPlayerPlaying(false);
        setMediaSessionState("paused");
      }
    },
    [cancelFadeAnimation]
  );

  const pickNextTrackIndex = useCallback((forceWrap: boolean): number | null => {
    const total = tracksRef.current.length;
    if (total === 0) return null;
    const idx = currentTrackIndexRef.current;

    if (shuffleRef.current && total > 1) {
      let nextIdx = idx;
      for (let attempt = 0; attempt < 8 && nextIdx === idx; attempt++) {
        nextIdx = Math.floor(Math.random() * total);
      }
      if (nextIdx === idx) nextIdx = (idx + 1) % total;
      return nextIdx;
    }

    if (idx + 1 < total) return idx + 1;
    if (forceWrap || loopPlaylistRef.current) return 0;
    return null;
  }, []);

  const nextTrack = useCallback(() => {
    const total = tracksRef.current.length;
    if (total === 0) return;
    if (total === 1) {
      seekIntermission(0, true);
      return;
    }
    const nextIdx = pickNextTrackIndex(true);
    if (nextIdx !== null) {
      selectTrack(nextIdx, true, true);
    }
  }, [pickNextTrackIndex, seekIntermission, selectTrack]);

  // Spotify-style Previous Track: restart at 0:00 if past 3s, else go to previous track
  const previousTrack = useCallback(() => {
    const mediaEl = mediaRef.current;
    const cur = mediaEl ? mediaEl.currentTime : playerCurrentTime;
    const total = tracksRef.current.length;
    if (total === 0) return;

    if (cur > 3 || total === 1) {
      seekIntermission(0, isPlayerPlaying);
      return;
    }

    if (shuffleRef.current && playHistoryRef.current.length > 0) {
      const prevFromHistory = playHistoryRef.current.pop();
      if (
        prevFromHistory !== undefined &&
        prevFromHistory >= 0 &&
        prevFromHistory < total
      ) {
        selectTrack(prevFromHistory, true, false);
        return;
      }
    }

    const idx = currentTrackIndexRef.current;
    const prevIdx = idx > 0 ? idx - 1 : loopPlaylistRef.current ? total - 1 : 0;
    selectTrack(prevIdx, true, false);
  }, [isPlayerPlaying, playerCurrentTime, seekIntermission, selectTrack]);

  const fadeOutPlayer = useCallback(
    (durationMs = FADE_OUT_MS) => {
      const mediaEl = mediaRef.current;
      if (!mediaEl || mediaEl.paused) {
        cancelFadeAnimation();
        return;
      }

      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
      }

      setIsFadingOut(true);
      const startMultiplier = fadeMultiplierRef.current;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = clamp((now - startTime) / durationMs, 0, 1);
        fadeMultiplierRef.current = startMultiplier * Math.pow(1 - t, 1.8);
        applyPlayerVolume();

        if (t < 1 && !mediaEl.paused) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
          mediaEl.pause();
          setIsPlayerPlaying(false);
          setMediaSessionState("paused");
          fadeMultiplierRef.current = 1;
          setIsFadingOut(false);
          applyPlayerVolume();
          syncMediaSessionPosition(true);
        }
      };

      fadeRafRef.current = requestAnimationFrame(step);
    },
    [applyPlayerVolume, cancelFadeAnimation, syncMediaSessionPosition]
  );

  // Instant Panic Stop All
  const stopAll = useCallback(() => {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      try {
        navigator.vibrate([15, 25, 15]);
      } catch {
        // Ignore
      }
    }

    sfxPlayTokenRef.current += 1;
    stopSfxInternal({ restoreDuck: false });
    cancelDuckAnimation();
    cancelFadeAnimation();
    duckMultiplierRef.current = 1;
    setIsPlayerDucked(false);

    const mediaEl = mediaRef.current;
    if (mediaEl) {
      mediaEl.pause();
    }
    setIsPlayerPlaying(false);
    setMediaSessionState("none");
    applyPlayerVolume();
  }, [
    applyPlayerVolume,
    cancelDuckAnimation,
    cancelFadeAnimation,
    stopSfxInternal,
  ]);

  // Native single-track loop sync so iPadOS keeps repeating even while locked
  useEffect(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;
    mediaEl.loop = loopTrack;
  }, [loopTrack, currentTrack]);

  // Clean teardown before removing a track from the queue (runs BEFORE revoking blob URL)
  const handleTrackRemoved = useCallback(
    (removedIndex: number, fallbackTrack: IntermissionTrack | null) => {
      cancelFadeAnimation();

      // Remove stale shuffle history entries and shift indices above removedIndex
      playHistoryRef.current = playHistoryRef.current
        .filter((i) => i !== removedIndex)
        .map((i) => (i > removedIndex ? i - 1 : i));

      const activeIdx = currentTrackIndexRef.current;

      // If an earlier track was deleted, simply shift active index down without interrupting audio
      if (removedIndex < activeIdx) {
        const shifted = Math.max(0, activeIdx - 1);
        currentTrackIndexRef.current = shifted;
        setCurrentTrackIndex(shifted);
        return;
      }

      // If a later (inactive) track was deleted, nothing to tear down
      if (removedIndex > activeIdx) {
        return;
      }

      // The currently active track is being removed -> cleanly switch <audio> BEFORE blob revoke
      const mediaEl = mediaRef.current;
      pendingAutoPlayRef.current = false;
      pendingSeekRef.current = null;

      // Only keep ducking if an SFX is genuinely still playing; otherwise restore full gain
      if (!hasActiveSfx()) {
        cancelDuckAnimation();
        duckMultiplierRef.current = 1;
        setIsPlayerDucked(false);
      }

      if (mediaEl) {
        try {
          mediaEl.pause();
          mediaEl.currentTime = 0;
        } catch {
          // Ignore
        }

        if (fallbackTrack) {
          mediaEl.src = fallbackTrack.src;
          loadedTrackSrcRef.current = fallbackTrack.src;
          mediaEl.loop = loopTrackRef.current;
          applyPlayerVolume(fallbackTrack);
          mediaEl.load();
        } else {
          mediaEl.removeAttribute("src");
          loadedTrackSrcRef.current = null;
          mediaEl.load();
        }
      }

      currentTrackIndexRef.current = 0;
      setCurrentTrackIndex(0);
      setIsPlayerPlaying(false);
      setMediaSessionState("none");
      setPlayerError(null);
      setPlayerCurrentTime(0);
      setPlayerDuration(fallbackTrack?.durationHintSec ?? 0);
    },
    [applyPlayerVolume, cancelDuckAnimation, cancelFadeAnimation, hasActiveSfx]
  );

  // Sync audio element when track changes
  useEffect(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl || !currentTrack) return;

    const expectedUrl = resolveMediaUrl(currentTrack.src);
    const currentUrl = mediaEl.currentSrc || mediaEl.src || "";
    const srcChanged =
      loadedTrackSrcRef.current !== currentTrack.src ||
      currentUrl !== expectedUrl;

    setPlayerError(null);
    mediaEl.loop = loopTrackRef.current;

    if (srcChanged) {
      try {
        if (!mediaEl.paused) mediaEl.pause();
      } catch {
        // Ignore
      }
      mediaEl.src = currentTrack.src;
      loadedTrackSrcRef.current = currentTrack.src;
      mediaEl.currentTime = 0;
      setPlayerCurrentTime(0);
      setPlayerDuration(currentTrack.durationHintSec ?? 0);
      applyPlayerVolume(currentTrack);
      mediaEl.load();
    } else {
      applyPlayerVolume(currentTrack);
    }

    if (pendingAutoPlayRef.current) {
      pendingAutoPlayRef.current = false;
      void playIntermission();
    }
  }, [currentTrack, applyPlayerVolume, playIntermission]);

  // Media Session API: metadata sync
  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      typeof MediaMetadata === "undefined"
    ) {
      return;
    }

    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist || "ZingFader Audio Deck",
        album: "ZingFader",
      });
    } catch {
      // Ignore metadata errors on unsupported implementations
    }
  }, [currentTrack]);

  // Media Session API: playbackState sync
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.playbackState = mediaSessionState;
    } catch {
      // Ignore
    }
  }, [mediaSessionState]);

  // Media Session API: register Lock Screen / Control Center / hardware media key handlers
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }

    const ms = navigator.mediaSession;
    const register = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Browser does not support this specific MediaSessionAction
      }
    };

    register("play", () => {
      void playIntermission();
    });
    register("pause", () => {
      pauseIntermission();
    });
    register("stop", () => {
      stopAll();
    });
    register("previoustrack", () => {
      previousTrack();
    });
    register("nexttrack", () => {
      nextTrack();
    });
    register("seekbackward", (details) => {
      const offset =
        details && typeof details.seekOffset === "number" && details.seekOffset > 0
          ? details.seekOffset
          : 10;
      skipIntermissionBy(-offset);
    });
    register("seekforward", (details) => {
      const offset =
        details && typeof details.seekOffset === "number" && details.seekOffset > 0
          ? details.seekOffset
          : 10;
      skipIntermissionBy(offset);
    });
    register("seekto", (details) => {
      if (details && typeof details.seekTime === "number") {
        seekIntermission(details.seekTime, false);
      }
    });

    return () => {
      const actions: MediaSessionAction[] = [
        "play",
        "pause",
        "stop",
        "previoustrack",
        "nexttrack",
        "seekbackward",
        "seekforward",
        "seekto",
      ];
      for (const action of actions) {
        register(action, null);
      }
    };
  }, [
    nextTrack,
    pauseIntermission,
    playIntermission,
    previousTrack,
    seekIntermission,
    skipIntermissionBy,
    stopAll,
  ]);

  // Attach audio element event listeners
  const handleMediaTimeUpdate = useCallback(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;
    setPlayerCurrentTime(mediaEl.currentTime || 0);
    syncMediaSessionPosition(false);
  }, [syncMediaSessionPosition]);

  const handleMediaLoadedMetadata = useCallback(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;
    setPlayerError(null);
    if (Number.isFinite(mediaEl.duration) && mediaEl.duration > 0) {
      setPlayerDuration(mediaEl.duration);
    }
    if (pendingSeekRef.current !== null) {
      const target =
        Number.isFinite(mediaEl.duration) && mediaEl.duration > 0
          ? clamp(pendingSeekRef.current, 0, mediaEl.duration)
          : pendingSeekRef.current;
      try {
        mediaEl.currentTime = target;
        setPlayerCurrentTime(target);
      } catch {
        // Ignore seek errors
      }
      pendingSeekRef.current = null;
    }
    mediaEl.loop = loopTrackRef.current;
    applyPlayerVolume();
    syncMediaSessionPosition(true);
  }, [applyPlayerVolume, syncMediaSessionPosition]);

  const handleMediaPlay = useCallback(() => {
    setIsPlayerPlaying(true);
    setMediaSessionState("playing");
    setPlayerError(null);
    applyPlayerVolume();
    syncMediaSessionPosition(true);
  }, [applyPlayerVolume, syncMediaSessionPosition]);

  const handleMediaPause = useCallback(() => {
    setIsPlayerPlaying(false);
    setMediaSessionState((prev) => (prev === "none" ? "none" : "paused"));
    syncMediaSessionPosition(true);
  }, [syncMediaSessionPosition]);

  const handleMediaEnded = useCallback(() => {
    const mediaEl = mediaRef.current;
    if (!mediaEl) return;

    if (loopTrackRef.current) {
      mediaEl.currentTime = 0;
      void playIntermission();
      return;
    }

    if (autoNextRef.current || loopPlaylistRef.current) {
      const nextIdx = pickNextTrackIndex(false);
      if (nextIdx !== null) {
        if (nextIdx === currentTrackIndexRef.current) {
          mediaEl.currentTime = 0;
          void playIntermission();
        } else {
          selectTrack(nextIdx, true, true);
        }
        return;
      }
    }

    setIsPlayerPlaying(false);
    setMediaSessionState("none");
  }, [pickNextTrackIndex, playIntermission, selectTrack]);

  const handleMediaError = useCallback(() => {
    const track =
      tracksRef.current[currentTrackIndexRef.current] ?? tracksRef.current[0];
    setIsPlayerPlaying(false);
    setMediaSessionState("none");
    if (track) {
      setPlayerError(describeMissingMediaPath(track.src));
    }
  }, []);

  // Stop ONLY the active SFX (Web Audio buffer, HTMLAudioElement, or demo synth)
  // without pausing/resetting the Audio Queue, and smoothly recover from auto-ducking.
  const stopSfxOnly = useCallback(() => {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      try {
        navigator.vibrate(10);
      } catch {
        // Fail silently
      }
    }
    sfxPlayTokenRef.current += 1;
    stopSfxInternal({ restoreDuck: true });
  }, [stopSfxInternal]);

  // Desktop keyboard shortcuts (active across routes; paused while warning modal is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (suspendShortcutsRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        stopAll();
        return;
      }

      if (e.shiftKey && e.key === "ArrowLeft") {
        e.preventDefault();
        previousTrack();
        return;
      }

      if (e.shiftKey && e.key === "ArrowRight") {
        e.preventDefault();
        nextTrack();
        return;
      }

      if (e.shiftKey) return;

      if (e.key === "Backspace") {
        if (!e.repeat && (hasActiveSfx() || Boolean(activeAudioPadRef.current))) {
          e.preventDefault();
          stopSfxOnly();
        }
        return;
      }

      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        togglePlayIntermission();
        return;
      }

      if (e.repeat) return;

      const normalized = e.key.toUpperCase();
      const matchedPad = visiblePadsRef.current.find(
        (p) => p.hotkey && p.hotkey.toUpperCase() === normalized
      );
      if (matchedPad) {
        e.preventDefault();
        if (onTriggerSfxRef.current) {
          onTriggerSfxRef.current(matchedPad);
        } else {
          playSfx(matchedPad);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasActiveSfx,
    nextTrack,
    playSfx,
    previousTrack,
    stopAll,
    stopSfxOnly,
    togglePlayIntermission,
  ]);

  // Clean shutdown ONLY when the page/tab is actually closed or unloaded (NEVER on visibilitychange/tab switch/lock)
  useEffect(() => {
    const shutdownAllAudio = () => {
      sfxPlayTokenRef.current += 1;
      if (sfxRafRef.current !== null) {
        cancelAnimationFrame(sfxRafRef.current);
        sfxRafRef.current = null;
      }
      if (duckRafRef.current !== null) {
        cancelAnimationFrame(duckRafRef.current);
        duckRafRef.current = null;
      }
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      if (activeBufferSourceRef.current) {
        try {
          activeBufferSourceRef.current.onended = null;
          activeBufferSourceRef.current.stop();
          activeBufferSourceRef.current.disconnect();
        } catch {
          // Ignore
        }
        activeBufferSourceRef.current = null;
      }
      if (activeSfxGainRef.current) {
        try {
          activeSfxGainRef.current.disconnect();
        } catch {
          // Ignore
        }
        activeSfxGainRef.current = null;
      }
      if (activeFallbackRef.current) {
        activeFallbackRef.current.stop();
        activeFallbackRef.current = null;
      }
      if (activeAudioElRef.current) {
        try {
          activeAudioElRef.current.pause();
          activeAudioElRef.current.currentTime = 0;
        } catch {
          // Ignore
        }
        activeAudioElRef.current = null;
      }
      const mediaEl = mediaRef.current;
      if (mediaEl) {
        try {
          mediaEl.loop = false;
          mediaEl.pause();
          mediaEl.currentTime = 0;
        } catch {
          // Ignore
        }
      }
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        try {
          navigator.mediaSession.playbackState = "none";
        } catch {
          // Ignore
        }
      }
      onBeforeShutdownRef.current?.();
    };

    const handlePageHide = () => {
      shutdownAllAudio();
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      shutdownAllAudio();
    };
  }, []);

  return {
    mediaRef,
    channelMode,
    setChannelMode,
    masterVolume,
    setMasterVolume,
    masterMuted,
    setMasterMuted,
    toggleMasterMute,
    sfxVolume,
    setSfxVolume,
    sfxMuted,
    setSfxMuted,
    toggleSfxMute,
    playerVolume,
    setPlayerVolume,
    musicMuted,
    setMusicMuted,
    toggleMusicMute,
    crossfade,
    setCrossfade,
    resetMixer,
    fallbackSynthEnabled,
    setFallbackSynthEnabled,
    sfxLoadStatus,
    activeSfx,
    playSfx,
    stopSfxOnly,
    stopSfx: stopSfxOnly,
    currentTrack,
    currentTrackIndex,
    selectTrack,
    handleTrackRemoved,
    previousTrack,
    nextTrack,
    isPlayerPlaying,
    isPlayerDucked,
    isFadingOut,
    playerCurrentTime,
    playerDuration,
    playerError,
    playIntermission,
    pauseIntermission,
    togglePlayIntermission,
    seekIntermission,
    skipIntermissionBy,
    fadeOutPlayer,
    stopAll,
    shuffle,
    setShuffle,
    loopTrack,
    setLoopTrack,
    loopPlaylist,
    setLoopPlaylist,
    autoNext,
    setAutoNext,
    mediaEventHandlers: {
      onTimeUpdate: handleMediaTimeUpdate,
      onLoadedMetadata: handleMediaLoadedMetadata,
      onPlay: handleMediaPlay,
      onPause: handleMediaPause,
      onEnded: handleMediaEnded,
      onError: handleMediaError,
    },
  };
}
