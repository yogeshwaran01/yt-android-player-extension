import { describe, expect, it } from 'vitest';
import { PlayerLockManager } from '../src/core/player-lock-manager';

describe('PlayerLockManager', () => {
  it('transitions cleanly through lock, unlock, toggle, and reset', () => {
    const manager = new PlayerLockManager();
    const states: boolean[] = [];
    manager.subscribe((s) => states.push(s.locked));

    expect(manager.isLocked()).toBe(false);
    manager.lock();
    expect(manager.isLocked()).toBe(true);
    manager.toggle();
    expect(manager.isLocked()).toBe(false);
    manager.toggle();
    expect(manager.isLocked()).toBe(true);
    manager.reset();
    expect(manager.isLocked()).toBe(false);

    expect(states).toEqual([false, true, false, true, false]);
    manager.destroy();
  });
});
