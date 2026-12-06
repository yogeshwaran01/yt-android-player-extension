import { describe, expect, it, vi } from 'vitest';
import { SettingsManager, StorageAdapter } from '../src/storage/settings-manager';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../src/types/settings';

function createMockStorage(initial: Record<string, unknown> = {}) {
  let store = { ...initial };
  let changeCb: ((val: unknown) => void) | null = null;

  const adapter: StorageAdapter = {
    get: vi.fn(async (key) => ({ [key]: store[key] })),
    set: vi.fn(async (items) => {
      store = { ...store, ...items };
    }),
    onChange: (cb) => {
      changeCb = cb;
      return () => {
        changeCb = null;
      };
    }
  };

  return {
    adapter,
    emitExternalChange: (val: unknown) => changeCb?.(val),
    getStore: () => store
  };
}

describe('SettingsManager & sanitizeSettings', () => {
  it('sanitizes invalid and out-of-bounds values back to safe defaults', () => {
    const clean = sanitizeSettings({
      seekIntervalSeconds: 9999,
      longPressSpeedRate: -5,
      autoHideDelayMs: 'not-a-number',
      gestures: { doubleTapSeek: false, pinchZoom: 'bad' }
    });

    expect(clean.seekIntervalSeconds).toBe(120);
    expect(clean.longPressSpeedRate).toBe(1.25);
    expect(clean.autoHideDelayMs).toBe(DEFAULT_SETTINGS.autoHideDelayMs);
    expect(clean.gestures.doubleTapSeek).toBe(false);
    expect(clean.gestures.pinchZoom).toBe(true);
  });

  it('persists updates across new SettingsManager instances', async () => {
    const mock = createMockStorage();
    const m1 = new SettingsManager(mock.adapter);
    await m1.init();
    await m1.update({ seekIntervalSeconds: 15, longPressSpeedRate: 2.5 });
    await m1.updateGesture('pinchZoom', false);

    const m2 = new SettingsManager(mock.adapter);
    const loaded = await m2.init();
    expect(loaded.seekIntervalSeconds).toBe(15);
    expect(loaded.longPressSpeedRate).toBe(2.5);
    expect(loaded.gestures.pinchZoom).toBe(false);

    m1.destroy();
    m2.destroy();
  });

  it('notifies subscribers on external storage changes and reset', async () => {
    const mock = createMockStorage();
    const manager = new SettingsManager(mock.adapter);
    await manager.init();

    const seen: number[] = [];
    manager.subscribe((s) => seen.push(s.seekIntervalSeconds));

    mock.emitExternalChange({ seekIntervalSeconds: 30 });
    expect(seen.at(-1)).toBe(30);

    await manager.reset();
    expect(seen.at(-1)).toBe(DEFAULT_SETTINGS.seekIntervalSeconds);
    manager.destroy();
  });
});
