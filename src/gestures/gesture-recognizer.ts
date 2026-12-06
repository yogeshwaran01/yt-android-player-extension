export type GestureSide = 'left' | 'right';
export type TapZone = 'left' | 'center' | 'right';
export type GesturePhase = 'start' | 'move' | 'end' | 'cancel';

export type RecognizedGesture =
  | { type: 'tap'; zone: TapZone; clientX: number; clientY: number }
  | { type: 'double-tap'; zone: TapZone; clientX: number; clientY: number }
  | {
      type: 'swipe-horizontal';
      phase: GesturePhase;
      deltaX: number;
      containerWidth: number;
    }
  | {
      type: 'swipe-vertical';
      phase: GesturePhase;
      side: GestureSide;
      deltaY: number;
      containerHeight: number;
    }
  | { type: 'long-press-start' }
  | { type: 'long-press-end' }
  | { type: 'two-finger-tap' }
  | {
      type: 'pinch';
      phase: GesturePhase;
      scale: number;
      initialDistance: number;
      currentDistance: number;
    };

export interface GestureRecognizerOptions {
  target: HTMLElement;
  onGesture: (gesture: RecognizedGesture) => void;
  isControlTarget?: (target: EventTarget | null, event: Event) => boolean;
  isVerticalSwipeAllowed?: () => boolean;
  isDoubleTapEnabled?: () => boolean;
  isMultiTouchEnabled?: () => boolean;
  doubleTapDelayMs?: number;
  longPressDelayMs?: number;
  slopPx?: number;
}

interface TrackedPointer {
  id: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  downTime: number;
}

type ActiveMode =
  | 'idle'
  | 'pending'
  | 'swipe-horizontal'
  | 'swipe-vertical'
  | 'long-press'
  | 'multi-pending'
  | 'pinch';

const DEFAULT_DOUBLE_TAP_DELAY_MS = 230;
const DEFAULT_LONG_PRESS_DELAY_MS = 450;
const DEFAULT_SLOP_PX = 12;
const PINCH_ACTIVATION_DELTA_PX = 14;
const TWO_FINGER_TAP_MAX_MS = 320;

export class GestureRecognizer {
  private readonly target: HTMLElement;
  private readonly options: GestureRecognizerOptions;
  private readonly abortController = new AbortController();
  private readonly pointers = new Map<number, TrackedPointer>();

  private mode: ActiveMode = 'idle';
  private primaryPointerId: number | null = null;
  private swipeSide: GestureSide = 'left';
  private initialPinchDistance = 0;
  private multiTouchStartTime = 0;
  private multiTouchMoved = false;
  private twoFingerTapReady = false;

  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private singleTapTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTapTime = 0;
  private lastTapZone: TapZone = 'center';
  private destroyed = false;

  constructor(options: GestureRecognizerOptions) {
    this.target = options.target;
    this.options = options;
    this.bindEvents();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.clearTimers();
    this.resetGestureState();
    this.abortController.abort();
  }

