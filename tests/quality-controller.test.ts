import { describe, expect, it, vi } from 'vitest';
import {
  QualityController,
  inferLabelFromDimensions,
  resolveClosestQuality
} from '../src/core/quality-controller';

describe('QualityController', () => {
  it('infers resolution labels and resolves closest quality respecting caps', () => {
    expect(inferLabelFromDimensions(1920, 1080)).toBe('1080p');
    expect(inferLabelFromDimensions(1280, 720)).toBe('720p');
    expect(inferLabelFromDimensions(640, 360)).toBe('360p');

    const available = ['hd2160', 'hd1080', 'hd720', 'large', 'medium'] as const;
    expect(resolveClosestQuality('hd1440', [...available], 'none')).toBe('hd1080');
    expect(resolveClosestQuality('hd2160', [...available], 'hd720')).toBe('hd720');
    expect(resolveClosestQuality('auto', [...available], 'large')).toBe('large');
  });

  it('reads and updates quality via player element API and video telemetry', () => {
    const container = document.createElement('div');
    const moviePlayer = document.createElement('div') as HTMLDivElement & {
      getAvailableQualityLevels: () => string[];
      getPlaybackQuality: () => string;
      getPlaybackQualityLabel: () => string;
      setPlaybackQualityRange: ReturnType<typeof vi.fn>;
      setPlaybackQuality: ReturnType<typeof vi.fn>;
    };
    moviePlayer.id = 'movie_player';
    moviePlayer.getAvailableQualityLevels = () => ['hd1080', 'hd720', 'large', 'auto'];
    moviePlayer.getPlaybackQuality = () => 'hd720';
    moviePlayer.getPlaybackQualityLabel = () => '720p';
    moviePlayer.setPlaybackQualityRange = vi.fn();
    moviePlayer.setPlaybackQuality = vi.fn();

    const video = document.createElement('video');
    Object.defineProperty(video, 'videoWidth', { value: 1280, configurable: true });
    Object.defineProperty(video, 'videoHeight', { value: 720, configurable: true });

    moviePlayer.appendChild(video);
    container.appendChild(moviePlayer);

    const qc = new QualityController(container, video);
    const initial = qc.getState();
    expect(initial.apiSupported).toBe(true);
    expect(initial.activeLabel).toBe('720p');
    expect(initial.availableOptions.map((o) => o.level)).toContain('hd1080');

    const ok = qc.setQuality('hd1080');
    expect(ok).toBe(true);
    expect(moviePlayer.setPlaybackQualityRange).toHaveBeenCalledWith('hd1080', 'hd1080');
    expect(moviePlayer.setPlaybackQuality).toHaveBeenCalledWith('hd1080');

    qc.applyPreferences('hd1080', 'large');
    expect(moviePlayer.setPlaybackQualityRange).toHaveBeenLastCalledWith('large', 'large');

    qc.destroy();
  });
});
