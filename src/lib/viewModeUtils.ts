export type DisplayViewMode = 'mobile' | 'desktop';

const VIEW_MODE_STORAGE_KEY = 'mmps_erp_display_view_mode_v1';
const VIEW_MODE_EVENT = 'erp:display-view-mode-changed';

export function isLikelyPhoneHardware(): boolean {
  if (typeof window === 'undefined') return false;
  const minScreenDim = Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return minScreenDim < 768 || (coarsePointer && minScreenDim < 900);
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

export function applyDisplayViewMode(mode: DisplayViewMode, persist = true): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (persist) {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }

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

  window.dispatchEvent(new CustomEvent<DisplayViewMode>(VIEW_MODE_EVENT, { detail: mode }));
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
