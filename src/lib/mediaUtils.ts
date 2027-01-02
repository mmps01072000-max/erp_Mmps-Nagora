import { MediaDoc, SchoolSettings } from '../types/erp';
import { EMBEDDED_BANNER_LOGO, EMBEDDED_DOCUMENT_CREST_LOGO } from './defaultLogos';
import { getCachedInlineBlob, INLINE_BLOB_PREFIX } from './mediaBlobSharding';

function getInlineLogo(): string | undefined {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __MMPS_INLINE_LOGO__?: string };
    if (w.__MMPS_INLINE_LOGO__ && w.__MMPS_INLINE_LOGO__.startsWith('data:image/')) {
      return w.__MMPS_INLINE_LOGO__;
    }
  }
  return undefined;
}

/**
 * Horizontal Two-Color School Name Branding Banner ("MADANI MEMORIAL" Red / "PUBLIC SCHOOL" Blue + Flaming M).
 * Permanent School Name Branding across Website, Login, ERP Header, Dashboard, Modules, Portals & Documents.
 * Embedded as base64 data URI so it always loads offline, in print windows, and on mmpsnagora.in.
 */
export const DEFAULT_SCHOOL_CREST = getInlineLogo() || EMBEDDED_BANNER_LOGO;
export const SCHOOL_BRAND_NAME_BANNER = DEFAULT_SCHOOL_CREST;

/**
 * Circular Gold & Navy School Crest Logo ("MADANI MEMORIAL PUBLIC SCHOOL, Add. Nagora, Dhar, 454001")
 * Permanent Round Logo used in every circular/square logo slot across Website, Login, ERP, Modules & Documents.
 */
export const DEFAULT_DOCUMENT_CREST_LOGO = EMBEDDED_DOCUMENT_CREST_LOGO;
export const SCHOOL_ROUND_LOGO = DEFAULT_DOCUMENT_CREST_LOGO;

export function resolveMediaUri(
  uri: string | undefined | null,
  mediaCache: Record<string, MediaDoc>,
  fallback?: string,
  entityKey?: string | null
): string | undefined {
  const effectiveFallback =
    fallback === '/assets/aistudio/Mmps_Logo_and_Name_734e7e60.jpeg'
      ? DEFAULT_SCHOOL_CREST
      : fallback === '/assets/aistudio/Madani_Memorial_School_Crest_2___1__d38f2fea.png'
      ? DEFAULT_DOCUMENT_CREST_LOGO
      : fallback;

  const findByEntityKey = (key?: string | null): string | undefined => {
    if (!key) return undefined;
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey) return undefined;
    const docs = Object.values(mediaCache || {});
    for (let i = docs.length - 1; i >= 0; i--) {
      const d = docs[i];
      if (d && d.dataUri && (d.entityKey || '').trim().toLowerCase() === cleanKey) {
        return d.dataUri;
      }
    }
    return undefined;
  };

  if (!uri) {
    return findByEntityKey(entityKey) || effectiveFallback;
  }
  if (
    uri.includes('school_crest_emblem') ||
    uri.includes('Mmps_Logo_and_Name') ||
    uri === '/assets/aistudio/Mmps_Logo_and_Name_734e7e60.jpeg' ||
    uri === 'cloud_media:med_1795640138270_vw4xa' ||
    uri === 'med_1795640138270_vw4xa'
  ) {
    return DEFAULT_SCHOOL_CREST;
  }
  if (
    uri.includes('Madani_Memorial_School_Crest') ||
    uri === '/assets/aistudio/Madani_Memorial_School_Crest_2___1__d38f2fea.png'
  ) {
    return DEFAULT_DOCUMENT_CREST_LOGO;
  }
  if (uri.startsWith(INLINE_BLOB_PREFIX)) {
    const blobId = uri.slice(INLINE_BLOB_PREFIX.length).trim();
    return getCachedInlineBlob(blobId) || findByEntityKey(entityKey) || effectiveFallback;
  }
  if (uri.startsWith('cloud_media:')) {
    const mediaId = uri.slice('cloud_media:'.length).trim();
    const doc = mediaCache[mediaId];
    return doc?.dataUri || findByEntityKey(entityKey) || effectiveFallback;
  }
  if (uri.startsWith('data:image/') || uri.startsWith('http://') || uri.startsWith('https://')) {
    return uri;
  }
  if (uri.startsWith('/')) {
    return findByEntityKey(entityKey) || effectiveFallback || DEFAULT_SCHOOL_CREST;
  }
  return findByEntityKey(entityKey) || effectiveFallback;
}

/**
 * Resolves the compulsory Document Crest Logo for all printed & digital school documents:
 * Fee Receipts, ID Cards, Admit Cards, Report Cards, TC, Certificates, Demand Bills & Salary Vouchers.
 * Uses settings.documentLogoPath if customized by Super Admin, otherwise defaults to DEFAULT_DOCUMENT_CREST_LOGO.
 */
