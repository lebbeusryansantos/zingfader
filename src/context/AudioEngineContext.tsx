"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ToastStack } from "@/components/ToastStack";
import { WarningConfirmModal } from "@/components/WarningConfirmModal";
import { useAudioEngine } from "@/hooks/useAudioEngine";
import { useWakeLock, type UseWakeLockResult } from "@/hooks/useWakeLock";
import type {
  EventConfig,
  IntermissionTrack,
  SoundPadItem,
  ToastMessage,
} from "@/types/audio";

const SAFE_MODE_STORAGE_KEY = "zingfader:safeMode";

const VIDEO_EXT_REGEX = /\.(mp4|mov|mkv|webm|avi|m4v|wmv|flv)$/i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|m4a|ogg|aac|flac)$/i;

function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/") || VIDEO_EXT_REGEX.test(file.name);
}

function isAudioFile(file: File): boolean {
  if (isVideoFile(file)) return false;
  return file.type.startsWith("audio/") || AUDIO_EXT_REGEX.test(file.name);
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, "");
}

export function isRiskyPad(pad: SoundPadItem): boolean {
  return Boolean(pad.isSpecial || pad.requiresWarning);
}

type AudioEngineReturn = ReturnType<typeof useAudioEngine>;

export interface AudioEngineContextValue {
  config: EventConfig;
  audio: AudioEngineReturn;
  wakeLock: UseWakeLockResult;
  allTracks: IntermissionTrack[];
  safeMode: boolean;
  setSafeMode: (enabled: boolean) => void;
  triggerSfx: (pad: SoundPadItem) => void;
  stopSfxOnly: () => void;
  handleAddLocalFiles: (fileList: FileList | File[]) => void;
  handleRemoveLocalTrack: (trackId: string) => void;
  setVisibleSfxPads: (pads: SoundPadItem[]) => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
}

const AudioEngineContext = createContext<AudioEngineContextValue | null>(null);

interface AudioEngineProviderProps {
  config: EventConfig;
  children: ReactNode;
}

