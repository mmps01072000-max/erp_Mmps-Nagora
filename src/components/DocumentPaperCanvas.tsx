import React, { useId } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DocumentColorTheme,
  DocumentFontStyle,
  PrintStudioConfig,
  SchoolSettings,
} from '../types/erp';
import { DEFAULT_SCHOOL_CREST, formatDateDMY } from '../lib/mediaUtils';

export const DEFAULT_PRINT_STUDIO_CONFIG: PrintStudioConfig = {
  borderStyle: 'ROYAL_DOUBLE',
  headerLayout: 'CENTERED',
  showLogo: true,
  logoSize: 'MD',
  logoBannerMode: 'CREST_AND_BANNER',
  logoZoomPct: 100,
  bannerZoomPct: 100,
  headerLogoOpacity: 1,
  logoTransparentBlend: true,
  watermarkMode: 'LOGO',
  watermarkText: 'MADANI MEMORIAL PUBLIC SCHOOL • NAGORA',
  watermarkOpacity: 0.08,
  watermarkSizePx: 320,
  colorTheme: 'MMPS_ROYAL',
  paperSize: 'A4_PORTRAIT',
  fontStyle: 'SERIF_FORMAL',
  fontSizePct: 100,
  contentZoomPct: 100,
  lineHeightScale: 1.6,
  pagePaddingPx: 28,
  tableStyle: 'ROYAL_GRID',
  tableCellPadding: 'NORMAL',
  idCardDesign: 'ROYAL_CREST',
  docLang: 'BILINGUAL',
  showQrVerify: true,
  showSchoolStamp: true,
  showStudentPhoto: true,
  showSignatures: true,
  leftSignLabel: 'Class Teacher / Clerk',
  centerSignLabel: 'School Seal & Stamp',
  rightSignLabel: 'Principal / प्रधानाचार्य',
  footerTagline:
    'This is an official computer-generated document issued by Madani Memorial Public School, Nagora (Dhar, M.P.).',
};

export interface ThemePalette {
  primary: string;
  secondary: string;
  gold: string;
  accentBg: string;
  lightBorder: string;
  borderOuter: string;
  borderInner: string;
  badgeBg: string;
  badgeText: string;
  paperBg: string;
  paperTintGradient: string;
  headerBannerBg: string;
}

