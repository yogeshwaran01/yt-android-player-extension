import { QualityOption, QualityState, Unsubscribe } from '../types/player';
import { QUALITY_LABELS, QUALITY_ORDER, VideoQualityLevel } from '../types/settings';

export type QualityListener = (state: QualityState) => void;

interface YouTubePlayerApi {
  getAvailableQualityLevels?: () => unknown;
  getPlaybackQuality?: () => unknown;
  getPlaybackQualityLabel?: () => unknown;
  setPlaybackQualityRange?: (min: string, max?: string) => void;
  setPlaybackQuality?: (quality: string) => void;
}

const VALID_LEVELS = new Set<string>(['auto', ...QUALITY_ORDER]);

export function inferLabelFromDimensions(width: number, height: number): string {
  const shortSide = Math.min(width, height);
  if (shortSide <= 0) {
    return 'Auto';
  }
  if (shortSide >= 2160) return '2160p';
  if (shortSide >= 1440) return '1440p';
  if (shortSide >= 1080) return '1080p';
  if (shortSide >= 720) return '720p';
  if (shortSide >= 480) return '480p';
  if (shortSide >= 360) return '360p';
  if (shortSide >= 240) return '240p';
  return '144p';
}

export function resolveClosestQuality(
  desired: VideoQualityLevel,
  available: VideoQualityLevel[],
  cap: VideoQualityLevel | 'none'
): VideoQualityLevel {
  const ranked: VideoQualityLevel[] = available.filter((q) => q !== 'auto');
  if (ranked.length === 0) {
    return desired;
  }

  let effectiveTarget = desired;
  if (cap !== 'none') {
    const capIdx = QUALITY_ORDER.indexOf(cap);
    if (desired === 'auto') {
      effectiveTarget = cap;
    } else {
      const desiredIdx = QUALITY_ORDER.indexOf(desired);
      if (desiredIdx !== -1 && desiredIdx < capIdx) {
        effectiveTarget = cap;
      }
    }
  }

  if (effectiveTarget === 'auto') {
    return 'auto';
  }

  if (ranked.includes(effectiveTarget)) {
    return effectiveTarget;
  }

  const targetIdx = QUALITY_ORDER.indexOf(effectiveTarget);
  // Pick highest available quality at or below desired, else lowest available above it.
  for (let i = targetIdx; i < QUALITY_ORDER.length; i += 1) {
    const candidate = QUALITY_ORDER[i];
    if (candidate && ranked.includes(candidate)) {
      return candidate;
    }
  }
  for (let i = targetIdx - 1; i >= 0; i -= 1) {
    const candidate = QUALITY_ORDER[i];
    if (candidate && ranked.includes(candidate)) {
      return candidate;
    }
  }
  return ranked[0] ?? 'auto';
}

export class QualityController {
  private container: HTMLElement;
  private video: HTMLVideoElement;
  private abortController = new AbortController();
  private readonly listeners = new Set<QualityListener>();
  private selectedLevel: VideoQualityLevel = 'auto';
  private preferredQuality: VideoQualityLevel = 'auto';
  private capMaxQuality: VideoQualityLevel | 'none' = 'none';
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(container: HTMLElement, video: HTMLVideoElement) {
    this.container = container;
    this.video = video;
    this.bindEvents();
  }

  rebind(container: HTMLElement, video: HTMLVideoElement): void {
    if (this.destroyed) {
      return;
    }
    this.container = container;
    this.video = video;
    this.abortController.abort();
    this.abortController = new AbortController();
    this.bindEvents();
    this.applyPreferences(this.preferredQuality, this.capMaxQuality);
    this.emit();
  }

  applyPreferences(preferred: VideoQualityLevel, cap: VideoQualityLevel | 'none'): void {
    this.preferredQuality = preferred;
    this.capMaxQuality = cap;
    if (preferred === 'auto' && cap === 'none') {
      this.selectedLevel = 'auto';
      this.emit();
      return;
    }
    this.setQuality(preferred);
  }

  setQuality(level: VideoQualityLevel): boolean {
    if (this.destroyed) {
      return false;
    }
    this.selectedLevel = level;
    const api = this.getPlayerApi();
    if (!api) {
      this.emit();
      return false;
    }

    const available = this.readAvailableLevels(api);
    const resolved = resolveClosestQuality(level, available, this.capMaxQuality);
    this.selectedLevel = resolved;

    let applied = false;
    try {
      if (resolved === 'auto') {
        if (typeof api.setPlaybackQualityRange === 'function') {
          const highest = available.find((q) => q !== 'auto') ?? 'highres';
          const lowest = [...available].reverse().find((q) => q !== 'auto') ?? 'tiny';
          api.setPlaybackQualityRange(lowest, highest);
          applied = true;
        } else if (typeof api.setPlaybackQuality === 'function') {
          api.setPlaybackQuality('auto');
          applied = true;
        }
      } else {
        if (typeof api.setPlaybackQualityRange === 'function') {
          api.setPlaybackQualityRange(resolved, resolved);
          applied = true;
        }
        if (typeof api.setPlaybackQuality === 'function') {
          api.setPlaybackQuality(resolved);
          applied = true;
        }
      }
    } catch {
      applied = false;
    }

    this.emit();
    return applied;
  }

