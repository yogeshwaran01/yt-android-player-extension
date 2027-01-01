import { VideoQualityLevel } from './settings';

export interface PlaybackState {
  paused: boolean;
  ended: boolean;
  buffering: boolean;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
  brightness: number;
  zoom: number;
  isLive: boolean;
  readyState: number;
  videoWidth: number;
  videoHeight: number;
}

export interface QualityOption {
  level: VideoQualityLevel;
  label: string;
}

export interface QualityState {
  selectedLevel: VideoQualityLevel;
  activeLevel: VideoQualityLevel | null;
  activeLabel: string;
  availableOptions: QualityOption[];
  videoWidth: number;
  videoHeight: number;
  totalFrames: number;
  droppedFrames: number;
  apiSupported: boolean;
}

export type OrientationMode = 'portrait' | 'landscape';
export type FullscreenMode = 'none' | 'native' | 'pseudo';

export interface FullscreenState {
  active: boolean;
  mode: FullscreenMode;
  orientation: OrientationMode;
}

export interface LockState {
  locked: boolean;
  reason: 'user' | 'reset' | 'init';
}

export interface CaptionsState {
  enabled: boolean;
  available: boolean;
}

export type Unsubscribe = () => void;
