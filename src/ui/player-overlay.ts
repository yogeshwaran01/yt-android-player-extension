import { CaptionsController } from '../core/captions-controller';
import { FullscreenManager } from '../core/fullscreen-manager';
import { PlayerController } from '../core/player-controller';
import { PlayerLockManager } from '../core/player-lock-manager';
import { QualityController } from '../core/quality-controller';
import { FeedbackEvent } from '../gestures/gesture-executor';
import { SettingsManager } from '../storage/settings-manager';
import {
  CaptionsState,
  FullscreenState,
  LockState,
  PlaybackState,
  QualityState
} from '../types/player';
import { ExtensionSettings, VideoQualityLevel } from '../types/settings';
import { formatRate, formatTime } from '../utils/format';
import { FeedbackHud } from './feedback-hud';
import { createIcon, IconName, setIcon } from './icons';
import { SettingsDrawer } from './settings-drawer';
import { OVERLAY_STYLES } from './styles';

const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export interface PlayerOverlayDeps {
  container: HTMLElement;
  controller: PlayerController;
  fullscreenManager: FullscreenManager;
  lockManager: PlayerLockManager;
  qualityController: QualityController;
  captionsController: CaptionsController;
  settingsManager: SettingsManager;
}

export class PlayerOverlay {
  readonly host: HTMLDivElement;
  readonly shadow: ShadowRoot;
  readonly gestureSurface: HTMLDivElement;

  private readonly root: HTMLDivElement;
  private readonly deps: PlayerOverlayDeps;
  private readonly hud: FeedbackHud;
  private readonly settingsDrawer: SettingsDrawer;

  private readonly playBtn: HTMLButtonElement;
  private readonly rewindBtn: HTMLButtonElement;
  private readonly rewindLabel: HTMLSpanElement;
  private readonly forwardBtn: HTMLButtonElement;
  private readonly forwardLabel: HTMLSpanElement;
  private readonly seekInput: HTMLInputElement;
  private readonly bufferedFill: HTMLDivElement;
  private readonly timeCurrent: HTMLSpanElement;
  private readonly timeSep: HTMLSpanElement;
  private readonly timeTotal: HTMLSpanElement;
  private readonly qualityBtn: HTMLButtonElement;
  private readonly qualityBtnLabel: HTMLSpanElement;
  private readonly qualityMenu: HTMLDivElement;
  private readonly qualityTelemetry: HTMLSpanElement;
  private readonly qualityGrid: HTMLDivElement;
  private readonly qualityCapSelect: HTMLSelectElement;
  private readonly qualityNote: HTMLParagraphElement;
  private readonly qualityNativeBtn: HTMLButtonElement;
  private readonly zoomOptions = new Map<number, HTMLButtonElement>();
  private readonly speedBtn: HTMLButtonElement;
  private readonly speedMenu: HTMLDivElement;
  private readonly speedOptions = new Map<number, HTMLButtonElement>();
  private readonly captionsBtn: HTMLButtonElement;
  private readonly gestureBtn: HTMLButtonElement;
  private readonly lockBtn: HTMLButtonElement;
  private readonly fullscreenBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly nativeSwitchBtn: HTMLButtonElement;
  private readonly restoreLayer: HTMLDivElement;
  private readonly restorePlayerBtn: HTMLButtonElement;
  private readonly lockLayer: HTMLDivElement;
  private readonly unlockBtn: HTMLButtonElement;

  private controlsVisible = true;
  private nativePassthrough = false;
  private isScrubbing = false;
  private autoHideTimer: ReturnType<typeof setTimeout> | null = null;
  private lockHighlightTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private unsubscribers: Array<() => void> = [];
  private latestSettings: ExtensionSettings;
  private latestPlayback: PlaybackState;
  private latestLock: LockState;
  private latestQuality: QualityState;
  private destroyed = false;