  openNativeQualityMenu(): boolean {
    const selectors = [
      '.player-settings-icon',
      'button[aria-label*="Quality" i]',
      'button[aria-label*="Settings" i]',
      '.ytp-settings-button'
    ];
    for (const sel of selectors) {
      const btn = this.container.querySelector(sel) ?? document.querySelector(sel);
      if (btn instanceof HTMLElement) {
        btn.click();
        return true;
      }
    }
    return false;
  }

  getState(): QualityState {
    const api = this.getPlayerApi();
    const available = api ? this.readAvailableLevels(api) : [];
    const activeLevel = api ? this.readActiveLevel(api) : null;

    const videoWidth = this.video.videoWidth || 0;
    const videoHeight = this.video.videoHeight || 0;

    let activeLabel = '';
    if (api && typeof api.getPlaybackQualityLabel === 'function') {
      try {
        const rawLabel = api.getPlaybackQualityLabel();
        if (typeof rawLabel === 'string' && rawLabel.trim()) {
          activeLabel = rawLabel.trim();
        }
      } catch {
        // Ignore cross-compartment read errors.
      }
    }
    if (!activeLabel && activeLevel && activeLevel !== 'auto') {
      activeLabel = QUALITY_LABELS[activeLevel];
    }
    if (!activeLabel) {
      activeLabel = inferLabelFromDimensions(videoWidth, videoHeight);
    }

    const optionsSource: VideoQualityLevel[] =
      available.length > 0
        ? available
        : ['auto', 'hd1080', 'hd720', 'large', 'medium', 'small'];

    const uniqueOrdered = Array.from(new Set<VideoQualityLevel>(['auto', ...optionsSource]));
    const availableOptions: QualityOption[] = uniqueOrdered.map((lvl) => ({
      level: lvl,
      label: QUALITY_LABELS[lvl]
    }));

    let totalFrames = 0;
    let droppedFrames = 0;
    try {
      const stats = this.video.getVideoPlaybackQuality?.();
      if (stats) {
        totalFrames = stats.totalVideoFrames ?? 0;
        droppedFrames = stats.droppedVideoFrames ?? 0;
      }
    } catch {
      // Ignore if unsupported.
    }

    const apiSupported = Boolean(
      api &&
        (typeof api.setPlaybackQualityRange === 'function' ||
          typeof api.setPlaybackQuality === 'function')
    );

    return {
      selectedLevel: this.selectedLevel,
      activeLevel,
      activeLabel,
      availableOptions,
      videoWidth,
      videoHeight,
      totalFrames,
      droppedFrames,
      apiSupported
    };
  }

  subscribe(listener: QualityListener): Unsubscribe {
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
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.listeners.clear();
  }

  private bindEvents(): void {
    const signal = this.abortController.signal;
    const onMetadata = () => {
      if (this.preferredQuality !== 'auto' || this.capMaxQuality !== 'none') {
        this.applyPreferences(this.preferredQuality, this.capMaxQuality);
      } else {
        this.emit();
      }
    };
    const onResize = () => this.emit();

    this.video.addEventListener('loadedmetadata', onMetadata, { signal, passive: true });
    this.video.addEventListener('loadeddata', onResize, { signal, passive: true });
    this.video.addEventListener('resize', onResize, { signal, passive: true });

    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
    }
    // Lightweight telemetry refresh for dropped frames / resolution changes while playing.
    this.pollTimer = setInterval(() => {
      if (!this.destroyed && !this.video.paused) {
        this.emit();
      }
    }, 2000);
  }

  private getPlayerApi(): YouTubePlayerApi | null {
    const candidates: Array<Element | null> = [
      this.container.id === 'movie_player' ? this.container : null,
      this.container.querySelector('#movie_player'),
      this.container.classList.contains('html5-video-player') ? this.container : null,
      this.container.querySelector('.html5-video-player'),
      document.getElementById('movie_player')
    ];

    for (const el of candidates) {
      if (!el) continue;
      const unwrapped =
        ((el as unknown as { wrappedJSObject?: YouTubePlayerApi }).wrappedJSObject ??
          (el as unknown as YouTubePlayerApi));
      if (
        unwrapped &&
        (typeof unwrapped.getAvailableQualityLevels === 'function' ||
          typeof unwrapped.getPlaybackQuality === 'function' ||
          typeof unwrapped.setPlaybackQualityRange === 'function')
      ) {
        return unwrapped;
      }
    }
    return null;
  }

  private readAvailableLevels(api: YouTubePlayerApi): VideoQualityLevel[] {
    try {
      const raw = api.getAvailableQualityLevels?.();
      if (!Array.isArray(raw)) {
        return [];
      }
      const parsed: VideoQualityLevel[] = [];
      for (const item of raw) {
        if (typeof item === 'string' && VALID_LEVELS.has(item)) {
          parsed.push(item as VideoQualityLevel);
        }
      }
      return parsed;
    } catch {
      return [];
    }
  }

  private readActiveLevel(api: YouTubePlayerApi): VideoQualityLevel | null {
    try {
      const raw = api.getPlaybackQuality?.();
      if (typeof raw === 'string' && VALID_LEVELS.has(raw)) {
        return raw as VideoQualityLevel;
      }
      return null;
    } catch {
      return null;
    }
  }

  private emit(): void {
    if (this.destroyed) {
      return;
    }
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
