import {
  DEFAULT_SETTINGS,
  ExtensionSettings,
  GestureToggles,
  SettingsListener,
  sanitizeSettings
} from '../types/settings';

const STORAGE_KEY = 'ytmp_settings';

export interface StorageAdapter {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  onChange?(listener: (newValue: unknown) => void): () => void;
}

function createBrowserStorageAdapter(): StorageAdapter {
  if (typeof browser !== 'undefined' && browser?.storage?.local) {
    const area = browser.storage.local;
    const storageNamespace = browser.storage;
    return {
      get: (key) => area.get(key),
      set: (items) => area.set(items),
      onChange: (listener) => {
        if (!storageNamespace?.onChanged) {
          return () => {};
        }
        const handler = (
          changes: Record<string, BrowserAPI.StorageChange>,
          areaName: string
        ) => {
          if (areaName === 'local' && changes[STORAGE_KEY]) {
            listener(changes[STORAGE_KEY].newValue);
          }
        };
        storageNamespace.onChanged.addListener(handler);
        return () => storageNamespace.onChanged.removeListener(handler);
      }
    };
  }

  let memoryStore: Record<string, unknown> = {};
  return {
    get: async (key) => ({ [key]: memoryStore[key] }),
    set: async (items) => {
      memoryStore = { ...memoryStore, ...items };
    }
  };
}

export class SettingsManager {
  private settings: ExtensionSettings = sanitizeSettings(DEFAULT_SETTINGS);
  private readonly listeners = new Set<SettingsListener>();
  private readonly adapter: StorageAdapter;
  private unsubscribeStorage: (() => void) | null = null;
  private initialized = false;

  constructor(adapter?: StorageAdapter) {
    this.adapter = adapter ?? createBrowserStorageAdapter();
  }

  async init(): Promise<ExtensionSettings> {
    if (this.initialized) {
      return this.getSettings();
    }

    try {
      const stored = await this.adapter.get(STORAGE_KEY);
      this.settings = sanitizeSettings(stored[STORAGE_KEY]);
    } catch {
      this.settings = sanitizeSettings(DEFAULT_SETTINGS);
    }

    if (this.adapter.onChange) {
      this.unsubscribeStorage = this.adapter.onChange((newValue) => {
        this.settings = sanitizeSettings(newValue);
        this.emit();
      });
    }

    this.initialized = true;
    this.emit();
    return this.getSettings();
  }

  getSettings(): ExtensionSettings {
    return {
      ...this.settings,
      gestures: { ...this.settings.gestures }
    };
  }

  async update(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
    const merged: ExtensionSettings = sanitizeSettings({
      ...this.settings,
      ...partial,
      gestures: {
        ...this.settings.gestures,
        ...(partial.gestures ?? {})
      }
    });

    this.settings = merged;
    this.emit();

    try {
      await this.adapter.set({ [STORAGE_KEY]: merged });
    } catch {
      // Keep in-memory settings active even if storage quota/permissions fail transiently.
    }

    return this.getSettings();
  }

  async updateGesture(key: keyof GestureToggles, value: boolean): Promise<ExtensionSettings> {
    return this.update({
      gestures: {
        ...this.settings.gestures,
        [key]: value
      }
    });
  }

  async reset(): Promise<ExtensionSettings> {
    return this.update(DEFAULT_SETTINGS);
  }

  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    listener(this.getSettings());
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    if (this.unsubscribeStorage) {
      this.unsubscribeStorage();
      this.unsubscribeStorage = null;
    }
    this.listeners.clear();
    this.initialized = false;
  }

  private emit(): void {
    const snapshot = this.getSettings();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
