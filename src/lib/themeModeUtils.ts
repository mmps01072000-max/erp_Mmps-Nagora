import { useCallback, useEffect, useState } from 'react';

export type ErpColorMode = 'day' | 'dark';

const STORAGE_KEY = 'mmps_erp_color_mode_v1';
const EVENT_NAME = 'mmps:color-mode-changed';

export function getInitialColorMode(): ErpColorMode {
  if (typeof window === 'undefined') return 'day';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'day') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'day';
}

export function applyColorMode(mode: ErpColorMode, persist = true): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-color-mode', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-color-mode', 'day');
    }
  }
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<ErpColorMode>(EVENT_NAME, { detail: mode }));
  }
}

export function subscribeColorMode(listener: (mode: ErpColorMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onEvent = (e: Event) => {
    const detail = (e as CustomEvent<ErpColorMode>).detail;
    if (detail === 'day' || detail === 'dark') {
      listener(detail);
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && (e.newValue === 'day' || e.newValue === 'dark')) {
      applyColorMode(e.newValue, false);
      listener(e.newValue);
    }
  };
  window.addEventListener(EVENT_NAME, onEvent);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT_NAME, onEvent);
    window.removeEventListener('storage', onStorage);
  };
}

export function useErpColorMode(): {
  colorMode: ErpColorMode;
  isDark: boolean;
  setColorMode: (mode: ErpColorMode) => void;
  toggleColorMode: () => void;
} {
  const [colorMode, setModeState] = useState<ErpColorMode>(() => getInitialColorMode());

  useEffect(() => {
    applyColorMode(colorMode, false);
    return subscribeColorMode((next) => setModeState(next));
  }, []);

  const setColorMode = useCallback((next: ErpColorMode) => {
    setModeState(next);
    applyColorMode(next, true);
  }, []);

  const toggleColorMode = useCallback(() => {
    setModeState((prev) => {
      const next: ErpColorMode = prev === 'dark' ? 'day' : 'dark';
      applyColorMode(next, true);
      return next;
    });
  }, []);

  return {
    colorMode,
    isDark: colorMode === 'dark',
    setColorMode,
    toggleColorMode,
  };
}
