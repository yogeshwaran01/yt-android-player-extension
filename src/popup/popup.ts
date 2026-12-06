import { SettingsManager } from '../storage/settings-manager';

async function initPopup(): Promise<void> {
  const manager = new SettingsManager();
  await manager.init();

  const enabledEl = document.getElementById('toggle-enabled') as HTMLInputElement;
  const gesturesEl = document.getElementById('toggle-gestures') as HTMLInputElement;
  const seekEl = document.getElementById('select-seek') as HTMLSelectElement;
  const speedEl = document.getElementById('select-speed') as HTMLSelectElement;
  const autoHideEl = document.getElementById('select-autohide') as HTMLSelectElement;
  const optionsBtn = document.getElementById('open-options') as HTMLButtonElement;

  manager.subscribe((settings) => {
    enabledEl.checked = settings.enabled;
    gesturesEl.checked = settings.gesturesEnabled;
    seekEl.value = String(settings.seekIntervalSeconds);
    speedEl.value = String(settings.longPressSpeedRate);
    autoHideEl.value = String(settings.autoHideDelayMs);
  });

  enabledEl.addEventListener('change', () => {
    void manager.update({ enabled: enabledEl.checked });
  });
  gesturesEl.addEventListener('change', () => {
    void manager.update({ gesturesEnabled: gesturesEl.checked });
  });
  seekEl.addEventListener('change', () => {
    void manager.update({ seekIntervalSeconds: Number(seekEl.value) });
  });
  speedEl.addEventListener('change', () => {
    void manager.update({ longPressSpeedRate: Number(speedEl.value) });
  });
  autoHideEl.addEventListener('change', () => {
    void manager.update({ autoHideDelayMs: Number(autoHideEl.value) });
  });

  optionsBtn.addEventListener('click', () => {
    if (typeof browser !== 'undefined' && browser?.runtime?.openOptionsPage) {
      void browser.runtime.openOptionsPage();
    } else {
      window.open('../options/options.html', '_blank');
    }
  });
}

void initPopup();
