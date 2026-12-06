import { PlaybackState, Unsubscribe } from '../types/player';

export type PlaybackListener = (state: PlaybackState) => void;

const MIN_BRIGHTNESS = 0.2;
const MAX_BRIGHTNESS = 1.6;
const MIN_ZOOM = 1.0;
const MAX_ZOOM = 2.5;
const MIN_RATE = 0.25;
const MAX_RATE = 4.0;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export class PlayerController {
  private video: HTMLVideoElement;
  private abortController = new AbortController();
  private readonly listeners = new Set<PlaybackListener>();
  private brightness = 1.0;
  private zoom = 1.0;
  private destroyed = false;

  constructor(video: HTMLVideoElement) {
    this.video = video;
    this.bindVideoEvents();
  }

  getVideoElement(): HTMLVideoElement {
    return this.video;
  }

  /**
   * Rebinds to a replacement HTMLVideoElement without dropping UI/controller subscribers.
   */
  rebindVideo(nextVideo: HTMLVideoElement): void {
    if (this.destroyed || this.video === nextVideo) {
      return;
    }

    this.clearVisualAdjustments(this.video);
    this.abortController.abort();
    this.abortController = new AbortController();
    this.video = nextVideo;
    this.zoom = 1.0;
    this.applyBrightness(this.video, this.brightness);
    this.bindVideoEvents();
    this.emit();
  }

  getState(): PlaybackState {
    const v = this.video;
    const duration = Number.isFinite(v.duration) ? v.duration : 0;
    const isLive = v.duration === Infinity;
    let bufferedEnd = 0;

    try {
      if (v.buffered && v.buffered.length > 0) {
        for (let i = 0; i < v.buffered.length; i += 1) {
          const start = v.buffered.start(i);
          const end = v.buffered.end(i);
          if (v.currentTime >= start - 0.5 && end > bufferedEnd) {
            bufferedEnd = end;
          }
        }
        if (bufferedEnd === 0) {
          bufferedEnd = v.buffered.end(v.buffered.length - 1);
        }
      }
    } catch {
      bufferedEnd = 0;
    }

    return {
      paused: v.paused,
      ended: v.ended,
      buffering: !v.paused && !v.ended && v.readyState < 3,
      currentTime: Number.isFinite(v.currentTime) ? v.currentTime : 0,
      duration,
      bufferedEnd,
      playbackRate: Number.isFinite(v.playbackRate) ? v.playbackRate : 1,
      volume: Number.isFinite(v.volume) ? v.volume : 1,
      muted: v.muted,
      brightness: this.brightness,
      zoom: this.zoom,
      isLive,
      readyState: v.readyState,
      videoWidth: v.videoWidth || 0,
      videoHeight: v.videoHeight || 0
    };
  }

  async play(): Promise<boolean> {
    if (this.destroyed) {
      return false;
    }
    try {
      await this.video.play();
      this.emit();
      return true;
    } catch {
      this.emit();
      return false;
    }
  }

  pause(): void {
    if (this.destroyed) {
      return;
    }
    this.video.pause();
    this.emit();
  }

  async togglePlay(): Promise<boolean> {
    if (this.video.paused || this.video.ended) {
      return this.play();
    }
    this.pause();
    return false;
  }

  seekTo(seconds: number): number {
    if (this.destroyed) {
      return 0;
    }
    const maxDuration =
      Number.isFinite(this.video.duration) && this.video.duration > 0
        ? this.video.duration
        : Number.MAX_SAFE_INTEGER;
    const target = clampNumber(seconds, 0, maxDuration);
    this.video.currentTime = target;
    this.emit();
    return target;
  }

  seekBy(deltaSeconds: number): number {
    return this.seekTo((this.video.currentTime || 0) + deltaSeconds);
  }

  setPlaybackRate(rate: number): number {
    if (this.destroyed) {
      return 1;
    }
    const clamped = Math.round(clampNumber(rate, MIN_RATE, MAX_RATE) * 100) / 100;
    this.video.playbackRate = clamped;
    this.emit();
    return clamped;
  }

  setVolume(volume: number): number {
    if (this.destroyed) {
      return 1;
    }
    const clamped = Math.round(clampNumber(volume, 0, 1) * 100) / 100;
    try {
      this.video.volume = clamped;
      if (clamped > 0 && this.video.muted) {
        this.video.muted = false;
      }
    } catch {
      // Ignore on browsers where video.volume is read-only.
    }
    this.emit();
    return this.video.volume;
  }

  adjustVolume(delta: number): number {
    const base = this.video.muted ? 0 : this.video.volume;
    return this.setVolume(base + delta);
  }

  toggleMute(): boolean {
    if (this.destroyed) {
      return false;
    }
    this.video.muted = !this.video.muted;
    this.emit();
    return this.video.muted;
  }

  setBrightness(brightness: number): number {
    if (this.destroyed) {
      return 1;
    }
    this.brightness = Math.round(clampNumber(brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS) * 100) / 100;
    this.applyBrightness(this.video, this.brightness);
    this.emit();
    return this.brightness;
  }

  adjustBrightness(delta: number): number {
    return this.setBrightness(this.brightness + delta);
  }

  setZoom(zoom: number): number {
    if (this.destroyed) {
      return 1;
    }
    this.zoom = Math.round(clampNumber(zoom, MIN_ZOOM, MAX_ZOOM) * 100) / 100;
    this.applyZoom(this.video, this.zoom);
    this.emit();
    return this.zoom;
  }

  resetZoom(): number {
    return this.setZoom(1.0);
  }

  subscribe(listener: PlaybackListener): Unsubscribe {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.abortController.abort();
    this.clearVisualAdjustments(this.video);
    this.listeners.clear();
  }

  private bindVideoEvents(): void {
    const signal = this.abortController.signal;
    const events: (keyof HTMLMediaElementEventMap)[] = [
      'play',
      'pause',
      'playing',
      'waiting',
      'stalled',
      'timeupdate',
      'durationchange',
      'ratechange',
      'volumechange',
      'progress',
      'ended',
      'loadedmetadata',
      'canplay',
      'seeking',
      'seeked',
      'emptied',
      'resize'
    ];

    const onEvent = () => {
      this.emit();
    };

    for (const eventName of events) {
      this.video.addEventListener(eventName, onEvent, { signal, passive: true });
    }
  }

  private applyBrightness(video: HTMLVideoElement, brightness: number): void {
    if (Math.abs(brightness - 1.0) < 0.01) {
      video.style.removeProperty('filter');
      return;
    }
    video.style.filter = `brightness(${brightness.toFixed(2)})`;
  }

  private applyZoom(video: HTMLVideoElement, zoom: number): void {
    if (Math.abs(zoom - 1.0) < 0.01) {
      video.style.removeProperty('transform');
      video.style.removeProperty('transform-origin');
      return;
    }
    video.style.setProperty('transform-origin', 'center center', 'important');
    video.style.setProperty('transform', `scale(${zoom.toFixed(2)})`, 'important');
  }

  private clearVisualAdjustments(video: HTMLVideoElement): void {
    video.style.removeProperty('filter');
    video.style.removeProperty('transform');
    video.style.removeProperty('transform-origin');
  }

  private emit(): void {
    if (this.destroyed) {
      return;
    }
    const state = this.getState();
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}