export function AudioEngineProvider({
  config,
  children,
}: AudioEngineProviderProps) {
  // User-added local audio queue (persists across / <-> /about navigation)
  const [localTracks, setLocalTracks] = useState<IntermissionTrack[]>([]);
  const objectUrlsRef = useRef<Map<string, string>>(new Map());

  // Safe Mode (persisted in localStorage, defaults to false)
  const [safeMode, setSafeModeState] = useState<boolean>(false);

  // Per-pad session-only skip set for risky clip warnings (React memory ONLY — never persisted)
  const [skippedWarningPadIds, setSkippedWarningPadIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingWarningPad, setPendingWarningPad] =
    useState<SoundPadItem | null>(null);

  const safeModeRef = useRef(safeMode);
  const skippedWarningPadIdsRef = useRef(skippedWarningPadIds);
  safeModeRef.current = safeMode;
  skippedWarningPadIdsRef.current = skippedWarningPadIds;

  // Visible SFX pads synced from the active soundboard route (empty on /about)
  const [visibleSfxPads, setVisibleSfxPads] = useState<SoundPadItem[]>(
    config.sfxPads
  );

  // Global non-blocking toast stack
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  // Hydrate Safe Mode preference from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAFE_MODE_STORAGE_KEY);
      if (saved === "true" || saved === "false") {
        setSafeModeState(saved === "true");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => {
        const filtered = prev.filter((item) => item.title !== toast.title);
        return [...filtered.slice(-2), { ...toast, id }];
      });
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const revokeAllObjectUrls = useCallback(() => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    const timerMap = toastTimersRef.current;
    return () => {
      timerMap.forEach((timer) => window.clearTimeout(timer));
      timerMap.clear();
    };
  }, []);

  const allTracks = useMemo(
    () => [...config.intermissionTracks, ...localTracks],
    [config.intermissionTracks, localTracks]
  );

  const playSfxRef = useRef<((pad: SoundPadItem) => void) | null>(null);

  // Unified SFX trigger guard for BOTH clicks/taps and keyboard hotkeys
  const triggerSfx = useCallback((pad: SoundPadItem) => {
    if (safeModeRef.current && isRiskyPad(pad)) {
      return;
    }
    if (pad.requiresWarning && !skippedWarningPadIdsRef.current.has(pad.id)) {
      setPendingWarningPad(pad);
      return;
    }
    playSfxRef.current?.(pad);
  }, []);

  const wakeLock = useWakeLock();
  const audio = useAudioEngine({
    sfxPads: config.sfxPads,
    visibleSfxPads,
    tracks: allTracks,
    onToast: pushToast,
    onBeforeShutdown: revokeAllObjectUrls,
    onTriggerSfx: triggerSfx,
    suspendShortcuts: Boolean(pendingWarningPad),
  });

  playSfxRef.current = audio.playSfx;

  const setSafeMode = useCallback(
    (enabled: boolean) => {
      setSafeModeState(enabled);
      safeModeRef.current = enabled;
      try {
        localStorage.setItem(SAFE_MODE_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore
      }
      if (enabled) {
        setPendingWarningPad(null);
        // If a risky/special pad is actively playing when Safe Mode turns ON, stop it immediately
        if (audio.activeSfx) {
          const activePad = config.sfxPads.find(
            (p) => p.id === audio.activeSfx?.id
          );
          if (activePad && isRiskyPad(activePad)) {
            audio.stopSfxOnly();
          }
        }
      }
    },
    [audio, config.sfxPads]
  );

  const handleConfirmWarning = useCallback(
    (pad: SoundPadItem, skipForSession: boolean) => {
      if (skipForSession) {
        const nextSet = new Set(skippedWarningPadIdsRef.current);
        nextSet.add(pad.id);
        skippedWarningPadIdsRef.current = nextSet;
        setSkippedWarningPadIds(nextSet);
      }
      setPendingWarningPad(null);
      audio.playSfx(pad);
    },
    [audio]
  );

  const handleCancelWarning = useCallback(() => {
    setPendingWarningPad(null);
  }, []);

  const handleAddLocalFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      const hasVideo = files.some((f) => isVideoFile(f));
      const validAudio = files.filter((f) => isAudioFile(f));

      if (hasVideo) {
        pushToast({
          title:
            "Audio files only — video files (.mp4, etc.) are not supported.",
          detail:
            validAudio.length > 0
              ? `Queued ${validAudio.length} audio file${validAudio.length === 1 ? "" : "s"} and skipped video.`
              : "Please choose .mp3, .wav, .m4a, or .ogg audio files.",
          tone: "warning",
        });
      }

      if (validAudio.length === 0) {
        if (!hasVideo) {
          pushToast({
            title: "Unsupported file format",
            detail: "Drop or pick .mp3, .wav, .m4a, or .ogg audio files.",
            tone: "warning",
          });
        }
        return;
      }

      const created: IntermissionTrack[] = validAudio.map((file) => {
        const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.set(id, url);
        return {
          id,
          title: stripExtension(file.name),
          artist: "Local Audio (Temporary)",
          src: url,
          defaultVolume: 1,
          cues: [],
          isLocalTemporary: true,
        };
      });

      const nextIndex = config.intermissionTracks.length + localTracks.length;
      setLocalTracks((prev) => [...prev, ...created]);
      window.setTimeout(() => {
        audio.selectTrack(nextIndex, true);
      }, 20);

      pushToast({
        title: `Queued ${created.length === 1 ? `"${created[0].title}"` : `${created.length} local audio tracks`}`,
        detail: "Stored in temporary browser memory · resets on refresh.",
        tone: "info",
      });
    },
    [audio, config.intermissionTracks.length, localTracks.length, pushToast]
  );

  const handleRemoveLocalTrack = useCallback(
    (trackId: string) => {
      const removedIndex = allTracks.findIndex((t) => t.id === trackId);
      const remaining = allTracks.filter((t) => t.id !== trackId);
      const fallbackTrack = remaining[0] ?? null;

      // 1. Pause, switch <audio>.src to fallback, restore volume, and call load() FIRST
      if (removedIndex !== -1) {
        audio.handleTrackRemoved(removedIndex, fallbackTrack);
      }

      // 2. Remove from state
      setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));

      // 3. Only revoke the removed blob: URL AFTER <audio> is completely detached from it
      const url = objectUrlsRef.current.get(trackId);
      if (url) {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(trackId);
      }
    },
    [allTracks, audio]
  );

  const contextValue = useMemo<AudioEngineContextValue>(
    () => ({
      config,
      audio,
      wakeLock,
      allTracks,
      safeMode,
      setSafeMode,
      triggerSfx,
      stopSfxOnly: audio.stopSfxOnly,
      handleAddLocalFiles,
      handleRemoveLocalTrack,
      setVisibleSfxPads,
      pushToast,
    }),
    [
      config,
      audio,
      wakeLock,
      allTracks,
      safeMode,
      setSafeMode,
      triggerSfx,
      handleAddLocalFiles,
      handleRemoveLocalTrack,
      pushToast,
    ]
  );

  return (
    <AudioEngineContext.Provider value={contextValue}>
      {/* Single persistent native <audio> element mounted once at the root layout */}
      <audio
        ref={audio.mediaRef}
        src={audio.currentTrack?.src}
        preload="metadata"
        {...audio.mediaEventHandlers}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <WarningConfirmModal
        pad={pendingWarningPad}
        onCancel={handleCancelWarning}
        onConfirm={handleConfirmWarning}
      />

      {children}
    </AudioEngineContext.Provider>
  );
}

export function useGlobalAudio(): AudioEngineContextValue {
  const ctx = useContext(AudioEngineContext);
  if (!ctx) {
    throw new Error("useGlobalAudio must be used inside AudioEngineProvider");
  }
  return ctx;
}