  constructor(deps: PlayerOverlayDeps) {
    this.deps = deps;
    this.latestSettings = deps.settingsManager.getSettings();
    this.latestPlayback = deps.controller.getState();
    this.latestLock = deps.lockManager.getState();
    this.latestQuality = deps.qualityController.getState();

    this.host = document.createElement('div');
    this.host.className = 'ytmp-overlay-host';
    this.host.dataset.ytmpHost = 'true';
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = OVERLAY_STYLES;

    this.root = document.createElement('div');
    this.root.className = 'ytmp-root';
    this.root.dataset.controlsVisible = 'true';
    this.root.dataset.locked = 'false';
    this.root.dataset.fullscreen = 'false';
    this.root.dataset.verticalInline = 'false';
    this.root.dataset.nativePassthrough = 'false';
    this.root.dataset.theme = this.latestSettings.theme;

    this.gestureSurface = document.createElement('div');
    this.gestureSurface.className = 'ytmp-gesture-surface';
    this.gestureSurface.setAttribute('aria-label', 'Video gesture surface');

    const controls = document.createElement('div');
    controls.className = 'ytmp-controls';

    // Top bar
    const topBar = document.createElement('div');
    topBar.className = 'ytmp-top-bar';

    const topLeft = document.createElement('div');
    topLeft.className = 'ytmp-top-left';

    const brand = document.createElement('div');
    brand.className = 'ytmp-brand-pill';
    const brandDot = document.createElement('span');
    brandDot.className = 'ytmp-brand-dot';
    brandDot.setAttribute('aria-hidden', 'true');
    const brandText = document.createElement('span');
    brandText.textContent = 'Yogesh YT';
    brand.append(brandDot, brandText);

    this.nativeSwitchBtn = document.createElement('button');
    this.nativeSwitchBtn.type = 'button';
    this.nativeSwitchBtn.className = 'ytmp-btn ytmp-native-switch-btn ytmp-controls-interactive';
    this.nativeSwitchBtn.dataset.ytmpControl = 'true';
    this.nativeSwitchBtn.setAttribute('aria-label', 'Switch to YouTube native player');
    this.nativeSwitchBtn.title = 'Switch to YouTube native player';
    const nativeSwitchText = document.createElement('span');
    nativeSwitchText.textContent = 'YT';
    this.nativeSwitchBtn.append(createIcon('swapPlayer'), nativeSwitchText);

    topLeft.append(brand, this.nativeSwitchBtn);

    const topActions = document.createElement('div');
    topActions.className = 'ytmp-top-actions ytmp-controls-interactive';
    topActions.dataset.ytmpControl = 'true';

    this.captionsBtn = this.createIconButton('Toggle captions', 'captions');
    this.captionsBtn.setAttribute('aria-pressed', 'false');
    this.gestureBtn = this.createIconButton('Toggle touch gestures', 'gesture');
    this.lockBtn = this.createIconButton('Lock player controls', 'lock');
    this.settingsBtn = this.createIconButton('Player settings', 'settings');
    topActions.append(this.captionsBtn, this.gestureBtn, this.lockBtn, this.settingsBtn);
    topBar.append(topLeft, topActions);

    // Center bar (only the buttons themselves intercept pointer events so gestures/pinches work around them)
    const centerBar = document.createElement('div');
    centerBar.className = 'ytmp-center-bar';

    this.rewindBtn = this.createIconButton(
      'Rewind',
      'rewind',
      'ytmp-btn ytmp-btn-seek ytmp-controls-interactive'
    );
    this.rewindBtn.dataset.ytmpControl = 'true';
    this.rewindLabel = document.createElement('span');
    this.rewindLabel.className = 'ytmp-seek-label';
    this.rewindBtn.appendChild(this.rewindLabel);

    this.playBtn = this.createIconButton(
      'Play',
      'play',
      'ytmp-btn ytmp-btn-play ytmp-controls-interactive'
    );
    this.playBtn.dataset.ytmpControl = 'true';

    this.forwardBtn = this.createIconButton(
      'Forward',
      'forward',
      'ytmp-btn ytmp-btn-seek ytmp-controls-interactive'
    );
    this.forwardBtn.dataset.ytmpControl = 'true';
    this.forwardLabel = document.createElement('span');
    this.forwardLabel.className = 'ytmp-seek-label';
    this.forwardBtn.appendChild(this.forwardLabel);

    centerBar.append(this.rewindBtn, this.playBtn, this.forwardBtn);

    // Separate bottom overlay containers: timestamp, quality controls, actions, and seekbar
    const bottomOverlays = document.createElement('div');
    bottomOverlays.className = 'ytmp-bottom-overlays';

    const metaOverlays = document.createElement('div');
    metaOverlays.className = 'ytmp-meta-overlays';

    // 1. Separate Timestamp overlay container
    const timestampContainer = document.createElement('div');
    timestampContainer.className = 'ytmp-timestamp-container ytmp-controls-interactive';
    timestampContainer.dataset.ytmpControl = 'true';
    timestampContainer.dataset.ytmpOverlay = 'timestamp';

    const timeDisplay = document.createElement('div');
    timeDisplay.className = 'ytmp-time-display';

    this.timeCurrent = document.createElement('span');
    this.timeCurrent.textContent = '0:00';
    this.timeSep = document.createElement('span');
    this.timeSep.className = 'ytmp-time-sep';
    this.timeSep.textContent = '/';
    this.timeTotal = document.createElement('span');
    this.timeTotal.className = 'ytmp-time-total';
    this.timeTotal.textContent = '0:00';

    timeDisplay.append(this.timeCurrent, this.timeSep, this.timeTotal);
    timestampContainer.appendChild(timeDisplay);

    const rightOverlays = document.createElement('div');
    rightOverlays.className = 'ytmp-right-overlays';

    // 2. Separate Quality Controls overlay container
    const qualityContainer = document.createElement('div');
    qualityContainer.className = 'ytmp-quality-container ytmp-controls-interactive';
    qualityContainer.dataset.ytmpControl = 'true';
    qualityContainer.dataset.ytmpOverlay = 'quality';

    this.qualityBtn = document.createElement('button');
    this.qualityBtn.type = 'button';
    this.qualityBtn.className = 'ytmp-btn';
    this.qualityBtn.dataset.ytmpControl = 'true';
    this.qualityBtn.setAttribute('aria-label', 'Video quality');
    this.qualityBtn.setAttribute('aria-expanded', 'false');
    this.qualityBtn.appendChild(createIcon('quality'));
    this.qualityBtnLabel = document.createElement('span');
    this.qualityBtnLabel.textContent = 'Auto';
    this.qualityBtn.appendChild(this.qualityBtnLabel);
    qualityContainer.appendChild(this.qualityBtn);

    // 3. Playback Speed & Fullscreen container
    const actionsContainer = document.createElement('div');
    actionsContainer.className = 'ytmp-actions-container ytmp-controls-interactive';
    actionsContainer.dataset.ytmpControl = 'true';
    actionsContainer.dataset.ytmpOverlay = 'actions';

    this.speedBtn = document.createElement('button');
    this.speedBtn.type = 'button';
    this.speedBtn.className = 'ytmp-btn';
    this.speedBtn.dataset.ytmpControl = 'true';
    this.speedBtn.setAttribute('aria-label', 'Playback speed');
    this.speedBtn.setAttribute('aria-expanded', 'false');
    this.speedBtn.textContent = '1x';

    this.fullscreenBtn = this.createIconButton('Enter fullscreen', 'fullscreenEnter');

    actionsContainer.append(this.speedBtn, this.fullscreenBtn);
    rightOverlays.append(qualityContainer, actionsContainer);
    metaOverlays.append(timestampContainer, rightOverlays);

    // 4. Separate Seekbar overlay container
    const seekbarContainer = document.createElement('div');
    seekbarContainer.className = 'ytmp-seekbar-container ytmp-controls-interactive';
    seekbarContainer.dataset.ytmpControl = 'true';
    seekbarContainer.dataset.ytmpOverlay = 'seekbar';

    const sliderWrap = document.createElement('div');
    sliderWrap.className = 'ytmp-slider-wrap';

    const bufferedBar = document.createElement('div');
    bufferedBar.className = 'ytmp-buffered-bar';
    this.bufferedFill = document.createElement('div');
    this.bufferedFill.className = 'ytmp-buffered-fill';
    bufferedBar.appendChild(this.bufferedFill);

    this.seekInput = document.createElement('input');
    this.seekInput.type = 'range';
    this.seekInput.className = 'ytmp-seek-input';
    this.seekInput.min = '0';
    this.seekInput.max = '100';
    this.seekInput.step = '0.1';
    this.seekInput.value = '0';
    this.seekInput.setAttribute('aria-label', 'Seek video position');

    sliderWrap.append(bufferedBar, this.seekInput);
    seekbarContainer.appendChild(sliderWrap);

    bottomOverlays.append(metaOverlays, seekbarContainer);

    controls.append(topBar, centerBar, bottomOverlays);

    // Speed menu
    this.speedMenu = document.createElement('div');
    this.speedMenu.className = 'ytmp-popover ytmp-speed-menu';
    this.speedMenu.hidden = true;
    this.speedMenu.dataset.ytmpControl = 'true';
    this.speedMenu.setAttribute('role', 'radiogroup');
    this.speedMenu.setAttribute('aria-label', 'Select playback speed');

    for (const rate of PLAYBACK_RATES) {
      const optBtn = document.createElement('button');
      optBtn.type = 'button';
      optBtn.className = 'ytmp-chip-option';
      optBtn.setAttribute('role', 'radio');
      optBtn.setAttribute('aria-checked', rate === 1 ? 'true' : 'false');
      optBtn.textContent = formatRate(rate);
      optBtn.addEventListener('click', () => {
        this.deps.controller.setPlaybackRate(rate);
        this.closeSpeedMenu();
        this.resetAutoHideTimer();
      });
      this.speedOptions.set(rate, optBtn);
      this.speedMenu.appendChild(optBtn);
    }

    // Advanced Quality menu
    this.qualityMenu = document.createElement('div');
    this.qualityMenu.className = 'ytmp-popover ytmp-quality-menu';
    this.qualityMenu.hidden = true;
    this.qualityMenu.dataset.ytmpControl = 'true';
    this.qualityMenu.setAttribute('role', 'dialog');
    this.qualityMenu.setAttribute('aria-label', 'Advanced video quality controls');

    const qualityHeader = document.createElement('div');
    qualityHeader.className = 'ytmp-popover-header';
    const qualityTitle = document.createElement('span');
    qualityTitle.className = 'ytmp-popover-title';
    qualityTitle.textContent = 'Quality & Stream';
    this.qualityTelemetry = document.createElement('span');
    this.qualityTelemetry.className = 'ytmp-telemetry-pill';
    this.qualityTelemetry.textContent = 'Auto';
    qualityHeader.append(qualityTitle, this.qualityTelemetry);

    this.qualityGrid = document.createElement('div');
    this.qualityGrid.className = 'ytmp-quality-grid';
    this.qualityGrid.setAttribute('role', 'radiogroup');
    this.qualityGrid.setAttribute('aria-label', 'Select video resolution');

    const qualityFooter = document.createElement('div');
    qualityFooter.className = 'ytmp-quality-controls-footer';

    const capRow = document.createElement('label');
    capRow.className = 'ytmp-quality-row';
    const capLabel = document.createElement('span');
    capLabel.textContent = 'Data saver cap';
    this.qualityCapSelect = document.createElement('select');
    const capOptions: ReadonlyArray<readonly [string, string]> = [
      ['none', 'No cap'],
      ['hd1080', 'Max 1080p'],
      ['hd720', 'Max 720p'],
      ['large', 'Max 480p'],
      ['medium', 'Max 360p']
    ];
    for (const [value, label] of capOptions) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      this.qualityCapSelect.appendChild(opt);
    }
    capRow.append(capLabel, this.qualityCapSelect);

