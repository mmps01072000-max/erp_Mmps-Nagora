import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Google Maps Platform Tier-1 Quota & Auth Failure Detection
if (typeof window !== 'undefined') {
  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

// Prevent opaque third-party cross-origin "Script error." (no filename/line, e.g. blocked pixels/extensions)
// and benign browser ResizeObserver notifications from crashing or flagging false runtime overlays.
if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event) => {
      const msg = String(event?.message || '');
      const isOpaqueCrossOrigin =
        msg === 'Script error.' && !event.filename && !event.lineno && !event.colno;
      const isBenignResizeObserver =
        msg.includes('ResizeObserver loop completed') ||
        msg.includes('ResizeObserver loop limit exceeded');
      if (isOpaqueCrossOrigin || isBenignResizeObserver) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

// Unregister any stale service workers in dev mode so new code changes always appear immediately
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      for (const reg of regs) {
        reg.unregister().catch(() => {});
      }
    })
    .catch(() => {});
} else {
  // Automatically reload the page once when a new Service Worker takes control
  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
  }

  // Register production PWA Service Worker with immediate update checks
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        registration.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
        setInterval(() => {
          registration.update().catch(() => {});
        }, 15 * 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.warn('PWA SW registration notice:', error);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
