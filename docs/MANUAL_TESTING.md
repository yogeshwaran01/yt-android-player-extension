# Manual Testing Checklist (Firefox Android)

## Setup on Firefox Android

1. Build the extension locally:
   ```bash
   npm install
   npm run check
   ```
2. Install on a connected Android device (USB debugging enabled) using `web-ext`:
   ```bash
   npx web-ext run -t firefox-android --source-dir dist
   ```
   Alternatively, zip the contents of `dist/` or load `dist/manifest.json` temporarily in Firefox Desktop via `about:debugging` with Responsive Design Mode (touch simulation enabled) on `https://m.youtube.com`.

## Verification Checklist

### 1. Playback & Custom Controls
- [ ] Open a standard video on `https://m.youtube.com/watch?v=...`.
- [ ] Confirm custom controls appear on load and auto-hide after the configured inactivity period (default 3.5s).
- [ ] Tap the video once to toggle controls visibility off and back on.
- [ ] Verify Play/Pause, Rewind (`-10s`), and Forward (`+10s`) update playback and timestamps accurately.
- [ ] Drag the progress slider thumb and verify smooth seeking without fighting `timeupdate`.
- [ ] Open the playback speed menu, select `1.5x`, verify playback speeds up and the button displays `1.5x` highlighted.
- [ ] Open a livestream and confirm `LIVE` badge shows and seek slider disables gracefully.

### 2. Fullscreen & Orientation
- [ ] Tap the Fullscreen button: video fills maximum screen area and custom controls remain accessible.
- [ ] Rotate the phone between portrait and landscape: verify controls stay inside safe areas (`env(safe-area-inset-*)`) and video scales via `object-fit: contain` without clipping or horizontal overflow.
- [ ] Exit fullscreen using the custom button AND using the Android system Back gesture/button: verify original YouTube page layout and prior scroll position are restored cleanly.

### 3. Touch Gestures & Scroll Safety
- [ ] In inline (non-fullscreen) portrait mode, drag vertically on the video: confirm the YouTube page scrolls smoothly down to comments without triggering brightness/volume gestures.
- [ ] Double-tap left and right sides of the video: verify `-10s` / `+10s` seek and HUD feedback.
- [ ] Swipe horizontally on the video: verify scrub preview HUD and seek commit on release.
- [ ] In fullscreen, swipe vertically on left side (brightness CSS filter HUD) and right side (volume HUD).
- [ ] Long-press on the video: verify `2x` speed HUD activates while held and restores prior speed when released (or if interrupted by notification/call).
- [ ] Two-finger tap on the video: verify Play/Pause toggles.
- [ ] Pinch out to zoom and pinch in to restore fit.
- [ ] Toggle gestures off via the top-bar Gesture button and confirm gestures stop firing while tap-to-show-controls still works.

### 4. Player Lock
- [ ] Tap the Lock button: verify regular controls hide immediately and playback continues uninterrupted.
- [ ] Try tapping, double-tapping, swiping, long-pressing, and pinching: verify playback is unaffected and the `Unlock` pill highlights.
- [ ] Tap the `Unlock` button: verify controls become interactive again.

### 5. SPA Navigation & Settings Persistence
- [ ] Tap a recommended video to navigate via YouTube SPA without full page reload: verify no duplicate controls appear, lock resets on the new video, and all controls/gestures keep working.
- [ ] Change seek interval (`15s`) and long-press speed (`2.5x`) in the in-player Settings drawer or extension Popup/Options page, restart Firefox, and verify settings persist.
- [ ] Toggle the extension off in the Popup: verify custom overlay disappears immediately and native YouTube controls return cleanly.
