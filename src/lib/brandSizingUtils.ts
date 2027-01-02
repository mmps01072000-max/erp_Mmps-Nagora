import type { CSSProperties } from 'react';
import { BrandFitMode, DocumentPaperSize, SchoolBrandSizingConfig, SchoolSettings } from '../types/erp';

export interface ResolvedBrandSizing {
  websiteWidthPct: number;
  websiteHeightPx: number;
  websiteFitMode: BrandFitMode;
  websiteLogoPx: number;
  dashboardWidthPct: number;
  dashboardHeightPx: number;
  dashboardFitMode: BrandFitMode;
  loginWidthPct: number;
  loginHeightPx: number;
  loginFitMode: BrandFitMode;
  headerBarWidthPx: number;
  headerBarHeightPx: number;
  headerBarFitMode: BrandFitMode;
  docWidthPct: number;
  docHeightPx: number;
  docFitMode: BrandFitMode;
  docLogoPx: number;
}

export const DEFAULT_BRAND_SIZING: ResolvedBrandSizing = {
  // Full-page stretched grand header on Official School Website
  websiteWidthPct: 100,
  websiteHeightPx: 132,
  websiteFitMode: 'STRETCH',
  websiteLogoPx: 120,
  // Wide bold branding on Main ERP Dashboard Hero Header
  dashboardWidthPct: 100,
  dashboardHeightPx: 84,
  dashboardFitMode: 'STRETCH',
  // Full-width branding on Login Screen & Public Portals
  loginWidthPct: 100,
  loginHeightPx: 92,
  loginFitMode: 'STRETCH',
  // Clear crisp branding in ERP Top Bar & Module Headers
  headerBarWidthPx: 250,
  headerBarHeightPx: 44,
  headerBarFitMode: 'STRETCH',
  // Full-width document branding scaled to A4/A5/Legal/Marksheet dimensions
  docWidthPct: 100,
  docHeightPx: 96,
  docFitMode: 'STRETCH',
  docLogoPx: 76,
};