export function getDocumentThemePalette(theme: DocumentColorTheme): ThemePalette {
  switch (theme) {
    case 'CLASSIC_BW':
      return {
        primary: '#111827',
        secondary: '#374151',
        gold: '#4B5563',
        accentBg: '#F9FAFB',
        lightBorder: '#D1D5DB',
        borderOuter: '#111827',
        borderInner: '#6B7280',
        badgeBg: '#111827',
        badgeText: '#FFFFFF',
        paperBg: '#FFFFFF',
        paperTintGradient: 'linear-gradient(180deg, #FFFFFF 0%, #F9FAFB 100%)',
        headerBannerBg: 'linear-gradient(135deg, #F3F4F6 0%, #FFFFFF 50%, #F3F4F6 100%)',
      };
    case 'GOLD_NAVY':
      return {
        primary: '#0F172A',
        secondary: '#B45309',
        gold: '#D97706',
        accentBg: '#FFFBEB',
        lightBorder: '#FCD34D',
        borderOuter: '#0F172A',
        borderInner: '#D97706',
        badgeBg: '#0F172A',
        badgeText: '#FDE68A',
        paperBg: '#FFFDF5',
        paperTintGradient:
          'linear-gradient(135deg, #FFFBEB 0%, #FFFDF7 45%, #FEF3C7 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #FEF3C7 0%, #FFFDF5 50%, #FDE68A 100%)',
      };
    case 'EMERALD_GOLD':
      return {
        primary: '#064E3B',
        secondary: '#047857',
        gold: '#B45309',
        accentBg: '#ECFDF5',
        lightBorder: '#6EE7B7',
        borderOuter: '#064E3B',
        borderInner: '#B45309',
        badgeBg: '#064E3B',
        badgeText: '#FEF3C7',
        paperBg: '#F4FDF9',
        paperTintGradient:
          'linear-gradient(135deg, #ECFDF5 0%, #F7FEFA 50%, #FEF3C7 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #D1FAE5 0%, #F4FDF9 50%, #FEF3C7 100%)',
      };
    case 'MAROON_HERITAGE':
      return {
        primary: '#6B111B',
        secondary: '#991B1B',
        gold: '#D97706',
        accentBg: '#FEF2F2',
        lightBorder: '#FECACA',
        borderOuter: '#6B111B',
        borderInner: '#D97706',
        badgeBg: '#6B111B',
        badgeText: '#FEF3C7',
        paperBg: '#FFFBFB',
        paperTintGradient:
          'linear-gradient(135deg, #FFF5F5 0%, #FFFDF9 50%, #FEF3C7 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #FEE2E2 0%, #FFFBFB 50%, #FEF3C7 100%)',
      };
    case 'VIOLET_IMPERIAL':
      return {
        primary: '#3B0764',
        secondary: '#9D174D',
        gold: '#D97706',
        accentBg: '#FAF5FF',
        lightBorder: '#E9D5FF',
        borderOuter: '#3B0764',
        borderInner: '#C026D3',
        badgeBg: '#3B0764',
        badgeText: '#FDE68A',
        paperBg: '#FDFBFF',
        paperTintGradient:
          'linear-gradient(135deg, #FAF5FF 0%, #FFFFFF 50%, #FCE7F3 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #F3E8FF 0%, #FFFFFF 50%, #FCE7F3 100%)',
      };
    case 'TEAL_ACADEMIC':
      return {
        primary: '#115E59',
        secondary: '#0369A1',
        gold: '#D97706',
        accentBg: '#F0FDFA',
        lightBorder: '#99F6E4',
        borderOuter: '#115E59',
        borderInner: '#0284C7',
        badgeBg: '#115E59',
        badgeText: '#E0F2FE',
        paperBg: '#F7FEFC',
        paperTintGradient:
          'linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 50%, #E0F2FE 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #CCFBF1 0%, #FFFFFF 50%, #E0F2FE 100%)',
      };
    case 'SAFFRON_PATRIOTIC':
      return {
        primary: '#9A3412',
        secondary: '#15803D',
        gold: '#EA580C',
        accentBg: '#FFF7ED',
        lightBorder: '#FED7AA',
        borderOuter: '#9A3412',
        borderInner: '#15803D',
        badgeBg: '#9A3412',
        badgeText: '#FFEDD5',
        paperBg: '#FFFDF9',
        paperTintGradient:
          'linear-gradient(135deg, #FFEDD5 0%, #FFFFFF 50%, #DCFCE7 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #FFEDD5 0%, #FFFFFF 50%, #DCFCE7 100%)',
      };
    case 'MMPS_ROYAL':
    default:
      return {
        primary: '#0B1D51',
        secondary: '#D90429',
        gold: '#B45309',
        accentBg: '#EFF6FF',
        lightBorder: '#BFDBFE',
        borderOuter: '#0B1D51',
        borderInner: '#D90429',
        badgeBg: '#D90429',
        badgeText: '#FFFFFF',
        paperBg: '#F8FAFF',
        paperTintGradient:
          'linear-gradient(135deg, #EFF6FF 0%, #FFFDF9 50%, #FFF1F2 100%)',
        headerBannerBg:
          'linear-gradient(135deg, #E0E7FF 0%, #FFFFFF 50%, #FFE4E6 100%)',
      };
  }
}

export function getDocumentFontFamily(fontStyle?: DocumentFontStyle): string {
  switch (fontStyle) {
    case 'SANS_MODERN':
      return '"Plus Jakarta Sans", "DM Sans", "Noto Sans Devanagari", system-ui, sans-serif';
    case 'ROYAL_CALLIGRAPHY':
      return '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, "Noto Serif Devanagari", serif';
    case 'EXECUTIVE_BOOK':
      return 'Garamond, Baskerville, "Baskerville Old Face", "Hoefler Text", Georgia, "Noto Serif Devanagari", serif';
    case 'MONO_LEDGER':
      return '"JetBrains Mono", "Courier New", Consolas, "Noto Sans Devanagari", monospace';
    case 'HINDI_DEVANAGARI_BOLD':
      return '"Noto Sans Devanagari", "Plus Jakarta Sans", Mangal, system-ui, sans-serif';
    case 'SERIF_FORMAL':
    default:
      return 'Georgia, "Times New Roman", "Noto Serif Devanagari", serif';
  }
}

export function getPageSizeCss(paperSize: PrintStudioConfig['paperSize']): string {
  switch (paperSize) {
    case 'A4_LANDSCAPE':
      return 'A4 landscape';
    case 'A5_PORTRAIT':
      return 'A5 portrait';
    case 'LEGAL_PORTRAIT':
      return 'legal portrait';
    case 'A4_PORTRAIT':
    default:
      return 'A4 portrait';
  }
}

