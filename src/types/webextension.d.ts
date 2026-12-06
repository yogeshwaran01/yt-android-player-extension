declare namespace BrowserAPI {
  export interface StorageArea {
    get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
    set(items: Record<string, unknown>): Promise<void>;
    remove(keys: string | string[]): Promise<void>;
  }

  export interface StorageChange {
    oldValue?: unknown;
    newValue?: unknown;
  }

  export interface StorageNamespace {
    local: StorageArea;
    onChanged: {
      addListener(
        callback: (changes: Record<string, StorageChange>, areaName: string) => void
      ): void;
      removeListener(
        callback: (changes: Record<string, StorageChange>, areaName: string) => void
      ): void;
    };
  }

  export interface RuntimeNamespace {
    openOptionsPage?: () => Promise<void>;
    getURL?: (path: string) => string;
  }

  export interface WebExtensionBrowser {
    storage?: StorageNamespace;
    runtime?: RuntimeNamespace;
  }
}

declare const browser: BrowserAPI.WebExtensionBrowser | undefined;