export function resolveDocumentLogo(
  settings?: Partial<SchoolSettings> | null,
  mediaCache: Record<string, MediaDoc> = {}
): string {
  const customDocUri = settings?.documentLogoPath;
  if (customDocUri) {
    const resolved = resolveMediaUri(
      customDocUri,
      mediaCache,
      DEFAULT_DOCUMENT_CREST_LOGO,
      'document_crest_logo'
    );
    if (
      resolved &&
      (resolved.startsWith('data:image/') ||
        resolved.startsWith('https://') ||
        resolved.startsWith('http://'))
    ) {
      return resolved;
    }
  }
  const fromCache = resolveMediaUri(
    undefined,
    mediaCache,
    DEFAULT_DOCUMENT_CREST_LOGO,
    'document_crest_logo'
  );
  if (
    fromCache &&
    (fromCache.startsWith('data:image/') ||
      fromCache.startsWith('https://') ||
      fromCache.startsWith('http://'))
  ) {
    return fromCache;
  }
  return DEFAULT_DOCUMENT_CREST_LOGO;
}

/**
 * Compress an image File to a JPEG data URI <= 250KB for Firestore /media sync.
 */
export async function compressImageToDataUri(file: File, maxBytes = 250 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        let maxDim = 640;
        let quality = 0.85;

        const attemptEncode = (): string => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = attemptEncode();
        const base64Size = (uri: string) => {
          const idx = uri.indexOf(',');
          return idx >= 0 ? Math.ceil(((uri.length - idx - 1) * 3) / 4) : uri.length;
        };

        while (base64Size(result) > maxBytes && quality > 0.35) {
          quality -= 0.12;
          result = attemptEncode();
        }
        while (base64Size(result) > maxBytes && maxDim > 240) {
          maxDim = Math.round(maxDim * 0.75);
          result = attemptEncode();
        }

        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Formats any YYYY-MM-DD, YYYY/MM/DD, DD-MM-YYYY, or ISO date string into Indian DD/MM/YYYY format.
 */
export function formatDateDMY(dateStr?: string | null, fallback = '—'): string {
  if (!dateStr) return fallback;
  const raw = String(dateStr).trim();
  if (!raw || raw === '—' || raw === '-') return fallback;
  // Already DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;
  // DD-MM-YYYY -> DD/MM/YYYY
  const dmyDash = raw.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmyDash) return `${dmyDash[1]}/${dmyDash[2]}/${dmyDash[3]}`;
  // YYYY-MM-DD or YYYY/MM/DD (with optional T...)
  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymd) {
    const y = ymd[1];
    const m = ymd[2].padStart(2, '0');
    const d = ymd[3].padStart(2, '0');
    return `${d}/${m}/${y}`;
  }
  return raw;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * High-legibility compression for Homework worksheet/notebook photos (up to 1400px, ~280KB)
 * so text in photographs remains crisp on mobile & desktop screens.
 */
export async function compressDocumentImageToDataUri(
  file: File,
  maxBytes = 280 * 1024,
  initialMaxDim = 1400
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        let maxDim = initialMaxDim;
        let quality = 0.86;

        const attemptEncode = (): string => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = attemptEncode();
        const base64Size = (uri: string) => {
          const idx = uri.indexOf(',');
          return idx >= 0 ? Math.ceil(((uri.length - idx - 1) * 3) / 4) : uri.length;
        };

        while (base64Size(result) > maxBytes && quality > 0.42) {
          quality -= 0.1;
          result = attemptEncode();
        }
        while (base64Size(result) > maxBytes && maxDim > 720) {
          maxDim = Math.round(maxDim * 0.82);
          result = attemptEncode();
        }

        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

export function detectHomeworkFileType(file: File): {
  fileType: 'PDF' | 'WORD' | 'IMAGE';
  mimeType: string;
} | null {
  const name = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return { fileType: 'PDF', mimeType: 'application/pdf' };
  }
  if (
    mime === 'application/msword' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.endsWith('.doc') ||
    name.endsWith('.docx')
  ) {
    const resolvedMime = name.endsWith('.doc')
      ? 'application/msword'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    return { fileType: 'WORD', mimeType: mime || resolvedMime };
  }
  if (
    mime.startsWith('image/') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.webp')
  ) {
    return { fileType: 'IMAGE', mimeType: mime || 'image/jpeg' };
  }
  return null;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function dataUriToFile(dataUri: string, fileName: string, fallbackMime = 'application/octet-stream'): File {
  const parts = dataUri.split(',');
  const header = parts[0] || '';
  const base64 = parts[1] || '';
  const mimeMatch = header.match(/data:([^;]+);/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: mime });
}