    const zoomRow = document.createElement('div');
    zoomRow.className = 'ytmp-zoom-row';
    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'ytmp-zoom-label';
    zoomLabel.textContent = 'Video zoom';
    const zoomGroup = document.createElement('div');
    zoomGroup.className = 'ytmp-zoom-group';
    zoomGroup.setAttribute('role', 'radiogroup');
    zoomGroup.setAttribute('aria-label', 'Select video zoom');
    for (const [zoomVal, label] of [
      [1, 'Fit'],
      [1.25, '1.25x'],
      [1.5, '1.5x'],
      [2, '2x']
    ] as const) {
      const zBtn = document.createElement('button');
      zBtn.type = 'button';
      zBtn.className = 'ytmp-chip-option ytmp-zoom-chip';
      zBtn.setAttribute('role', 'radio');
      zBtn.setAttribute('aria-checked', zoomVal === 1 ? 'true' : 'false');
      zBtn.textContent = label;
      zBtn.addEventListener('click', () => {
        const applied = this.deps.controller.setZoom(zoomVal);
        this.hud.show({ kind: 'zoom', zoom: applied, active: false });
        this.resetAutoHideTimer();
      });
      this.zoomOptions.set(zoomVal, zBtn);
      zoomGroup.appendChild(zBtn);
    }
    zoomRow.append(zoomLabel, zoomGroup);

