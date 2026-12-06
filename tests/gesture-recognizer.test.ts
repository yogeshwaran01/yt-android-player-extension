import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GestureRecognizer, RecognizedGesture } from '../src/gestures/gesture-recognizer';

function dispatchPointer(
  target: EventTarget,
  type: string,
  opts: {
    pointerId?: number;
    clientX?: number;
    clientY?: number;
    pointerType?: string;
    button?: number;
  } = {}
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: opts.clientX ?? 0,
    clientY: opts.clientY ?? 0,
    button: opts.button ?? 0
  }) as MouseEvent & { pointerId: number; pointerType: string };

  Object.defineProperty(event, 'pointerId', { value: opts.pointerId ?? 1 });
  Object.defineProperty(event, 'pointerType', { value: opts.pointerType ?? 'touch' });
  target.dispatchEvent(event);
}

describe('GestureRecognizer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  function setup(opts: { verticalAllowed?: boolean } = {}) {
    const surface = document.createElement('div');
    surface.getBoundingClientRect = () => new DOMRect(0, 0, 400, 225);
    document.body.appendChild(surface);

    const events: RecognizedGesture[] = [];
    const recognizer = new GestureRecognizer({
      target: surface,
      onGesture: (g) => events.push(g),
      isControlTarget: (t) =>
        t instanceof HTMLElement && t.dataset.ytmpControl === 'true',
      isVerticalSwipeAllowed: () => opts.verticalAllowed ?? true
    });

    return { surface, events, recognizer };
  }

  it('distinguishes single tap from double tap left and right', () => {
    const { surface, events, recognizer } = setup();

    // Single tap in center
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 200, clientY: 100 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 200, clientY: 100 });
    vi.advanceTimersByTime(250);
    expect(events).toEqual([
      { type: 'tap', zone: 'center', clientX: 200, clientY: 100 }
    ]);

    events.length = 0;

    // Double tap on right zone
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 350, clientY: 100 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 350, clientY: 100 });
    vi.advanceTimersByTime(100);
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 352, clientY: 102 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 352, clientY: 102 });
    vi.advanceTimersByTime(300);

    expect(events).toEqual([
      { type: 'double-tap', zone: 'right', clientX: 352, clientY: 102 }
    ]);

    recognizer.destroy();
  });

  it('recognizes horizontal swipe and vertical left/right swipes, skipping vertical when disallowed', () => {
    const { surface, events, recognizer } = setup({ verticalAllowed: true });

    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 100 });
    dispatchPointer(surface, 'pointermove', { pointerId: 1, clientX: 160, clientY: 102 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 200, clientY: 102 });

    expect(events.map((e) => `${e.type}:${'phase' in e ? e.phase : ''}`)).toEqual([
      'swipe-horizontal:start',
      'swipe-horizontal:end'
    ]);

    events.length = 0;
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 320, clientY: 150 });
    dispatchPointer(surface, 'pointermove', { pointerId: 1, clientX: 320, clientY: 80 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 320, clientY: 70 });

    expect(events[0]).toMatchObject({
      type: 'swipe-vertical',
      phase: 'start',
      side: 'right'
    });
    expect(events[1]).toMatchObject({
      type: 'swipe-vertical',
      phase: 'end',
      side: 'right'
    });

    recognizer.destroy();

    // Verify vertical swipe does not fire when inline scroll should proceed.
    const inline = setup({ verticalAllowed: false });
    dispatchPointer(inline.surface, 'pointerdown', { pointerId: 1, clientX: 50, clientY: 150 });
    dispatchPointer(inline.surface, 'pointermove', { pointerId: 1, clientX: 50, clientY: 80 });
    dispatchPointer(inline.surface, 'pointerup', { pointerId: 1, clientX: 50, clientY: 70 });
    expect(inline.events).toEqual([]);
    inline.recognizer.destroy();
  });

  it('handles long press and safely ends it on pointercancel', () => {
    const { surface, events, recognizer } = setup();

    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 200, clientY: 100 });
    vi.advanceTimersByTime(460);
    expect(events).toEqual([{ type: 'long-press-start' }]);

    dispatchPointer(surface, 'pointercancel', { pointerId: 1, clientX: 200, clientY: 100 });
    expect(events).toEqual([{ type: 'long-press-start' }, { type: 'long-press-end' }]);

    recognizer.destroy();
  });

  it('recognizes two-finger tap and pinch gestures', () => {
    const { surface, events, recognizer } = setup();

    // Two-finger tap
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 140, clientY: 100 });
    dispatchPointer(surface, 'pointerdown', { pointerId: 2, clientX: 260, clientY: 100 });
    dispatchPointer(surface, 'pointerup', { pointerId: 1, clientX: 140, clientY: 100 });
    dispatchPointer(surface, 'pointerup', { pointerId: 2, clientX: 260, clientY: 100 });
    expect(events).toEqual([{ type: 'two-finger-tap' }]);

    events.length = 0;

    // Pinch out
    dispatchPointer(surface, 'pointerdown', { pointerId: 1, clientX: 160, clientY: 100 });
    dispatchPointer(surface, 'pointerdown', { pointerId: 2, clientX: 220, clientY: 100 });
    dispatchPointer(surface, 'pointermove', { pointerId: 1, clientX: 100, clientY: 100 });
    dispatchPointer(surface, 'pointermove', { pointerId: 2, clientX: 280, clientY: 100 });
    dispatchPointer(surface, 'pointerup', { pointerId: 2, clientX: 280, clientY: 100 });

    expect(events.some((e) => e.type === 'pinch' && e.phase === 'start')).toBe(true);
    const endPinch = events.find((e) => e.type === 'pinch' && e.phase === 'end');
    expect(endPinch && endPinch.type === 'pinch' ? endPinch.scale : 0).toBeGreaterThan(2);

    recognizer.destroy();
  });

  it('ignores pointer interactions starting on control targets', () => {
    const { surface, events, recognizer } = setup();
    const btn = document.createElement('button');
    btn.dataset.ytmpControl = 'true';
    surface.appendChild(btn);

    dispatchPointer(btn, 'pointerdown', { pointerId: 1, clientX: 20, clientY: 20 });
    dispatchPointer(btn, 'pointerup', { pointerId: 1, clientX: 20, clientY: 20 });
    vi.advanceTimersByTime(300);

    expect(events).toEqual([]);
    recognizer.destroy();
  });
});
