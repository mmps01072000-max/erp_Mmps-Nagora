import React, { useId } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DocumentColorTheme,
  DocumentFontStyle,
  PrintStudioConfig,
  SchoolSettings,
} from '../types/erp';
import { DEFAULT_SCHOOL_CREST, formatDateDMY } from '../lib/mediaUtils';
import { getPaperSizeScaleMultiplier, resolveBrandSizing } from '../lib/brandSizingUtils';

export const DEFAULT_PRINT_STUDIO_CONFIG: PrintStudioConfig = {
  borderStyle: 'ROYAL_DOUBLE',
  headerLayout: 'CENTERED',
  showLogo: true,
  logoSize: 'MD',
  logoBannerMode: 'CREST_AND_BANNER',
  logoZoomPct: 100,
  bannerZoomPct: 100,
  bannerWidthPct: 100,
  bannerFitMode: 'STRETCH',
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
  fourthSignLabel: 'Exam Controller / परीक्षा नियंत्रक',
  signatureColumns: 3,
  sealSizePx: 72,
  signatureHeightPx: 48,
  stampCustomTopText: 'MADANI MEMORIAL',
  stampCustomBottomText: 'NAGORA (M.P.)',
  footerTagline:
    'This is an official computer-generated document issued by Madani Memorial Public School, Nagora (Dhar, M.P.).',
  schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नागोरा (बदनावर, धार - म.प्र.)',
  topBlessingLine: '॥ विद्या ददाति विनयम् • Education With Values ॥',
  showTopBlessingLine: false,
  showTopMetaRow: true,
  topMetaLeftText: '',
  topMetaCenterText: '',
  topMetaRightText: '',
  showRefDateRibbon: true,
  refNoLabel: 'Ref. No. / क्रमांक:',
  sessionLabel: 'Session / सत्र:',
  dateLabel: 'Date / दिनांक:',
  headerTitleScalePct: 100,
  titleBadgeStyle: 'PILL',
  useCustomColors: false,
  customPrimaryColor: '#0B1D51',
  customSecondaryColor: '#D90429',
  customGoldColor: '#B45309',
  customPaperBg: '#FFFFFF',
  headerGradientEnabled: false,
  headerGradientFrom: '#0B1D51',
  headerGradientTo: '#D90429',
  headerTextColor: '#FFFFFF',
  borderThicknessPx: 3.5,
  watermarkAngleDeg: -32,
  qrSizePx: 54,
  qrPosition: 'FOOTER_LEFT',
  useUploadedBannerImage: true,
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
  topText?: string;
  bottomText?: string;
}> = ({
  color = '#1E3A8A',
  size = 68,
  sealSrc,
  signatureSrc,
  topText = 'MADANI MEMORIAL',
  bottomText = 'NAGORA (M.P.)',
}) => {
  if (sealSrc || signatureSrc) {
    return (
      <div className="inline-flex items-end justify-center gap-2 select-none">
        {sealSrc && (
          <img
            src={sealSrc}
            alt="Official Seal"
            style={{ height: `${Math.min(130, Math.max(36, size))}px` }}
            className="w-auto max-w-[140px] object-contain mix-blend-multiply"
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
        fontSize="7.2"
        fontWeight="900"
        letterSpacing="0.6"
      >
        {topText}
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
        {bottomText}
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
  const basePalette = getDocumentThemePalette(config.colorTheme);
  const palette: ThemePalette = config.useCustomColors
    ? {
        ...basePalette,
        primary: config.customPrimaryColor || basePalette.primary,
        secondary: config.customSecondaryColor || basePalette.secondary,
        gold: config.customGoldColor || basePalette.gold,
        borderOuter: config.customPrimaryColor || basePalette.borderOuter,
        borderInner: config.customSecondaryColor || basePalette.borderInner,
        badgeBg: config.customSecondaryColor || basePalette.badgeBg,
        paperBg: config.customPaperBg || basePalette.paperBg,
        paperTintGradient: config.customPaperBg || basePalette.paperTintGradient,
      }
    : basePalette;
  const schoolName = settings.schoolName || 'Madani Memorial Public School';
  const schoolNameHi =
    config.schoolNameHi !== undefined && config.schoolNameHi.trim().length > 0
      ? config.schoolNameHi
      : 'मदनी मेमोरियल पब्लिक स्कूल, नागोरा (बदनावर, धार - म.प्र.)';
  const schoolAddress =
    settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001';
  const affiliation = settings.affiliationNo || 'MP Board Recognized';
  const uDise = settings.uDiseCode || '23240100101';

  // Compute customizable Logo & Banner dimensions scaled automatically to each document's paper size
  const brandSizing = resolveBrandSizing(settings);
  const paperScale = getPaperSizeScaleMultiplier(config.paperSize, compactMode);
  const sizeTierMult = config.logoSize === 'LG' ? 1.15 : config.logoSize === 'SM' ? 0.82 : 1.0;
  const logoZoom = Math.min(180, Math.max(40, config.logoZoomPct ?? 100)) / 100;
  const computedLogoPx = Math.round(
    brandSizing.docLogoPx * paperScale.logoMult * sizeTierMult * logoZoom
  );

  const bannerZoom = Math.min(180, Math.max(50, config.bannerZoomPct ?? 100)) / 100;
  const computedBannerHeightPx = Math.round(
    brandSizing.docHeightPx * paperScale.heightMult * bannerZoom
  );
  const computedBannerWidthPct = Math.min(
    100,
    Math.max(45, config.bannerWidthPct ?? brandSizing.docWidthPct)
  );
  const effectiveBannerFit = config.bannerFitMode || brandSizing.docFitMode;

  const headerLogoOpacity = Math.min(1, Math.max(0.15, config.headerLogoOpacity ?? 1));
  const useTransparentBlend = config.logoTransparentBlend !== false;
  const logoBannerMode = config.logoBannerMode || 'CREST_AND_BANNER';

  const watermarkSizePx = Math.min(
    560,
    Math.max(50, config.watermarkSizePx ?? (compactMode ? 220 : 320))
  );
  const watermarkAngleDeg = Math.min(60, Math.max(-60, config.watermarkAngleDeg ?? -32));
  const fontSizePct = Math.min(150, Math.max(75, config.fontSizePct ?? 100));
  const contentZoomPct = Math.min(140, Math.max(65, config.contentZoomPct ?? 100));
  const lineHeightScale = Math.min(2.4, Math.max(1.15, config.lineHeightScale ?? 1.6));
  const headerTitleScale = Math.min(150, Math.max(75, config.headerTitleScalePct ?? 100)) / 100;
  const borderThickness = Math.min(8, Math.max(1, config.borderThicknessPx ?? 3.5));
  const qrSizePx = compactMode
    ? Math.min(54, Math.max(36, Math.round((config.qrSizePx ?? 54) * 0.82)))
    : Math.min(88, Math.max(38, config.qrSizePx ?? 54));
  const sealSizePx = Math.min(130, Math.max(44, config.sealSizePx ?? 72));
  const signatureHeightPx = Math.min(80, Math.max(26, config.signatureHeightPx ?? 48));
  const signatureCols: 2 | 3 | 4 = config.signatureColumns || 3;
  const pagePaddingPx = compactMode
    ? Math.max(12, Math.round((config.pagePaddingPx ?? 28) * 0.58))
    : Math.min(56, Math.max(10, config.pagePaddingPx ?? 28));
  const padTop = config.marginTopPx ?? pagePaddingPx;
  const padRight = config.marginRightPx ?? pagePaddingPx;
  const padBottom = config.marginBottomPx ?? pagePaddingPx;
  const padLeft = config.marginLeftPx ?? pagePaddingPx;
  const headerIsGradient = Boolean(config.headerGradientEnabled);
  const headerBgStyle = headerIsGradient
    ? `linear-gradient(135deg, ${config.headerGradientFrom || palette.primary} 0%, ${
        config.headerGradientTo || palette.secondary
      } 100%)`
    : palette.headerBannerBg;
  const headerPrimaryTextColor = headerIsGradient
    ? config.headerTextColor || '#FFFFFF'
    : palette.primary;
  const headerSecondaryTextColor = headerIsGradient
    ? 'rgba(255,255,255,0.92)'
    : palette.secondary;
  const headerMutedTextColor = headerIsGradient
    ? 'rgba(255,255,255,0.82)'
    : '#475569';
  const rawLogoPath = settings.logoPath || '';
  const bannerImgSrc =
    config.useUploadedBannerImage !== false &&
    (rawLogoPath.startsWith('data:image/') ||
      rawLogoPath.startsWith('https://') ||
      rawLogoPath.startsWith('http://'))
      ? rawLogoPath
      : DEFAULT_SCHOOL_CREST;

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
        style={{ color: headerSecondaryTextColor }}
      >
        {affiliation} · UDISE: {uDise}
      </div>
      <div
        className="font-black uppercase tracking-tight leading-tight mt-0.5"
        style={{
          color: headerPrimaryTextColor,
          fontSize: `${Math.round(22 * headerTitleScale)}px`,
        }}
      >
        {schoolName}
      </div>
      {config.docLang !== 'EN' && (
        <div
          className="font-extrabold leading-snug mt-0.5"
          style={{
            color: headerSecondaryTextColor,
            fontSize: `${Math.round(13.5 * headerTitleScale)}px`,
          }}
        >
          {schoolNameHi}
        </div>
      )}
      <div
        className="text-[10.5px] sm:text-xs font-bold mt-0.5 leading-snug"
        style={{ color: headerMutedTextColor }}
      >
        {schoolAddress}
        {settings.phone ? ` · Ph: ${settings.phone}` : ''}
      </div>
    </div>
  );

  // Helper to render Circular Crest Logo without clipping
  const renderCircularCrest = () => {
    if (!config.showLogo || !logoSrc) return null;
    return (
      <div
        className={`rounded-full p-1 border-2 shrink-0 flex items-center justify-center ${
          useTransparentBlend && !headerIsGradient ? 'bg-transparent' : 'bg-white shadow-xs'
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
            useTransparentBlend && !headerIsGradient ? 'mix-blend-multiply' : ''
          }`}
          referrerPolicy="no-referrer"
        />
      </div>
    );
  };

  // Helper to render the Banner Image or Vector Title without clipping or stretching
  const renderBannerOrTitle = (align: 'center' | 'left' = 'center') => {
    if (logoBannerMode === 'CREST_AND_TEXT' || logoBannerMode === 'DUAL_CREST_TEXT') {
      return renderVectorSchoolTitle(align);
    }
    return (
      <div
        className={`min-w-0 flex-1 flex flex-col justify-center ${
          align === 'center' ? 'items-center' : 'items-start'
        }`}
      >
        <div
          style={{ width: `${computedBannerWidthPct}%` }}
          className={
            headerIsGradient
              ? 'flex items-center justify-center bg-white/98 px-3 py-1.5 rounded-xl border border-amber-300 shadow-xs max-w-full'
              : 'flex items-center justify-center max-w-full'
          }
        >
          <img
            src={bannerImgSrc}
            alt={schoolName}
            style={{
              width: '100%',
              height: `${computedBannerHeightPx}px`,
              objectFit: effectiveBannerFit === 'STRETCH' ? 'fill' : 'contain',
              opacity: headerLogoOpacity,
            }}
            className={`block ${
              !headerIsGradient && useTransparentBlend
                ? 'mix-blend-multiply bg-transparent'
                : !headerIsGradient
                ? 'bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs'
                : ''
            }`}
            referrerPolicy="no-referrer"
          />
        </div>
        <p
          className={`text-[10.5px] sm:text-xs font-semibold mt-1 leading-tight ${
            align === 'center' ? 'text-center' : 'text-left'
          }`}
          style={{ color: headerMutedTextColor }}
        >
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
              border: `${borderThickness}px solid ${palette.borderOuter}`,
              boxShadow: `inset 0 0 0 3px #FFFFFF, inset 0 0 0 ${Math.max(4, Math.round(borderThickness + 1.5))}px ${palette.borderInner}`,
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
                  transform: `rotate(${watermarkAngleDeg}deg)`,
                }}
                className="absolute text-center font-black uppercase tracking-[0.22em] text-2xl sm:text-3xl whitespace-nowrap select-none"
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
          paddingTop: `${padTop}px`,
          paddingRight: `${padRight}px`,
          paddingBottom: `${padBottom}px`,
          paddingLeft: `${padLeft}px`,
          minHeight: compactMode ? 'auto' : 'inherit',
        }}
      >
        <div>
          {/* SCHOOL HEADER BLOCK */}
          <header
            className="pb-3 mb-3 rounded-xl px-3.5 pt-2.5"
            style={{
              background: headerBgStyle,
              borderBottom: `2.5px solid ${palette.primary}`,
              boxShadow: `0 2px 0 0 ${palette.borderInner}`,
            }}
          >
            {/* Optional Top Blessing / Motto Ribbon */}
            {config.showTopBlessingLine && config.topBlessingLine && (
              <div
                className="text-center text-[10px] font-extrabold tracking-wide mb-1"
                style={{ color: headerIsGradient ? '#FDE68A' : palette.gold }}
              >
                {config.topBlessingLine}
              </div>
            )}

            {/* Top Tiny Meta Row (Affiliation & UDISE) */}
            {config.showTopMetaRow !== false && (
              <div
                className="flex flex-wrap items-center justify-between text-[10px] font-bold tracking-wide uppercase mb-1.5"
                style={{ color: headerMutedTextColor }}
              >
                <span>{config.topMetaLeftText?.trim() || `Recognized by M.P. Board (${affiliation})`}</span>
                <span>{config.topMetaCenterText?.trim() || `Affiliation: ${settings.affiliationNo || 'MPBSE'}`}</span>
                <span>{config.topMetaRightText?.trim() || `UDISE+: ${uDise}`}</span>
              </div>
            )}

            {config.headerLayout === 'CENTERED' ||
            config.headerLayout === 'ROYAL_BANNER_TEXT' ? (
              <div className="flex flex-col items-center text-center gap-1.5">
                <div className="flex items-center justify-center gap-3 w-full">
                  {renderCircularCrest()}
                  {renderBannerOrTitle('center')}
                  {logoBannerMode === 'DUAL_CREST_TEXT' && renderCircularCrest()}
                  {config.showQrVerify &&
                    (config.qrPosition === 'HEADER_RIGHT' || config.qrPosition === 'BOTH') && (
                      <div className="shrink-0 p-1 border border-slate-300 bg-white rounded">
                        <QRCodeSVG value={qrValue} size={qrSizePx} />
                      </div>
                    )}
                </div>
              </div>
            ) : config.headerLayout === 'LEFT_LOGO' ? (
              <div className="flex items-center gap-3.5">
                {renderCircularCrest()}
                {renderBannerOrTitle('left')}
                {config.showQrVerify &&
                  (config.qrPosition === 'HEADER_RIGHT' || config.qrPosition === 'BOTH') && (
                    <div className="shrink-0 p-1 border border-slate-300 bg-white rounded">
                      <QRCodeSVG value={qrValue} size={qrSizePx} />
                    </div>
                  )}
              </div>
            ) : config.headerLayout === 'DUAL_EMBLEM' ? (
              <div className="flex items-center justify-between gap-3">
                {renderCircularCrest()}
                {renderBannerOrTitle('center')}
                {config.showQrVerify && (
                  <div className="shrink-0 p-1 border border-slate-300 bg-white rounded">
                    <QRCodeSVG value={qrValue} size={qrSizePx} />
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
                <div
                  className="text-right text-[10px] font-mono shrink-0"
                  style={{ color: headerMutedTextColor }}
                >
                  <div>UDISE: {uDise}</div>
                  <div>Session: {settings.activeAcademicYear || '2026-27'}</div>
                </div>
              </div>
            )}

            {/* Reference Number & Date Ribbon */}
            {config.showRefDateRibbon !== false && (
              <div
                className="mt-2.5 pt-1.5 border-t border-dashed flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                style={{
                  borderColor: headerIsGradient ? 'rgba(255,255,255,0.35)' : '#cbd5e1',
                  color: headerPrimaryTextColor,
                }}
              >
                <div>
                  <span className="font-semibold" style={{ color: headerMutedTextColor }}>
                    {config.refNoLabel || 'Ref. No. / क्रमांक:'}{' '}
                  </span>
                  <strong className="font-bold">{refNo}</strong>
                </div>
                <div>
                  <span className="font-semibold" style={{ color: headerMutedTextColor }}>
                    {config.sessionLabel || 'Session / सत्र:'}{' '}
                  </span>
                  <strong className="font-bold">{settings.activeAcademicYear || '2026-27'}</strong>
                </div>
                <div>
                  <span className="font-semibold" style={{ color: headerMutedTextColor }}>
                    {config.dateLabel || 'Date / दिनांक:'}{' '}
                  </span>
                  <strong className="font-bold">{formatDateDMY(issueDate)}</strong>
                </div>
              </div>
            )}
          </header>

          {/* DOCUMENT TITLE BANNER & OPTIONAL STUDENT PHOTO */}
          {docTitleEn && (
            <div className="my-3 flex items-center justify-between gap-4">
              <div className="flex-1 text-center">
                {config.titleBadgeStyle === 'UNDERLINE' ? (
                  <div
                    className="inline-block pb-1 px-4 text-sm sm:text-base font-black uppercase tracking-wider"
                    style={{
                      color: palette.primary,
                      borderBottom: `3px double ${palette.secondary}`,
                    }}
                  >
                    {config.docLang === 'HI' && docTitleHi ? docTitleHi : docTitleEn}
                  </div>
                ) : config.titleBadgeStyle === 'BOXED' ? (
                  <div
                    className="inline-block px-5 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider"
                    style={{
                      color: palette.primary,
                      backgroundColor: palette.accentBg,
                      border: `2px solid ${palette.primary}`,
                      boxShadow: `3px 3px 0 0 ${palette.gold}`,
                    }}
                  >
                    {config.docLang === 'HI' && docTitleHi ? docTitleHi : docTitleEn}
                  </div>
                ) : config.titleBadgeStyle === 'GRADIENT_BANNER' ? (
                  <div
                    className="w-full py-1.5 px-4 rounded-lg text-xs sm:text-sm font-black uppercase tracking-widest text-white shadow-xs"
                    style={{
                      background: `linear-gradient(90deg, ${palette.primary} 0%, ${palette.secondary} 100%)`,
                    }}
                  >
                    {config.docLang === 'HI' && docTitleHi ? docTitleHi : docTitleEn}
                  </div>
                ) : config.titleBadgeStyle === 'RIBBON' ? (
                  <div
                    className="inline-block px-7 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider shadow-xs"
                    style={{
                      backgroundColor: palette.primary,
                      color: '#FFFFFF',
                      borderLeft: `6px solid ${palette.gold}`,
                      borderRight: `6px solid ${palette.gold}`,
                    }}
                  >
                    {config.docLang === 'HI' && docTitleHi ? docTitleHi : docTitleEn}
                  </div>
                ) : (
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
                )}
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
        {/* 4. FOOTER: QR VERIFY, OFFICIAL SEAL & 2/3/4 SIGNATURES            */}
        {/* ================================================================= */}
        {!hideFooter && (
          <footer className="mt-6 pt-4 border-t border-slate-300">
            <div
              className={`grid items-end gap-4 text-center ${
                signatureCols === 2
                  ? 'grid-cols-2'
                  : signatureCols === 4
                  ? 'grid-cols-4'
                  : 'grid-cols-3'
              }`}
            >
              {/* Left Column: Class Teacher / Clerk or QR */}
              <div className="flex flex-col items-center">
                {config.showQrVerify &&
                  config.headerLayout !== 'DUAL_EMBLEM' &&
                  config.qrPosition !== 'HEADER_RIGHT' && (
                    <div className="mb-2 flex flex-col items-center">
                      <div className="p-1 bg-white border border-slate-300 rounded shadow-2xs">
                        <QRCodeSVG value={qrValue} size={qrSizePx} />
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

              {/* Optional 4th Column (Exam Controller / Checked By) when 4 columns selected */}
              {signatureCols === 4 && (
                <div className="flex flex-col items-center justify-end">
                  {config.showSignatures && (
                    <div className="w-full pt-5">
                      <div className="w-32 mx-auto border-t border-slate-700 pt-1 text-[11px] font-bold text-slate-800">
                        {config.fourthSignLabel || 'Exam Controller / Verified By'}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Center Column: School Round Stamp / Seal (shown in 3 or 4 col modes) */}
              {signatureCols >= 3 && (
                <div className="flex flex-col items-center justify-end">
                  {config.showSchoolStamp ? (
                    settings.principalSealPath ? (
                      <div className="flex flex-col items-center">
                        <img
                          src={settings.principalSealPath}
                          alt="Official School Seal"
                          style={{ height: `${sealSizePx}px` }}
                          className="w-auto max-w-[150px] object-contain select-none mix-blend-multiply"
                          referrerPolicy="no-referrer"
                        />
                        <span className="text-[9.5px] font-bold text-slate-600 mt-0.5">
                          {config.centerSignLabel || 'Official Seal'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <SchoolStampSvg
                          color={palette.primary}
                          size={sealSizePx}
                          topText={config.stampCustomTopText || 'MADANI MEMORIAL'}
                          bottomText={config.stampCustomBottomText || 'NAGORA (M.P.)'}
                        />
                        <span className="text-[9.5px] font-bold text-slate-600 mt-0.5">
                          {config.centerSignLabel || 'Official Seal'}
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="h-16 w-28 flex items-end justify-center">
                      {config.showSignatures && (
                        <span className="text-[9.5px] font-semibold text-slate-400 border-t border-dashed border-slate-300 pt-1 w-full text-center">
                          {config.centerSignLabel || 'Official Seal'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Right Column: Principal Signature */}
              <div className="flex flex-col items-center justify-end">
                {config.showSignatures && (
                  <div className="w-full flex flex-col items-center">
                    {settings.principalSignaturePath ? (
                      <img
                        src={settings.principalSignaturePath}
                        alt="Principal Signature"
                        style={{ height: `${signatureHeightPx}px` }}
                        className="w-auto max-w-[160px] object-contain mb-0.5 select-none mix-blend-multiply"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div style={{ height: `${signatureHeightPx}px` }} />
                    )}
                    <div
                      className="w-40 mx-auto border-t-2 pt-1 text-[11px] font-extrabold"
                      style={{ borderColor: palette.primary, color: palette.primary }}
                    >
                      {config.rightSignLabel || 'Principal / प्रधानाचार्य'}
                    </div>
                    <div className="text-[9.5px] text-slate-600 font-semibold">
                      {schoolName}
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
