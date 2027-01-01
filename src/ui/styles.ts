export const OVERLAY_STYLES = `
:host {
  --ytmp-bg-surface: rgba(24, 27, 36, 0.44);
  --ytmp-bg-elevated: rgba(20, 23, 32, 0.72);
  --ytmp-bg-dock: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(18, 20, 28, 0.56) 100%);
  --ytmp-glass-blur: blur(22px) saturate(185%) brightness(1.06);
  --ytmp-glass-border: rgba(255, 255, 255, 0.24);
  --ytmp-glass-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.36), inset 0 -1px 0 rgba(255, 255, 255, 0.08);
  --ytmp-glass-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
  --ytmp-text: #f8f9fc;
  --ytmp-text-muted: rgba(248, 249, 252, 0.74);
  --ytmp-accent: #ff3b5c;
  --ytmp-accent-soft: rgba(255, 59, 92, 0.3);
  --ytmp-target-min: 44px;
  --ytmp-transition: 200ms cubic-bezier(0.22, 1, 0.36, 1);

  position: absolute;
  inset: 0;
  z-index: 60;
  display: block;
  pointer-events: none;
  color: var(--ytmp-text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.ytmp-root[data-theme="classic-dark"] {
  --ytmp-bg-surface: rgba(15, 16, 22, 0.76);
  --ytmp-bg-elevated: rgba(20, 22, 30, 0.94);
  --ytmp-bg-dock: rgba(15, 16, 22, 0.78);
  --ytmp-glass-blur: none;
  --ytmp-glass-border: rgba(255, 255, 255, 0.14);
  --ytmp-glass-highlight: none;
  --ytmp-glass-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
}

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  :host {
    --ytmp-bg-surface: rgba(18, 20, 28, 0.84);
    --ytmp-bg-elevated: rgba(18, 20, 28, 0.94);
  }
}

*, *::before, *::after {
  box-sizing: border-box;
}

.ytmp-root {
  position: relative;
  width: 100%;
  height: 100%;
  container: ytmp-player / inline-size;
  overflow: hidden;
}

.ytmp-gesture-surface {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: auto;
  touch-action: pan-y;
}

.ytmp-root[data-fullscreen="true"] .ytmp-gesture-surface,
.ytmp-root[data-vertical-inline="true"] .ytmp-gesture-surface {
  touch-action: none;
}

/* Controls Chrome */
.ytmp-controls {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding:
    max(10px, env(safe-area-inset-top, 0px))
    max(12px, env(safe-area-inset-right, 0px))
    max(10px, env(safe-area-inset-bottom, 0px))
    max(12px, env(safe-area-inset-left, 0px));
  background: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.46) 0%,
    rgba(0, 0, 0, 0.06) 28%,
    rgba(0, 0, 0, 0.06) 68%,
    rgba(0, 0, 0, 0.56) 100%
  );
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity var(--ytmp-transition), visibility var(--ytmp-transition);
}

.ytmp-root[data-controls-visible="true"][data-locked="false"] .ytmp-controls {
  opacity: 1;
  visibility: visible;
  pointer-events: none;
}

.ytmp-root[data-controls-visible="true"][data-locked="false"] .ytmp-controls-interactive {
  pointer-events: auto;
}

.ytmp-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ytmp-top-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-inline-size: 0;
}

.ytmp-native-switch-btn {
  min-block-size: 36px;
  min-inline-size: 44px;
  padding: 6px 11px;
  border-radius: 999px;
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
  font-size: 12px;
  font-weight: 600;
}

.ytmp-native-switch-btn svg {
  width: 16px;
  height: 16px;
}

.ytmp-brand-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-block-size: 36px;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.015em;
  color: var(--ytmp-text);
  white-space: nowrap;
}

.ytmp-brand-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ytmp-accent);
  box-shadow: 0 0 10px var(--ytmp-accent);
  flex-shrink: 0;
}

.ytmp-top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
}

.ytmp-center-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(16px, 6cqi, 44px);
}

.ytmp-bottom-overlays {
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.ytmp-meta-overlays {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  pointer-events: none;
}

.ytmp-right-overlays {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.ytmp-timestamp-container,
.ytmp-quality-container,
.ytmp-actions-container,
.ytmp-seekbar-container {
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
}

.ytmp-timestamp-container {
  display: inline-flex;
  align-items: center;
  min-block-size: var(--ytmp-target-min);
  padding: 6px 14px;
  border-radius: 999px;
}

.ytmp-quality-container,
.ytmp-actions-container {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
}

.ytmp-quality-container .ytmp-btn,
.ytmp-actions-container .ytmp-btn {
  background: transparent;
  border-color: transparent;
}

.ytmp-seekbar-container {
  display: flex;
  align-items: center;
  padding: 2px 14px;
  border-radius: 999px;
  background: var(--ytmp-bg-dock);
}

.ytmp-slider-wrap {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  min-block-size: var(--ytmp-target-min);
}

.ytmp-buffered-bar {
  position: absolute;
  left: 0;
  right: 0;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  overflow: hidden;
  pointer-events: none;
}

.ytmp-buffered-fill {
  height: 100%;
  width: 0%;
  background: rgba(255, 255, 255, 0.4);
  border-radius: 999px;
  transition: width 160ms linear;
}

/* Native accessible range slider */
input[type="range"].ytmp-seek-input {
  --slider-track-size: 5px;
  --slider-thumb-size: 16px;
  --slider-track-radius: 999px;
  --slider-thumb-radius: 50%;
  --slider-track-color: transparent;
  --slider-fill-color: var(--ytmp-accent);
  --slider-thumb-color: #ffffff;
  --slider-progress: 0%;

  position: relative;
  z-index: 2;
  appearance: none;
  -webkit-appearance: none;
  inline-size: 100%;
  block-size: var(--ytmp-target-min);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  touch-action: none;
}

input[type="range"].ytmp-seek-input:focus-visible {
  outline: 2px solid var(--ytmp-accent);
  outline-offset: 2px;
  border-radius: 6px;
}

/* Firefox */
input[type="range"].ytmp-seek-input::-moz-range-track {
  block-size: var(--slider-track-size);
  border: 0;
  border-radius: var(--slider-track-radius);
  background: var(--slider-track-color);
}

input[type="range"].ytmp-seek-input::-moz-range-progress {
  block-size: var(--slider-track-size);
  border-radius: var(--slider-track-radius);
  background: var(--slider-fill-color);
}

input[type="range"].ytmp-seek-input::-moz-range-thumb {
  inline-size: var(--slider-thumb-size);
  block-size: var(--slider-thumb-size);
  border: 2px solid rgba(255, 255, 255, 0.9);
  border-radius: var(--slider-thumb-radius);
  background: var(--slider-thumb-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

/* WebKit/Blink */
input[type="range"].ytmp-seek-input::-webkit-slider-runnable-track {
  block-size: var(--slider-track-size);
  border: 0;
  border-radius: var(--slider-track-radius);
  background: linear-gradient(
    to right,
    var(--slider-fill-color) var(--slider-progress),
    var(--slider-track-color) var(--slider-progress)
  );
}

input[type="range"].ytmp-seek-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  inline-size: var(--slider-thumb-size);
  block-size: var(--slider-thumb-size);
  margin-block-start: calc((var(--slider-track-size) - var(--slider-thumb-size)) / 2);
  border: 2px solid rgba(255, 255, 255, 0.9);
  border-radius: var(--slider-thumb-radius);
  background: var(--slider-thumb-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.ytmp-time-display {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--ytmp-text);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
}

.ytmp-time-sep,
.ytmp-time-total {
  color: var(--ytmp-text-muted);
}

/* Liquid Glass Touch-friendly Buttons */
.ytmp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-inline-size: var(--ytmp-target-min);
  min-block-size: var(--ytmp-target-min);
  padding: 8px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.1);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.ytmp-top-actions .ytmp-btn {
  background: transparent;
  border-color: transparent;
}

.ytmp-btn:active {
  transform: scale(0.92);
  background: rgba(255, 255, 255, 0.22);
}

.ytmp-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

.ytmp-btn svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.ytmp-btn[aria-pressed="true"],
.ytmp-btn[data-active="true"] {
  background: var(--ytmp-accent-soft);
  border-color: rgba(255, 110, 134, 0.72);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.32);
}

.ytmp-btn-play,
.ytmp-btn-seek {
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
}

.ytmp-btn-play {
  min-inline-size: 58px;
  min-block-size: 58px;
}

.ytmp-btn-play svg {
  width: 26px;
  height: 26px;
}

.ytmp-btn-seek {
  position: relative;
  min-inline-size: 50px;
  min-block-size: 50px;
}

.ytmp-seek-label {
  font-size: 11px;
  font-weight: 700;
  margin-left: -2px;
}

/* Floating Liquid Glass Popovers (Speed & Advanced Quality) */
.ytmp-popover {
  position: absolute;
  right: max(12px, env(safe-area-inset-right, 0px));
  bottom: calc(114px + env(safe-area-inset-bottom, 0px));
  z-index: 6;
  padding: 12px;
  border-radius: 20px;
  background: var(--ytmp-bg-elevated);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), 0 16px 38px rgba(0, 0, 0, 0.55);
  pointer-events: auto;
}

.ytmp-popover[hidden] {
  display: none;
}

.ytmp-speed-menu {
  display: grid;
  grid-template-columns: repeat(4, minmax(52px, 1fr));
  gap: 6px;
}

.ytmp-quality-menu {
  width: min(310px, calc(100cqi - 24px));
  max-height: calc(100% - 132px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ytmp-popover-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ytmp-popover-title {
  font-size: 13px;
  font-weight: 700;
}

.ytmp-telemetry-pill {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--ytmp-text-muted);
}

.ytmp-quality-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.ytmp-chip-option {
  min-block-size: 40px;
  min-inline-size: 48px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease;
}

.ytmp-chip-option:active {
  transform: scale(0.95);
}

.ytmp-chip-option[aria-checked="true"] {
  background: var(--ytmp-accent);
  border-color: rgba(255, 255, 255, 0.4);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
  color: #ffffff;
}

.ytmp-quality-controls-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
}

.ytmp-quality-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.ytmp-zoom-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ytmp-zoom-label {
  font-size: 12px;
}

.ytmp-zoom-group {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.ytmp-zoom-chip {
  min-inline-size: 0;
  min-block-size: 36px;
  padding: 4px 6px;
}

.ytmp-quality-row select {
  min-block-size: 36px;
  padding: 4px 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.1);
  color: var(--ytmp-text);
  font: inherit;
}

.ytmp-quality-fallback-btn {
  min-block-size: 38px;
  width: 100%;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.1);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.ytmp-quality-note {
  margin: 0;
  font-size: 11px;
  color: var(--ytmp-text-muted);
  line-height: 1.35;
}

/* Feedback HUD */
.ytmp-hud {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.ytmp-hud-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  border-radius: 999px;
  background: var(--ytmp-bg-elevated);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), 0 10px 28px rgba(0, 0, 0, 0.45);
  color: var(--ytmp-text);
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  opacity: 0;
  transform: scale(0.94);
  transition: opacity 160ms ease, transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.ytmp-hud-pill[data-visible="true"] {
  opacity: 1;
  transform: scale(1);
}

.ytmp-hud-pill svg {
  width: 20px;
  height: 20px;
}

.ytmp-hud-meter {
  width: 72px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  overflow: hidden;
}

.ytmp-hud-meter-fill {
  height: 100%;
  background: var(--ytmp-accent);
  border-radius: 999px;
}

/* Native YouTube player passthrough mode */
.ytmp-root[data-native-passthrough="true"] .ytmp-gesture-surface,
.ytmp-root[data-native-passthrough="true"] .ytmp-controls,
.ytmp-root[data-native-passthrough="true"] .ytmp-popover,
.ytmp-root[data-native-passthrough="true"] .ytmp-lock-layer,
.ytmp-root[data-native-passthrough="true"] .ytmp-settings-backdrop {
  display: none !important;
  pointer-events: none !important;
}

.ytmp-native-restore-layer {
  position: absolute;
  inset: 0;
  z-index: 7;
  display: none;
  align-items: flex-start;
  justify-content: flex-start;
  padding:
    max(10px, env(safe-area-inset-top, 0px))
    max(12px, env(safe-area-inset-right, 0px))
    max(10px, env(safe-area-inset-bottom, 0px))
    max(12px, env(safe-area-inset-left, 0px));
  pointer-events: none;
}

.ytmp-root[data-native-passthrough="true"] .ytmp-native-restore-layer {
  display: flex;
}

.ytmp-restore-btn {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-inline-size: var(--ytmp-target-min);
  min-block-size: 38px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--ytmp-glass-border);
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 160ms ease, transform 140ms ease;
}

.ytmp-restore-btn:active {
  transform: scale(0.94);
  opacity: 1;
}

.ytmp-restore-btn svg {
  width: 15px;
  height: 15px;
}

/* Lock Overlay */
.ytmp-lock-layer {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  display: none;
  align-items: flex-start;
  justify-content: flex-end;
  padding:
    max(12px, env(safe-area-inset-top, 0px))
    max(12px, env(safe-area-inset-right, 0px));
}

.ytmp-root[data-locked="true"] .ytmp-lock-layer {
  display: flex;
}

.ytmp-unlock-btn {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-inline-size: var(--ytmp-target-min);
  min-block-size: var(--ytmp-target-min);
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--ytmp-glass-border);
  background: var(--ytmp-bg-surface);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  box-shadow: var(--ytmp-glass-highlight), var(--ytmp-glass-shadow);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  opacity: 0.45;
  transition: opacity 180ms ease, transform 160ms ease, border-color 180ms ease;
}

.ytmp-lock-layer[data-highlighted="true"] .ytmp-unlock-btn,
.ytmp-unlock-btn:focus-visible {
  opacity: 1;
  border-color: var(--ytmp-accent);
  background: var(--ytmp-bg-elevated);
  transform: scale(1.04);
}

.ytmp-unlock-btn svg {
  width: 18px;
  height: 18px;
}

/* Settings Drawer */
.ytmp-settings-backdrop {
  position: absolute;
  inset: 0;
  z-index: 8;
  display: flex;
  justify-content: flex-end;
  background: rgba(0, 0, 0, 0.44);
  pointer-events: auto;
}

.ytmp-settings-backdrop[hidden] {
  display: none;
}

.ytmp-settings-panel {
  width: min(340px, 88%);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--ytmp-bg-elevated);
  backdrop-filter: var(--ytmp-glass-blur);
  -webkit-backdrop-filter: var(--ytmp-glass-blur);
  border-left: 1px solid var(--ytmp-glass-border);
  box-shadow: var(--ytmp-glass-highlight), -12px 0 36px rgba(0, 0, 0, 0.45);
  padding:
    max(12px, env(safe-area-inset-top, 0px))
    max(14px, env(safe-area-inset-right, 0px))
    max(14px, env(safe-area-inset-bottom, 0px))
    14px;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
}

.ytmp-settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}

.ytmp-settings-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}

.ytmp-settings-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
}

.ytmp-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-block-size: 40px;
  font-size: 13px;
}

.ytmp-setting-row select,
.ytmp-setting-row input[type="checkbox"] {
  accent-color: var(--ytmp-accent);
}

.ytmp-setting-row select {
  min-block-size: 36px;
  padding: 4px 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.1);
  color: var(--ytmp-text);
  font: inherit;
}

.ytmp-setting-row input[type="checkbox"] {
  width: 20px;
  height: 20px;
  cursor: pointer;
}

.ytmp-settings-section {
  margin-top: 6px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ytmp-text-muted);
}

.ytmp-reset-btn {
  margin-top: 8px;
  width: 100%;
  min-block-size: 42px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.1);
  color: var(--ytmp-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

/* Compact inline portrait adjustments (keep Yogesh YT pill visible) */
@container ytmp-player (max-width: 440px) {
  .ytmp-brand-pill {
    padding: 4px 10px;
    font-size: 12px;
    min-block-size: 32px;
  }
  .ytmp-native-switch-btn {
    padding: 4px 8px;
    min-block-size: 34px;
    font-size: 11px;
  }
  .ytmp-top-actions {
    gap: 2px;
    padding: 3px;
  }
  .ytmp-top-actions .ytmp-btn {
    min-inline-size: 38px;
    min-block-size: 38px;
    padding: 6px;
  }
  .ytmp-center-bar {
    gap: 12px;
  }
  .ytmp-timestamp-container {
    padding: 4px 10px;
    min-block-size: 40px;
  }
  .ytmp-seekbar-container {
    padding: 0 10px;
  }
  .ytmp-btn {
    padding: 6px 8px;
    font-size: 12px;
  }
  .ytmp-btn-play {
    min-inline-size: 48px;
    min-block-size: 48px;
  }
}

/* Mini-player / very short vertical height: keep video clear by hiding secondary chrome */
.ytmp-root[data-mini="true"] .ytmp-top-bar,
.ytmp-root[data-mini="true"] .ytmp-meta-overlays,
.ytmp-root[data-mini="true"] .ytmp-btn-seek {
  display: none;
}

.ytmp-root[data-mini="true"] .ytmp-controls {
  justify-content: center;
  background: rgba(0, 0, 0, 0.25);
}

@media (prefers-reduced-motion: reduce) {
  .ytmp-controls,
  .ytmp-hud-pill,
  .ytmp-btn,
  .ytmp-unlock-btn,
  .ytmp-chip-option {
    transition: none;
  }
}
`;
