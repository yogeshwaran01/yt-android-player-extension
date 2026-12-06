import { SettingsManager } from '../storage/settings-manager';
import {
  ExtensionSettings,
  GestureToggles,
  PlayerTheme,
  QUALITY_LABELS,
  VideoQualityLevel
} from '../types/settings';
import { createIcon } from './icons';

export interface SettingsDrawerOptions {
  settingsManager: SettingsManager;
  onClose: () => void;
}

export class SettingsDrawer {
  readonly element: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly settingsManager: SettingsManager;
  private readonly onClose: () => void;

  constructor(options: SettingsDrawerOptions) {
    this.settingsManager = options.settingsManager;
    this.onClose = options.onClose;

    this.element = document.createElement('div');
    this.element.className = 'ytmp-settings-backdrop';
    this.element.hidden = true;
    this.element.dataset.ytmpControl = 'true';

    const panel = document.createElement('div');
    panel.className = 'ytmp-settings-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Player settings');

    const header = document.createElement('div');
    header.className = 'ytmp-settings-header';

    const title = document.createElement('h2');
    title.className = 'ytmp-settings-title';
    title.textContent = 'Yogesh YT Settings';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ytmp-btn';
    closeBtn.setAttribute('aria-label', 'Close settings');
    closeBtn.appendChild(createIcon('close'));
    closeBtn.addEventListener('click', () => this.close());

    header.append(title, closeBtn);

    this.list = document.createElement('div');
    this.list.className = 'ytmp-settings-list';