    this.qualityNote = document.createElement('p');
    this.qualityNote.className = 'ytmp-quality-note';

    this.qualityNativeBtn = document.createElement('button');
    this.qualityNativeBtn.type = 'button';
    this.qualityNativeBtn.className = 'ytmp-quality-fallback-btn';
    this.qualityNativeBtn.textContent = 'Open YouTube native menu';

    qualityFooter.append(capRow, zoomRow, this.qualityNote, this.qualityNativeBtn);
    this.qualityMenu.append(qualityHeader, this.qualityGrid, qualityFooter);

    // Lock overlay
    this.lockLayer = document.createElement('div');
    this.lockLayer.className = 'ytmp-lock-layer';
    this.lockLayer.dataset.highlighted = 'false';

    this.unlockBtn = document.createElement('button');
    this.unlockBtn.type = 'button';
    this.unlockBtn.className = 'ytmp-unlock-btn';
    this.unlockBtn.dataset.ytmpControl = 'true';
    this.unlockBtn.setAttribute('aria-label', 'Unlock player');
    const unlockText = document.createElement('span');
    unlockText.textContent = 'Unlock';
    this.unlockBtn.append(createIcon('unlock'), unlockText);
    this.lockLayer.appendChild(this.unlockBtn);

    // Native passthrough restore layer (floating pill to switch back to Yogesh YT)
    this.restoreLayer = document.createElement('div');
    this.restoreLayer.className = 'ytmp-native-restore-layer';

