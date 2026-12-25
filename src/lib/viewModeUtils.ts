export type DisplayViewMode = 'mobile' | 'desktop';

const VIEW_MODE_STORAGE_KEY = 'mmps_erp_display_view_mode_v1';
const VIEW_MODE_EVENT = 'erp:display-view-mode-changed';

let currentAppliedMode: DisplayViewMode | null = null;
let resizeListenerAttached = false;

/**
 * Reliable phone/mobile hardware detector — works even when Android Chrome
 * has "Desktop site" enabled (which spoofs screen.width to ~980px).
 */
export function isLikelyPhoneHardware(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const mobileUa = /Android|iPhone|iPod|Mobile|Windows Phone|webOS|BlackBerry|IEMobile/i.test(ua);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0;
  const minScreenDim = Math.min(
    window.screen.width || window.innerWidth,
    window.screen.height || window.innerHeight
  );
  const isPortraitViewport = window.innerHeight > window.innerWidth * 1.05;

  if (mobileUa) return true;
  if (minScreenDim < 768) return true;
  if (coarsePointer && (minScreenDim < 1024 || isPortraitViewport)) return true;
  if (hasTouch && isPortraitViewport && window.innerWidth <= 1100) return true;
  return false;
}

export function getInitialDisplayViewMode(): DisplayViewMode {
  if (typeof window === 'undefined') return 'desktop';
  try {
    const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === 'mobile' || saved === 'desktop') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return isLikelyPhoneHardware() ? 'mobile' : 'desktop';
}

/**
 * Scales the root cleanly when Android Chrome "Desktop site" or a wide WebView
 * forces a ~980px viewport on a phone while the user has chosen Mobile View.
 * This guarantees big, sharp, edge-to-edge full-screen cards with ZERO blank space
 * and ZERO manual pinch-zooming!
 */
function syncMobileViewportScaling(mode: DisplayViewMode): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const root = document.documentElement;
    if (!root) return;

    if (mode === 'mobile') {
      const isPhone = isLikelyPhoneHardware();
      const vw = window.innerWidth || 0;
      const vh = window.innerHeight || 0;
      const isPortrait = vh > vw;

      // If a phone browser is forcing a desktop-wide CSS viewport (>= 620px in portrait, e.g. 980px Chrome Desktop Site),
      // cleanly zoom the root so effective width becomes ~400px — making everything huge, crisp, and full-screen!
      if (isPhone && vw >= 620 && (isPortrait || vw >= 820)) {
        const targetEffectiveWidth = isPortrait ? 400 : 620;
        const scale = Math.min(2.4, Math.max(1.25, vw / targetEffectiveWidth));
        const nextZoom = scale.toFixed(3);
        if (root.style.getPropertyValue('zoom') !== nextZoom) {
          root.style.setProperty('zoom', nextZoom);
        }
        if (root.dataset.mobileZoomed !== 'true') {
          root.dataset.mobileZoomed = 'true';
        }
      } else {
        if (root.style.getPropertyValue('zoom')) {
          root.style.removeProperty('zoom');
        }
        if (root.dataset.mobileZoomed) {
          delete root.dataset.mobileZoomed;
        }
      }
    } else {
      if (root.style.getPropertyValue('zoom')) {
        root.style.removeProperty('zoom');
      }
      if (root.dataset.mobileZoomed) {
        delete root.dataset.mobileZoomed;
      }
    }
  } catch {
    // Ignore restricted DOM / iframe viewport environments
  }
}

function ensureResizeListener(): void {
  if (typeof window === 'undefined' || resizeListenerAttached) return;
  resizeListenerAttached = true;
  let rafId = 0;
  const onViewportChange = () => {
    if (!currentAppliedMode) return;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      if (currentAppliedMode) {
        syncMobileViewportScaling(currentAppliedMode);
      }
    });
  };
  window.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('orientationchange', onViewportChange, { passive: true });
}

export function applyDisplayViewMode(mode: DisplayViewMode, persist = true): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  currentAppliedMode = mode;
  ensureResizeListener();

  if (persist) {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }

  try {
    document.documentElement.dataset.displayMode = mode;

    const viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (viewportMeta) {
      if (mode === 'desktop' && isLikelyPhoneHardware()) {
        const physicalCssWidth = Math.max(320, Math.min(window.screen.width || 390, 900));
        const fitScale = Math.max(0.25, Math.min(1, Number((physicalCssWidth / 1280).toFixed(3))));
        viewportMeta.setAttribute(
          'content',
          `width=1280, initial-scale=${fitScale}, minimum-scale=0.2, maximum-scale=5.0, user-scalable=yes`
        );
      } else {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0, minimum-scale=0.5, maximum-scale=5.0, user-scalable=yes'
        );
      }
    }
  } catch {
    // Ignore restricted viewport meta errors
  }

  // Apply immediately AND re-check after browser processes meta viewport update
  syncMobileViewportScaling(mode);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      syncMobileViewportScaling(mode);
      setTimeout(() => syncMobileViewportScaling(mode), 180);
    });
  }

  try {
    window.dispatchEvent(new CustomEvent<DisplayViewMode>(VIEW_MODE_EVENT, { detail: mode }));
  } catch {
    // Ignore event dispatch error
  }
}

export function subscribeDisplayViewMode(listener: (mode: DisplayViewMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<DisplayViewMode>).detail;
    if (detail === 'mobile' || detail === 'desktop') {
      listener(detail);
    }
  };
  window.addEventListener(VIEW_MODE_EVENT, handler);
  return () => window.removeEventListener(VIEW_MODE_EVENT, handler);
}