    panel.append(header, this.list);
    this.element.appendChild(panel);

    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.close();
      }
    });
  }

  open(settings: ExtensionSettings): void {
    this.render(settings);
    this.element.hidden = false;
  }

  close(): void {
    if (!this.element.hidden) {
      this.element.hidden = true;
      this.onClose();
    }
  }

  isOpen(): boolean {
    return !this.element.hidden;
  }

  render(settings: ExtensionSettings): void {
    this.list.replaceChildren();

    this.addSection('Appearance & Quality');

    this.addSelectRow(
      'Player theme',
      settings.theme,
      [
        { label: 'Liquid Glass', value: 'liquid-glass' },
        { label: 'Classic Dark', value: 'classic-dark' }
      ],
      (val) => {
        void this.settingsManager.update({ theme: val as PlayerTheme });
      }
    );

    this.addSelectRow(
      'Preferred quality',
      settings.preferredQuality,
      [
        { label: QUALITY_LABELS.auto, value: 'auto' },
        { label: QUALITY_LABELS.hd2160, value: 'hd2160' },
        { label: QUALITY_LABELS.hd1440, value: 'hd1440' },
        { label: QUALITY_LABELS.hd1080, value: 'hd1080' },
        { label: QUALITY_LABELS.hd720, value: 'hd720' },
        { label: QUALITY_LABELS.large, value: 'large' },
        { label: QUALITY_LABELS.medium, value: 'medium' },
        { label: QUALITY_LABELS.small, value: 'small' }
      ],
      (val) => {
        void this.settingsManager.update({ preferredQuality: val as VideoQualityLevel });
      }
    );

    this.addSelectRow(
      'Data saver quality cap',
      settings.capMaxQuality,
      [
        { label: 'No cap', value: 'none' },
        { label: 'Max 1080p', value: 'hd1080' },
        { label: 'Max 720p', value: 'hd720' },
        { label: 'Max 480p', value: 'large' },
        { label: 'Max 360p', value: 'medium' }
      ],
      (val) => {
        void this.settingsManager.update({
          capMaxQuality: val as VideoQualityLevel | 'none'
        });
      }
    );

    this.addSection('Playback & Fullscreen');

    this.addSelectRow(
      'Auto-hide controls',
      String(settings.autoHideDelayMs),
      [
        { label: '2s', value: '2000' },
        { label: '3.5s', value: '3500' },
        { label: '5s', value: '5000' },
        { label: '8s', value: '8000' }
      ],
      (val) => {
        void this.settingsManager.update({ autoHideDelayMs: Number(val) });
      }
    );

    this.addSelectRow(
      'Seek interval',
      String(settings.seekIntervalSeconds),
      [
        { label: '5s', value: '5' },
        { label: '10s', value: '10' },
        { label: '15s', value: '15' },
        { label: '30s', value: '30' }
      ],
      (val) => {
        void this.settingsManager.update({ seekIntervalSeconds: Number(val) });
      }
    );

    this.addSelectRow(
      'Long-press speed',
      String(settings.longPressSpeedRate),
      [
        { label: '1.5x', value: '1.5' },
        { label: '2x', value: '2' },
        { label: '2.5x', value: '2.5' },
        { label: '3x', value: '3' }
      ],
      (val) => {
        void this.settingsManager.update({ longPressSpeedRate: Number(val) });
      }
    );

    this.addToggleRow(
      'Attempt orientation lock in fullscreen',
      settings.attemptOrientationLock,
      (checked) => {
        void this.settingsManager.update({ attemptOrientationLock: checked });
      }
    );

    this.addToggleRow(
      'Hide native YouTube overlay',
      settings.hideNativeControls,
      (checked) => {
        void this.settingsManager.update({ hideNativeControls: checked });
      }
    );

    this.addSection('Touch Gestures');

    this.addToggleRow('Enable touch gestures', settings.gesturesEnabled, (checked) => {
      void this.settingsManager.update({ gesturesEnabled: checked });
    });

    this.addToggleRow(
      'Allow vertical swipes outside fullscreen',
      settings.verticalSwipeInInline,
      (checked) => {
        void this.settingsManager.update({ verticalSwipeInInline: checked });
      }
    );

    const gestureLabels: Array<[keyof GestureToggles, string]> = [
      ['doubleTapSeek', 'Double-tap left/right to seek'],
      ['horizontalSwipeSeek', 'Horizontal swipe to scrub'],
      ['verticalSwipeBrightness', 'Vertical swipe left: brightness'],
      ['verticalSwipeVolume', 'Vertical swipe right: volume'],
      ['longPressSpeed', 'Long-press for speed boost'],
      ['twoFingerTapPlayPause', 'Two-finger tap: play/pause'],
      ['pinchZoom', 'Pinch to zoom / reset']
    ];

    for (const [key, label] of gestureLabels) {
      this.addToggleRow(label, settings.gestures[key], (checked) => {
        void this.settingsManager.updateGesture(key, checked);
      });
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'ytmp-reset-btn';
    resetBtn.textContent = 'Reset to defaults';
    resetBtn.addEventListener('click', () => {
      void this.settingsManager.reset();
    });
    this.list.appendChild(resetBtn);
  }

  private addSection(text: string): void {
    const el = document.createElement('div');
    el.className = 'ytmp-settings-section';
    el.textContent = text;
    this.list.appendChild(el);
  }

  private addToggleRow(
    labelText: string,
    checked: boolean,
    onChange: (checked: boolean) => void
  ): void {
    const row = document.createElement('label');
    row.className = 'ytmp-setting-row';

    const span = document.createElement('span');
    span.textContent = labelText;

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));

    row.append(span, input);
    this.list.appendChild(row);
  }

  private addSelectRow(
    labelText: string,
    currentValue: string,
    options: Array<{ label: string; value: string }>,
    onChange: (value: string) => void
  ): void {
    const row = document.createElement('label');
    row.className = 'ytmp-setting-row';

    const span = document.createElement('span');
    span.textContent = labelText;

    const select = document.createElement('select');
    for (const opt of options) {
      const optionEl = document.createElement('option');
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      if (opt.value === currentValue || Number(opt.value) === Number(currentValue)) {
        optionEl.selected = true;
      }
      select.appendChild(optionEl);
    }
    select.addEventListener('change', () => onChange(select.value));

    row.append(span, select);
    this.list.appendChild(row);
  }
}
