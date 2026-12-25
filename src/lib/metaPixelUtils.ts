export interface UtmAttribution {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  inferredSource: 'FACEBOOK_AD' | 'INSTAGRAM_AD' | 'WHATSAPP' | 'ONLINE_PORTAL';
  capturedAt: string;
}

const UTM_STORAGE_KEY = 'mmps_ad_utm_attribution_v1';

interface FbqFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
  push?: (...args: unknown[]) => void;
}

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: unknown;
    __MMPS_PIXEL_ID__?: string;
  }
}

export function captureUtmFromUrl(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawSource = (params.get('utm_source') || params.get('source') || '').trim().toLowerCase();
    const rawMedium = (params.get('utm_medium') || '').trim().toLowerCase();
    const rawCampaign = (params.get('utm_campaign') || params.get('campaign') || '').trim();
    const fbclid = params.get('fbclid');

    if (!rawSource && !rawCampaign && !fbclid) {
      return getStoredUtmAttribution();
    }

    const effectiveSource = rawSource || (fbclid ? 'facebook' : '');
    let inferredSource: UtmAttribution['inferredSource'] = 'ONLINE_PORTAL';
    if (effectiveSource.includes('insta') || effectiveSource === 'ig') {
      inferredSource = 'INSTAGRAM_AD';
    } else if (
      effectiveSource.includes('fb') ||
      effectiveSource.includes('facebook') ||
      effectiveSource.includes('meta') ||
      Boolean(fbclid)
    ) {
      inferredSource = 'FACEBOOK_AD';
    } else if (effectiveSource.includes('whatsapp') || effectiveSource === 'wa') {
      inferredSource = 'WHATSAPP';
    }

    const attribution: UtmAttribution = {
      utmSource: effectiveSource || 'direct',
      utmMedium: rawMedium || (fbclid ? 'paid_social' : 'social'),
      utmCampaign: rawCampaign || (fbclid ? 'meta_ad' : ''),
      inferredSource,
      capturedAt: new Date().toISOString(),
    };
    sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(attribution));
    return attribution;
  } catch {
    return null;
  }
}

export function getStoredUtmAttribution(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UtmAttribution;
    if (parsed && parsed.inferredSource) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function isValidMetaPixelId(pixelId?: string): boolean {
  const clean = (pixelId || '').trim();
  return /^\d{10,20}$/.test(clean);
}

export function initMetaPixel(pixelId?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const cleanId = (pixelId || '').trim();
  if (!isValidMetaPixelId(cleanId)) return false;

  if (window.__MMPS_PIXEL_ID__ === cleanId && typeof window.fbq === 'function') {
    return true;
  }

  try {
    if (!window.fbq) {
      const fbqFn: FbqFunction = ((...args: unknown[]) => {
        try {
          if (fbqFn.callMethod) {
            fbqFn.callMethod(...args);
          } else {
            fbqFn.queue = fbqFn.queue || [];
            fbqFn.queue.push(args);
          }
        } catch {
          // Ignore third-party pixel runtime errors
        }
      }) as FbqFunction;
      fbqFn.push = fbqFn;
      fbqFn.loaded = true;
      fbqFn.version = '2.0';
      fbqFn.queue = [];
      window.fbq = fbqFn;
      if (!window._fbq) window._fbq = fbqFn;

      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onerror = () => {
        // Gracefully ignore blocked or offline Meta Pixel script loads
      };
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      const firstScript = document.getElementsByTagName('script')[0];
      if (firstScript?.parentNode) {
        firstScript.parentNode.insertBefore(script, firstScript);
      } else {
        document.head.appendChild(script);
      }
    }

    window.fbq('init', cleanId);
    window.fbq('track', 'PageView');
    window.__MMPS_PIXEL_ID__ = cleanId;
    return true;
  } catch {
    return false;
  }
}

export function trackMetaLeadEvent(details?: {
  content_name?: string;
  content_category?: string;
  campaign?: string;
}): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    window.fbq('track', 'Lead', {
      content_name: details?.content_name || 'School Admission Inquiry',
      content_category: details?.content_category || 'Education',
      ...(details?.campaign ? { campaign: details.campaign } : {}),
    });
  } catch {
    // ignore tracking error
  }
}

export function buildTrackedAdUrl(params: {
  baseUrl: string;
  platform: 'facebook_ad' | 'instagram_ad' | 'instagram_bio' | 'facebook_page' | 'whatsapp';
  campaignSlug: string;
  scrollToForm?: boolean;
}): string {
  const cleanBase = (params.baseUrl || 'https://mmpsnagora.in').trim().replace(/\/+$/, '');
  const slug =
    (params.campaignSlug || 'admission_2026')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'admission_2026';

  const mapping: Record<typeof params.platform, { source: string; medium: string }> = {
    facebook_ad: { source: 'facebook', medium: 'paid_ad' },
    instagram_ad: { source: 'instagram', medium: 'paid_ad' },
    instagram_bio: { source: 'instagram', medium: 'bio_link' },
    facebook_page: { source: 'facebook', medium: 'page_post' },
    whatsapp: { source: 'whatsapp', medium: 'broadcast' },
  };
  const { source, medium } = mapping[params.platform];
  const hash = params.scrollToForm !== false ? '#admission-form' : '';
  return `${cleanBase}/?utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}&utm_campaign=${encodeURIComponent(slug)}${hash}`;
}
