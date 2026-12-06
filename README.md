# YouTube Mobile+ (Phase 1)

An open-source Firefox Android WebExtension that enhances the YouTube mobile website (`https://m.youtube.com/*`) without replacing YouTube's underlying video playback engine.

## Features

1. **Fullscreen Improvements**
   - Fullscreen toggle targeting the player container so custom overlays stay accessible.
   - Portrait and landscape fullscreen layouts with maximum video area (`object-fit: contain`) and safe-area inset padding.
   - Best-effort `screen.orientation.lock()` with graceful fallback when blocked by Firefox Android or OS settings.
   - CSS viewport pseudo-fullscreen fallback if the browser Fullscreen API is unavailable or fails.
   - Restores scroll position and original page layout on exit, including Android Back navigation.

2. **Custom Mobile-First Player Controls**
   - Dark, semi-transparent Shadow DOM overlay (`44px+` touch targets) isolated from YouTube's global CSS.
   - Play/Pause, configurable Rewind/Forward (`-10s` / `+10s`), accessible `<input type="range">` seek bar with buffered track, timestamps (`current / total` or `LIVE`), visually highlighted playback speed selector (`0.25x`–`2x`), gesture toggle, player lock, settings drawer, and fullscreen toggle.
   - Configurable inactivity auto-hide timer and tap-to-toggle visibility.
   - Conflicting native YouTube overlay controls are hidden only while the custom overlay is active.

3. **Configurable Touch Gestures & Player Lock**
   - Double-tap left/right to seek, horizontal swipe to scrub, vertical swipe left for CSS brightness, vertical swipe right for volume, long press for temporary speed boost, two-finger tap for play/pause, and pinch out/in to zoom/reset.
   - Individual gesture toggles, configurable seek interval, configurable long-press speed, and inline vertical-swipe guard (`touch-action: pan-y`) so normal page scrolling is preserved.
   - Player Lock disables accidental playback/seek/volume/brightness/control interactions without interrupting playback, leaving a dedicated Unlock button accessible.

## Quick Start

```bash
npm install
npm run check   # typecheck + vitest + production build into dist/
```

Load the built `dist/` folder in Firefox Desktop (Responsive Design Mode on `https://m.youtube.com`) via `about:debugging#/runtime/this-firefox`, or test on Firefox Android using `web-ext run -t firefox-android --source-dir dist`.

## Documentation

- [Personal Self-Distributed Signed `.xpi` Guide](docs/SELF_DISTRIBUTION.md)
- [Architecture & Firefox Android Limitations](docs/ARCHITECTURE.md)
- [Manual Testing Checklist](docs/MANUAL_TESTING.md)