interface DocumentPaperCanvasProps {
  config: PrintStudioConfig;
  settings: SchoolSettings;
  logoSrc: string;
  refNo: string;
  issueDate: string;
  docTitleEn: string;
  docTitleHi?: string;
  docSubtitle?: string;
  qrPayload?: string;
  studentPhotoSrc?: string;
  children: React.ReactNode;
  hideFooter?: boolean;
  compactMode?: boolean;
}

export const CornerOrnament: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
  color?: string;
  accent?: string;
  accentColor?: string;
}> = ({ position, color = '#0B1D51', accent, accentColor }) => {
  const effectiveAccent = accentColor || accent || '#D97706';
  const posClass =
    position === 'tl'
      ? 'top-2 left-2'
      : position === 'tr'
      ? 'top-2 right-2 rotate-90'
      : position === 'bl'
      ? 'bottom-2 left-2 -rotate-90'
      : 'bottom-2 right-2 rotate-180';

  return (
    <svg
      className={`pointer-events-none absolute w-9 h-9 ${posClass} z-10`}
      viewBox="0 0 40 40"
      fill="none"
    >
      <path d="M2 38 V6 Q2 2 6 2 H38" stroke={color} strokeWidth="2.5" />
      <path d="M7 32 V10 Q7 7 10 7 H32" stroke={effectiveAccent} strokeWidth="1.5" />
      <circle cx="6" cy="6" r="2.6" fill={effectiveAccent} />
      <circle cx="13" cy="6" r="1.4" fill={color} />
      <circle cx="6" cy="13" r="1.4" fill={color} />
    </svg>
  );
};

