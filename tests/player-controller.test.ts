import { describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/core/player-controller';

function createMockVideo(duration = 120): HTMLVideoElement {
  const video = document.createElement('video');
  Object.defineProperty(video, 'duration', { value: duration, configurable: true });
  Object.defineProperty(video, 'readyState', { value: 4, configurable: true });
  video.play = vi.fn().mockResolvedValue(undefined);
  video.pause = vi.fn();
  return video;
}

describe('PlayerController', () => {
  it('controls playback, seeking, speed, volume, brightness, and zoom', async () => {
    const video = createMockVideo(100);
    const controller = new PlayerController(video);

    await controller.play();
    expect(video.play).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(video.pause).toHaveBeenCalledTimes(1);

    expect(controller.seekBy(25)).toBe(25);
    expect(video.currentTime).toBe(25);
    expect(controller.seekTo(500)).toBe(100);
    expect(controller.seekBy(-200)).toBe(0);

    expect(controller.setPlaybackRate(1.75)).toBe(1.75);
    expect(video.playbackRate).toBe(1.75);

    expect(controller.setVolume(0.45)).toBe(0.45);
    expect(video.volume).toBe(0.45);

    expect(controller.setBrightness(0.6)).toBe(0.6);
    expect(video.style.filter).toBe('brightness(0.60)');
    controller.setBrightness(1.0);
    expect(video.style.filter).toBe('');

    expect(controller.setZoom(1.5)).toBe(1.5);
    expect(video.style.transform).toBe('scale(1.50)');
    controller.resetZoom();
    expect(video.style.transform).toBe('');

    controller.destroy();
  });

  it('rebinds to replacement video element without dropping subscribers', () => {
    const v1 = createMockVideo(60);
    const v2 = createMockVideo(180);
    const controller = new PlayerController(v1);

    controller.setBrightness(0.7);
    controller.setZoom(1.4);

    const durations: number[] = [];
    controller.subscribe((s) => durations.push(s.duration));

    controller.rebindVideo(v2);

    // Old video visual styles cleared, new video inherits brightness and resets zoom.
    expect(v1.style.filter).toBe('');
    expect(v1.style.transform).toBe('');
    expect(v2.style.filter).toBe('brightness(0.70)');
    expect(controller.getState().zoom).toBe(1);
    expect(durations.at(-1)).toBe(180);

    controller.destroy();
    expect(v2.style.filter).toBe('');
  });
});