function clampNum(val: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function resolveFit(val: BrandFitMode | undefined, fallback: BrandFitMode): BrandFitMode {
  return val === 'CONTAIN' || val === 'STRETCH' ? val : fallback;
}

export function resolveBrandSizing(
  settings?: Partial<SchoolSettings> | null
): ResolvedBrandSizing {
  const b: SchoolBrandSizingConfig = settings?.brandSizing || {};
  return {
    websiteWidthPct: clampNum(b.websiteWidthPct, DEFAULT_BRAND_SIZING.websiteWidthPct, 40, 100),
    websiteHeightPx: clampNum(b.websiteHeightPx, DEFAULT_BRAND_SIZING.websiteHeightPx, 60, 260),
    websiteFitMode: resolveFit(b.websiteFitMode, DEFAULT_BRAND_SIZING.websiteFitMode),
    websiteLogoPx: clampNum(b.websiteLogoPx, DEFAULT_BRAND_SIZING.websiteLogoPx, 68, 160),

    dashboardWidthPct: clampNum(b.dashboardWidthPct, DEFAULT_BRAND_SIZING.dashboardWidthPct, 40, 100),
    dashboardHeightPx: clampNum(b.dashboardHeightPx, DEFAULT_BRAND_SIZING.dashboardHeightPx, 44, 180),
    dashboardFitMode: resolveFit(b.dashboardFitMode, DEFAULT_BRAND_SIZING.dashboardFitMode),

    loginWidthPct: clampNum(b.loginWidthPct, DEFAULT_BRAND_SIZING.loginWidthPct, 45, 100),
    loginHeightPx: clampNum(b.loginHeightPx, DEFAULT_BRAND_SIZING.loginHeightPx, 48, 180),
    loginFitMode: resolveFit(b.loginFitMode, DEFAULT_BRAND_SIZING.loginFitMode),

    headerBarWidthPx: clampNum(b.headerBarWidthPx, DEFAULT_BRAND_SIZING.headerBarWidthPx, 120, 460),
    headerBarHeightPx: clampNum(b.headerBarHeightPx, DEFAULT_BRAND_SIZING.headerBarHeightPx, 28, 76),
    headerBarFitMode: resolveFit(b.headerBarFitMode, DEFAULT_BRAND_SIZING.headerBarFitMode),

    docWidthPct: clampNum(b.docWidthPct, DEFAULT_BRAND_SIZING.docWidthPct, 50, 100),
    docHeightPx: clampNum(b.docHeightPx, DEFAULT_BRAND_SIZING.docHeightPx, 50, 180),
    docFitMode: resolveFit(b.docFitMode, DEFAULT_BRAND_SIZING.docFitMode),
    docLogoPx: clampNum(b.docLogoPx, DEFAULT_BRAND_SIZING.docLogoPx, 48, 120),
  };
}

/**
 * Unified CSS styling for full-width responsive school name banner images.
 * - STRETCH: fills exact container width (100%) and chosen heightPx edge-to-edge.
 * - CONTAIN: fills full container width while preserving crisp natural aspect ratio up to maxHeight.
 */
export function getBannerImgStyle(
  fitMode: BrandFitMode,
  heightPx: number,
  extra?: CSSProperties
): CSSProperties {
  if (fitMode === 'STRETCH') {
    return {
      width: '100%',
      height: `${heightPx}px`,
      objectFit: 'fill',
      display: 'block',
      ...extra,
    };
  }
  return {
    width: '100%',
    height: 'auto',
    maxHeight: `${heightPx}px`,
    objectFit: 'contain',
    display: 'block',
    margin: '0 auto',
    ...extra,
  };
}

/**
 * Unified CSS styling for ERP top header bar & module header banners without artificial width caps.
 */
export function getHeaderBarBannerStyle(sizing: ResolvedBrandSizing): CSSProperties {
  if (sizing.headerBarFitMode === 'STRETCH') {
    return {
      width: `${sizing.headerBarWidthPx}px`,
      maxWidth: '100%',
      height: `${sizing.headerBarHeightPx}px`,
      objectFit: 'fill',
      display: 'block',
    };
  }
  return {
    width: `${sizing.headerBarWidthPx}px`,
    maxWidth: '100%',
    height: 'auto',
    maxHeight: `${sizing.headerBarHeightPx}px`,
    objectFit: 'contain',
    display: 'block',
  };
}

/**
 * Computes auto-proportional document banner height & logo size based on page paper size
 * (A4 Portrait, A4 Landscape, A5 Portrait, Legal Portrait, or Compact mode).
 */
export function getPaperSizeScaleMultiplier(
  paperSize?: DocumentPaperSize,
  compactMode?: boolean
): { heightMult: number; logoMult: number } {
  if (compactMode) return { heightMult: 0.68, logoMult: 0.72 };
  switch (paperSize) {
    case 'A4_LANDSCAPE':
      return { heightMult: 1.12, logoMult: 1.1 };
    case 'A5_PORTRAIT':
      return { heightMult: 0.76, logoMult: 0.8 };
    case 'LEGAL_PORTRAIT':
      return { heightMult: 1.08, logoMult: 1.05 };
    case 'A4_PORTRAIT':
    default:
      return { heightMult: 1.0, logoMult: 1.0 };
  }
}

export const BRAND_SIZING_PRESETS: Record<
  'FULL_STRETCH' | 'EXTRA_LARGE' | 'BALANCED' | 'COMPACT',
  SchoolBrandSizingConfig
> = {
  FULL_STRETCH: { ...DEFAULT_BRAND_SIZING },
  EXTRA_LARGE: {
    websiteWidthPct: 100,
    websiteHeightPx: 168,
    websiteFitMode: 'STRETCH',
    websiteLogoPx: 136,
    dashboardWidthPct: 100,
    dashboardHeightPx: 108,
    dashboardFitMode: 'STRETCH',
    loginWidthPct: 100,
    loginHeightPx: 118,
    loginFitMode: 'STRETCH',
    headerBarWidthPx: 320,
    headerBarHeightPx: 54,
    headerBarFitMode: 'STRETCH',
    docWidthPct: 100,
    docHeightPx: 120,
    docFitMode: 'STRETCH',
    docLogoPx: 88,
  },
  BALANCED: {
    websiteWidthPct: 96,
    websiteHeightPx: 140,
    websiteFitMode: 'CONTAIN',
    websiteLogoPx: 116,
    dashboardWidthPct: 95,
    dashboardHeightPx: 92,
    dashboardFitMode: 'CONTAIN',
    loginWidthPct: 96,
    loginHeightPx: 96,
    loginFitMode: 'CONTAIN',
    headerBarWidthPx: 240,
    headerBarHeightPx: 44,
    headerBarFitMode: 'CONTAIN',
    docWidthPct: 96,
    docHeightPx: 96,
    docFitMode: 'CONTAIN',
    docLogoPx: 74,
  },
  COMPACT: {
    websiteWidthPct: 76,
    websiteHeightPx: 92,
    websiteFitMode: 'CONTAIN',
    websiteLogoPx: 92,
    dashboardWidthPct: 72,
    dashboardHeightPx: 62,
    dashboardFitMode: 'CONTAIN',
    loginWidthPct: 84,
    loginHeightPx: 74,
    loginFitMode: 'CONTAIN',
    headerBarWidthPx: 180,
    headerBarHeightPx: 36,
    headerBarFitMode: 'CONTAIN',
    docWidthPct: 82,
    docHeightPx: 72,
    docFitMode: 'CONTAIN',
    docLogoPx: 60,
  },
};
