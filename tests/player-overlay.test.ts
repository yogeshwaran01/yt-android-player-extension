import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CaptionsController } from '../src/core/captions-controller';
import { FullscreenManager } from '../src/core/fullscreen-manager';
import { PlayerController } from '../src/core/player-controller';
import { PlayerLockManager } from '../src/core/player-lock-manager';
import { QualityController } from '../src/core/quality-controller';
import { SettingsManager, StorageAdapter } from '../src/storage/settings-manager';
import { PlayerOverlay } from '../src/ui/player-overlay';

function makeMemoryStorage(): StorageAdapter {
  let store: Record<string, unknown> = {};
  return {
    get: async (key) => ({ [key]: store[key] }),
    set: async (items) => {
      store = { ...store, ...items };
    }
  };
}

describe('PlayerOverlay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    document.documentElement.className = '';
    document.body.className = '';
  });

  it('renders Yogesh YT brand, Liquid Glass theme, no live timestamp badge, quality controls, and lock/unlock', async () => {
    const container = document.createElement('div');
    const nativeCaptionsBtn = document.createElement('button');
    nativeCaptionsBtn.className = 'ytp-subtitles-button';
    nativeCaptionsBtn.setAttribute('aria-pressed', 'false');
    nativeCaptionsBtn.addEventListener('click', () => {
      const next = nativeCaptionsBtn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true';
      nativeCaptionsBtn.setAttribute('aria-pressed', next);
    });
    const video = document.createElement('video');
    Object.defineProperty(video, 'duration', { value: 240, configurable: true });
    Object.defineProperty(video, 'videoWidth', { value: 1920, configurable: true });
    Object.defineProperty(video, 'videoHeight', { value: 1080, configurable: true });
    video.currentTime = 40;
    video.play = vi.fn().mockResolvedValue(undefined);
    video.pause = vi.fn();
    container.append(video, nativeCaptionsBtn);
    document.body.appendChild(container);

    const settingsManager = new SettingsManager(makeMemoryStorage());
    await settingsManager.init();
    const controller = new PlayerController(video);
    const lockManager = new PlayerLockManager();
    const qualityController = new QualityController(container, video);
    const captionsController = new CaptionsController(container, video);
    const fullscreenManager = new FullscreenManager(container, {
      preferNativeFullscreen: false,
      attemptOrientationLock: false
    });

    const overlay = new PlayerOverlay({
      container,
      controller,
      fullscreenManager,
      lockManager,
      qualityController,
      captionsController,
      settingsManager
    });

    const shadow = overlay.shadow;
    const root = shadow.querySelector('.ytmp-root') as HTMLDivElement;

    // Top bar brand & Liquid Glass theme
    expect(root.dataset.theme).toBe('liquid-glass');
    const brandPill = shadow.querySelector('.ytmp-brand-pill') as HTMLElement;
    expect(brandPill.textContent).toBe('Yogesh YT');

    // No live badge near timestamp
    expect(shadow.querySelector('.ytmp-live-badge')).toBeNull();
    expect(shadow.querySelector('.ytmp-time-display')?.textContent).toBe('0:40/4:00');

    // Separate containers for timestamp, quality controls, and seekbar
    const timestampContainer = shadow.querySelector('[data-ytmp-overlay="timestamp"]');
    const qualityContainer = shadow.querySelector('[data-ytmp-overlay="quality"]');
    const seekbarContainer = shadow.querySelector('[data-ytmp-overlay="seekbar"]');
    expect(timestampContainer).not.toBeNull();
    expect(qualityContainer).not.toBeNull();
    expect(seekbarContainer).not.toBeNull();
    expect(timestampContainer).not.toBe(qualityContainer);
    expect(timestampContainer).not.toBe(seekbarContainer);
    expect(qualityContainer).not.toBe(seekbarContainer);
    expect(seekbarContainer?.contains(timestampContainer)).toBe(false);
    expect(seekbarContainer?.contains(qualityContainer)).toBe(false);

    // Advanced quality menu & zoom controls
    const qualityBtn = shadow.querySelector('button[aria-label="Video quality"]') as HTMLButtonElement;
    expect(qualityBtn.textContent).toContain('1080p');
    qualityBtn.click();
    const qualityMenu = shadow.querySelector('.ytmp-quality-menu') as HTMLDivElement;
    expect(qualityMenu.hidden).toBe(false);
    expect(shadow.querySelector('.ytmp-telemetry-pill')?.textContent).toContain('1920×1080');

    const zoom15 = Array.from(shadow.querySelectorAll('.ytmp-zoom-chip')).find(
      (el) => el.textContent === '1.5x'
    ) as HTMLButtonElement;
    zoom15.click();
    expect(container.classList.contains('ytmp-zoomed')).toBe(true);
    expect(container.style.getPropertyValue('--ytmp-zoom')).toBe('1.50');
    expect(video.style.transform).toBe('scale(1.50)');

    const zoomFit = Array.from(shadow.querySelectorAll('.ytmp-zoom-chip')).find(
      (el) => el.textContent === 'Fit'
    ) as HTMLButtonElement;
    zoomFit.click();
    expect(container.classList.contains('ytmp-zoomed')).toBe(false);
    expect(video.style.transform).toBe('');

    // Auto-hide triggers after default 3500ms once menus are closed
    qualityBtn.click();
    expect(qualityMenu.hidden).toBe(true);
    expect(root.dataset.controlsVisible).toBe('true');
    vi.advanceTimersByTime(3600);
    expect(root.dataset.controlsVisible).toBe('false');

    // Toggle controls back on
    overlay.toggleControlsVisibility();
    expect(root.dataset.controlsVisible).toBe('true');

    // Speed button opens menu and reflects selected speed
    const speedBtn = shadow.querySelector('button[aria-label="Playback speed"]') as HTMLButtonElement;
    speedBtn.click();
    const option15 = Array.from(shadow.querySelectorAll('.ytmp-chip-option')).find(
      (el) => el.textContent === '1.5x'
    ) as HTMLButtonElement;
    option15.click();
    expect(video.playbackRate).toBe(1.5);
    expect(speedBtn.textContent).toBe('1.5x');
    expect(speedBtn.dataset.active).toBe('true');

    // Lock hides controls and exposes unlock button
    const lockBtn = shadow.querySelector('button[aria-label="Lock player controls"]') as HTMLButtonElement;
    lockBtn.click();
    expect(lockManager.isLocked()).toBe(true);
    expect(root.dataset.locked).toBe('true');

    const unlockBtn = shadow.querySelector('button[aria-label="Unlock player"]') as HTMLButtonElement;
    unlockBtn.click();
    expect(lockManager.isLocked()).toBe(false);
    expect(root.dataset.locked).toBe('false');
    expect(root.dataset.controlsVisible).toBe('true');

    // Captions toggle button works and updates aria-pressed
    const captionsBtn = shadow.querySelector('button[aria-label="Turn captions on"]') as HTMLButtonElement;
    captionsBtn.click();
    expect(nativeCaptionsBtn.getAttribute('aria-pressed')).toBe('true');
    expect(captionsBtn.getAttribute('aria-pressed')).toBe('true');
    expect(captionsBtn.getAttribute('aria-label')).toBe('Turn captions off');

    // Quick toggle to YouTube native player and back to Yogesh YT
    const switchNativeBtn = shadow.querySelector(
      'button[aria-label="Switch to YouTube native player"]'
    ) as HTMLButtonElement;
    switchNativeBtn.click();
    expect(overlay.isNativePassthrough()).toBe(true);
    expect(root.dataset.nativePassthrough).toBe('true');
    expect(container.classList.contains('ytmp-hide-native')).toBe(false);

    const restoreBtn = shadow.querySelector(
      'button[aria-label="Switch back to Yogesh YT player"]'
    ) as HTMLButtonElement;
    restoreBtn.click();
    expect(overlay.isNativePassthrough()).toBe(false);
    expect(root.dataset.nativePassthrough).toBe('false');
    expect(container.classList.contains('ytmp-hide-native')).toBe(true);

    overlay.destroy();
    captionsController.destroy();
    qualityController.destroy();
    fullscreenManager.destroy();
    lockManager.destroy();
    controller.destroy();
    settingsManager.destroy();
  });
});
