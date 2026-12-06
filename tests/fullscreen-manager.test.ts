import { afterEach, describe, expect, it, vi } from 'vitest';
import { FullscreenManager } from '../src/core/fullscreen-manager';

describe('FullscreenManager', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.className = '';
    document.body.className = '';
    vi.restoreAllMocks();
  });

  it('enters native fullscreen when supported and restores layout on exit', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    let fsEl: Element | null = null;
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    Object.defineProperty(document, 'fullscreenElement', {
      get: () => fsEl,
      configurable: true
    });
    container.requestFullscreen = vi.fn(async () => {
      fsEl = container;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    document.exitFullscreen = vi.fn(async () => {
      fsEl = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    window.scrollTo = vi.fn();

    const manager = new FullscreenManager(container, {
      preferNativeFullscreen: true,
      attemptOrientationLock: true,
      getVideoDimensions: () => ({ width: 1920, height: 1080 })
    });

    const entered = await manager.enter();
    expect(entered.active).toBe(true);
    expect(entered.mode).toBe('native');
    expect(container.classList.contains('ytmp-fullscreen-container')).toBe(true);

    // Simulate Android back button exiting native fullscreen externally.
    fsEl = null;
    document.dispatchEvent(new Event('fullscreenchange'));

    expect(manager.getState().active).toBe(false);
    expect(container.classList.contains('ytmp-fullscreen-container')).toBe(false);
    manager.destroy();
  });

  it('falls back to pseudo-fullscreen when native requestFullscreen fails and exits on popstate', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    container.requestFullscreen = vi.fn().mockRejectedValue(new Error('Not allowed'));
    window.scrollTo = vi.fn();

    const manager = new FullscreenManager(container, {
      preferNativeFullscreen: true,
      attemptOrientationLock: false
    });

    const state = await manager.enter();
    expect(state.active).toBe(true);
    expect(state.mode).toBe('pseudo');
    expect(container.classList.contains('ytmp-pseudo-fullscreen-container')).toBe(true);
    expect(document.documentElement.classList.contains('ytmp-pseudo-fullscreen')).toBe(true);

    // Simulate browser Back navigation.
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(manager.getState().active).toBe(false);
    expect(container.classList.contains('ytmp-pseudo-fullscreen-container')).toBe(false);
    expect(document.documentElement.classList.contains('ytmp-pseudo-fullscreen')).toBe(false);

    manager.destroy();
  });
});