    this.restorePlayerBtn = document.createElement('button');
    this.restorePlayerBtn.type = 'button';
    this.restorePlayerBtn.className = 'ytmp-restore-btn';
    this.restorePlayerBtn.dataset.ytmpControl = 'true';
    this.restorePlayerBtn.setAttribute('aria-label', 'Switch back to Yogesh YT player');
    const restoreText = document.createElement('span');
    restoreText.textContent = 'Yogesh YT';
    this.restorePlayerBtn.append(createIcon('swapPlayer'), restoreText);
    this.restoreLayer.appendChild(this.restorePlayerBtn);

    this.hud = new FeedbackHud();
    this.settingsDrawer = new SettingsDrawer({
      settingsManager: deps.settingsManager,
      onClose: () => {
        this.resetAutoHideTimer();
      }
    });

    this.root.append(
      this.gestureSurface,
      controls,
      this.speedMenu,
      this.qualityMenu,
      this.hud.element,
      this.lockLayer,
      this.restoreLayer,
      this.settingsDrawer.element
    );
    this.shadow.append(styleEl, this.root);

    this.bindUIEvents();
    this.subscribeState();
    this.observeContainerSize();
    this.attachToContainer(deps.container);
    this.resetAutoHideTimer();
  }

  attachToContainer(container: HTMLElement): void {
    if (this.destroyed) {
      return;
    }
    this.deps.container = container;
    const computedPos = window.getComputedStyle(container).position;
    if (computedPos === 'static') {
      container.dataset.ytmpPrevPosition = container.style.position;
      container.style.position = 'relative';
    }
    container.classList.add('ytmp-active');
    this.syncHideNativeClass();
    if (this.host.parentElement !== container) {
      container.appendChild(this.host);
    }
  }

  isControlEvent(target: EventTarget | null, event: Event): boolean {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (const node of path) {
      if (node instanceof HTMLElement && node.dataset.ytmpControl === 'true') {
        return true;
      }
      if (node === this.gestureSurface) {
        return false;
      }
    }
    if (target instanceof HTMLElement && target.closest('[data-ytmp-control="true"]')) {
      return true;
    }
    return false;
  }

  toggleControlsVisibility(): void {
    if (this.latestLock.locked) {
      this.highlightUnlockButton();
      return;
    }
    if (this.controlsVisible) {
      this.hideControls();
    } else {
      this.showControls();
    }
  }

  showControls(): void {
    if (this.destroyed) {
      return;
    }
    this.controlsVisible = true;
    this.root.dataset.controlsVisible = 'true';
    this.resetAutoHideTimer();
  }

  hideControls(): void {
    if (this.destroyed) {
      return;
    }
    this.closeSpeedMenu();
    this.closeQualityMenu();
    this.controlsVisible = false;
    this.root.dataset.controlsVisible = 'false';
    this.clearAutoHideTimer();
  }

  highlightUnlockButton(): void {
    if (this.lockHighlightTimer !== null) {
      clearTimeout(this.lockHighlightTimer);
    }
    this.lockLayer.dataset.highlighted = 'true';
    this.lockHighlightTimer = setTimeout(() => {
      this.lockLayer.dataset.highlighted = 'false';
      this.lockHighlightTimer = null;
    }, 2200);
  }

  isNativePassthrough(): boolean {
    return this.nativePassthrough;
  }

  setNativePassthrough(active: boolean): void {
    if (this.destroyed || this.nativePassthrough === active) {
      return;
    }
    this.nativePassthrough = active;
    this.root.dataset.nativePassthrough = active ? 'true' : 'false';

    if (active) {
      this.closeSpeedMenu();
      this.closeQualityMenu();
      this.settingsDrawer.close();
      this.clearAutoHideTimer();
      if (this.latestLock.locked) {
        this.deps.lockManager.unlock();
      }
      if (this.deps.fullscreenManager.getState().mode === 'pseudo') {
        void this.deps.fullscreenManager.exit();
      }
      this.syncHideNativeClass();
      this.hud.show({ kind: 'player-mode', native: true });
      return;
    }

    this.syncHideNativeClass();
    this.showControls();
    this.hud.show({ kind: 'player-mode', native: false });
  }

  showFeedback(event: FeedbackEvent): void {
    this.hud.show(event);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.clearAutoHideTimer();
    if (this.lockHighlightTimer !== null) {
      clearTimeout(this.lockHighlightTimer);
      this.lockHighlightTimer = null;
    }
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.hud.destroy();
    this.deps.container.classList.remove('ytmp-active', 'ytmp-hide-native', 'ytmp-zoomed');
    this.deps.container.style.removeProperty('--ytmp-zoom');
    if (this.deps.container.dataset.ytmpPrevPosition !== undefined) {
      this.deps.container.style.position = this.deps.container.dataset.ytmpPrevPosition;
      delete this.deps.container.dataset.ytmpPrevPosition;
    }
    this.host.remove();
  }

  private observeContainerSize(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        if (h > 0) {
          this.root.dataset.mini = h < 150 ? 'true' : 'false';
        }
      }
    });
    this.resizeObserver.observe(this.root);
  }

  private bindUIEvents(): void {
    // Prevent clicks on our overlay or gesture surface from bubbling to YouTube's underlying player.
    this.host.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    this.playBtn.addEventListener('click', () => {
      void this.deps.controller.togglePlay();
      this.resetAutoHideTimer();
    });

    this.rewindBtn.addEventListener('click', () => {
      const step = this.latestSettings.seekIntervalSeconds;
      this.deps.controller.seekBy(-step);
      this.hud.show({ kind: 'seek-step', deltaSeconds: -step, side: 'left' });
      this.resetAutoHideTimer();
    });

    this.forwardBtn.addEventListener('click', () => {
      const step = this.latestSettings.seekIntervalSeconds;
      this.deps.controller.seekBy(step);
      this.hud.show({ kind: 'seek-step', deltaSeconds: step, side: 'right' });
      this.resetAutoHideTimer();
    });

    this.seekInput.addEventListener('pointerdown', () => {
      this.isScrubbing = true;
      this.clearAutoHideTimer();
    });

    this.seekInput.addEventListener('input', () => {
      this.isScrubbing = true;
      const val = Number(this.seekInput.value);
      const duration = this.latestPlayback.duration;
      this.timeCurrent.textContent = formatTime(val);
      this.updateSliderProgress(val, duration);
      this.seekInput.setAttribute('aria-valuetext', formatTime(val));
    });

    const finishScrub = () => {
      if (!this.isScrubbing) {
        return;
      }
      this.isScrubbing = false;
      this.deps.controller.seekTo(Number(this.seekInput.value));
      this.resetAutoHideTimer();
    };

    this.seekInput.addEventListener('change', finishScrub);
    this.seekInput.addEventListener('pointerup', finishScrub);
    this.seekInput.addEventListener('pointercancel', finishScrub);

    this.qualityBtn.addEventListener('click', () => {
      if (this.qualityMenu.hidden) {
        this.closeSpeedMenu();
        this.renderQuality(this.deps.qualityController.getState());
        this.qualityMenu.hidden = false;
        this.qualityBtn.setAttribute('aria-expanded', 'true');
        this.clearAutoHideTimer();
      } else {
        this.closeQualityMenu();
        this.resetAutoHideTimer();
      }
    });

    this.qualityCapSelect.addEventListener('change', () => {
      const cap = this.qualityCapSelect.value as VideoQualityLevel | 'none';
      void this.deps.settingsManager.update({ capMaxQuality: cap });
    });

    this.qualityNativeBtn.addEventListener('click', () => {
      const opened = this.deps.qualityController.openNativeQualityMenu();
      this.closeQualityMenu();
      if (!opened) {
        this.qualityNote.textContent = 'Native YouTube menu button was not found on this view.';
      }
    });

    this.speedBtn.addEventListener('click', () => {
      if (this.speedMenu.hidden) {
        this.closeQualityMenu();
        this.speedMenu.hidden = false;
        this.speedBtn.setAttribute('aria-expanded', 'true');
        this.clearAutoHideTimer();
      } else {
        this.closeSpeedMenu();
        this.resetAutoHideTimer();
      }
    });

    this.captionsBtn.addEventListener('click', () => {
      const { state } = this.deps.captionsController.toggle();
      this.hud.show({
        kind: 'captions',
        enabled: state.enabled,
        available: state.available
      });
      this.resetAutoHideTimer();
    });

    this.nativeSwitchBtn.addEventListener('click', () => {
      this.setNativePassthrough(true);
    });

    this.restorePlayerBtn.addEventListener('click', () => {
      this.setNativePassthrough(false);
    });

    this.gestureBtn.addEventListener('click', () => {
      void this.deps.settingsManager.update({
        gesturesEnabled: !this.latestSettings.gesturesEnabled
      });
      this.resetAutoHideTimer();
    });

    this.lockBtn.addEventListener('click', () => {
      this.deps.lockManager.lock();
    });

    this.unlockBtn.addEventListener('click', () => {
      this.deps.lockManager.unlock();
      this.showControls();
    });

    this.fullscreenBtn.addEventListener('click', () => {
      void this.deps.fullscreenManager.toggle();
      this.resetAutoHideTimer();
    });

    this.settingsBtn.addEventListener('click', () => {
      this.closeSpeedMenu();
      this.closeQualityMenu();
      this.clearAutoHideTimer();
      this.settingsDrawer.open(this.latestSettings);
    });
  }

  private subscribeState(): void {
    this.unsubscribers.push(
      this.deps.controller.subscribe((state) => {
        this.latestPlayback = state;
        this.renderPlayback(state);
      }),
      this.deps.fullscreenManager.subscribe((state) => {
        this.renderFullscreen(state);
      }),
      this.deps.lockManager.subscribe((state) => {
        this.latestLock = state;
        this.renderLock(state);
      }),
      this.deps.qualityController.subscribe((state) => {
        this.latestQuality = state;
        this.renderQuality(state);
      }),
      this.deps.captionsController.subscribe((state) => {
        this.renderCaptions(state);
      }),
      this.deps.settingsManager.subscribe((settings) => {
        this.latestSettings = settings;
        this.renderSettings(settings);
      })
    );
  }

  private renderPlayback(state: PlaybackState): void {
    setIcon(this.playBtn, state.paused ? 'play' : 'pause');
    this.playBtn.setAttribute('aria-label', state.paused ? 'Play video' : 'Pause video');

    this.timeSep.hidden = state.isLive;
    this.timeTotal.hidden = state.isLive;
    this.seekInput.disabled = state.isLive || state.duration <= 0;

    if (!this.isScrubbing) {
      this.timeCurrent.textContent = formatTime(state.currentTime);
      this.timeTotal.textContent = formatTime(state.duration);
      const max = state.duration > 0 ? state.duration : 100;
      this.seekInput.max = String(max);
      this.seekInput.value = String(Math.min(max, state.currentTime));
      this.updateSliderProgress(state.currentTime, state.duration);
    }

    const bufPct =
      state.duration > 0 ? Math.min(100, Math.max(0, (state.bufferedEnd / state.duration) * 100)) : 0;
    this.bufferedFill.style.width = `${bufPct.toFixed(1)}%`;

    this.speedBtn.textContent = formatRate(state.playbackRate);
    this.speedBtn.dataset.active = Math.abs(state.playbackRate - 1) > 0.01 ? 'true' : 'false';
    for (const [rate, btn] of this.speedOptions) {
      btn.setAttribute('aria-checked', Math.abs(rate - state.playbackRate) < 0.01 ? 'true' : 'false');
    }

    const isZoomed = Math.abs(state.zoom - 1) >= 0.01;
    this.deps.container.classList.toggle('ytmp-zoomed', isZoomed);
    if (isZoomed) {
      this.deps.container.style.setProperty('--ytmp-zoom', state.zoom.toFixed(2));
    } else {
      this.deps.container.style.removeProperty('--ytmp-zoom');
    }
    for (const [zoomVal, btn] of this.zoomOptions) {
      btn.setAttribute('aria-checked', Math.abs(zoomVal - state.zoom) < 0.06 ? 'true' : 'false');
    }
  }

  private renderQuality(state: QualityState): void {
    this.qualityBtnLabel.textContent = state.activeLabel || 'Auto';
    this.qualityBtn.dataset.active =
      state.selectedLevel !== 'auto' || this.latestSettings.capMaxQuality !== 'none'
        ? 'true'
        : 'false';

    const dimsText =
      state.videoWidth > 0 && state.videoHeight > 0
        ? `${state.videoWidth}×${state.videoHeight}`
        : state.activeLabel;
    const framesText =
      state.totalFrames > 0
        ? ` • ${state.droppedFrames}/${state.totalFrames} dropped`
        : '';
    this.qualityTelemetry.textContent = `${dimsText}${framesText}`;

    this.qualityGrid.replaceChildren();
    for (const opt of state.availableOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ytmp-chip-option';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', opt.level === state.selectedLevel ? 'true' : 'false');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        this.deps.qualityController.setQuality(opt.level);
        void this.deps.settingsManager.update({ preferredQuality: opt.level });
        this.closeQualityMenu();
        this.resetAutoHideTimer();
      });
      this.qualityGrid.appendChild(btn);
    }

    this.qualityNote.textContent = state.apiSupported
      ? 'Changes apply directly to the YouTube stream when supported.'
      : 'Direct quality switching is restricted on this stream; use preferred cap or native menu.';
  }

  private renderCaptions(state: CaptionsState): void {
    this.captionsBtn.setAttribute('aria-pressed', state.enabled ? 'true' : 'false');
    this.captionsBtn.setAttribute(
      'aria-label',
      state.enabled ? 'Turn captions off' : 'Turn captions on'
    );
    this.captionsBtn.dataset.active = state.enabled ? 'true' : 'false';
  }

  private renderFullscreen(state: FullscreenState): void {
    this.root.dataset.fullscreen = state.active ? 'true' : 'false';
    this.root.dataset.orientation = state.orientation;
    setIcon(this.fullscreenBtn, state.active ? 'fullscreenExit' : 'fullscreenEnter');
    this.fullscreenBtn.setAttribute(
      'aria-label',
      state.active ? 'Exit fullscreen' : 'Enter fullscreen'
    );
  }

  private renderLock(state: LockState): void {
    this.root.dataset.locked = state.locked ? 'true' : 'false';
    this.lockBtn.setAttribute('aria-pressed', state.locked ? 'true' : 'false');
    if (state.locked) {
      this.closeSpeedMenu();
      this.closeQualityMenu();
      this.settingsDrawer.close();
      this.clearAutoHideTimer();
      this.highlightUnlockButton();
    }
  }

  private renderSettings(settings: ExtensionSettings): void {
    this.root.dataset.theme = settings.theme;
    this.root.dataset.verticalInline = settings.verticalSwipeInInline ? 'true' : 'false';
    this.gestureBtn.setAttribute('aria-pressed', settings.gesturesEnabled ? 'true' : 'false');
    this.gestureBtn.setAttribute(
      'aria-label',
      settings.gesturesEnabled ? 'Disable touch gestures' : 'Enable touch gestures'
    );

    this.qualityCapSelect.value = settings.capMaxQuality;
    this.renderQuality(this.latestQuality);

    const step = settings.seekIntervalSeconds;
    this.rewindLabel.textContent = `${step}`;
    this.forwardLabel.textContent = `${step}`;
    this.rewindBtn.setAttribute('aria-label', `Rewind ${step} seconds`);
    this.forwardBtn.setAttribute('aria-label', `Forward ${step} seconds`);

    this.syncHideNativeClass();
    if (this.settingsDrawer.isOpen()) {
      this.settingsDrawer.render(settings);
    }
  }

  private syncHideNativeClass(): void {
    this.deps.container.classList.toggle(
      'ytmp-hide-native',
      !this.nativePassthrough && this.latestSettings.hideNativeControls
    );
  }

  private updateSliderProgress(current: number, duration: number): void {
    const pct = duration > 0 ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;
    this.seekInput.style.setProperty('--slider-progress', `${pct.toFixed(2)}%`);
  }

  private closeSpeedMenu(): void {
    this.speedMenu.hidden = true;
    this.speedBtn.setAttribute('aria-expanded', 'false');
  }

  private closeQualityMenu(): void {
    this.qualityMenu.hidden = true;
    this.qualityBtn.setAttribute('aria-expanded', 'false');
  }

  private resetAutoHideTimer(): void {
    this.clearAutoHideTimer();
    if (
      this.destroyed ||
      !this.controlsVisible ||
      this.latestLock.locked ||
      this.isScrubbing ||
      !this.speedMenu.hidden ||
      !this.qualityMenu.hidden ||
      this.settingsDrawer.isOpen()
    ) {
      return;
    }

    this.autoHideTimer = setTimeout(() => {
      this.autoHideTimer = null;
      this.hideControls();
    }, this.latestSettings.autoHideDelayMs);
  }

  private clearAutoHideTimer(): void {
    if (this.autoHideTimer !== null) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
  }

  private createIconButton(
    ariaLabel: string,
    iconName: IconName,
    className = 'ytmp-btn'
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.setAttribute('aria-label', ariaLabel);
    btn.appendChild(createIcon(iconName));
    return btn;
  }
}
