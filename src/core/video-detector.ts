export interface DetectedPlayer {
  video: HTMLVideoElement;
  container: HTMLElement;
  url: string;
}

export interface VideoDetectorCallbacks {
  onAttach: (player: DetectedPlayer) => void;
  onVideoReplaced: (player: DetectedPlayer) => void;
  onDetach: () => void;
}

const CONTAINER_SELECTORS = [
  '#player-container-id',
  '#movie_player',
  '.html5-video-player',
  'ytm-player'
];

/**
 * Resolves the most stable container element wrapping both the video and YouTube's player UI.
 */
export function resolvePlayerContainer(video: HTMLVideoElement): HTMLElement {
  for (const selector of CONTAINER_SELECTORS) {
    const ancestor = video.closest(selector);
    if (ancestor instanceof HTMLElement) {
      return ancestor;
    }
  }
  return video.parentElement instanceof HTMLElement ? video.parentElement : document.body;
}

/**
 * Picks the primary active video element on YouTube Mobile, avoiding detached or hidden preview elements.
 */
export function findPrimaryVideo(root: ParentNode = document): HTMLVideoElement | null {
  const videos = Array.from(root.querySelectorAll('video'));
  if (videos.length === 0) {
    return null;
  }

  const scored = videos
    .filter((v): v is HTMLVideoElement => v instanceof HTMLVideoElement && v.isConnected)
    .map((v) => {
      let score = 0;
      if (v.closest('#player-container-id, #movie_player, .html5-video-player')) {
        score += 100;
      }
      if (v.classList.contains('html5-main-video')) {
        score += 50;
      }
      if (v.currentSrc || v.src) {
        score += 20;
      }
      if (!v.paused) {
        score += 15;
      }
      const rect = v.getBoundingClientRect();
      if (rect.width > 100 && rect.height > 60) {
        score += 30;
      }
      return { video: v, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.video ?? null;
}

export class VideoDetector {
  private readonly callbacks: VideoDetectorCallbacks;
  private readonly abortController = new AbortController();
  private observer: MutationObserver | null = null;
  private currentVideo: HTMLVideoElement | null = null;
  private currentContainer: HTMLElement | null = null;
  private currentUrl: string = location.href;
  private scanScheduled = false;
  private destroyed = false;

  constructor(callbacks: VideoDetectorCallbacks) {
    this.callbacks = callbacks;
  }

  start(): void {
    if (this.destroyed) {
      return;
    }

    const signal = this.abortController.signal;
    const onNavigate = () => this.scheduleScan();

    window.addEventListener('yt-navigate-finish', onNavigate, { signal, passive: true });
    window.addEventListener('state-navigateend', onNavigate, { signal, passive: true });
    window.addEventListener('yt-page-data-updated', onNavigate, { signal, passive: true });
    window.addEventListener('popstate', onNavigate, { signal, passive: true });
    document.addEventListener('yt-navigate-finish', onNavigate, { signal, passive: true });

    this.ensureObserver();
    this.scan();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.abortController.abort();
    this.observer?.disconnect();
    this.observer = null;
    if (this.currentVideo) {
      this.currentVideo = null;
      this.currentContainer = null;
      this.callbacks.onDetach();
    }
  }

  /** Exposed for unit tests to trigger immediate reconciliation. */
  scanNow(): void {
    this.scan();
  }

  private ensureObserver(): void {
    if (this.observer || !document.body) {
      return;
    }
    this.observer = new MutationObserver((mutations) => {
      if (this.destroyed) {
        return;
      }
      // Only trigger a scan if video/player nodes changed or the attached video disconnected.
      if (this.currentVideo && !this.currentVideo.isConnected) {
        this.scheduleScan();
        return;
      }
      for (const m of mutations) {
        if (m.type === 'childList' && (m.addedNodes.length > 0 || m.removedNodes.length > 0)) {
          if (!this.currentVideo || !this.currentContainer?.isConnected) {
            this.scheduleScan();
            return;
          }
          for (const node of m.removedNodes) {
            if (node === this.currentVideo || (node instanceof Element && node.contains(this.currentVideo))) {
              this.scheduleScan();
              return;
            }
          }
          for (const node of m.addedNodes) {
            if (
              node instanceof HTMLVideoElement ||
              (node instanceof Element && node.querySelector('video'))
            ) {
              this.scheduleScan();
              return;
            }
          }
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  private scheduleScan(): void {
    if (this.destroyed || this.scanScheduled) {
      return;
    }
    this.scanScheduled = true;
    queueMicrotask(() => {
      this.scanScheduled = false;
      if (!this.destroyed) {
        this.scan();
      }
    });
  }

  private scan(): void {
    const nextUrl = location.href;
    const video = findPrimaryVideo(document);

    if (!video) {
      if (this.currentVideo) {
        this.currentVideo = null;
        this.currentContainer = null;
        this.currentUrl = nextUrl;
        this.callbacks.onDetach();
      }
      return;
    }

    const container = resolvePlayerContainer(video);

    if (!this.currentVideo) {
      this.currentVideo = video;
      this.currentContainer = container;
      this.currentUrl = nextUrl;
      this.callbacks.onAttach({ video, container, url: nextUrl });
      return;
    }

    if (
      video !== this.currentVideo ||
      container !== this.currentContainer ||
      nextUrl !== this.currentUrl
    ) {
      this.currentVideo = video;
      this.currentContainer = container;
      this.currentUrl = nextUrl;
      this.callbacks.onVideoReplaced({ video, container, url: nextUrl });
    }
  }
}
