import { FullscreenMode, FullscreenState, OrientationMode, Unsubscribe } from '../types/player';

export type FullscreenListener = (state: FullscreenState) => void;

export interface FullscreenOptions {
  preferNativeFullscreen: boolean;
  attemptOrientationLock: boolean;
  getVideoDimensions?: () => { width: number; height: number };
}

const PSEUDO_HISTORY_KEY = 'ytmpPseudoFullscreen';

export class FullscreenManager {
  private container: HTMLElement;
  private options: FullscreenOptions;
  private abortController = new AbortController();
  private readonly listeners = new Set<FullscreenListener>();
  private state: FullscreenState;
  private savedScrollX = 0;
  private savedScrollY = 0;
  private pushedPseudoHistory = false;
  private destroyed = false;

  constructor(container: HTMLElement, options: FullscreenOptions) {
    this.container = container;
    this.options = { ...options };
    this.state = {
      active: this.isContainerNativeFullscreen(),
      mode: this.isContainerNativeFullscreen() ? 'native' : 'none',
      orientation: this.detectOrientation()
    };
    this.bindEvents();
    this.syncDomClasses();
  }

  setContainer(nextContainer: HTMLElement): void {
    if (this.destroyed || this.container === nextContainer) {
      return;
    }
    this.clearContainerClasses(this.container);
    this.container = nextContainer;
    this.syncDomClasses();
  }

  updateOptions(options: Partial<FullscreenOptions>): void {
    this.options = { ...this.options, ...options };
  }

  getState(): FullscreenState {
    return { ...this.state };
  }

  async enter(): Promise<FullscreenState> {
    if (this.destroyed || this.state.active) {
      return this.getState();
    }

    this.savedScrollX = window.scrollX;
    this.savedScrollY = window.scrollY;

    if (this.options.preferNativeFullscreen && this.canUseNativeFullscreen()) {
      const enteredNative = await this.tryEnterNativeFullscreen();
      if (enteredNative) {
        await this.tryLockOrientation();
        return this.getState();
      }
    }

    this.enterPseudoFullscreen();
    return this.getState();
  }

  async exit(): Promise<FullscreenState> {
    if (this.destroyed || !this.state.active) {
      return this.getState();
    }

    if (this.state.mode === 'native') {
      await this.tryExitNativeFullscreen();
      return this.getState();
    }

    this.exitPseudoFullscreen(true);
    return this.getState();
  }

  async toggle(): Promise<FullscreenState> {
    return this.state.active ? this.exit() : this.enter();
  }

  subscribe(listener: FullscreenListener): Unsubscribe {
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

    if (this.state.mode === 'pseudo') {
      this.exitPseudoFullscreen(false);
    } else if (this.state.mode === 'native' && this.isContainerNativeFullscreen()) {
      void this.tryExitNativeFullscreen();
    }

    this.unlockOrientation();
    this.clearContainerClasses(this.container);
    document.documentElement.classList.remove('ytmp-fullscreen-active', 'ytmp-pseudo-fullscreen');
    document.body?.classList.remove('ytmp-fullscreen-active', 'ytmp-pseudo-fullscreen');
    this.listeners.clear();
  }

  private bindEvents(): void {
    const signal = this.abortController.signal;

    document.addEventListener(
      'fullscreenchange',
      () => {
        this.handleNativeFullscreenChange();
      },
      { signal }
    );

    document.addEventListener(
      'fullscreenerror',
      () => {
        if (this.state.mode === 'native' && !this.isContainerNativeFullscreen()) {
          this.enterPseudoFullscreen();
        }
      },
      { signal }
    );

    window.addEventListener(
      'popstate',
      () => {
        if (this.state.mode === 'pseudo') {
          this.pushedPseudoHistory = false;
          this.exitPseudoFullscreen(false);
        }
      },
      { signal }
    );

    const onOrientationOrResize = () => {
      const orientation = this.detectOrientation();
      if (orientation !== this.state.orientation) {
        this.state = { ...this.state, orientation };
        this.syncDomClasses();
        this.emit();
      }
    };

    window.addEventListener('resize', onOrientationOrResize, { signal, passive: true });
    window.addEventListener('orientationchange', onOrientationOrResize, { signal, passive: true });

    try {
      screen.orientation?.addEventListener?.('change', onOrientationOrResize, { signal });
    } catch {
      // Ignore if ScreenOrientation EventTarget is unsupported.
    }
  }

