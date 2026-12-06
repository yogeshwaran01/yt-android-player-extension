import './host.css';
import { YouTubeMobilePlusRuntime } from './runtime';

declare global {
  interface Window {
    __ytmpRuntime?: YouTubeMobilePlusRuntime;
  }
}

function bootstrap(): void {
  if (window.__ytmpRuntime) {
    return;
  }
  const runtime = new YouTubeMobilePlusRuntime();
  window.__ytmpRuntime = runtime;
  void runtime.start();

  window.addEventListener(
    'pagehide',
    () => {
      runtime.destroy();
      delete window.__ytmpRuntime;
    },
    { once: true }
  );
}

bootstrap();
