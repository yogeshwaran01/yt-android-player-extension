import { afterEach, describe, expect, it, vi } from 'vitest';
import { YouTubeMobilePlusRuntime } from '../src/content/runtime';
import { SettingsManager, StorageAdapter } from '../src/storage/settings-manager';

function makeMemoryStorage(): StorageAdapter {
  let store: Record<string, unknown> = {};
  return {
    get: async (key) => ({ [key]: store[key] }),
    set: async (items) => {
      store = { ...store, ...items };
    }
  };
}

describe('YouTubeMobilePlusRuntime SPA lifecycle', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('mounts once, avoids duplicate overlays on SPA video replacement, and cleans up on destroy', async () => {
    const container = document.createElement('div');
    container.id = 'player-container-id';
    const video1 = document.createElement('video');
    video1.className = 'html5-main-video';
    container.appendChild(video1);
    document.body.appendChild(container);

    const settingsManager = new SettingsManager(makeMemoryStorage());
    const runtime = new YouTubeMobilePlusRuntime(settingsManager);
    await runtime.start();

    expect(runtime.hasActiveSession()).toBe(true);
    expect(container.classList.contains('ytmp-active')).toBe(true);
    expect(container.querySelectorAll('.ytmp-overlay-host').length).toBe(1);

    // Simulate SPA navigation replacing the <video> element inside #player-container-id.
    const video2 = document.createElement('video');
    video2.className = 'html5-main-video';
    container.replaceChild(video2, video1);

    window.dispatchEvent(new CustomEvent('yt-navigate-finish'));
    await Promise.resolve();

    expect(runtime.hasActiveSession()).toBe(true);
    expect(container.querySelectorAll('.ytmp-overlay-host').length).toBe(1);

    // Disabling extension tears down overlay and restores native YouTube classes.
    await settingsManager.update({ enabled: false });
    expect(runtime.hasActiveSession()).toBe(false);
    expect(container.classList.contains('ytmp-active')).toBe(false);
    expect(container.querySelectorAll('.ytmp-overlay-host').length).toBe(0);

    // Re-enabling re-attaches cleanly.
    await settingsManager.update({ enabled: true });
    expect(runtime.hasActiveSession()).toBe(true);
    expect(container.querySelectorAll('.ytmp-overlay-host').length).toBe(1);

    runtime.destroy();
    expect(container.querySelectorAll('.ytmp-overlay-host').length).toBe(0);
    expect(container.classList.contains('ytmp-active')).toBe(false);
  });
});