export const SchoolStampSvg: React.FC<{
  schoolName?: string;
  color?: string;
  size?: number;
  sealSrc?: string;
  signatureSrc?: string;
}> = ({ color = '#1E3A8A', size = 68, sealSrc, signatureSrc }) => {
  if (sealSrc || signatureSrc) {
    return (
      <div className="inline-flex items-end justify-center gap-2 select-none">
        {sealSrc && (
          <img
            src={sealSrc}
            alt="Official Seal"
            className="h-14 w-auto max-w-[110px] object-contain mix-blend-multiply"
            referrerPolicy="no-referrer"
          />
        )}
        {signatureSrc && (
          <img
            src={signatureSrc}
            alt="Principal Signature"
            className="h-11 w-auto max-w-[120px] object-contain mix-blend-multiply"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="select-none opacity-85"
      fill="none"
    >
      <circle cx="50" cy="50" r="46" stroke={color} strokeWidth="2.5" strokeDasharray="3 2" />
      <circle cx="50" cy="50" r="41" stroke={color} strokeWidth="1.5" />
      <circle cx="50" cy="50" r="26" stroke={color} strokeWidth="1.2" />
      <text
        x="50"
        y="30"
        textAnchor="middle"
        fill={color}
        fontSize="7.5"
        fontWeight="900"
        letterSpacing="0.8"
      >
        MADANI MEMORIAL
      </text>
      <text
        x="50"
        y="46"
        textAnchor="middle"
        fill={color}
        fontSize="7"
        fontWeight="900"
      >
        OFFICIAL SEAL
      </text>
      <text
        x="50"
        y="57"
        textAnchor="middle"
        fill={color}
        fontSize="6.5"
        fontWeight="800"
      >
        VERIFIED
      </text>
      <text
        x="50"
        y="76"
        textAnchor="middle"
        fill={color}
        fontSize="7"
        fontWeight="800"
      >
        NAGORA (M.P.)
      </text>
    </svg>
  );
};

const CornerFlourish = CornerOrnament;

export const DocumentPaperCanvas: React.FC<DocumentPaperCanvasProps> = ({
  config,
  settings,
  logoSrc,
  refNo,
  issueDate,
  docTitleEn,
  docTitleHi,
  docSubtitle,
  qrPayload,
  studentPhotoSrc,
  children,
  hideFooter = false,
  compactMode = false,
}) => {
  const scopeId = useId().replace(/:/g, '');
  const palette = getDocumentThemePalette(config.colorTheme);
  const schoolName = settings.schoolName || 'Madani Memorial Public School';
  const schoolAddress =
    settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454660';
  const affiliation = settings.affiliationNo || 'MP Board Recognized';
  const uDise = settings.uDiseCode || '23240100101';

  // Compute customizable Logo & Banner dimensions (never clipped or stretched)
  const baseLogoPx = compactMode
    ? 46
    : config.logoSize === 'LG'
    ? 74
    : config.logoSize === 'SM'
    ? 48
    : 60;
  const logoZoom = Math.min(180, Math.max(40, config.logoZoomPct ?? 100)) / 100;
  const computedLogoPx = Math.round(baseLogoPx * logoZoom);

  const baseBannerHeightPx = compactMode ? 54 : 82;
  const bannerZoom = Math.min(160, Math.max(50, config.bannerZoomPct ?? 100)) / 100;
  const computedBannerHeightPx = Math.round(baseBannerHeightPx * bannerZoom);

  const headerLogoOpacity = Math.min(1, Math.max(0.15, config.headerLogoOpacity ?? 1));
  const useTransparentBlend = config.logoTransparentBlend !== false;
  const logoBannerMode = config.logoBannerMode || 'CREST_AND_BANNER';

  const watermarkSizePx = Math.min(
    500,
    Math.max(120, config.watermarkSizePx ?? (compactMode ? 220 : 320))
  );
  const fontSizePct = Math.min(150, Math.max(75, config.fontSizePct ?? 100));
  const contentZoomPct = Math.min(140, Math.max(65, config.contentZoomPct ?? 100));
  const lineHeightScale = Math.min(2.4, Math.max(1.15, config.lineHeightScale ?? 1.6));
  const pagePaddingPx = compactMode
    ? Math.max(12, Math.round((config.pagePaddingPx ?? 28) * 0.58))
    : Math.min(56, Math.max(10, config.pagePaddingPx ?? 28));

  const paperAspectClass =
    config.paperSize === 'A4_LANDSCAPE'
      ? 'max-w-[1060px] min-h-[690px]'
      : config.paperSize === 'A5_PORTRAIT'
      ? 'max-w-[560px] min-h-[680px]'
      : config.paperSize === 'LEGAL_PORTRAIT'
      ? 'max-w-[794px] min-h-[1120px]'
      : 'max-w-[794px] min-h-[980px]';

  const qrValue =
    qrPayload ||
    `https://mmpsnagora.in/?verify_ref=${encodeURIComponent(
      refNo
    )}&school=MMPS_NAGORA&doc=${encodeURIComponent(docTitleEn)}&date=${encodeURIComponent(
      issueDate
    )}`;

  const guillocheClass =
    config.colorTheme === 'CLASSIC_BW'
      ? 'bg-white'
      : config.colorTheme === 'GOLD_NAVY' || config.colorTheme === 'SAFFRON_PATRIOTIC'
      ? 'doc-guilloche-gold'
      : config.colorTheme === 'EMERALD_GOLD' || config.colorTheme === 'TEAL_ACADEMIC'
      ? 'doc-guilloche-emerald'
      : 'doc-guilloche-blue';

  // Scoped table & typography styling based on config.tableStyle & config.tableCellPadding
  const tableStyle = config.tableStyle || 'ROYAL_GRID';
  const cellPad =
    config.tableCellPadding === 'COMPACT'
      ? '3px 6px'
      : config.tableCellPadding === 'RELAXED'
      ? '8px 12px'
      : '5px 8px';

  const scopedCss = `
    .mmps-doc-scope-${scopeId} {
      font-family: ${getDocumentFontFamily(config.fontStyle)};
    }
    .mmps-doc-scope-${scopeId} .mmps-doc-body-content {
      font-size: ${((fontSizePct / 100) * (compactMode ? 11.5 : 13.5)).toFixed(2)}px;
      line-height: ${lineHeightScale};
      zoom: ${(contentZoomPct / 100).toFixed(2)};
    }
    .mmps-doc-scope-${scopeId} table {
      width: 100%;
      border-collapse: collapse;
      background-color: transparent !important;
    }
    .mmps-doc-scope-${scopeId} thead,
    .mmps-doc-scope-${scopeId} tbody,
    .mmps-doc-scope-${scopeId} tfoot,
    .mmps-doc-scope-${scopeId} tr,
    .mmps-doc-scope-${scopeId} th,
    .mmps-doc-scope-${scopeId} td {
      background-color: transparent !important;
    }
    .mmps-doc-scope-${scopeId} table th,
    .mmps-doc-scope-${scopeId} table td {
      padding: ${cellPad} !important;
      ${
        tableStyle === 'MINIMAL_CLEAN'
          ? `border: none !important; border-bottom: 1px solid #cbd5e1 !important;`
          : tableStyle === 'BOLD_BOX'
          ? `border: 2px solid ${palette.primary} !important;`
          : `border: 1px solid #94a3b8 !important;`
      }
    }
    .mmps-doc-scope-${scopeId} table thead tr,
    .mmps-doc-scope-${scopeId} table thead th {
      background-color: rgba(11, 29, 81, 0.05) !important;
      color: ${palette.primary} !important;
    }
    ${
      tableStyle === 'STRIPED_LEDGER'
        ? `.mmps-doc-scope-${scopeId} table tbody tr:nth-child(even) td { background-color: rgba(11, 29, 81, 0.03) !important; }`
        : ''
    }
  `;

  // Helper to render the Vector School Title block (used in CREST_AND_TEXT, DUAL_CREST_TEXT, or ROYAL_BANNER_TEXT)
  const renderVectorSchoolTitle = (align: 'center' | 'left' = 'center') => (
    <div className={`min-w-0 flex-1 ${align === 'center' ? 'text-center' : 'text-left'}`}>
      <div
        className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest"
        style={{ color: palette.secondary }}
      >
        {affiliation} · UDISE: {uDise}
      </div>
      <div
        className="text-lg sm:text-2xl font-black uppercase tracking-tight leading-tight mt-0.5"
        style={{ color: palette.primary }}
      >
        {schoolName}
      </div>
      {config.docLang !== 'EN' && (
        <div
          className="text-xs sm:text-sm font-extrabold leading-snug mt-0.5"
          style={{ color: palette.secondary }}
        >
          मदनी मेमोरियल पब्लिक स्कूल, नागोरा (बदनावर, धार - म.प्र.)
        </div>
      )}
      <div className="text-[10.5px] sm:text-xs font-bold text-slate-700 mt-0.5 leading-snug">
        {schoolAddress}
        {settings.phone ? ` · Ph: ${settings.phone}` : ''}
      </div>
    </div>
  );

  // Helper to render Circular Crest Logo without clipping
  const renderCircularCrest = () => {
    if (!config.showLogo || !logoSrc || logoBannerMode === 'BANNER_ONLY') return null;
    return (
      <div
        className={`rounded-full p-1 border-2 shrink-0 flex items-center justify-center ${
          useTransparentBlend ? 'bg-transparent' : 'bg-white shadow-xs'
        }`}
        style={{
          borderColor: palette.gold,
          opacity: headerLogoOpacity,
        }}
      >
        <img
          src={logoSrc}
          alt={schoolName}
          style={{
            width: `${computedLogoPx}px`,
            height: `${computedLogoPx}px`,
          }}
          className={`rounded-full object-contain shrink-0 ${
            useTransparentBlend ? 'mix-blend-multiply' : ''
          }`}
          referrerPolicy="no-referrer"
        />
      </div>
    );
  };

  // Helper to render the Banner Image or Vector Title without clipping or stretching
  const renderBannerOrTitle = (align: 'center' | 'left' = 'center') => {
    if (
      config.headerLayout === 'ROYAL_BANNER_TEXT' ||
      logoBannerMode === 'CREST_AND_TEXT' ||
      logoBannerMode === 'DUAL_CREST_TEXT'
    ) {
      return renderVectorSchoolTitle(align);
    }
    return (
      <div className="min-w-0 flex-1 flex flex-col items-center justify-center">
        <img
          src={DEFAULT_SCHOOL_CREST}
          alt={schoolName}
          style={{
            height: `${computedBannerHeightPx}px`,
            opacity: headerLogoOpacity,
          }}
          className={`w-full max-w-full object-contain ${
            useTransparentBlend
              ? 'mix-blend-multiply bg-transparent'
              : 'bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs'
          }`}
          referrerPolicy="no-referrer"
        />
        <p className="text-[10.5px] sm:text-xs font-semibold text-slate-700 mt-1 text-center leading-tight">
          {schoolAddress}
          {settings.phone ? ` • Mob: ${settings.phone}` : ''}
          {settings.email ? ` • Email: ${settings.email}` : ''}
        </p>
      </div>
    );
  };

  return (
    <div
      className={`mmps-print-sheet mmps-doc-scope-${scopeId} relative mx-auto w-full ${paperAspectClass} ${guillocheClass} text-slate-900 shadow-md print:shadow-none overflow-hidden select-text`}
      style={{
        background: config.colorTheme === 'CLASSIC_BW' ? '#FFFFFF' : palette.paperTintGradient,
      }}
    >
      <style>{scopedCss}</style>

      {/* ================================================================= */}
      {/* 1. BORDER STYLES                                                  */}
      {/* ================================================================= */}
      {config.borderStyle === 'ROYAL_DOUBLE' && (
        <>
          <div
            className="pointer-events-none absolute inset-2 z-10"
            style={{
              border: `3.5px solid ${palette.borderOuter}`,
              boxShadow: `inset 0 0 0 3px #FFFFFF, inset 0 0 0 5px ${palette.borderInner}`,
            }}
          />
          <CornerFlourish position="tl" color={palette.borderOuter} accent={palette.borderInner} />
          <CornerFlourish position="tr" color={palette.borderOuter} accent={palette.borderInner} />
          <CornerFlourish position="bl" color={palette.borderOuter} accent={palette.borderInner} />
          <CornerFlourish position="br" color={palette.borderOuter} accent={palette.borderInner} />
        </>
      )}

      {config.borderStyle === 'GOLD_ORNAMENTAL' && (
        <>
          <div
            className="pointer-events-none absolute inset-2.5 z-10"
            style={{
              border: `4px double ${palette.gold}`,
              outline: `2px solid ${palette.primary}`,
              outlineOffset: '-7px',
            }}
          />
          <CornerFlourish position="tl" color={palette.gold} accent={palette.primary} />
          <CornerFlourish position="tr" color={palette.gold} accent={palette.primary} />
          <CornerFlourish position="bl" color={palette.gold} accent={palette.primary} />
          <CornerFlourish position="br" color={palette.gold} accent={palette.primary} />
        </>
      )}

      {config.borderStyle === 'VINTAGE_SCROLL' && (
        <>
          <div
            className="pointer-events-none absolute inset-2 z-10 rounded-lg"
            style={{
              border: `3px solid ${palette.primary}`,
              boxShadow: `inset 0 0 0 4px ${palette.paperBg}, inset 0 0 0 6px ${palette.gold}`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-4 z-10 rounded"
            style={{
              border: `1.5px dashed ${palette.gold}`,
            }}
          />
          <CornerFlourish position="tl" color={palette.gold} accent={palette.secondary} />
          <CornerFlourish position="tr" color={palette.gold} accent={palette.secondary} />
          <CornerFlourish position="bl" color={palette.gold} accent={palette.secondary} />
          <CornerFlourish position="br" color={palette.gold} accent={palette.secondary} />
        </>
      )}

      {config.borderStyle === 'HERITAGE_FILIGREE' && (
        <>
          <div
            className="pointer-events-none absolute inset-2 z-10"
            style={{
              border: `4px solid ${palette.primary}`,
              boxShadow: `inset 0 0 0 2px #FFFFFF, inset 0 0 0 4px ${palette.secondary}, inset 0 0 0 7px #FFFFFF, inset 0 0 0 9px ${palette.gold}`,
            }}
          />
          <CornerFlourish position="tl" color={palette.secondary} accent={palette.gold} />
          <CornerFlourish position="tr" color={palette.secondary} accent={palette.gold} />
          <CornerFlourish position="bl" color={palette.secondary} accent={palette.gold} />
          <CornerFlourish position="br" color={palette.secondary} accent={palette.gold} />
        </>
      )}

      {config.borderStyle === 'MODERN_EXECUTIVE' && (
        <>
          <div
            className="pointer-events-none absolute top-0 inset-x-0 h-3 z-10"
            style={{
              background: `linear-gradient(90deg, ${palette.primary} 0%, ${palette.secondary} 60%, ${palette.gold} 100%)`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-2 z-10"
            style={{ border: `1.5px solid ${palette.borderOuter}` }}
          />
          <div
            className="pointer-events-none absolute bottom-0 inset-x-0 h-2.5 z-10"
            style={{
              background: `linear-gradient(90deg, ${palette.secondary} 0%, ${palette.primary} 100%)`,
            }}
          />
        </>
      )}

      {config.borderStyle === 'TRICOLOR_ACADEMIC' && (
        <div
          className="pointer-events-none absolute inset-2 z-10"
          style={{
            border: '3px solid #FF9933',
            boxShadow: 'inset 0 0 0 3px #FFFFFF, inset 0 0 0 6px #138808',
          }}
        />
      )}

      {config.borderStyle === 'MINIMAL_LETTERHEAD' && (
        <div
          className="pointer-events-none absolute top-0 inset-x-0 h-2 z-10"
          style={{ backgroundColor: palette.primary }}
        />
      )}

      {/* ================================================================= */}
      {/* 2. WATERMARK LAYER (Logo / Diagonal Text / Both / Tiled Security) */}
      {/* ================================================================= */}
      {config.watermarkMode !== 'NONE' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-30 mix-blend-multiply">
          {(config.watermarkMode === 'LOGO' || config.watermarkMode === 'BOTH') && logoSrc && (
            <img
              src={logoSrc}
              alt=""
              style={{
                opacity: config.watermarkOpacity,
                width: `${watermarkSizePx}px`,
                height: `${watermarkSizePx}px`,
              }}
              className="object-contain rounded-full select-none mix-blend-multiply"
              referrerPolicy="no-referrer"
            />
          )}

          {(config.watermarkMode === 'TEXT' || config.watermarkMode === 'BOTH') &&
            config.watermarkText && (
              <div
                style={{
                  opacity:
                    config.watermarkMode === 'BOTH'
                      ? Math.min(config.watermarkOpacity * 1.15, 0.3)
                      : config.watermarkOpacity * 1.35,
                  color: palette.primary,
                }}
                className="absolute -rotate-32 text-center font-black uppercase tracking-[0.22em] text-2xl sm:text-3xl whitespace-nowrap select-none"
              >
                {config.watermarkText}
              </div>
            )}

          {config.watermarkMode === 'TILED_TEXT' && config.watermarkText && (
            <div
              style={{
                opacity: Math.min(config.watermarkOpacity * 1.1, 0.25),
                color: palette.primary,
              }}
              className="absolute inset-0 grid grid-cols-2 sm:grid-cols-3 gap-10 p-8 -rotate-18 items-center justify-items-center select-none"
            >
              {Array.from({ length: 15 }).map((_, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-extrabold uppercase tracking-widest whitespace-nowrap"
                >
                  {config.watermarkText}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. FOREGROUND CONTENT CONTAINER                                   */}
      {/* ================================================================= */}
      <div
        className="relative z-20 flex flex-col justify-between h-full"
        style={{
          padding: `${pagePaddingPx}px`,
          minHeight: compactMode ? 'auto' : 'inherit',
        }}
      >
        <div>
          {/* SCHOOL HEADER BLOCK */}
          <header
            className="pb-3 mb-3 rounded-xl px-3.5 pt-2.5"
            style={{
              background: palette.headerBannerBg,
              borderBottom: `2.5px solid ${palette.primary}`,
              boxShadow: `0 2px 0 0 ${palette.borderInner}`,
            }}
          >
            {/* Top Tiny Meta Row (Affiliation & UDISE) */}
            <div className="flex flex-wrap items-center justify-between text-[10px] font-bold tracking-wide uppercase mb-1.5 text-slate-600">
              <span>Recognized by M.P. Board ({affiliation})</span>
              <span>Affiliation: {settings.affiliationNo || 'MPBSE'}</span>
              <span>UDISE+: {uDise}</span>
            </div>

            {config.headerLayout === 'CENTERED' ||
            config.headerLayout === 'ROYAL_BANNER_TEXT' ? (
              <div className="flex flex-col items-center text-center gap-1.5">
                <div className="flex items-center justify-center gap-3 w-full">
                  {renderCircularCrest()}
                  {renderBannerOrTitle('center')}
                  {logoBannerMode === 'DUAL_CREST_TEXT' && renderCircularCrest()}
                </div>
              </div>
            ) : config.headerLayout === 'LEFT_LOGO' ? (
              <div className="flex items-center gap-3.5">
                {renderCircularCrest()}
                {renderBannerOrTitle('left')}
              </div>
            ) : config.headerLayout === 'DUAL_EMBLEM' ? (
              <div className="flex items-center justify-between gap-3">
                {renderCircularCrest()}
                {renderBannerOrTitle('center')}
                {config.showQrVerify && (
                  <div className="shrink-0 p-1 border border-slate-300 bg-white rounded">
                    <QRCodeSVG value={qrValue} size={compactMode ? 44 : 56} />
                  </div>
                )}
              </div>
            ) : (
              // COMPACT strip header — responsive flex so logo & banner never clip in tables
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 pb-1">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {renderCircularCrest()}
                  {renderBannerOrTitle('left')}
                </div>
                <div className="text-right text-[10px] font-mono text-slate-600 shrink-0">
                  <div>UDISE: {uDise}</div>
                  <div>Session: {settings.activeAcademicYear || '2026-27'}</div>
                </div>
              </div>
            )}

            {/* Reference Number & Date Ribbon */}
            <div
              className="mt-2.5 pt-1.5 border-t border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
              style={{ color: palette.primary }}
            >
              <div>
                <span className="font-semibold text-slate-500">Ref. No. / क्रमांक: </span>
                <strong className="font-bold">{refNo}</strong>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Session / सत्र: </span>
                <strong className="font-bold">{settings.activeAcademicYear || '2026-27'}</strong>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Date / दिनांक: </span>
                <strong className="font-bold">{formatDateDMY(issueDate)}</strong>
              </div>
            </div>
          </header>

          {/* DOCUMENT TITLE BANNER & OPTIONAL STUDENT PHOTO */}
          {docTitleEn && (
            <div className="my-3 flex items-center justify-between gap-4">
              <div className="flex-1 text-center">
                <div
                  className="inline-block px-5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase tracking-wider shadow-2xs"
                  style={{
                    backgroundColor: palette.badgeBg,
                    color: palette.badgeText,
                    border: `1.5px solid ${palette.gold}`,
                  }}
                >
                  {config.docLang === 'HI' && docTitleHi ? docTitleHi : docTitleEn}
                </div>
                {config.docLang === 'BILINGUAL' && docTitleHi && (
                  <div
                    className="text-xs font-bold mt-1"
                    style={{ color: palette.primary }}
                  >
                    {docTitleHi}
                  </div>
                )}
                {docSubtitle && (
                  <div className="text-[11px] text-slate-600 font-medium mt-0.5">
                    {docSubtitle}
                  </div>
                )}
              </div>

              {config.showStudentPhoto && studentPhotoSrc && (
                <div
                  className="shrink-0 w-20 h-24 rounded-lg overflow-hidden border-2 bg-white shadow-2xs flex items-center justify-center"
                  style={{ borderColor: palette.primary }}
                >
                  <img
                    src={studentPhotoSrc}
                    alt="Recipient"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
            </div>
          )}

          {/* MAIN DOCUMENT BODY CONTENT (with live Content Zoom, Font Scale & Line Spacing) */}
          <div className="mmps-doc-body-content relative z-10 text-slate-900">
            {children}
          </div>
        </div>

        {/* ================================================================= */}
        {/* 4. FOOTER: QR VERIFY, OFFICIAL SEAL & SIGNATURES                  */}
        {/* ================================================================= */}
        {!hideFooter && (
          <footer className="mt-6 pt-4 border-t border-slate-300">
            <div className="grid grid-cols-3 items-end gap-4 text-center">
              {/* Left Column: Class Teacher / Clerk or QR */}
              <div className="flex flex-col items-center">
                {config.showQrVerify && config.headerLayout !== 'DUAL_EMBLEM' && (
                  <div className="mb-2 flex flex-col items-center">
                    <div className="p-1 bg-white border border-slate-300 rounded shadow-2xs">
                      <QRCodeSVG value={qrValue} size={compactMode ? 46 : 56} />
                    </div>
                    <span className="text-[8.5px] font-mono text-slate-500 mt-0.5">
                      Scan to Verify • {refNo}
                    </span>
                  </div>
                )}
                {config.showSignatures && (
                  <div className="w-full pt-5">
                    <div className="w-32 mx-auto border-t border-slate-700 pt-1 text-[11px] font-bold text-slate-800">
                      {config.leftSignLabel || 'Clerk / In-Charge'}
                    </div>
                  </div>
                )}
              </div>

              {/* Center Column: School Round Stamp / Seal */}
              <div className="flex flex-col items-center justify-end">
                {config.showSchoolStamp && settings.principalSealPath ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={settings.principalSealPath}
                      alt="Official School Seal"
                      className="h-16 sm:h-20 w-auto max-w-[140px] object-contain select-none mix-blend-multiply"
                      referrerPolicy="no-referrer"
                    />
                    <span className="text-[9.5px] font-bold text-slate-600 mt-0.5">
                      {config.centerSignLabel || 'Official Seal'}
                    </span>
                  </div>
                ) : (
                  <div className="h-16 sm:h-20 w-28 flex items-end justify-center">
                    {config.showSignatures && (
                      <span className="text-[9.5px] font-semibold text-slate-400 border-t border-dashed border-slate-300 pt-1 w-full text-center">
                        {config.centerSignLabel || 'Official Seal'}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Principal Signature */}
              <div className="flex flex-col items-center justify-end">
                {config.showSignatures && (
                  <div className="w-full flex flex-col items-center">
                    {settings.principalSignaturePath ? (
                      <img
                        src={settings.principalSignaturePath}
                        alt="Principal Signature"
                        className="h-11 sm:h-13 w-auto max-w-[140px] object-contain mb-0.5 select-none mix-blend-multiply"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="h-11 sm:h-13" />
                    )}
                    <div
                      className="w-40 mx-auto border-t-2 pt-1 text-[11px] font-extrabold"
                      style={{ borderColor: palette.primary, color: palette.primary }}
                    >
                      {config.rightSignLabel || 'Principal / प्रधानाचार्य'}
                    </div>
                    <div className="text-[9.5px] text-slate-600 font-semibold">
                      {schoolName}, Nagora
                    </div>
                  </div>
                )}
              </div>
            </div>

            {config.footerTagline && (
              <div className="mt-3 pt-1.5 border-t border-slate-200 text-center text-[9.5px] text-slate-500 font-medium">
                {config.footerTagline}
              </div>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
