import { PlayerController } from '../core/player-controller';
import { PlayerLockManager } from '../core/player-lock-manager';
import { ExtensionSettings } from '../types/settings';
import { RecognizedGesture } from './gesture-recognizer';

export type FeedbackEvent =
  | { kind: 'seek-step'; deltaSeconds: number; side: 'left' | 'right' }
  | { kind: 'seek-scrub'; targetTime: number; deltaSeconds: number; active: boolean }
  | { kind: 'volume'; level: number; active: boolean }
  | { kind: 'brightness'; level: number; active: boolean }
  | { kind: 'speed'; rate: number; active: boolean }
  | { kind: 'zoom'; zoom: number; active: boolean }
  | { kind: 'play-pause'; paused: boolean }
  | { kind: 'captions'; enabled: boolean; available: boolean }
  | { kind: 'player-mode'; native: boolean }
  | { kind: 'locked-pulse' };

export interface GestureExecutorDeps {
  controller: PlayerController;
  lockManager: PlayerLockManager;
  getSettings: () => ExtensionSettings;
  onTapSurface: () => void;
  onLockedTap: () => void;
  onFeedback: (event: FeedbackEvent) => void;
}

export class GestureExecutor {
  private readonly deps: GestureExecutorDeps;
  private swipeStartTime = 0;
  private swipeTargetTime = 0;
  private swipeStartBrightness = 1;
  private swipeStartVolume = 1;
  private preLongPressRate: number | null = null;
  private pinchStartZoom = 1;
  private doubleTapAccumulated = 0;
  private doubleTapSide: 'left' | 'right' | null = null;
  private doubleTapResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(deps: GestureExecutorDeps) {
    this.deps = deps;
  }

  execute(gesture: RecognizedGesture): void {
    if (this.deps.lockManager.isLocked()) {
      if (gesture.type === 'tap' || gesture.type === 'double-tap') {
        this.deps.onLockedTap();
        this.deps.onFeedback({ kind: 'locked-pulse' });
      }
      return;
    }

    if (gesture.type === 'tap') {
      this.deps.onTapSurface();
      return;
    }

    const settings = this.deps.getSettings();
    if (!settings.gesturesEnabled) {
      if (gesture.type === 'double-tap') {
        // When gestures are disabled, treat double tap as a normal tap to toggle controls.
        this.deps.onTapSurface();
      }
      return;
    }

    switch (gesture.type) {
      case 'double-tap':
        this.handleDoubleTap(gesture.zone, settings);
        break;
      case 'swipe-horizontal':
        this.handleHorizontalSwipe(gesture, settings);
        break;
      case 'swipe-vertical':
        this.handleVerticalSwipe(gesture, settings);
        break;
      case 'long-press-start':
        this.handleLongPressStart(settings);
        break;
      case 'long-press-end':
        this.handleLongPressEnd();
        break;
      case 'two-finger-tap':
        this.handleTwoFingerTap(settings);
        break;
      case 'pinch':
        this.handlePinch(gesture, settings);
        break;
    }
  }

  destroy(): void {
    if (this.doubleTapResetTimer !== null) {
      clearTimeout(this.doubleTapResetTimer);
      this.doubleTapResetTimer = null;
    }
    if (this.preLongPressRate !== null) {
      this.deps.controller.setPlaybackRate(this.preLongPressRate);
      this.preLongPressRate = null;
    }
  }

  private handleDoubleTap(zone: 'left' | 'center' | 'right', settings: ExtensionSettings): void {
    if (!settings.gestures.doubleTapSeek || zone === 'center') {
      return;
    }

    const step = zone === 'left' ? -settings.seekIntervalSeconds : settings.seekIntervalSeconds;
    this.deps.controller.seekBy(step);

    if (this.doubleTapSide !== zone) {
      this.doubleTapAccumulated = 0;
      this.doubleTapSide = zone;
    }
    this.doubleTapAccumulated += step;

    if (this.doubleTapResetTimer !== null) {
      clearTimeout(this.doubleTapResetTimer);
    }
    this.doubleTapResetTimer = setTimeout(() => {
      this.doubleTapAccumulated = 0;
      this.doubleTapSide = null;
      this.doubleTapResetTimer = null;
    }, 650);

    this.deps.onFeedback({
      kind: 'seek-step',
      deltaSeconds: this.doubleTapAccumulated,
      side: zone
    });
  }

