/**
 * Bidirectional Browser Address Bar URL Router for https://mmpsnagora.in
 * Syncs website sections, login portals (/login/student, /login/teacher, /login/admin),
 * ERP modules (/admin/finance), and sub-menus (/admin/finance/siblings, /student/student_fees/fee_ledger)
 * with the browser URL bar in real time without triggering 404 errors on static hosts.
 */

export function setBrowserRoute(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  try {
    const currentFull = `${window.location.pathname}${window.location.hash}`;
    if (currentFull === cleanPath) return;
    if (replace) {
      window.history.replaceState({ mmpsRoute: cleanPath }, '', cleanPath);
    } else {
      window.history.pushState({ mmpsRoute: cleanPath }, '', cleanPath);
    }
  } catch {
    // Fallback to hash if history.pushState is restricted in cross-origin iframe
    try {
      window.location.hash = cleanPath;
    } catch {
      // Ignore
    }
  }
}

export function getBrowserRouteSegments(): string[] {
  if (typeof window === 'undefined') return [];
  const rawPath = window.location.pathname || '/';
  const rawHash = (window.location.hash || '').replace(/^#\/?/, '');
  const source = rawPath !== '/' && rawPath.length > 1 ? rawPath : rawHash;
  return source
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Convert a YouTube watch/share URL into an embeddable URL, or return direct video URL.
 */
export function getEmbedVideoUrl(url?: string): { type: 'YOUTUBE' | 'DIRECT_VIDEO'; src: string } | null {
  if (!url || !url.trim()) return null;
  const clean = url.trim();
  const ytMatch =
    clean.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{6,15})/) ||
    null;
  if (ytMatch && ytMatch[1]) {
    return {
      type: 'YOUTUBE',
      src: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }
  return {
    type: 'DIRECT_VIDEO',
    src: clean,
  };
}
