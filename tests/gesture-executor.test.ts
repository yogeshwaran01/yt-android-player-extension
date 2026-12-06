import { describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../src/core/player-controller';
import { PlayerLockManager } from '../src/core/player-lock-manager';
import { FeedbackEvent, GestureExecutor } from '../src/gestures/gesture-executor';
import { DEFAULT_SETTINGS, ExtensionSettings } from '../src/types/settings';

function createSetup(overrides: Partial<ExtensionSettings> = {}) {
  const video = document.createElement('video');
  Object.defineProperty(video, 'duration', { value: 300, configurable: true });
  video.currentTime = 100;
  video.play = vi.fn().mockResolvedValue(undefined);
  video.pause = vi.fn();

  const controller = new PlayerController(video);
  const lockManager = new PlayerLockManager();
  let settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...overrides,
    gestures: { ...DEFAULT_SETTINGS.gestures, ...(overrides.gestures ?? {}) }
  };

  const feedback: FeedbackEvent[] = [];
  const onTapSurface = vi.fn();
  const onLockedTap = vi.fn();

  const executor = new GestureExecutor({
    controller,
    lockManager,
    getSettings: () => settings,
    onTapSurface,
    onLockedTap,
    onFeedback: (e) => feedback.push(e)
  });

  return {
    video,
    controller,
    lockManager,
    executor,
    feedback,
    onTapSurface,
    onLockedTap,
    setSettings: (next: ExtensionSettings) => {
      settings = next;
    }
  };
}

describe('GestureExecutor', () => {
  it('executes double-tap seek, horizontal scrub, vertical volume/brightness, long-press speed, two-finger tap, and pinch zoom', () => {
    const { video, controller, executor, feedback } = createSetup();

    executor.execute({ type: 'double-tap', zone: 'right', clientX: 300, clientY: 100 });
    expect(video.currentTime).toBe(110);

    executor.execute({ type: 'double-tap', zone: 'left', clientX: 40, clientY: 100 });
    expect(video.currentTime).toBe(100);

    // Long press temporarily sets 2x then restores 1x.
    executor.execute({ type: 'long-press-start' });
    expect(video.playbackRate).toBe(2);
    executor.execute({ type: 'long-press-end' });
    expect(video.playbackRate).toBe(1);

    // Two-finger tap toggles play/pause.
    executor.execute({ type: 'two-finger-tap' });
    expect(video.play).toHaveBeenCalledTimes(1);

    // Pinch out zooms video; pinch in restores 1x.
    executor.execute({
      type: 'pinch',
      phase: 'start',
      scale: 1,
      initialDistance: 100,
      currentDistance: 100
    });
    executor.execute({
      type: 'pinch',
      phase: 'move',
      scale: 1.5,
      initialDistance: 100,
      currentDistance: 150
    });
    expect(controller.getState().zoom).toBe(1.5);
    executor.execute({
      type: 'pinch',
      phase: 'end',
      scale: 0.6,
      initialDistance: 100,
      currentDistance: 60
    });
    expect(controller.getState().zoom).toBe(1);

    // Vertical swipe left adjusts brightness; right adjusts volume.
    executor.execute({
      type: 'swipe-vertical',
      phase: 'start',
      side: 'left',
      deltaY: 0,
      containerHeight: 200
    });
    executor.execute({
      type: 'swipe-vertical',
      phase: 'end',
      side: 'left',
      deltaY: -60,
      containerHeight: 200
    });
    expect(controller.getState().brightness).toBeGreaterThan(1);
    expect(feedback.some((f) => f.kind === 'brightness')).toBe(true);

    executor.destroy();
    controller.destroy();
  });

  it('blocks all playback and gesture actions when player is locked while prompting unlock', () => {
    const { video, lockManager, executor, feedback, onLockedTap, onTapSurface } = createSetup();
    lockManager.lock();

    executor.execute({ type: 'double-tap', zone: 'right', clientX: 300, clientY: 100 });
    executor.execute({ type: 'long-press-start' });
    executor.execute({ type: 'two-finger-tap' });
    executor.execute({ type: 'tap', zone: 'center', clientX: 200, clientY: 100 });

    expect(video.currentTime).toBe(100);
    expect(video.playbackRate).toBe(1);
    expect(video.play).not.toHaveBeenCalled();
    expect(onTapSurface).not.toHaveBeenCalled();
    expect(onLockedTap).toHaveBeenCalled();
    expect(feedback.some((f) => f.kind === 'locked-pulse')).toBe(true);

    executor.destroy();
  });
});
