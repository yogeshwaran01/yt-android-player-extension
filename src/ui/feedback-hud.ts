import { FeedbackEvent } from '../gestures/gesture-executor';
import { formatRate, formatSignedSeconds, formatTime } from '../utils/format';
import { setIcon } from './icons';

export class FeedbackHud {
  readonly element: HTMLDivElement;
  private readonly pill: HTMLDivElement;
  private readonly iconSlot: HTMLSpanElement;
  private readonly textSlot: HTMLSpanElement;
  private readonly meter: HTMLDivElement;
  private readonly meterFill: HTMLDivElement;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'ytmp-hud';
    this.element.setAttribute('aria-live', 'polite');

    this.pill = document.createElement('div');
    this.pill.className = 'ytmp-hud-pill';
    this.pill.dataset.visible = 'false';

    this.iconSlot = document.createElement('span');
    this.iconSlot.style.display = 'inline-flex';

    this.textSlot = document.createElement('span');

    this.meter = document.createElement('div');
    this.meter.className = 'ytmp-hud-meter';
    this.meter.hidden = true;

    this.meterFill = document.createElement('div');
    this.meterFill.className = 'ytmp-hud-meter-fill';
    this.meter.appendChild(this.meterFill);

    this.pill.append(this.iconSlot, this.textSlot, this.meter);
    this.element.appendChild(this.pill);
  }

  show(event: FeedbackEvent): void {
    this.clearTimer();

    let persist = false;
    this.meter.hidden = true;

    switch (event.kind) {
      case 'seek-step': {
        setIcon(this.iconSlot, event.side === 'left' ? 'rewind' : 'forward');
        this.textSlot.textContent = formatSignedSeconds(event.deltaSeconds);
        break;
      }
      case 'seek-scrub': {
        setIcon(this.iconSlot, event.deltaSeconds >= 0 ? 'forward' : 'rewind');
        this.textSlot.textContent = `${formatTime(event.targetTime)} (${formatSignedSeconds(event.deltaSeconds)})`;
        persist = event.active;
        break;
      }
      case 'volume': {
        setIcon(this.iconSlot, 'volume');
        const pct = Math.round(event.level * 100);
        this.textSlot.textContent = `${pct}%`;
        this.meter.hidden = false;
        this.meterFill.style.width = `${pct}%`;
        persist = event.active;
        break;
      }
      case 'brightness': {
        setIcon(this.iconSlot, 'brightness');
        // Map 0.2..1.6 to 0..100% meter and human-readable percent.
        const pct = Math.round(((event.level - 0.2) / 1.4) * 100);
        this.textSlot.textContent = `${Math.round(event.level * 100)}%`;
        this.meter.hidden = false;
        this.meterFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
        persist = event.active;
        break;
      }
      case 'speed': {
        setIcon(this.iconSlot, 'speed');
        this.textSlot.textContent = `${formatRate(event.rate)} speed`;
        persist = event.active;
        break;
      }
      case 'zoom': {
        setIcon(this.iconSlot, 'zoom');
        this.textSlot.textContent =
          event.zoom <= 1.02 ? 'Zoom: Fit' : `Zoom: ${Math.round(event.zoom * 100)}%`;
        persist = event.active;
        break;
      }
      case 'play-pause': {
        setIcon(this.iconSlot, event.paused ? 'pause' : 'play');
        this.textSlot.textContent = event.paused ? 'Paused' : 'Playing';
        break;
      }
      case 'captions': {
        setIcon(this.iconSlot, 'captions');
        this.textSlot.textContent = !event.available
          ? 'No captions available'
          : event.enabled
            ? 'Captions: On'
            : 'Captions: Off';
        break;
      }
      case 'player-mode': {
        setIcon(this.iconSlot, 'swapPlayer');
        this.textSlot.textContent = event.native
          ? 'YouTube native player'
          : 'Yogesh YT player';
        break;
      }
      case 'locked-pulse': {
        setIcon(this.iconSlot, 'lock');
        this.textSlot.textContent = 'Player locked';
        break;
      }
    }

    this.pill.dataset.visible = 'true';
    if (!persist) {
      this.hideTimer = setTimeout(() => {
        this.pill.dataset.visible = 'false';
        this.hideTimer = null;
      }, 850);
    }
  }

  hide(): void {
    this.clearTimer();
    this.pill.dataset.visible = 'false';
  }

  destroy(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }
}