  private canUseNativeFullscreen(): boolean {
    return (
      Boolean(document.fullscreenEnabled) &&
      typeof this.container.requestFullscreen === 'function'
    );
  }

  private isContainerNativeFullscreen(): boolean {
    const fsEl = document.fullscreenElement;
    return fsEl !== null && (fsEl === this.container || this.container.contains(fsEl));
  }

  private async tryEnterNativeFullscreen(): Promise<boolean> {
    try {
      try {
        await this.container.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        await this.container.requestFullscreen();
      }
      this.setMode('native');
      return true;
    } catch {
      return false;
    }
  }

  private async tryExitNativeFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fall back to resetting local state if exitFullscreen rejects.
    } finally {
      this.unlockOrientation();
      this.setMode('none');
      this.restoreScrollPosition();
    }
  }

  private handleNativeFullscreenChange(): void {
    const activeNative = this.isContainerNativeFullscreen();
    if (activeNative) {
      if (this.state.mode !== 'native') {
        this.setMode('native');
      }
      return;
    }

    if (this.state.mode === 'native') {
      this.unlockOrientation();
      this.setMode('none');
      this.restoreScrollPosition();
    }
  }

  private enterPseudoFullscreen(): void {
    this.setMode('pseudo');
    try {
      const currentState =
        history.state && typeof history.state === 'object' ? history.state : {};
      if (!currentState[PSEUDO_HISTORY_KEY]) {
        history.pushState({ ...currentState, [PSEUDO_HISTORY_KEY]: true }, '');
        this.pushedPseudoHistory = true;
      }
    } catch {
      this.pushedPseudoHistory = false;
    }
  }

  private exitPseudoFullscreen(popHistory: boolean): void {
    this.setMode('none');
    this.restoreScrollPosition();

    if (popHistory && this.pushedPseudoHistory) {
      this.pushedPseudoHistory = false;
      try {
        const state = history.state as Record<string, unknown> | null;
        if (state?.[PSEUDO_HISTORY_KEY]) {
          history.back();
        }
      } catch {
        // Ignore history restrictions.
      }
    }
  }

  private setMode(mode: FullscreenMode): void {
    const orientation = this.detectOrientation();
    this.state = {
      active: mode !== 'none',
      mode,
      orientation
    };
    this.syncDomClasses();
    this.emit();
  }

  private async tryLockOrientation(): Promise<void> {
    if (!this.options.attemptOrientationLock) {
      return;
    }

    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
    };

    if (!orientationApi || typeof orientationApi.lock !== 'function') {
      return;
    }

    const dims = this.options.getVideoDimensions?.();
    const isPortraitVideo = dims && dims.width > 0 && dims.height > dims.width;
    const target = isPortraitVideo ? 'portrait' : 'landscape';

    try {
      await orientationApi.lock(target);
    } catch {
      // Expected on Firefox Android builds or OS settings that block programmatic orientation locking.
    }
  }

  private unlockOrientation(): void {
    try {
      screen.orientation?.unlock?.();
    } catch {
      // Ignore unsupported unlock calls.
    }
  }

  private detectOrientation(): OrientationMode {
    const type = screen.orientation?.type;
    if (typeof type === 'string') {
      if (type.startsWith('landscape')) {
        return 'landscape';
      }
      if (type.startsWith('portrait')) {
        return 'portrait';
      }
    }
    return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
  }

  private restoreScrollPosition(): void {
    const x = this.savedScrollX;
    const y = this.savedScrollY;
    requestAnimationFrame(() => {
      window.scrollTo(x, y);
    });
  }

  private syncDomClasses(): void {
    const active = this.state.active;
    const isPseudo = this.state.mode === 'pseudo';

    this.container.classList.toggle('ytmp-fullscreen-container', active);
    this.container.classList.toggle('ytmp-pseudo-fullscreen-container', isPseudo);
    this.container.setAttribute('data-ytmp-orientation', this.state.orientation);

    document.documentElement.classList.toggle('ytmp-fullscreen-active', active);
    document.documentElement.classList.toggle('ytmp-pseudo-fullscreen', isPseudo);
    document.body?.classList.toggle('ytmp-fullscreen-active', active);
    document.body?.classList.toggle('ytmp-pseudo-fullscreen', isPseudo);
  }

  private clearContainerClasses(container: HTMLElement): void {
    container.classList.remove('ytmp-fullscreen-container', 'ytmp-pseudo-fullscreen-container');
    container.removeAttribute('data-ytmp-orientation');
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
