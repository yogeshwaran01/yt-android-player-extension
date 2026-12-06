import { SettingsManager } from '../storage/settings-manager';
import { GestureToggles, PlayerTheme, VideoQualityLevel } from '../types/settings';

async function initOptions(): Promise<void> {
  const manager = new SettingsManager();
  await manager.init();

  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  const enabled = byId<HTMLInputElement>('opt-enabled');
  const theme = byId<HTMLSelectElement>('opt-theme');
  const preferredQuality = byId<HTMLSelectElement>('opt-preferred-quality');
  const capQuality = byId<HTMLSelectElement>('opt-cap-quality');
  const hideNative = byId<HTMLInputElement>('opt-hide-native');
  const nativeFs = byId<HTMLInputElement>('opt-native-fs');
  const orientationLock = byId<HTMLInputElement>('opt-orientation-lock');
  const autoHide = byId<HTMLSelectElement>('opt-autohide');

  const gesturesEnabled = byId<HTMLInputElement>('opt-gestures-enabled');
  const verticalInline = byId<HTMLInputElement>('opt-vertical-inline');
  const seekInterval = byId<HTMLSelectElement>('opt-seek-interval');
  const longPressSpeed = byId<HTMLSelectElement>('opt-longpress-speed');

  const gestureCheckboxes: Array<[HTMLInputElement, keyof GestureToggles]> = [
    [byId<HTMLInputElement>('opt-double-tap'), 'doubleTapSeek'],
    [byId<HTMLInputElement>('opt-swipe-horiz'), 'horizontalSwipeSeek'],
    [byId<HTMLInputElement>('opt-swipe-brightness'), 'verticalSwipeBrightness'],
    [byId<HTMLInputElement>('opt-swipe-volume'), 'verticalSwipeVolume'],
    [byId<HTMLInputElement>('opt-long-press'), 'longPressSpeed'],
    [byId<HTMLInputElement>('opt-two-finger'), 'twoFingerTapPlayPause'],
    [byId<HTMLInputElement>('opt-pinch-zoom'), 'pinchZoom']
  ];

  const resetBtn = byId<HTMLButtonElement>('opt-reset');
  const statusEl = byId<HTMLSpanElement>('opt-status');

  const showSaved = (msg = 'Saved') => {
    statusEl.textContent = msg;
    setTimeout(() => {
      if (statusEl.textContent === msg) {
        statusEl.textContent = '';
      }
    }, 1500);
  };

  manager.subscribe((s) => {
    enabled.checked = s.enabled;
    theme.value = s.theme;
    preferredQuality.value = s.preferredQuality;
    capQuality.value = s.capMaxQuality;
    hideNative.checked = s.hideNativeControls;
    nativeFs.checked = s.preferNativeFullscreen;
    orientationLock.checked = s.attemptOrientationLock;
    autoHide.value = String(s.autoHideDelayMs);

    gesturesEnabled.checked = s.gesturesEnabled;
    verticalInline.checked = s.verticalSwipeInInline;
    seekInterval.value = String(s.seekIntervalSeconds);
    longPressSpeed.value = String(s.longPressSpeedRate);

    for (const [el, key] of gestureCheckboxes) {
      el.checked = s.gestures[key];
    }
  });

  enabled.addEventListener('change', async () => {
    await manager.update({ enabled: enabled.checked });
    showSaved();
  });
  theme.addEventListener('change', async () => {
    await manager.update({ theme: theme.value as PlayerTheme });
    showSaved();
  });
  preferredQuality.addEventListener('change', async () => {
    await manager.update({ preferredQuality: preferredQuality.value as VideoQualityLevel });
    showSaved();
  });
  capQuality.addEventListener('change', async () => {
    await manager.update({
      capMaxQuality: capQuality.value as VideoQualityLevel | 'none'
    });
    showSaved();
  });
  hideNative.addEventListener('change', async () => {
    await manager.update({ hideNativeControls: hideNative.checked });
    showSaved();
  });
  nativeFs.addEventListener('change', async () => {
    await manager.update({ preferNativeFullscreen: nativeFs.checked });
    showSaved();
  });
  orientationLock.addEventListener('change', async () => {
    await manager.update({ attemptOrientationLock: orientationLock.checked });
    showSaved();
  });
  autoHide.addEventListener('change', async () => {
    await manager.update({ autoHideDelayMs: Number(autoHide.value) });
    showSaved();
  });

  gesturesEnabled.addEventListener('change', async () => {
    await manager.update({ gesturesEnabled: gesturesEnabled.checked });
    showSaved();
  });
  verticalInline.addEventListener('change', async () => {
    await manager.update({ verticalSwipeInInline: verticalInline.checked });
    showSaved();
  });
  seekInterval.addEventListener('change', async () => {
    await manager.update({ seekIntervalSeconds: Number(seekInterval.value) });
    showSaved();
  });
  longPressSpeed.addEventListener('change', async () => {
    await manager.update({ longPressSpeedRate: Number(longPressSpeed.value) });
    showSaved();
  });

  for (const [el, key] of gestureCheckboxes) {
    el.addEventListener('change', async () => {
      await manager.updateGesture(key, el.checked);
      showSaved();
    });
  }

  resetBtn.addEventListener('click', async () => {
    await manager.reset();
    showSaved('Defaults restored');
  });
}

void initOptions();
