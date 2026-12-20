# ZingFader — Live Event Soundboard & Audio Deck

**ZingFader** is a clean, zero-backend, **pure-audio** web app for running instant sound effects and background audio queues at any live event — family gatherings, board game nights, school events, general assemblies, trivia nights, org programs, and holiday parties. Everything runs directly inside your browser with **no database**, **no backend API**, **no video bloat**, and **no environment variables** required. You customize every pad, track, shortcut, and timestamp cue by editing one plain-text file (`src/data/sounds.json`), and deploy directly on **GitHub + Vercel**.

- **Live App:** [https://event-soundboard-ten.vercel.app](https://event-soundboard-ten.vercel.app)
- **Source Code:** [https://github.com/lebbeusryansantos/zingfader](https://github.com/lebbeusryansantos/zingfader)

---

## Table of Contents

1. [5-Minute Visual Tour (Walking Through Every Part of the Screen)](#1-5-minute-visual-tour-walking-through-every-part-of-the-screen)
2. [How the Audio Engine Actually Works (Beginner Demo)](#2-how-the-audio-engine-actually-works-beginner-demo)
3. [Keyboard Shortcuts Cheat Sheet](#3-keyboard-shortcuts-cheat-sheet)
4. [Complete Project Folder & File Map](#4-complete-project-folder--file-map)
5. [File-by-File & Function-by-Function Walkthrough](#5-file-by-file--function-by-function-walkthrough)
6. [Complete Field Reference for `src/data/sounds.json`](#6-complete-field-reference-for-srcdatasoundsjson)
7. [Step-by-Step Beginner Tutorials](#7-step-by-step-beginner-tutorials)
8. [Troubleshooting Guide (Common Beginner Issues & Fixes)](#8-troubleshooting-guide-common-beginner-issues--fixes)
9. [Beginner Glossary](#9-beginner-glossary)

---

## 1. 5-Minute Visual Tour (Walking Through Every Part of the Screen)

### Top Header Bar
Pinned at the top of the screen with a frosted-glass background:

| On-Screen Element | What It Does |
| :--- | :--- |
| **Brand badge, Title, Subtitle & Console Status LED** (`ZingFader` / `ON AIR` · `DUCKED` · `STANDBY`) | Title and subtitle are driven by `src/data/sounds.json`; the live hardware LED pill glows emerald (`ON AIR`) when audio plays, cyan (`DUCKED`) while auto-ducking, or muted (`STANDBY`) when idle. |
| **`Overlay + Auto-Duck` \| `Strict Cut`** *(desktop `lg+` screens)* | Switches how SFX pads interact with the Audio Queue. In **`Overlay + Auto-Duck`** (default), background audio smoothly dips to 25% while an SFX plays, then ramps back to 100%. In **`Strict Cut`**, triggering any pad immediately pauses the background audio. |
| **`About` button** (`Info` icon) | Opens the dedicated [`/about`](/about) showcase & case-study page. |
| **`Mixer` button** (`SlidersHorizontal` icon) | Opens the floating **Audio Mixer & Channels** popover (Channel Behavior, `Master` / `SFX` / `Player` volume sliders synced live with the docked DJ Mixer, `Reset Mixer`, **`Safe Mode (Hide Risky)`** switch default OFF, `Placeholder Synth` switch default ON, and desktop Keyboard Shortcuts hint). |
| **`Keep Awake` / `Awake` button** (`EyeOff` / `Eye` icon) | Uses the Screen Wake Lock API over HTTPS to stop your phone or laptop from sleeping mid-event. |
| **Theme Toggle** (`Sun` / `Moon` icon) | Switches between **Dark Mode** (default) and **Light Mode**, saved in `localStorage` (`zingfader:theme`). |

---

### Left Pane — Soundboard Controls, Grouped 3×3 Core Deck & Special Section
1. **Category Filter Pills** (`All`, `Comedy & Reactions`, `Crowd & Hype`, `Games & Suspense`, `Special`): Dynamically generated strictly from allowed pads (when **Safe Mode** is ON, the `Special` pill disappears automatically).
2. **`Search SFX...` Bar**: Filters pads live by title, subtitle, category, or hotkey, with a clear (`×`) button and **`Reset filters`** empty-state action.
3. **12 Sound Pads: 9 Core Pads (`1–9`) + 3 Special · Risky Pads (`0, -, =`)**:
   - When **`All`** is selected and search is empty, the 9 core pads render under 3 slim section headers: **`COMEDY & REACTIONS`** (`Keys 1–3`), **`CROWD & HYPE`** (`Keys 4–6`), and **`GAMES & SUSPENSE`** (`Keys 7–9`).
   - Below the 3×3 core grid sits a dedicated 3-pad **`SPECIAL · RISKY`** row (`Keys 0, -, = · 3` — **`HAHAHAHA GAGO!`**, **`Kill This Love Prank`**, and **`Military Alarm Prank`**) styled with amber/rose caution borders and **`RISKY`** / **`LOUD PRANK`** pill badges so they can never be mistaken for core pads in a dark room.
   - **Per-Pad Confirmation Warning Guard:** Triggering any pad with `requiresWarning: true` (via click, tap, or keys `0`, `-`, `=`) opens a frosted-glass confirmation modal (`Cancel` / `Play Anyway`). Checking **`Skip warning for this session`** only skips future prompts for **that specific pad** (stored in a React `Set<string>` in memory only — never `localStorage` — so refreshing always re-arms every warning).
   - **Safe Mode (`zingfader:safeMode`):** Flipping **`Safe Mode (Hide Risky)`** ON inside the Mixer hides all 3 risky/special pads, hides the `Special` category pill, disables keys `0`, `-`, `=`, and stops any risky clip if currently playing — ideal for school events or formal assemblies.
   - **Icon badge** (top-left), color-coded group dot beside the title, and desktop **`1–9, 0, -, =` keycap badge** (top-right).
   - **Subtle pulsing amber dot** (top-right, only while a pad is still downloading/decoding into RAM on slow event Wi-Fi — vanishes automatically as soon as the pad is ready).
   - **While playing:** Glowing accent ring, smooth horizontal background progress fill, 3px bottom progress bar, 3-bar animated equalizer beside the title, and a clickable top-right **Stop SFX pill (`■ -0:02`)** that stops only that sound effect without interrupting background music. Tapping the rest of the pad still restarts it immediately from `0:00`.
   - **Mobile ergonomics:** Uses `touch-action: manipulation` (no legacy tap delay while keeping normal grid scrolling safe) and triggers a 10 ms Android haptic pulse.

---

### Right Pane — Audio Queue Player (Spotify / YouTube Style, Strictly Audio-Only)
Pure HTML5 `<audio>` deck built for background music, walk-in tracks, and break queues — zero video, zero TV-mode clutter:

- **Header:** **`Audio Queue`** title + **`+ Add Local File`** button (supports selecting **multiple** `.mp3`, `.wav`, `.m4a`, or `.ogg` audio files at once).
- **Drag-and-Drop Zone:** Drop one or more audio files straight onto the card to queue them in temporary browser memory (`URL.createObjectURL`). Video files (`.mp4`, `.mov`, `.mkv`, `.webm`, etc.) are strictly rejected with a clean warning toast: `"Audio files only — video files (.mp4, etc.) are not supported."`
- **Now Playing Stage (Live DJ Deck):** Features a translucent rotating vinyl jog-wheel platter (spins while playing, pauses smoothly in place, glows cyan when auto-ducked), an 11-band CSS LED VU spectrum strip, live status pills (`Local · Resets on refresh`, `Auto-Ducked 25%`, `Fading Out…`) in a dedicated row above the platter, and streams lazily via `preload="metadata"` so the 57 MB soundtrack never downloads until Play is pressed.
- **Interactive Scrub Bar & Optional Cue Chips:** Elapsed time, total duration + percentage, remaining time, plus amber scrub ticks and clickable named timestamp cue chips whenever a track defines `cues` in `sounds.json`.
- **Transport Row:** `-10s` (`RotateCcw`), **`Previous Track`** (`SkipBack` — smart Spotify behavior: restarts at `0:00` if past 3 seconds, otherwise skips to the previous track), **Play / Pause**, **`Next Track`** (`SkipForward`), and `+10s` (`RotateCw`).
- **Playback Modes Row:**
  - **`Shuffle`** (default OFF) — picks non-repeating random tracks from the queue and remembers back-history for `Previous Track`.
  - **`Loop`** (`Loop current track`, default OFF).
  - **`Queue`** (`Loop entire queue`, default ON).
  - **`Auto`** (`Auto-Next`, default ON).
- **Compact `Queue / Up Next` List:** Lists both built-in soundtracks (**`Main Event Soundtrack`** and **`Kiss the Rain (Dramatic Piano)`**) plus every user-added local audio track (badged **`Local`**). Click any row to switch immediately, or click **`×`** on any temporary local track to remove it and revoke its browser object URL.
- **Optional `Spotify Quick Launch` Row:** Rendered below the queue **only when `spotifyPlaylists` in `src/data/sounds.json` has entries** (hidden when empty), opening external playlists safely with `target="_blank" rel="noopener noreferrer"` and reminding you that external tabs play outside in-app `Auto-Duck` / `Stop All`.

---

### Sticky Bottom Dock & Mobile Layout
- **Sticky Bottom Dock:** Always-visible frosted bar with mini Now Playing status (active SFX + `BG:` track + `Ducked 25%` / `Fading…` pills), quick Play/Pause (`Space`), **`Stop SFX`** (`Backspace` — highlights in amber while an SFX is playing and silences only the SFX channel while leaving background music running), **`Fade 1.5s`**, and the thumb-friendly red **`Stop All`** panic button (`Esc`).
- **Docked Portrait Live DJ Mixer (`DjMixerPanel`):** Anchored cleanly at the base of the right Audio Queue card (and inside the mobile Quick-Deck sheet on `< 720px` phones), featuring **3 side-by-side custom pointer-driven vertical faders** (`SFX` | `MUSIC` | `MASTER`) with notched caps, dB tick marks, double-tap snap-to-100%, 7-segment LED VU meters, tactile hardware **`M` (Mute)** buttons, a **horizontal DJ crossfader (`SFX ◄──[═]──► MUSIC`)** with center-detent snap, and a one-tap **`Reset`** button.
- **Responsive Zero-Scroll Console Across Phones, iPad & Desktop:**
  - **Universal `3-Across` Launchpad Grid:** All 4 category blocks (`Comedy & Reactions` `1–3`, `Crowd & Hype` `4–6`, `Games & Suspense` `7–9`, and `Special · Risky` `0, -, =`) render in clean **3-column rows** across Phones, iPad Portrait, iPad Landscape, and Laptops — zero `2 + 1` orphans.
  - **Phones (`< 720px`):** Compact 3-column Launchpad grid front-and-center with a floating bottom-right **Quick-Deck pill** opening the frosted-glass **Audio Queue + Portrait DJ Mixer Sheet** (dismiss via backdrop tap, drag handle, `×`, or `Esc`).
  - **iPad Portrait, iPad Landscape & Desktop (`720px+`):** Locks cleanly to `100dvh` with all 4 Launchpad rows on the left and the **Audio Queue + Scrollable Track List + Docked Portrait DJ Mixer** pinned on the right with zero page scrolling.

---

## 2. How the Audio Engine Actually Works (Beginner Demo)

- **Eager Parallel `AudioBuffer` Preloading:** On initial mount, `useAudioEngine.ts` launches `Promise.allSettled` to fetch and decode **all 9 SFX `.mp3` files in parallel** into Web Audio `AudioBuffer`s stored in RAM (sharing one `AudioContext`). Each pad shows a tiny pulsing dot only while decoding, then triggers with zero cold-start delay.
- **Non-Destructive Leading-Silence Trimming:** Right after each SFX buffer decodes, `detectLeadingSilenceOffset()` scans PCM samples for the first frame louder than `0.008` (~ `-42 dB`), subtracts a `10 ms` preroll margin so soft starts (`drumroll`, `applause`) never clip, and stores `startOffset`. When you tap a pad, `ctx.resume()` and `source.start(0, startOffset)` fire **synchronously first** before UI updates — skipping 159–1,952 ms of baked-in MP3 dead air without altering your files.
- **Single-Channel SFX Override:** Tapping a new pad instantly stops the previous SFX without bouncing background ducking back up; tapping the same pad restarts it immediately from `startOffset`.
- **`Overlay + Auto-Duck` vs. `Strict Cut`:** `auto-duck` smoothly eases background audio down to **25%** over **140 ms** (`1 - (1 - t)^3`) and recovers to **100%** over **380 ms** when the SFX finishes. `strict-cut` pauses background audio immediately on any SFX tap.
- **Live DJ Mixer & Volume Math:**
  - Persistent Web Audio SFX bus (`itemGainNode` → `sfxGainNode` → `masterGainNode` → `destination`) updates live mid-clip via `setTargetAtTime(..., 0.015)` with zero clicks.
  - Center-detent DJ Crossfade curve: `0` = `100% / 100%`; left (`-1..0`) keeps SFX at `100%` and fades Music to `0%`; right (`0..+1`) keeps Music at `100%` and fades SFX to `0%`.
  - Music volume stays strictly on native `<audio>` (preserving iPadOS lock-screen playback) and sets `audio.muted` when muted or fully crossfaded out.
- **`Stop SFX Only` (`Backspace` / on-pad `■` pill / dock `Stop SFX`):** Immediately stops any active SFX (`AudioBufferSourceNode`, streaming `HTMLAudioElement`, or demo synth) without pausing or resetting the background Audio Queue, and smoothly ramps auto-ducked background music back up to 100% over 380 ms.
- **`Fade 1.5s` vs. `Stop All` (`Esc`):** `Fade 1.5s` smoothly eases the Audio Queue volume to `0` over `1500 ms` (`(1 - t)^1.8`), pauses it, and restores baseline gain for the next play. `Stop All` cuts both channels instantaneously.

### Persistent Playback, Background Tabs & iPad Lock Screen
- **Seamless `/` ↔ `/about` Navigation:** `AudioEngineProvider` (`src/context/AudioEngineContext.tsx`) is mounted once in `src/app/layout.tsx` and owns the single native `<audio>` element plus your local audio queue, shuffle/loop toggles, and mixer settings. Navigating between `/` and `/about` via Next.js `<Link>` never interrupts playback. While audio is playing on `/about`, a compact frosted-glass **Now Playing mini-pill** appears at the bottom-right (alongside a smooth **Back to Top** button when scrolled).
- **Background Tabs & iPad Lock Screen (Media Session API):** The soundtrack `<audio>` element plays directly to device output (never routed through `AudioContext.createMediaElementSource()`, which iPadOS suspends on lock) and syncs native `audio.loop` when **Loop** is enabled. Full `navigator.mediaSession` integration exposes track title, artist, album (`ZingFader`), playback state, position scrubber, and hardware/Lock Screen controls (`Play`, `Pause`, `Stop`, `Previous`, `Next`, `-10s`, `+10s`, and scrub seek) on iPadOS, Android, and desktop media keys.
- **Clean Shutdown on Tab Close:** Switching tabs or locking an iPad never pauses music (no `visibilitychange` / `blur` pause hooks). Only when the tab or website is actually closed/unloaded (`pagehide`) does ZingFader stop all SFX, pause and reset the soundtrack, clear `mediaSession.playbackState`, and revoke temporary local `URL.createObjectURL` blobs.

---

## 3. Keyboard Shortcuts Cheat Sheet

| Key | Action | Default Pad / Behavior |
| :--- | :--- | :--- |
| `1` | Trigger visible SFX pad | **Laugh Track** (`Comedy & Reactions`) |
| `2` | Trigger visible SFX pad | **Ba-Dum-Tss** (`Comedy & Reactions`) |
| `3` | Trigger visible SFX pad | **Fail Trombone** (`Comedy & Reactions`) |
| `4` | Trigger visible SFX pad | **Applause** (`Crowd & Hype`) |
| `5` | Trigger visible SFX pad | **Cheer / Yay** (`Crowd & Hype`) |
| `6` | Trigger visible SFX pad | **Airhorn** (`Crowd & Hype`) |
| `7` | Trigger visible SFX pad | **Drumroll** (`Games & Suspense`) |
| `8` | Trigger visible SFX pad | **Correct Ding** (`Games & Suspense`) |
| `9` | Trigger visible SFX pad | **Wrong Buzzer** (`Games & Suspense`) |
| `0` | Trigger Special pad *(guarded)* | **HAHAHAHA GAGO!** (`Special` — per-pad warning modal; disabled in Safe Mode) |
| `-` | Trigger Special pad *(guarded)* | **Kill This Love Prank** (`Special` — loud jumpscare warning; disabled in Safe Mode) |
| `=` | Trigger Special pad *(guarded)* | **Military Alarm Prank** (`Special` — extreme alarm warning; disabled in Safe Mode) |
| `Space` | Toggle Audio Queue Play/Pause | Plays or pauses the current soundtrack (prevents page scroll) |
| `Shift + ←` | Previous Track | Restarts at `0:00` if past 3s, otherwise skips to previous track |
| `Shift + →` | Next Track | Skips to next track in the queue (respects `Shuffle`) |
| `Backspace` | **Stop SFX Only** | Immediately stops the active SFX pad and restores auto-ducked background music (keeps Audio Queue playing) |
| `Esc` | **Stop All** (panic cut) | Immediately silences all SFX and pauses the Audio Queue |

> All shortcuts are automatically ignored while typing inside **`Search SFX...`** (or any `<input>`, `<textarea>`, `<select>`, or `contentEditable` element).

---

## 4. Complete Project Folder & File Map

```text
zingfader/
├── .gitignore                        # Excludes node_modules, .next, OS junk, secrets
├── eslint.config.mjs                 # ESLint 9 flat config (ignores .next & next-env.d.ts)
├── next.config.ts                    # Next.js config (React Strict Mode)
├── package.json                      # Scripts & minimal dependencies
├── package-lock.json                 # Locked npm dependency tree
├── postcss.config.mjs                # Tailwind CSS v4 PostCSS plugin
├── README.md                         # Complete guide & technical reference
├── tsconfig.json                     # Strict TypeScript config & @/* alias
├── public/
│   └── audio/                        # Grouped local .mp3 SFX & soundtrack assets
│       ├── sfx/
│       │   ├── reactions/            # Comedy & Reactions (Keys 1–3)
│       │   │   ├── laugh-track.mp3
│       │   │   ├── ba-dum-tss.mp3
│       │   │   └── fail-trombone.mp3
│       │   ├── hype/                 # Crowd & Hype (Keys 4–6)
│       │   │   ├── applause.mp3
│       │   │   ├── cheer-yay.mp3
│       │   │   └── airhorn.mp3
│       │   ├── games/                # Games & Suspense (Keys 7–9)
│       │   │   ├── drumroll.mp3
│       │   │   ├── correct-ding.mp3
│       │   │   └── wrong-answer-buzzer.mp3
│       │   └── special/              # Special · Risky (Keys 0, -, = · guarded by warning modal)
│       │       ├── hahaha-gago.mp3
│       │       ├── kill-this-love-prank.mp3
│       │       └── military-alarm-prank.mp3
│       └── soundtracks/              # Built-in Audio Queue tracks (preload="metadata")
│           ├── main-soundtrack.mp3   # 57 MB continuous soundtrack (1h 49m)
│           └── kiss-the-rain-sad-prank.mp3  # 5.81 MB dramatic piano (4m 13s)
└── src/
    ├── app/
    │   ├── about/
    │   │   └── page.tsx              # LinkedIn-ready /about showcase & Open Graph metadata
    │   ├── globals.css               # Tailwind v4, iOS font stack, .ios-slider, eq/toast animations
    │   ├── layout.tsx                # HTML shell, ZingFader metadata, no-flash dark mode script
    │   └── page.tsx                  # Static home route ("/") loading sounds.json
    ├── components/
    │   ├── AboutClientControls.tsx   # Theme toggle, Copy URL, Back to Top & Now Playing mini-pill (with Stop SFX) for /about
    │   ├── BottomDock.tsx            # Sticky frosted dock (Now Playing, Stop SFX, Fade 1.5s, Stop All)
    │   ├── DjMixerPanel.tsx          # Portrait DJ Mixer (pointer-driven vertical faders, VU LEDs, mutes, crossfader)
    │   ├── Header.tsx                # Sticky header (ZingFader, channel toggle, About, Mixer, Keep Awake, Theme)
    │   ├── IntermissionPlayer.tsx    # Pure-audio Spotify-style queue player + local audio drop
    │   ├── PadIcon.tsx               # Maps 21 Lucide icons by name
    │   ├── SoundboardApp.tsx         # Main client container, filters, grouped 3×3 + Special grid
    │   ├── SoundPad.tsx              # Squircle SFX pad with readiness dot, risky badge, progress fill & inline Stop SFX pill
    │   ├── ToastStack.tsx            # Top-right non-blocking toast stack
    │   └── WarningConfirmModal.tsx   # Frosted confirmation modal for risky/special SFX pads
    ├── context/
    │   └── AudioEngineContext.tsx    # Root global audio provider & persistent <audio> element
    ├── data/
    │   └── sounds.json               # Single source of truth for pads, soundtrack slot & Spotify links
    ├── hooks/
    │   ├── useAudioEngine.ts         # Eager Web Audio SFX engine, silence trim, queue skipping, shortcuts
    │   └── useWakeLock.ts            # Screen Wake Lock hook with tab-return re-acquire
    ├── types/
    │   └── audio.ts                  # TypeScript interfaces (strictly audio-only)
    └── utils/
        ├── fallbackSynth.ts          # Shared AudioContext + Web Audio placeholder synth
        └── format.ts                 # Time formatters, clamp, missing-path helper & accent styles
```

---

## 5. File-by-File & Function-by-Function Walkthrough

- **`src/types/audio.ts`:** Defines `AccentColor`, `ChannelMode`, `PadLoadStatus` (`"loading" | "ready" | "missing"`), `FallbackSynthPreset`, `SoundPadItem`, `TimestampCue`, `IntermissionTrack`, `SpotifyPlaylistLink`, `EventConfig`, `ActiveSfxState`, and `ToastMessage`.
- **`src/utils/format.ts`:** Exports `formatTime`, `formatRemaining`, `clamp`, `describeMissingMediaPath`, `ACCENT_STYLES`, and `getAccentStyle` (falls back to `sky`).
- **`src/utils/fallbackSynth.ts`:** Exports `getSharedAudioContext()` (single shared `AudioContext` reused by SFX playback and demo synth), `unlockWebAudio()`, and `playFallbackSynth()` with 11 gentle presets scaled by `0.22` master gain.
- **`src/hooks/useWakeLock.ts`:** Exports `useWakeLock()` managing `navigator.wakeLock.request("screen")`, automatic re-acquisition on `visibilitychange`, and safe unmount release.
- **`src/hooks/useAudioEngine.ts`:**
  - `detectLeadingSilenceOffset()` scans decoded PCM frames to skip leading dead air non-destructively (`threshold = 0.008`, `preroll = 10 ms`).
  - `decodeSfxPad()` + mount `Promise.allSettled(...)` eagerly fetches and decodes all 9 SFX files in parallel and updates per-pad `sfxLoadStatus`.
  - `playSfx()` synchronously resumes `AudioContext` and fires `AudioBufferSourceNode.start(0, startOffset)` first, then applies ducking/cut and haptics. Falls back cleanly to `HTMLAudioElement` if decoding fails, or `triggerFallbackForPad()` if a file is missing.
  - `stopSfxOnly()` stops only the active SFX (`AudioBufferSourceNode`, streaming `HTMLAudioElement`, or fallback synth) with a 10 ms haptic pulse and smoothly restores auto-ducked background music without interrupting the Audio Queue.
  - Queue engine (`selectTrack`, `previousTrack`, `nextTrack`, `pickNextTrackIndex`, `shuffle`, `loopTrack`, `loopPlaylist`, `autoNext`, `fadeOutPlayer`, `stopAll`) plus keyboard listeners (`1–9`, `0`, `-`, `=`, `Space`, `Shift+ArrowLeft`, `Shift+ArrowRight`, `Backspace`, `Esc`).
- **`src/components/`:** `SoundboardApp.tsx` (dynamic category pills, grouped 3×3 core + Special · Risky grid, mobile tab persistence), `IntermissionPlayer.tsx` (pure `<audio>` element, scrub bar, cue chips, Prev/Play/Next, Shuffle/Loop/Queue/Auto, Up Next list, optional Spotify Quick Launch), `SoundPad.tsx` (pulsing loading dot + active progress fill + inline top-right Stop SFX pill + `touch-manipulation`), `Header.tsx`, `BottomDock.tsx` (Play/Pause, `Stop SFX`, `Fade 1.5s`, `Stop All`), `ToastStack.tsx`, `WarningConfirmModal.tsx`, `PadIcon.tsx`, and `AboutClientControls.tsx`.
- **`src/app/`:** `layout.tsx`, `page.tsx`, `about/page.tsx`, and `globals.css`.

---

## 6. Complete Field Reference for `src/data/sounds.json`

### Top-Level Fields (`EventConfig`)

| Field | Required? | Type | Default / Behavior |
| :--- | :--- | :--- | :--- |
| `eventTitle` | Yes | `string` | Header & browser tab title (`"ZingFader"`) |
| `eventSubtitle` | No | `string` | Header subtitle & meta description (`"Live Event Soundboard & Audio Deck"`) |
| `categories` | No | `string[]` | Display order of category filter pills (only categories used by pads render) |
| `sfxPads` | Yes | `SoundPadItem[]` | List of SFX pads (`1–9, 0, -, =` hotkeys, `accentColor`, `icon`, `defaultVolume`, `fallbackPreset`, `fallbackDurationSec`, plus optional `isSpecial`, `requiresWarning`, `warningBadge`, `warningTitle`, `warningMessage`) |
| `intermissionTracks` | Yes | `IntermissionTrack[]` | Audio queue starter tracks (`id`, `title`, `artist`, `src`, `defaultVolume`, `durationHintSec`, `cues`) |
| `spotifyPlaylists` | No | `SpotifyPlaylistLink[]` | Optional Spotify Quick Launch pills (`{ id, title, subtitle?, url }`) — hidden when empty (`[]`) |

**Supported `accentColor` tokens:** `rose`, `amber`, `emerald`, `sky` *(default)*, `violet`, `red`, `indigo`, `teal`, `orange`, `pink`.
**Supported `icon` names (21):** `AlertTriangle`, `Bell`, `CheckCircle2`, `Clapperboard`, `Drum`, `Flame`, `Frown`, `Gift`, `Laugh`, `Megaphone`, `Music`, `PartyPopper`, `Siren`, `Snowflake`, `Sparkles`, `Star`, `Timer`, `Trophy`, `Volume2` *(default)*, `XCircle`, `Zap`.

---

## 7. Step-by-Step Beginner Tutorials

### Tutorial 1: Run Locally & Verify Builds
```bash
npm install
npm run dev
```
Open **http://localhost:3000** (and **http://localhost:3000/about**). Before pushing:
```bash
npx tsc --noEmit
npm run lint
npm run build
```

### Tutorial 2: Audio File Checklist (`public/audio/`)
All 12 SFX `.mp3` files (`9` core pads + `3` Special risky pads under `public/audio/sfx/special/`) and **2 built-in soundtrack tracks** (`public/audio/soundtracks/`) are already included:

| # | Group / Role | Pad / Track Name | Exact Path in `public/audio/` |
| :-: | :--- | :--- | :--- |
| 1 | Comedy & Reactions (`1`) | Laugh Track | `public/audio/sfx/reactions/laugh-track.mp3` |
| 2 | Comedy & Reactions (`2`) | Ba-Dum-Tss | `public/audio/sfx/reactions/ba-dum-tss.mp3` |
| 3 | Comedy & Reactions (`3`) | Fail Trombone | `public/audio/sfx/reactions/fail-trombone.mp3` |
| 4 | Crowd & Hype (`4`) | Applause | `public/audio/sfx/hype/applause.mp3` |
| 5 | Crowd & Hype (`5`) | Cheer / Yay | `public/audio/sfx/hype/cheer-yay.mp3` |
| 6 | Crowd & Hype (`6`) | Airhorn | `public/audio/sfx/hype/airhorn.mp3` |
| 7 | Games & Suspense (`7`) | Drumroll | `public/audio/sfx/games/drumroll.mp3` |
| 8 | Games & Suspense (`8`) | Correct Ding | `public/audio/sfx/games/correct-ding.mp3` |
| 9 | Games & Suspense (`9`) | Wrong Buzzer | `public/audio/sfx/games/wrong-answer-buzzer.mp3` |
| 10 | Special · Risky (`0`) | HAHAHAHA GAGO! | `public/audio/sfx/special/hahaha-gago.mp3` |
| 11 | Special · Loud Prank (`-`) | Kill This Love Prank | `public/audio/sfx/special/kill-this-love-prank.mp3` |
| 12 | Special · Loud Prank (`=`) | Military Alarm Prank | `public/audio/sfx/special/military-alarm-prank.mp3` |
| 13 | Audio Queue (`1h 49m` · 57 MB) | Main Event Soundtrack | `public/audio/soundtracks/main-soundtrack.mp3` |
| 14 | Audio Queue (`4m 13s` · 5.81 MB) | Kiss the Rain (Dramatic Piano) | `public/audio/soundtracks/kiss-the-rain-sad-prank.mp3` |

### Tutorial 3: Add Named Timestamp Cues to `Main Event Soundtrack`
Add clickable jump cues to `main-soundtrack` inside `src/data/sounds.json` (convert `minutes:seconds` to total seconds, e.g., `1:15` = `75`):

```json
{
  "id": "main-soundtrack",
  "title": "Main Event Soundtrack",
  "artist": "Continuous Background Audio · 1h 49m",
  "category": "General",
  "src": "/audio/soundtracks/main-soundtrack.mp3",
  "defaultVolume": 0.85,
  "durationHintSec": 6556,
  "cues": [
    { "label": "Warm Intro", "time": 0 },
    { "label": "Chorus", "time": 42 },
    { "label": "Beat Drop", "time": 75 },
    { "label": "Calm Outro", "time": 150 }
  ]
}
```

### Tutorial 4: Queue Extra Local Audio Mid-Event
Click **`+ Add Local File`** (you can multi-select several `.mp3`, `.wav`, `.m4a`, or `.ogg` tracks at once) or drag and drop them onto the **Audio Queue** card. Use **`Prev` / `Next`**, **`Shuffle`**, and **`Loop`** just like Spotify, and click **`×`** to remove any temporary track.

### Tutorial 5: Deploy Updates to GitHub + Automatic Vercel Redeploy
```bash
git status
git add .
git commit -m "Add main-soundtrack.mp3 and event cues"
git push origin main
```

---

## 8. Troubleshooting Guide (Common Beginner Issues & Fixes)

| Problem | Cause | Fix |
| :--- | :--- | :--- |
| **Pad plays a demo synth + toast instead of MP3** | Missing file or uppercase/lowercase filename mismatch on Vercel's Linux servers | Match the exact lowercase filename in `public/audio/` shown in the toast and refresh. |
| **Tiny amber pulsing dot on an SFX pad** | That pad's `.mp3` is still downloading/decoding into RAM on slow Wi-Fi | Wait a moment for the dot to disappear; once gone, playback is instant. |
| **"Audio files only — video files (.mp4, etc.) are not supported."** | ZingFader is strictly audio-only for fast, reliable live playback | Convert or extract the audio track as `.mp3`, `.wav`, `.m4a`, or `.ogg`. |
| **`Keep Awake` is grayed out on phone over local Wi-Fi** | Screen Wake Lock API requires `https://` | Use your deployed `https://zingfader.vercel.app` URL. |
| **Keyboard shortcuts (`1–9`, `0`, `-`, `=`, `Space`, `Shift+←/→`, `Backspace`, `Esc`) don't fire** | Cursor is still inside `Search SFX...` (or the risky-clip confirmation modal is open) | Click outside the search box or dismiss the modal and try again. |
| **GitHub rejects push (>100 MB file)** | An oversized audio file exceeded GitHub's 100 MB hard limit | Compress to 128–192 kbps `.mp3` or host long mixes externally via direct `https://...mp3` URL. |

---

## 9. Beginner Glossary

| Term | Plain-English Meaning |
| :--- | :--- |
| **AudioBuffer** | A sound clip already decoded into raw audio samples in browser RAM so it plays instantaneously with zero file-seek delay. |
| **Auto-Ducking** | Automatically lowering background music volume (to 25%) while an SFX plays, then smoothly raising it back up. |
| **Hook** | A reusable React function starting with `use` (like `useAudioEngine` or `useWakeLock`) that holds interactive logic. |
| **JSON** | Structured plain-text format used by `src/data/sounds.json` to configure pads, tracks, and cues without editing code. |
| **`localStorage`** | Built-in browser storage that remembers your theme, channel mode, and volume sliders across page reloads. |
| **Object URL (`blob:`)** | A temporary in-memory browser link created by `URL.createObjectURL()` so dropped local audio files play immediately without uploading anywhere. |
| **Wake Lock** | Browser API over HTTPS that prevents your phone or laptop screen from dimming or locking during an event. |
| **Web Audio API** | Browser sound engine used here for zero-lag `AudioBuffer` SFX playback, non-destructive leading-silence skipping, and the fallback synth. |