  private handleHorizontalSwipe(
    gesture: Extract<RecognizedGesture, { type: 'swipe-horizontal' }>,
    settings: ExtensionSettings
  ): void {
    if (!settings.gestures.horizontalSwipeSeek) {
      return;
    }
    const state = this.deps.controller.getState();
    if (state.isLive) {
      return;
    }

    if (gesture.phase === 'start') {
      this.swipeStartTime = state.currentTime;
      this.swipeTargetTime = state.currentTime;
      this.deps.onFeedback({
        kind: 'seek-scrub',
        targetTime: this.swipeTargetTime,
        deltaSeconds: 0,
        active: true
      });
      return;
    }

    if (gesture.phase === 'cancel') {
      this.deps.onFeedback({
        kind: 'seek-scrub',
        targetTime: this.swipeStartTime,
        deltaSeconds: 0,
        active: false
      });
      return;
    }

    const width = Math.max(gesture.containerWidth, 160);
    const deltaSeconds = (gesture.deltaX / width) * settings.horizontalSwipeSecondsPerWidth;
    const maxTime = state.duration > 0 ? state.duration : Number.MAX_SAFE_INTEGER;
    this.swipeTargetTime = Math.min(maxTime, Math.max(0, this.swipeStartTime + deltaSeconds));

    if (gesture.phase === 'move') {
      this.deps.onFeedback({
        kind: 'seek-scrub',
        targetTime: this.swipeTargetTime,
        deltaSeconds: this.swipeTargetTime - this.swipeStartTime,
        active: true
      });
      return;
    }

    if (gesture.phase === 'end') {
      this.deps.controller.seekTo(this.swipeTargetTime);
      this.deps.onFeedback({
        kind: 'seek-scrub',
        targetTime: this.swipeTargetTime,
        deltaSeconds: this.swipeTargetTime - this.swipeStartTime,
        active: false
      });
    }
  }

  private handleVerticalSwipe(
    gesture: Extract<RecognizedGesture, { type: 'swipe-vertical' }>,
    settings: ExtensionSettings
  ): void {
    const isBrightness = gesture.side === 'left';
    if (isBrightness && !settings.gestures.verticalSwipeBrightness) {
      return;
    }
    if (!isBrightness && !settings.gestures.verticalSwipeVolume) {
      return;
    }

    const state = this.deps.controller.getState();
    const height = Math.max(gesture.containerHeight, 120);
    const deltaFraction = -gesture.deltaY / (height * 0.75);

    if (gesture.phase === 'start') {
      this.swipeStartBrightness = state.brightness;
      this.swipeStartVolume = state.muted ? 0 : state.volume;
      this.deps.onFeedback({
        kind: isBrightness ? 'brightness' : 'volume',
        level: isBrightness ? this.swipeStartBrightness : this.swipeStartVolume,
        active: true
      });
      return;
    }

    if (gesture.phase === 'cancel') {
      this.deps.onFeedback({
        kind: isBrightness ? 'brightness' : 'volume',
        level: isBrightness ? state.brightness : state.volume,
        active: false
      });
      return;
    }

    if (isBrightness) {
      // Brightness range: 0.2 .. 1.6 (span 1.4)
      const next = this.deps.controller.setBrightness(
        this.swipeStartBrightness + deltaFraction * 1.4
      );
      this.deps.onFeedback({
        kind: 'brightness',
        level: next,
        active: gesture.phase === 'move'
      });
    } else {
      const next = this.deps.controller.setVolume(this.swipeStartVolume + deltaFraction);
      this.deps.onFeedback({
        kind: 'volume',
        level: next,
        active: gesture.phase === 'move'
      });
    }
  }

  private handleLongPressStart(settings: ExtensionSettings): void {
    if (!settings.gestures.longPressSpeed) {
      return;
    }
    const state = this.deps.controller.getState();
    if (this.preLongPressRate === null) {
      this.preLongPressRate = state.playbackRate;
    }
    const applied = this.deps.controller.setPlaybackRate(settings.longPressSpeedRate);
    this.deps.onFeedback({ kind: 'speed', rate: applied, active: true });
  }

  private handleLongPressEnd(): void {
    if (this.preLongPressRate === null) {
      return;
    }
    const restored = this.deps.controller.setPlaybackRate(this.preLongPressRate);
    this.preLongPressRate = null;
    this.deps.onFeedback({ kind: 'speed', rate: restored, active: false });
  }

  private handleTwoFingerTap(settings: ExtensionSettings): void {
    if (!settings.gestures.twoFingerTapPlayPause) {
      return;
    }
    const wasPaused = this.deps.controller.getState().paused;
    void this.deps.controller.togglePlay();
    this.deps.onFeedback({ kind: 'play-pause', paused: !wasPaused });
  }

  private handlePinch(
    gesture: Extract<RecognizedGesture, { type: 'pinch' }>,
    settings: ExtensionSettings
  ): void {
    if (!settings.gestures.pinchZoom) {
      return;
    }

    if (gesture.phase === 'start') {
      this.pinchStartZoom = this.deps.controller.getState().zoom;
      this.deps.onFeedback({ kind: 'zoom', zoom: this.pinchStartZoom, active: true });
      return;
    }

    if (gesture.phase === 'cancel') {
      this.deps.onFeedback({
        kind: 'zoom',
        zoom: this.deps.controller.getState().zoom,
        active: false
      });
      return;
    }

    let nextZoom = this.pinchStartZoom * gesture.scale;
    // Snap near 1.0 when pinching in so restoring default zoom feels effortless.
    if (gesture.scale < 0.92 && nextZoom <= 1.12) {
      nextZoom = 1.0;
    }
    const applied = this.deps.controller.setZoom(nextZoom);

    if (gesture.phase === 'end' && applied < 1.08) {
      const snapped = this.deps.controller.resetZoom();
      this.deps.onFeedback({ kind: 'zoom', zoom: snapped, active: false });
      return;
    }

    this.deps.onFeedback({
      kind: 'zoom',
      zoom: applied,
      active: gesture.phase === 'move'
    });
  }
}
