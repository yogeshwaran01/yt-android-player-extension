import { CaptionsState, Unsubscribe } from '../types/player';

export type CaptionsListener = (state: CaptionsState) => void;

interface YouTubeCaptionsApi {
  toggleSubtitles?: () => void;
  loadModule?: (moduleName: string) => void;
  getOption?: (moduleName: string, option: string) => unknown;
  setOption?: (moduleName: string, option: string, value: unknown) => void;
  getOptions?: (moduleName?: string) => unknown;
}

const CAPTION_BUTTON_SELECTORS = [
  '.ytp-subtitles-button',
  'ytm-closed-caption-button button',
  'button[aria-label*="Captions" i]',
  'button[aria-label*="Subtitles" i]'
];

export class CaptionsController {
  private container: HTMLElement;
  private video: HTMLVideoElement;
  private abortController = new AbortController();
  private readonly listeners = new Set<CaptionsListener>();
  private observer: MutationObserver | null = null;
  private lastKnownEnabled = false;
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
    this.lastKnownEnabled = false;
    this.abortController.abort();
    this.abortController = new AbortController();
    this.observer?.disconnect();
    this.observer = null;
    this.bindEvents();
    this.emit();
  }

  getState(): CaptionsState {
    const btn = this.findNativeCaptionButton();
    if (btn) {
      const disabled =
        (btn instanceof HTMLButtonElement && btn.disabled) ||
        btn.getAttribute('aria-disabled') === 'true';
      const pressed = btn.getAttribute('aria-pressed');
      const enabled =
        pressed === 'true' ||
        (pressed === null && this.lastKnownEnabled);
      return {
        enabled,
        available: !disabled
      };
    }

    const tracks = this.getCaptionTextTracks();
    if (tracks.length > 0) {
      return {
        enabled: tracks.some((t) => t.mode === 'showing'),
        available: true
      };
    }

    const api = this.getPlayerApi();
    if (api) {
      const apiEnabled = this.readApiCaptionsEnabled(api);
      return {
        enabled: apiEnabled ?? this.lastKnownEnabled,
        available: this.readApiCaptionsAvailable(api)
      };
    }

    return {
      enabled: false,
      available: false
    };
  }

  toggle(): { changed: boolean; state: CaptionsState } {
    if (this.destroyed) {
      return { changed: false, state: this.getState() };
    }

    const btn = this.findNativeCaptionButton();
    if (btn) {
      const disabled =
        (btn instanceof HTMLButtonElement && btn.disabled) ||
        btn.getAttribute('aria-disabled') === 'true';
      if (!disabled) {
        const before = btn.getAttribute('aria-pressed') === 'true';
        btn.click();
        const after = btn.getAttribute('aria-pressed');
        this.lastKnownEnabled = after !== null ? after === 'true' : !before;
        const state = this.getState();
        this.emit();
        return { changed: true, state };
      }
    }

    const api = this.getPlayerApi();
    if (api && typeof api.toggleSubtitles === 'function') {
      try {
        api.loadModule?.('captions');
        api.toggleSubtitles();
        const apiState = this.readApiCaptionsEnabled(api);
        this.lastKnownEnabled = apiState ?? !this.lastKnownEnabled;
        const state = this.getState();
        this.emit();
        return { changed: true, state };
      } catch {
        // Fall through to textTracks fallback.
      }
    }

    const tracks = this.getCaptionTextTracks();
    if (tracks.length > 0) {
      const anyShowing = tracks.some((t) => t.mode === 'showing');
      const nextMode: TextTrackMode = anyShowing ? 'disabled' : 'showing';
      for (const track of tracks) {
        if (!anyShowing) {
          track.mode = 'showing';
          break;
        }
        track.mode = nextMode;
      }
      this.lastKnownEnabled = !anyShowing;
      const state = this.getState();
      this.emit();
      return { changed: true, state };
    }

    const state = this.getState();
    this.emit();
    return { changed: false, state };
  }

  subscribe(listener: CaptionsListener): Unsubscribe {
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
    this.observer?.disconnect();
    this.observer = null;
    this.listeners.clear();
  }

  private bindEvents(): void {
    const signal = this.abortController.signal;
    const onRefresh = () => this.emit();

    this.video.addEventListener('loadedmetadata', onRefresh, { signal, passive: true });
    try {
      this.video.textTracks?.addEventListener?.('change', onRefresh, { signal });
      this.video.textTracks?.addEventListener?.('addtrack', onRefresh, { signal });
      this.video.textTracks?.addEventListener?.('removetrack', onRefresh, { signal });
    } catch {
      // Ignore if TextTrackList doesn't implement EventTarget in test environments.
    }

    this.observer = new MutationObserver(() => {
      if (!this.destroyed) {
        this.emit();
      }
    });
    this.observer.observe(this.container, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-pressed', 'aria-disabled', 'disabled']
    });
  }

  private findNativeCaptionButton(): HTMLElement | null {
    for (const sel of CAPTION_BUTTON_SELECTORS) {
      const candidate = this.container.querySelector(sel) ?? document.querySelector(sel);
      if (candidate instanceof HTMLElement) {
        return candidate;
      }
    }
    return null;
  }

  private getCaptionTextTracks(): TextTrack[] {
    const list = this.video.textTracks;
    if (!list || typeof list.length !== 'number') {
      return [];
    }
    const result: TextTrack[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const track = list[i];
      if (track && (track.kind === 'captions' || track.kind === 'subtitles')) {
        result.push(track);
      }
    }
    return result;
  }

  private getPlayerApi(): YouTubeCaptionsApi | null {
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
        (el as unknown as { wrappedJSObject?: YouTubeCaptionsApi }).wrappedJSObject ??
        (el as unknown as YouTubeCaptionsApi);
      if (
        unwrapped &&
        (typeof unwrapped.toggleSubtitles === 'function' ||
          typeof unwrapped.getOption === 'function')
      ) {
        return unwrapped;
      }
    }
    return null;
  }

  private readApiCaptionsEnabled(api: YouTubeCaptionsApi): boolean | null {
    try {
      const track = api.getOption?.('captions', 'track');
      if (track && typeof track === 'object') {
        const obj = track as Record<string, unknown>;
        return Boolean(obj.languageCode || obj.vssId);
      }
      return null;
    } catch {
      return null;
    }
  }

  private readApiCaptionsAvailable(api: YouTubeCaptionsApi): boolean {
    try {
      const tracklist = api.getOption?.('captions', 'tracklist');
      if (Array.isArray(tracklist)) {
        return tracklist.length > 0;
      }
      const options = api.getOptions?.('captions');
      return Array.isArray(options) ? options.length > 0 : typeof api.toggleSubtitles === 'function';
    } catch {
      return typeof api.toggleSubtitles === 'function';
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
