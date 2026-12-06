export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '0:00';
  }
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

export function formatSignedSeconds(deltaSeconds: number): string {
  const rounded = Math.round(deltaSeconds);
  const sign = rounded >= 0 ? '+' : '-';
  return `${sign}${Math.abs(rounded)}s`;
}

export function formatRate(rate: number): string {
  const normalized = Math.round(rate * 100) / 100;
  return `${normalized}x`;
}