  private bindEvents(): void {
    const signal = this.abortController.signal;

    this.target.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal });
    this.target.addEventListener('pointermove', (e) => this.onPointerMove(e), { signal });
    this.target.addEventListener('pointerup', (e) => this.onPointerUp(e), { signal });
    this.target.addEventListener('pointercancel', (e) => this.onPointerCancel(e), { signal });

    // Prevent browser pan/zoom from hijacking 2-finger pinch or 2-finger tap on mobile.
    const preventMultiTouchBrowserAction = (e: TouchEvent) => {
      if (e.touches.length >= 2 && (this.options.isMultiTouchEnabled?.() ?? true)) {
        e.preventDefault();
      }
    };
    this.target.addEventListener('touchstart', preventMultiTouchBrowserAction, {
      signal,
      passive: false
    });
    this.target.addEventListener('touchmove', preventMultiTouchBrowserAction, {
      signal,
      passive: false
    });

    window.addEventListener(
      'blur',
      () => {
        this.cancelActiveGesture();
      },
      { signal }
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.cancelActiveGesture();
        }
      },
      { signal }
    );
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.destroyed) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if (this.options.isControlTarget?.(e.target, e)) {
      return;
    }

    const point: TrackedPointer = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      downTime: Date.now()
    };
    this.pointers.set(e.pointerId, point);

    if (this.pointers.size === 1) {
      this.primaryPointerId = e.pointerId;
      this.mode = 'pending';
      this.multiTouchMoved = false;
      this.twoFingerTapReady = false;
      this.startLongPressTimer(e.pointerId);
      return;
    }

    if (this.pointers.size === 2) {
      // Transition from single-pointer pending/long-press to multi-touch.
      this.clearLongPressTimer();
      this.clearSingleTapTimer();
      if (this.mode === 'long-press') {
        this.options.onGesture({ type: 'long-press-end' });
      }
      if (this.mode === 'swipe-horizontal') {
        const rect = this.getRect();
        this.options.onGesture({
          type: 'swipe-horizontal',
          phase: 'cancel',
          deltaX: 0,
          containerWidth: rect.width
        });
      }
      if (this.mode === 'swipe-vertical') {
        const rect = this.getRect();
        this.options.onGesture({
          type: 'swipe-vertical',
          phase: 'cancel',
          side: this.swipeSide,
          deltaY: 0,
          containerHeight: rect.height
        });
      }

      this.mode = 'multi-pending';
      this.initialPinchDistance = this.getTwoPointerDistance();
      this.multiTouchStartTime = Date.now();
      this.multiTouchMoved = false;
      this.twoFingerTapReady = true;
      for (const id of this.pointers.keys()) {
        this.capturePointer(id);
      }
    } else {
      // 3+ touches cancel multi-touch tap/pinch cleanly.
      this.twoFingerTapReady = false;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.destroyed) {
      return;
    }
    const point = this.pointers.get(e.pointerId);
    if (!point) {
      return;
    }

    point.currentX = e.clientX;
    point.currentY = e.clientY;

    if (this.pointers.size >= 2 && (this.mode === 'multi-pending' || this.mode === 'pinch')) {
      this.handleMultiPointerMove();
      return;
    }

    if (e.pointerId !== this.primaryPointerId) {
      return;
    }

    const slop = this.options.slopPx ?? DEFAULT_SLOP_PX;
    const dx = point.currentX - point.startX;
    const dy = point.currentY - point.startY;
    const dist = Math.hypot(dx, dy);

    if (this.mode === 'pending') {
      if (dist < slop) {
        return;
      }
      this.clearLongPressTimer();

      const rect = this.getRect();
      if (Math.abs(dx) >= Math.abs(dy) * 1.15) {
        this.mode = 'swipe-horizontal';
        this.capturePointer(e.pointerId);
        this.options.onGesture({
          type: 'swipe-horizontal',
          phase: 'start',
          deltaX: dx,
          containerWidth: rect.width
        });
      } else if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        if (this.options.isVerticalSwipeAllowed && !this.options.isVerticalSwipeAllowed()) {
          // Let native page scrolling handle vertical drag without interference.
          this.mode = 'idle';
          return;
        }
        this.mode = 'swipe-vertical';
        this.swipeSide = point.startX < rect.left + rect.width / 2 ? 'left' : 'right';
        this.capturePointer(e.pointerId);
        this.options.onGesture({
          type: 'swipe-vertical',
          phase: 'start',
          side: this.swipeSide,
          deltaY: dy,
          containerHeight: rect.height
        });
      }
      return;
    }

    if (this.mode === 'swipe-horizontal') {
      const rect = this.getRect();
      this.options.onGesture({
        type: 'swipe-horizontal',
        phase: 'move',
        deltaX: dx,
        containerWidth: rect.width
      });
      return;
    }

    if (this.mode === 'swipe-vertical') {
      const rect = this.getRect();
      this.options.onGesture({
        type: 'swipe-vertical',
        phase: 'move',
        side: this.swipeSide,
        deltaY: dy,
        containerHeight: rect.height
      });
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.destroyed) {
      return;
    }
    const point = this.pointers.get(e.pointerId);
    if (!point) {
      return;
    }
    point.currentX = e.clientX;
    point.currentY = e.clientY;

    if (this.mode === 'pinch') {
      const dist = this.getTwoPointerDistance();
      const scale =
        this.initialPinchDistance > 0 ? dist / this.initialPinchDistance : 1;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) {
        this.options.onGesture({
          type: 'pinch',
          phase: 'end',
          scale,
          initialDistance: this.initialPinchDistance,
          currentDistance: dist
        });
        this.mode = 'idle';
        this.primaryPointerId = null;
      }
      return;
    }

    if (this.mode === 'multi-pending') {
      this.pointers.delete(e.pointerId);
      const elapsed = Date.now() - this.multiTouchStartTime;
      if (
        this.twoFingerTapReady &&
        !this.multiTouchMoved &&
        elapsed <= TWO_FINGER_TAP_MAX_MS &&
        this.pointers.size === 1
      ) {
        // Wait for second pointer release within window; mark ready.
        return;
      }
      if (
        this.twoFingerTapReady &&
        !this.multiTouchMoved &&
        elapsed <= TWO_FINGER_TAP_MAX_MS &&
        this.pointers.size === 0
      ) {
        this.twoFingerTapReady = false;
        this.mode = 'idle';
        this.primaryPointerId = null;
        this.options.onGesture({ type: 'two-finger-tap' });
        return;
      }
      if (this.pointers.size === 0) {
        this.twoFingerTapReady = false;
        this.mode = 'idle';
        this.primaryPointerId = null;
      }
      return;
    }

    this.pointers.delete(e.pointerId);
    this.clearLongPressTimer();

    if (e.pointerId !== this.primaryPointerId) {
      if (this.pointers.size === 0) {
        this.mode = 'idle';
        this.primaryPointerId = null;
      }
      return;
    }

    const rect = this.getRect();
    const dx = point.currentX - point.startX;
    const dy = point.currentY - point.startY;

    if (this.mode === 'long-press') {
      this.mode = 'idle';
      this.primaryPointerId = null;
      this.options.onGesture({ type: 'long-press-end' });
      return;
    }

    if (this.mode === 'swipe-horizontal') {
      this.mode = 'idle';
      this.primaryPointerId = null;
      this.options.onGesture({
        type: 'swipe-horizontal',
        phase: 'end',
        deltaX: dx,
        containerWidth: rect.width
      });
      return;
    }

    if (this.mode === 'swipe-vertical') {
      this.mode = 'idle';
      this.primaryPointerId = null;
      this.options.onGesture({
        type: 'swipe-vertical',
        phase: 'end',
        side: this.swipeSide,
        deltaY: dy,
        containerHeight: rect.height
      });
      return;
    }

    if (this.mode === 'pending') {
      this.mode = 'idle';
      this.primaryPointerId = null;
      this.handleTapRelease(point.currentX, point.currentY, rect);
      return;
    }

    this.mode = 'idle';
    this.primaryPointerId = null;
  }

  private onPointerCancel(e: PointerEvent): void {
    if (this.destroyed) {
      return;
    }
    const hadPointer = this.pointers.delete(e.pointerId);
    if (!hadPointer) {
      return;
    }
    this.cancelActiveGesture();
  }

  private cancelActiveGesture(): void {
    this.clearLongPressTimer();
    const rect = this.getRect();

    if (this.mode === 'long-press') {
      this.options.onGesture({ type: 'long-press-end' });
    } else if (this.mode === 'swipe-horizontal') {
      this.options.onGesture({
        type: 'swipe-horizontal',
        phase: 'cancel',
        deltaX: 0,
        containerWidth: rect.width
      });
    } else if (this.mode === 'swipe-vertical') {
      this.options.onGesture({
        type: 'swipe-vertical',
        phase: 'cancel',
        side: this.swipeSide,
        deltaY: 0,
        containerHeight: rect.height
      });
    } else if (this.mode === 'pinch') {
      this.options.onGesture({
        type: 'pinch',
        phase: 'cancel',
        scale: 1,
        initialDistance: this.initialPinchDistance,
        currentDistance: this.initialPinchDistance
      });
    }

    this.resetGestureState();
  }

  private handleMultiPointerMove(): void {
    const slop = this.options.slopPx ?? DEFAULT_SLOP_PX;
    for (const p of this.pointers.values()) {
      if (Math.hypot(p.currentX - p.startX, p.currentY - p.startY) > slop) {
        this.multiTouchMoved = true;
      }
    }

    const dist = this.getTwoPointerDistance();
    const deltaDist = Math.abs(dist - this.initialPinchDistance);

    if (this.mode === 'multi-pending' && deltaDist >= PINCH_ACTIVATION_DELTA_PX) {
      this.mode = 'pinch';
      this.twoFingerTapReady = false;
      const scale = this.initialPinchDistance > 0 ? dist / this.initialPinchDistance : 1;
      this.options.onGesture({
        type: 'pinch',
        phase: 'start',
        scale,
        initialDistance: this.initialPinchDistance,
        currentDistance: dist
      });
      return;
    }

    if (this.mode === 'pinch') {
      const scale = this.initialPinchDistance > 0 ? dist / this.initialPinchDistance : 1;
      this.options.onGesture({
        type: 'pinch',
        phase: 'move',
        scale,
        initialDistance: this.initialPinchDistance,
        currentDistance: dist
      });
    }
  }

  private handleTapRelease(clientX: number, clientY: number, rect: DOMRect): void {
    const zone = this.resolveTapZone(clientX, rect);
    const now = Date.now();
    const doubleTapDelay = this.options.doubleTapDelayMs ?? DEFAULT_DOUBLE_TAP_DELAY_MS;
    const doubleTapEnabled = this.options.isDoubleTapEnabled
      ? this.options.isDoubleTapEnabled()
      : true;

    if (!doubleTapEnabled) {
      this.lastTapTime = 0;
      this.options.onGesture({ type: 'tap', zone, clientX, clientY });
      return;
    }

    const withinWindow = now - this.lastTapTime <= doubleTapDelay;
    const sameSideOrSeekZone =
      zone === this.lastTapZone && (zone === 'left' || zone === 'right');

    if (withinWindow && sameSideOrSeekZone) {
      this.clearSingleTapTimer();
      this.lastTapTime = now;
      this.lastTapZone = zone;
      this.options.onGesture({ type: 'double-tap', zone, clientX, clientY });
      return;
    }

    this.lastTapTime = now;
    this.lastTapZone = zone;
    this.clearSingleTapTimer();
    this.singleTapTimer = setTimeout(() => {
      this.singleTapTimer = null;
      if (!this.destroyed) {
        this.options.onGesture({ type: 'tap', zone, clientX, clientY });
      }
    }, doubleTapDelay);
  }

  private resolveTapZone(clientX: number, rect: DOMRect): TapZone {
    if (rect.width <= 0) {
      return 'center';
    }
    const ratio = (clientX - rect.left) / rect.width;
    if (ratio < 0.36) {
      return 'left';
    }
    if (ratio > 0.64) {
      return 'right';
    }
    return 'center';
  }

  private startLongPressTimer(pointerId: number): void {
    this.clearLongPressTimer();
    const delay = this.options.longPressDelayMs ?? DEFAULT_LONG_PRESS_DELAY_MS;
    this.longPressTimer = setTimeout(() => {
      this.longPressTimer = null;
      if (
        !this.destroyed &&
        this.mode === 'pending' &&
        this.primaryPointerId === pointerId &&
        this.pointers.size === 1
      ) {
        this.mode = 'long-press';
        this.capturePointer(pointerId);
        this.options.onGesture({ type: 'long-press-start' });
      }
    }, delay);
  }

  private getTwoPointerDistance(): number {
    const iterator = this.pointers.values();
    const p1 = iterator.next().value;
    const p2 = iterator.next().value;
    if (!p1 || !p2) {
      return 0;
    }
    return Math.hypot(p2.currentX - p1.currentX, p2.currentY - p1.currentY);
  }

  private getRect(): DOMRect {
    const rect = this.target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return rect;
    }
    return new DOMRect(0, 0, window.innerWidth || 360, window.innerHeight || 240);
  }

  private capturePointer(pointerId: number): void {
    try {
      this.target.setPointerCapture?.(pointerId);
    } catch {
      // Synthetic pointer events in tests or unsupported browsers may throw.
    }
  }

  private clearLongPressTimer(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private clearSingleTapTimer(): void {
    if (this.singleTapTimer !== null) {
      clearTimeout(this.singleTapTimer);
      this.singleTapTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearLongPressTimer();
    this.clearSingleTapTimer();
  }

  private resetGestureState(): void {
    this.pointers.clear();
    this.mode = 'idle';
    this.primaryPointerId = null;
    this.twoFingerTapReady = false;
    this.multiTouchMoved = false;
  }
}
