import { LockState, Unsubscribe } from '../types/player';

export type LockListener = (state: LockState) => void;

export class PlayerLockManager {
  private state: LockState = { locked: false, reason: 'init' };
  private readonly listeners = new Set<LockListener>();

  getState(): LockState {
    return { ...this.state };
  }

  isLocked(): boolean {
    return this.state.locked;
  }

  lock(): LockState {
    if (this.state.locked) {
      return this.getState();
    }
    this.state = { locked: true, reason: 'user' };
    this.emit();
    return this.getState();
  }

  unlock(): LockState {
    if (!this.state.locked) {
      return this.getState();
    }
    this.state = { locked: false, reason: 'user' };
    this.emit();
    return this.getState();
  }

  toggle(): LockState {
    return this.state.locked ? this.unlock() : this.lock();
  }

  reset(): LockState {
    if (!this.state.locked && this.state.reason === 'reset') {
      return this.getState();
    }
    this.state = { locked: false, reason: 'reset' };
    this.emit();
    return this.getState();
  }

  subscribe(listener: LockListener): Unsubscribe {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    this.listeners.clear();
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
