# Architecture & Firefox Android Compatibility

## Design Overview

The codebase is organized into independent, single-responsibility TypeScript modules compiled into a self-contained content script (`dist/content.js`), host stylesheet (`dist/content.css`), popup (`src/popup/`), and options page (`src/options/`).

```text
src/
├── types/
│   ├── settings.ts          # Strongly typed settings schema + bounds sanitization
│   ├── player.ts            # Playback, fullscreen, and lock state types
│   └── webextension.d.ts    # Minimal WebExtensions API types (browser.storage/runtime)
├── storage/
│   └── settings-manager.ts  # Centralized browser.storage.local + onChanged sync
├── core/
│   ├── player-controller.ts # HTMLVideoElement wrapper (UI-independent)
│   ├── fullscreen-manager.ts# Native Fullscreen API + pseudo-fullscreen + orientation
│   ├── player-lock-manager.ts# Lock state lifecycle independent of playback
│   └── video-detector.ts    # SPA navigation & video element replacement detection
├── gestures/
│   ├── gesture-recognizer.ts# Pointer Events state machine (tap, swipe, hold, pinch)
│   └── gesture-executor.ts  # Maps recognized gestures + settings + lock -> actions
├── ui/
│   ├── player-overlay.ts    # Shadow DOM overlay host, controls, auto-hide
│   ├── feedback-hud.ts      # Visual HUD for seek, volume, brightness, speed, zoom
│   ├── settings-drawer.ts   # In-player settings drawer (works inside fullscreen)
│   ├── styles.ts            # Scoped Shadow DOM CSS (container queries, safe areas)
│   └── icons.ts             # Inline accessible SVG icons
├── content/
│   ├── runtime.ts           # Lifecycle coordinator wiring detector/core/gestures/UI
│   ├── index.ts             # Content script bootstrap + pagehide cleanup
│   └── host.css             # Fullscreen container sizing & conditional native hiding
├── popup/                   # Browser action popup sharing SettingsManager
└── options/                 # Full extension options page sharing SettingsManager
```

### Key Architectural Decisions

1. **Shadow DOM Isolation (`PlayerOverlay`)**: YouTube Mobile injects aggressive global styles and polymer/custom element rules. Mounting our overlay inside an open Shadow Root prevents YouTube CSS from breaking custom controls and prevents our styles from leaking onto the page.
2. **UI-Independent `PlayerController`**: All interactions use standard `HTMLVideoElement` properties and events (`play`, `pause`, `currentTime`, `playbackRate`, `volume`, `muted`, `buffered`, `duration`, `videoWidth`, `videoHeight`). No undocumented YouTube internal player APIs are required.
3. **Separated Recognition vs. Execution**: `GestureRecognizer` is a pure Pointer Events state machine that knows nothing about video playback. `GestureExecutor` combines recognized gestures with `SettingsManager` and `PlayerLockManager` state to invoke `PlayerController` and emit HUD feedback.
4. **Controlled Native Control Hiding**: YouTube's native overlay selectors are hidden only when `.ytmp-active.ytmp-hide-native` is attached to the container after successful mount, and restored immediately on disable or teardown.
5. **Clean SPA Lifecycle**: `VideoDetector` combines YouTube navigation events (`yt-navigate-finish`, `state-navigateend`, `yt-page-data-updated`), `popstate`, and a filtered `MutationObserver` to rebind `PlayerController` when `<video>` is replaced without duplicating overlays or listeners (`AbortController` cleanup).

## Known Firefox Android Limitations & Workarounds

1. **Orientation Locking (`screen.orientation.lock`)**:
   - *Limitation*: Firefox for Android only permits `screen.orientation.lock()` inside an active native Fullscreen API session, and some GeckoView builds or Android OS auto-rotate policies reject `lock()` with `NotSupportedError` or `SecurityError`.
   - *Workaround*: `FullscreenManager` treats `screen.orientation.lock()` as best-effort (wrapped in `try/catch` and `.catch(() => {})`) and handles `resize` / `orientationchange` / `screen.orientation` `change` events so both portrait and landscape layouts adapt smoothly regardless of whether lock succeeds.

2. **Fullscreen Target Selection (`<video>` vs Container)**:
   - *Limitation*: Calling `video.requestFullscreen()` on Firefox Android opens GeckoView's native media fullscreen view, which hides all web DOM overlays and custom controls.
   - *Workaround*: `FullscreenManager` calls `requestFullscreen()` on the player container (`#player-container-id` / `#movie_player`) instead of `<video>`, keeping the Shadow DOM overlay and gesture surface inside the top layer. If native `requestFullscreen()` fails or is blocked, it falls back to a fixed-viewport CSS pseudo-fullscreen mode with `popstate` back-button support.

3. **Android System Brightness**:
   - *Limitation*: WebExtensions have no permission or Web API to read or modify Android's hardware screen brightness.
   - *Workaround*: Left-side vertical swipe brightness applies a CSS `filter: brightness(...)` (`0.20` to `1.60`) directly on the `<video>` element and clears it cleanly when reset to `100%` or destroyed.

4. **Volume Control Scope (`HTMLVideoElement.volume`)**:
   - *Limitation*: Browser extensions cannot raise Android's hardware media volume above the system level, and Web Audio `GainNode` fails with CORS silence on cross-origin YouTube streams.
   - *Workaround*: Right-side vertical swipe adjusts `HTMLVideoElement.volume` (`0.0` to `1.0`), attenuating playback cleanly relative to the device's current media volume.

5. **Inline Vertical Page Scrolling**:
   - *Limitation*: Setting `touch-action: none` unconditionally in inline portrait mode blocks the user from scrolling down to YouTube comments/recommendations.
   - *Workaround*: In inline mode, `.ytmp-gesture-surface` defaults to `touch-action: pan-y` and vertical swipe gestures are disabled unless fullscreen is active (or the user explicitly enables *"Allow vertical swipes outside fullscreen"* in settings). Fullscreen mode switches to `touch-action: none` so all vertical and horizontal swipes work smoothly without overscroll.
