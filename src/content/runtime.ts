import { CaptionsController } from '../core/captions-controller';
import { FullscreenManager } from '../core/fullscreen-manager';
import { PlayerController } from '../core/player-controller';
import { PlayerLockManager } from '../core/player-lock-manager';
import { QualityController } from '../core/quality-controller';
import { DetectedPlayer, VideoDetector } from '../core/video-detector';
import { GestureExecutor } from '../gestures/gesture-executor';
import { GestureRecognizer } from '../gestures/gesture-recognizer';
import { SettingsManager } from '../storage/settings-manager';
import { PlayerOverlay } from '../ui/player-overlay';

interface ActiveSession {
  controller: PlayerController;
  fullscreenManager: FullscreenManager;
  lockManager: PlayerLockManager;
  qualityController: QualityController;
  captionsController: CaptionsController;
  overlay: PlayerOverlay;
  executor: GestureExecutor;
  recognizer: GestureRecognizer;
  url: string;
}

export class YouTubeMobilePlusRuntime {
  private readonly settingsManager: SettingsManager;
  private readonly detector: VideoDetector;
  private session: ActiveSession | null = null;
  private pendingPlayer: DetectedPlayer | null = null;
  private unsubSettings: (() => void) | null = null;
  private destroyed = false;

  constructor(settingsManager?: SettingsManager) {
    this.settingsManager = settingsManager ?? new SettingsManager();
    this.detector = new VideoDetector({
      onAttach: (player) => this.handleAttach(player),
      onVideoReplaced: (player) => this.handleVideoReplaced(player),
      onDetach: () => this.handleDetach()
    });
  }

  async start(): Promise<void> {
    if (this.destroyed) {
      return;
    }
    await this.settingsManager.init();
    this.unsubSettings = this.settingsManager.subscribe((settings) => {
      if (!settings.enabled) {
        this.teardownSession();
        return;
      }
      if (this.session) {
        this.session.fullscreenManager.updateOptions({
          preferNativeFullscreen: settings.preferNativeFullscreen,
          attemptOrientationLock: settings.attemptOrientationLock
        });
        this.session.qualityController.applyPreferences(
          settings.preferredQuality,
          settings.capMaxQuality
        );
      } else if (this.pendingPlayer) {
        this.mountSession(this.pendingPlayer);
      } else {
        this.detector.scanNow();
      }
    });

    this.detector.start();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.teardownSession();
    this.detector.destroy();
    if (this.unsubSettings) {
      this.unsubSettings();
      this.unsubSettings = null;
    }
    this.settingsManager.destroy();
    this.pendingPlayer = null;
  }

  hasActiveSession(): boolean {
    return this.session !== null;
  }

  private handleAttach(player: DetectedPlayer): void {
    this.pendingPlayer = player;
    if (!this.settingsManager.getSettings().enabled) {
      return;
    }
    this.mountSession(player);
  }

  private handleVideoReplaced(player: DetectedPlayer): void {
    this.pendingPlayer = player;
    const settings = this.settingsManager.getSettings();
    if (!settings.enabled) {
      this.teardownSession();
      return;
    }

    if (!this.session) {
      this.mountSession(player);
      return;
    }

    const urlChanged = player.url !== this.session.url;
    this.session.url = player.url;

    // Reset player lock when navigating to a new video so the new video starts unlocked.
    if (urlChanged) {
      this.session.lockManager.reset();
    }

    this.session.controller.rebindVideo(player.video);
    this.session.qualityController.rebind(player.container, player.video);
    this.session.captionsController.rebind(player.container, player.video);
    this.session.fullscreenManager.setContainer(player.container);
    this.session.overlay.attachToContainer(player.container);
  }

  private handleDetach(): void {
    this.pendingPlayer = null;
    this.teardownSession();
  }

  private mountSession(player: DetectedPlayer): void {
    if (this.session || this.destroyed) {
      return;
    }

    const settings = this.settingsManager.getSettings();
    const controller = new PlayerController(player.video);
    const lockManager = new PlayerLockManager();
    const qualityController = new QualityController(player.container, player.video);
    qualityController.applyPreferences(settings.preferredQuality, settings.capMaxQuality);
    const captionsController = new CaptionsController(player.container, player.video);

    const fullscreenManager = new FullscreenManager(player.container, {
      preferNativeFullscreen: settings.preferNativeFullscreen,
      attemptOrientationLock: settings.attemptOrientationLock,
      getVideoDimensions: () => {
        const st = controller.getState();
        return { width: st.videoWidth, height: st.videoHeight };
      }
    });

    const overlay = new PlayerOverlay({
      container: player.container,
      controller,
      fullscreenManager,
      lockManager,
      qualityController,
      captionsController,
      settingsManager: this.settingsManager
    });

    const executor = new GestureExecutor({
      controller,
      lockManager,
      getSettings: () => this.settingsManager.getSettings(),
      onTapSurface: () => overlay.toggleControlsVisibility(),
      onLockedTap: () => overlay.highlightUnlockButton(),
      onFeedback: (event) => overlay.showFeedback(event)
    });

    const recognizer = new GestureRecognizer({
      target: overlay.gestureSurface,
      onGesture: (gesture) => executor.execute(gesture),
      isControlTarget: (target, event) => overlay.isControlEvent(target, event),
      isVerticalSwipeAllowed: () => {
        if (overlay.isNativePassthrough()) {
          return false;
        }
        const fs = fullscreenManager.getState().active;
        return fs || this.settingsManager.getSettings().verticalSwipeInInline;
      },
      isDoubleTapEnabled: () => {
        if (overlay.isNativePassthrough()) {
          return false;
        }
        const current = this.settingsManager.getSettings();
        return current.gesturesEnabled && current.gestures.doubleTapSeek && !lockManager.isLocked();
      },
      isMultiTouchEnabled: () => {
        if (overlay.isNativePassthrough()) {
          return false;
        }
        const current = this.settingsManager.getSettings();
        return (
          current.gesturesEnabled &&
          (current.gestures.pinchZoom || current.gestures.twoFingerTapPlayPause) &&
          !lockManager.isLocked()
        );
      }
    });

    this.session = {
      controller,
      fullscreenManager,
      lockManager,
      qualityController,
      captionsController,
      overlay,
      executor,
      recognizer,
      url: player.url
    };
  }

  private teardownSession(): void {
    if (!this.session) {
      return;
    }
    const s = this.session;
    this.session = null;
    s.recognizer.destroy();
    s.executor.destroy();
    s.overlay.destroy();
    s.captionsController.destroy();
    s.qualityController.destroy();
    s.fullscreenManager.destroy();
    s.lockManager.destroy();
    s.controller.destroy();
  }
}
