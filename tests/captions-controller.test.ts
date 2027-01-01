import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaptionsController } from '../src/core/captions-controller';

describe('CaptionsController', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('toggles native YouTube caption button when available', () => {
    const container = document.createElement('div');
    const nativeBtn = document.createElement('button');
    nativeBtn.className = 'ytp-subtitles-button';
    nativeBtn.setAttribute('aria-pressed', 'false');
    nativeBtn.addEventListener('click', () => {
      const next = nativeBtn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true';
      nativeBtn.setAttribute('aria-pressed', next);
    });
    const video = document.createElement('video');
    container.append(video, nativeBtn);
    document.body.appendChild(container);

    const controller = new CaptionsController(container, video);
    expect(controller.getState()).toEqual({ enabled: false, available: true });

    const res1 = controller.toggle();
    expect(res1.changed).toBe(true);
    expect(res1.state).toEqual({ enabled: true, available: true });

    const res2 = controller.toggle();
    expect(res2.changed).toBe(true);
    expect(res2.state).toEqual({ enabled: false, available: true });

    controller.destroy();
  });

  it('falls back to HTMLVideoElement textTracks when native button is absent', () => {
    const container = document.createElement('div');
    const video = document.createElement('video');
    const track = { kind: 'subtitles', mode: 'disabled' } as TextTrack;
    Object.defineProperty(video, 'textTracks', {
      value: [track],
      configurable: true
    });
    container.appendChild(video);

    const controller = new CaptionsController(container, video);
    expect(controller.getState()).toEqual({ enabled: false, available: true });

    const res = controller.toggle();
    expect(res.changed).toBe(true);
    expect(track.mode).toBe('showing');
    expect(controller.getState()).toEqual({ enabled: true, available: true });

    controller.destroy();
  });
});
