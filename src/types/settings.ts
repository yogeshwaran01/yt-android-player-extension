export type PlayerTheme = 'liquid-glass' | 'classic-dark';

export type VideoQualityLevel =
  | 'auto'
  | 'highres'
  | 'hd2160'
  | 'hd1440'
  | 'hd1080'
  | 'hd720'
  | 'large'
  | 'medium'
  | 'small'
  | 'tiny';

export interface GestureToggles {
  doubleTapSeek: boolean;
  horizontalSwipeSeek: boolean;
  verticalSwipeBrightness: boolean;
  verticalSwipeVolume: boolean;
  longPressSpeed: boolean;
  twoFingerTapPlayPause: boolean;
  pinchZoom: boolean;
}

export interface ExtensionSettings {
  enabled: boolean;
  theme: PlayerTheme;
  preferredQuality: VideoQualityLevel;
  capMaxQuality: VideoQualityLevel | 'none';
  gesturesEnabled: boolean;
  gestures: GestureToggles;
  seekIntervalSeconds: number;
  longPressSpeedRate: number;
  autoHideDelayMs: number;
  horizontalSwipeSecondsPerWidth: number;
  verticalSwipeInInline: boolean;
  attemptOrientationLock: boolean;
  preferNativeFullscreen: boolean;
  hideNativeControls: boolean;
}

export const QUALITY_LABELS: Record<VideoQualityLevel, string> = {
  auto: 'Auto',
  highres: '4320p (8K)',
  hd2160: '2160p (4K)',
  hd1440: '1440p',
  hd1080: '1080p',
  hd720: '720p',
  large: '480p',
  medium: '360p',
  small: '240p',
  tiny: '144p'
};

export const QUALITY_ORDER: VideoQualityLevel[] = [
  'highres',
  'hd2160',
  'hd1440',
  'hd1080',
  'hd720',
  'large',
  'medium',
  'small',
  'tiny'
];

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  theme: 'liquid-glass',
  preferredQuality: 'auto',
  capMaxQuality: 'none',
  gesturesEnabled: true,
  gestures: {
    doubleTapSeek: true,
    horizontalSwipeSeek: true,
    verticalSwipeBrightness: true,
    verticalSwipeVolume: true,
    longPressSpeed: true,
    twoFingerTapPlayPause: true,
    pinchZoom: true
  },
  seekIntervalSeconds: 10,
  longPressSpeedRate: 2.0,
  autoHideDelayMs: 3500,
  horizontalSwipeSecondsPerWidth: 90,
  verticalSwipeInInline: false,
  attemptOrientationLock: true,
  preferNativeFullscreen: true,
  hideNativeControls: true
};

export type SettingsListener = (settings: ExtensionSettings) => void;

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNum(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asTheme(value: unknown, fallback: PlayerTheme): PlayerTheme {
  return value === 'liquid-glass' || value === 'classic-dark' ? value : fallback;
}

const VALID_QUALITIES = new Set<string>([
  'auto',
  'highres',
  'hd2160',
  'hd1440',
  'hd1080',
  'hd720',
  'large',
  'medium',
  'small',
  'tiny'
]);

function asQuality(value: unknown, fallback: VideoQualityLevel): VideoQualityLevel {
  return typeof value === 'string' && VALID_QUALITIES.has(value)
    ? (value as VideoQualityLevel)
    : fallback;
}

function asQualityCap(
  value: unknown,
  fallback: VideoQualityLevel | 'none'
): VideoQualityLevel | 'none' {
  if (value === 'none') {
    return 'none';
  }
  if (typeof value === 'string' && value !== 'auto' && VALID_QUALITIES.has(value)) {
    return value as VideoQualityLevel;
  }
  return fallback;
}

/**
 * Merges partial or untrusted stored data with defaults and enforces safe bounds.
 */
export function sanitizeSettings(raw: unknown): ExtensionSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawGestures =
    obj.gestures && typeof obj.gestures === 'object'
      ? (obj.gestures as Record<string, unknown>)
      : {};

  return {
    enabled: asBool(obj.enabled, DEFAULT_SETTINGS.enabled),
    theme: asTheme(obj.theme, DEFAULT_SETTINGS.theme),
    preferredQuality: asQuality(obj.preferredQuality, DEFAULT_SETTINGS.preferredQuality),
    capMaxQuality: asQualityCap(obj.capMaxQuality, DEFAULT_SETTINGS.capMaxQuality),
    gesturesEnabled: asBool(obj.gesturesEnabled, DEFAULT_SETTINGS.gesturesEnabled),
    gestures: {
      doubleTapSeek: asBool(rawGestures.doubleTapSeek, DEFAULT_SETTINGS.gestures.doubleTapSeek),
      horizontalSwipeSeek: asBool(
        rawGestures.horizontalSwipeSeek,
        DEFAULT_SETTINGS.gestures.horizontalSwipeSeek
      ),
      verticalSwipeBrightness: asBool(
        rawGestures.verticalSwipeBrightness,
        DEFAULT_SETTINGS.gestures.verticalSwipeBrightness
      ),
      verticalSwipeVolume: asBool(
        rawGestures.verticalSwipeVolume,
        DEFAULT_SETTINGS.gestures.verticalSwipeVolume
      ),
      longPressSpeed: asBool(rawGestures.longPressSpeed, DEFAULT_SETTINGS.gestures.longPressSpeed),
      twoFingerTapPlayPause: asBool(
        rawGestures.twoFingerTapPlayPause,
        DEFAULT_SETTINGS.gestures.twoFingerTapPlayPause
      ),
      pinchZoom: asBool(rawGestures.pinchZoom, DEFAULT_SETTINGS.gestures.pinchZoom)
    },
    seekIntervalSeconds: clamp(
      asNum(obj.seekIntervalSeconds, DEFAULT_SETTINGS.seekIntervalSeconds),
      1,
      120,
      DEFAULT_SETTINGS.seekIntervalSeconds
    ),
    longPressSpeedRate: clamp(
      asNum(obj.longPressSpeedRate, DEFAULT_SETTINGS.longPressSpeedRate),
      1.25,
      4.0,
      DEFAULT_SETTINGS.longPressSpeedRate
    ),
    autoHideDelayMs: clamp(
      asNum(obj.autoHideDelayMs, DEFAULT_SETTINGS.autoHideDelayMs),
      1000,
      15000,
      DEFAULT_SETTINGS.autoHideDelayMs
    ),
    horizontalSwipeSecondsPerWidth: clamp(
      asNum(obj.horizontalSwipeSecondsPerWidth, DEFAULT_SETTINGS.horizontalSwipeSecondsPerWidth),
      15,
      300,
      DEFAULT_SETTINGS.horizontalSwipeSecondsPerWidth
    ),
    verticalSwipeInInline: asBool(
      obj.verticalSwipeInInline,
      DEFAULT_SETTINGS.verticalSwipeInInline
    ),
    attemptOrientationLock: asBool(
      obj.attemptOrientationLock,
      DEFAULT_SETTINGS.attemptOrientationLock
    ),
    preferNativeFullscreen: asBool(
      obj.preferNativeFullscreen,
      DEFAULT_SETTINGS.preferNativeFullscreen
    ),
    hideNativeControls: asBool(obj.hideNativeControls, DEFAULT_SETTINGS.hideNativeControls)
  };
}
