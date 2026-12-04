import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DocumentColorTheme,
  PrintStudioConfig,
  SchoolSettings,
} from '../types/erp';
import { DEFAULT_SCHOOL_CREST } from '../lib/mediaUtils';

export const DEFAULT_PRINT_STUDIO_CONFIG: PrintStudioConfig = {
  borderStyle: 'ROYAL_DOUBLE',
  headerLayout: 'CENTERED',
  showLogo: true,
  logoSize: 'MD',
  watermarkMode: 'LOGO',
  watermarkText: 'MADANI MEMORIAL PUBLIC SCHOOL',
  watermarkOpacity: 0.09,
  colorTheme: 'MMPS_ROYAL',
  paperSize: 'A4_PORTRAIT',
  fontStyle: 'SERIF_FORMAL',
  docLang: 'BILINGUAL',
  showQrVerify: true,
  showSchoolStamp: true,
  showStudentPhoto: true,
  showSignatures: true,
  leftSignLabel: 'Class Teacher / Office Clerk',
  centerSignLabel: 'Checked By',
  rightSignLabel: 'Principal Signature & Seal',
  footerTagline: 'Madani Memorial Public School · Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)',
};

export interface ThemePalette {
  primary: string;
  secondary: string;
  accentBg: string;
  paperTintBg: string;
  headerGradient: string;
  lightBorder: string;
  badgeText: string;
}

export function getDocumentThemePalette(theme: DocumentColorTheme): ThemePalette {
  switch (theme) {
    case 'CLASSIC_BW':
      return {
        primary: '#0F172A',
        secondary: '#334155',
        accentBg: '#F1F5F9',
        paperTintBg: '#FFFFFF',
        headerGradient: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 100%)',
        lightBorder: '#94A3B8',
        badgeText: '#0F172A',
      };
    case 'GOLD_NAVY':
      return {
        primary: '#0B1D51',
        secondary: '#B45309',
        accentBg: '#FEF3C7',
        paperTintBg: '#FFFDF6',
        headerGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 50%, #EFF6FF 100%)',
        lightBorder: '#D97706',
        badgeText: '#92400E',
      };
    case 'EMERALD_GOLD':
      return {
        primary: '#065F46',
        secondary: '#B45309',
        accentBg: '#ECFDF5',
        paperTintBg: '#F5FDF9',
        headerGradient: 'linear-gradient(135deg, #ECFDF5 0%, #FEF3C7 55%, #D1FAE5 100%)',
        lightBorder: '#10B981',
        badgeText: '#065F46',
      };
    case 'MMPS_ROYAL':
    default:
      return {
        primary: '#0B1D51',
        secondary: '#D90429',
        accentBg: '#EFF6FF',
        paperTintBg: '#F8FAFF',
        headerGradient: 'linear-gradient(135deg, #EFF6FF 0%, #FFF1F2 50%, #FEF3C7 100%)',
        lightBorder: '#93C5FD',
        badgeText: '#0018A8',
      };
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

export function getPaperWidthClass(
  paperSize: PrintStudioConfig['paperSize'],
  compactMode?: boolean
): string {
  if (compactMode) {
    return paperSize === 'A4_LANDSCAPE'
      ? 'max-w-[1060px] w-full'
      : 'max-w-[820px] w-full';
  }
  switch (paperSize) {
    case 'A4_LANDSCAPE':
      return 'max-w-[1060px] min-h-[680px]';
    case 'A5_PORTRAIT':
      return 'max-w-[560px] min-h-[680px]';
    case 'LEGAL_PORTRAIT':
      return 'max-w-[820px] min-h-[1120px]';
    case 'A4_PORTRAIT':
    default:
      return 'max-w-[820px] min-h-[960px]';
  }
}

interface CornerOrnamentProps {
  color: string;
  accentColor?: string;
  position: 'tl' | 'tr' | 'bl' | 'br';
}

export const CornerOrnament: React.FC<CornerOrnamentProps> = ({ color, accentColor, position }) => {
  const posClass =
    position === 'tl'
      ? 'top-2.5 left-2.5'
      : position === 'tr'
      ? 'top-2.5 right-2.5 -scale-x-100'
      : position === 'bl'
      ? 'bottom-2.5 left-2.5 -scale-y-100'
      : 'bottom-2.5 right-2.5 -scale-x-100 -scale-y-100';

  const secondary = accentColor || color;

  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      className={`absolute pointer-events-none z-20 ${posClass}`}
      aria-hidden="true"
    >
      <path d="M2 42V6C2 3.8 3.8 2 6 2H42" stroke={color} strokeWidth="2.8" />
      <path d="M8 36V10C8 8.9 8.9 8 10 8H36" stroke={secondary} strokeWidth="1.5" />
      <circle cx="8" cy="8" r="3" fill={secondary} />
      <circle cx="15" cy="15" r="1.8" fill={color} />
      <path d="M16 2C16 9.5 9.5 16 2 16" stroke={secondary} strokeWidth="1.4" />
    </svg>
  );
};

interface SchoolStampSvgProps {
  schoolName?: string;
  city?: string;
  color?: string;
  sealSrc?: string;
  signatureSrc?: string;
  showManualPlaceholder?: boolean;
}

export const SchoolStampSvg: React.FC<SchoolStampSvgProps> = ({
  sealSrc,
  signatureSrc,
}) => {
  const cleanSeal = (sealSrc || '').trim();
  const cleanSign = (signatureSrc || '').trim();
  if (!cleanSeal && !cleanSign) {
    return null;
  }
  return (
    <div className="inline-flex items-center justify-center gap-3 select-none">
      {cleanSeal && (
        <img
          src={cleanSeal}
          alt="School Seal"
          referrerPolicy="no-referrer"
          className="h-16 w-auto max-w-[130px] object-contain"
        />
      )}
      {cleanSign && (
        <img
          src={cleanSign}
          alt="Principal Signature"
          referrerPolicy="no-referrer"
          className="h-12 w-auto max-w-[140px] object-contain"
        />
      )}
    </div>
  );
};

interface DocumentPaperCanvasProps {
  config: PrintStudioConfig;
  settings: SchoolSettings;
  logoSrc: string;
  refNo: string;
  issueDate: string;
  docTitleEn: string;
  docTitleHi?: string;
  qrPayload?: string;
  compactMode?: boolean;
  hideHeader?: boolean;
  hideFooter?: boolean;
  children: React.ReactNode;
}

export const DocumentPaperCanvas: React.FC<DocumentPaperCanvasProps> = ({
  config,
  settings,
  logoSrc,
  refNo,
  issueDate,
  docTitleEn,
  docTitleHi,
  qrPayload,
  compactMode = false,
  hideHeader = false,
  hideFooter = false,
  children,
}) => {
  const palette = getDocumentThemePalette(config.colorTheme);
  const paperWidthClass = getPaperWidthClass(config.paperSize, compactMode);
  const fontFamilyClass =
    config.fontStyle === 'SERIF_FORMAL' ? 'font-serif' : 'font-sans';

  const logoHeightClass =
    config.logoSize === 'SM'
      ? 'h-11'
      : config.logoSize === 'LG'
      ? 'h-20'
      : 'h-15';

  const schoolName = settings.schoolName || 'Madani Memorial Public School';
  const addressLine = [
    settings.address || 'Nagora, Tehsil Badnawar',
    settings.district || 'Dhar',
    settings.state || 'Madhya Pradesh',
    settings.pinCode || '454660',
  ]
    .filter(Boolean)
    .join(', ');

  const contactParts = [
    settings.affiliationBoard ? `Board: ${settings.affiliationBoard}` : '',
    settings.affiliationNo ? `Affiliation No: ${settings.affiliationNo}` : '',
    settings.uDiseCode ? `UDISE: ${settings.uDiseCode}` : '',
    settings.phone ? `Mob: ${settings.phone}` : '',
    settings.email ? `Email: ${settings.email}` : '',
  ].filter(Boolean);

  const renderOuterFrameStyle = (): React.CSSProperties => {
    switch (config.borderStyle) {
      case 'ROYAL_DOUBLE':
        return {
          backgroundColor: palette.paperTintBg,
          border: `4px solid ${palette.primary}`,
          boxShadow: `inset 0 0 0 3px #ffffff, inset 0 0 0 5.5px ${palette.secondary}`,
        };
      case 'GOLD_ORNAMENTAL':
        return {
          backgroundColor: palette.paperTintBg,
          border: `3.5px double ${palette.secondary}`,
          boxShadow: `inset 0 0 0 6px #ffffff, inset 0 0 0 8px ${palette.primary}`,
        };
      case 'MODERN_EXECUTIVE':
        return {
          backgroundColor: palette.paperTintBg,
          border: `2px solid ${palette.primary}`,
        };
      case 'TRICOLOR_ACADEMIC':
        return {
          backgroundColor: palette.paperTintBg,
          borderTop: `6px solid #EA580C`,
          borderBottom: `6px solid #15803D`,
          borderLeft: `2.5px solid ${palette.primary}`,
          borderRight: `2.5px solid ${palette.primary}`,
        };
      case 'MINIMAL_LETTERHEAD':
        return {
          backgroundColor: palette.paperTintBg,
          borderTop: `5px solid ${palette.primary}`,
          borderBottom: `3px solid ${palette.secondary}`,
        };
      case 'NONE':
      default:
        return {
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
        };
    }
  };

  const qrValue =
    qrPayload ||
    `MMPS-DOC|REF:${refNo}|DOC:${docTitleEn}|DATE:${issueDate}|SCHOOL:${schoolName}`;

  const wmOpacity = Math.min(0.25, Math.max(0.03, config.watermarkOpacity || 0.09));
  const wmText = (config.watermarkText || schoolName).trim();

  return (
    <div
      className={`mmps-print-sheet relative text-slate-900 mx-auto w-full ${paperWidthClass} ${fontFamilyClass} overflow-hidden shadow-lg flex flex-col justify-between`}
      style={renderOuterFrameStyle()}
    >
      {/* Top decorative ribbon bar for Modern Executive or Royal Double border */}
      {(config.borderStyle === 'MODERN_EXECUTIVE' || config.borderStyle === 'ROYAL_DOUBLE') && (
        <div
          className="h-2 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${palette.secondary}, #F59E0B, ${palette.primary})`,
          }}
        />
      )}

      {/* Ornamental corners for Gold Ornamental and Royal Double borders */}
      {(config.borderStyle === 'GOLD_ORNAMENTAL' || config.borderStyle === 'ROYAL_DOUBLE') && (
        <>
          <CornerOrnament color={palette.primary} accentColor={palette.secondary} position="tl" />
          <CornerOrnament color={palette.primary} accentColor={palette.secondary} position="tr" />
          <CornerOrnament color={palette.primary} accentColor={palette.secondary} position="bl" />
          <CornerOrnament color={palette.primary} accentColor={palette.secondary} position="br" />
        </>
      )}

      {/* Center Watermark Layer (Always shows uploaded Circular Crest Logo in center + optional text) */}
      <div
        className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden select-none z-0"
        aria-hidden="true"
      >
        <img
          src={logoSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="w-80 h-80 object-contain rounded-full"
          style={{ opacity: config.watermarkMode === 'NONE' ? 0.08 : Math.max(0.08, wmOpacity) }}
        />
        {(config.watermarkMode === 'TEXT' || config.watermarkMode === 'BOTH') && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ opacity: wmOpacity * 1.15 }}
          >
            <span
              className="text-4xl font-extrabold tracking-[0.18em] uppercase text-center leading-tight -rotate-30 whitespace-nowrap"
              style={{ color: palette.primary }}
            >
              {wmText}
            </span>
          </div>
        )}
        {config.watermarkMode === 'TILED_TEXT' && (
          <div
            className="absolute -inset-24 grid grid-cols-3 gap-12 -rotate-25 items-center justify-items-center"
            style={{ opacity: wmOpacity }}
          >
            {Array.from({ length: 18 }).map((_, idx) => (
              <span
                key={idx}
                className="text-xs font-extrabold tracking-widest uppercase whitespace-nowrap"
                style={{ color: palette.primary }}
              >
                {wmText}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Container above Watermark */}
      <div
        className={`relative z-10 flex-1 flex flex-col justify-between ${
          compactMode ? 'p-5' : 'p-7 sm:p-9'
        }`}
      >
        <div>
          {/* School Letterhead Header: Top-Left Circular Crest Logo + 2-Color M+School Name Banner as School Name */}
          {!hideHeader && (
            <header
              className="p-3.5 rounded-xl mb-4 border"
              style={{
                background: palette.headerGradient,
                borderColor: palette.lightBorder,
                borderBottomWidth: '3px',
                borderBottomColor: palette.secondary,
              }}
            >
              {config.headerLayout === 'CENTERED' && (
                <div className="flex items-center justify-between gap-4">
                  <img
                    src={logoSrc}
                    alt={schoolName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-full object-contain shrink-0 bg-white p-1 border-2 border-amber-400 shadow-2xs"
                  />
                  <div className="flex-1 flex flex-col items-center text-center space-y-1">
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="h-20 sm:h-24 w-auto max-w-[520px] object-contain bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-2xs"
                    />
                    {settings.tagLine && (
                      <p
                        className="text-[11px] font-bold italic"
                        style={{ color: palette.secondary }}
                      >
                        {settings.tagLine}
                      </p>
                    )}
                    <p className="text-xs text-slate-700 font-semibold">{addressLine}</p>
                    {contactParts.length > 0 && (
                      <p className="text-[10.5px] font-medium text-slate-600">{contactParts.join(' · ')}</p>
                    )}
                  </div>
                </div>
              )}

              {config.headerLayout === 'LEFT_LOGO' && (
                <div className="flex items-center gap-4">
                  <img
                    src={logoSrc}
                    alt={schoolName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-full object-contain shrink-0 bg-white p-1 border-2 border-amber-400 shadow-2xs"
                  />
                  <div className="min-w-0 flex-1">
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="h-20 sm:h-24 w-auto max-w-[520px] object-contain bg-white px-2.5 py-1 rounded-lg border border-slate-200 mb-1"
                    />
                    {settings.tagLine && (
                      <p
                        className="text-[11px] font-bold italic"
                        style={{ color: palette.secondary }}
                      >
                        {settings.tagLine}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-slate-700 mt-0.5">{addressLine}</p>
                    {contactParts.length > 0 && (
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        {contactParts.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {config.headerLayout === 'DUAL_EMBLEM' && (
                <div className="flex items-center justify-between gap-3">
                  <div className="shrink-0 flex items-center justify-start">
                    <img
                      src={logoSrc}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-full object-contain bg-white p-1 border-2 border-amber-400 shadow-2xs"
                    />
                  </div>
                  <div className="text-center flex-1 min-w-0 flex flex-col items-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#D90429] mb-1">
                      {settings.affiliationBoard || 'Recognized Educational Institution'}
                    </p>
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="h-20 sm:h-22 w-auto max-w-[490px] object-contain bg-white px-2.5 py-1 rounded-lg border border-slate-200"
                    />
                    <p className="text-[11px] font-semibold text-slate-700 mt-1">{addressLine}</p>
                    {contactParts.length > 0 && (
                      <p className="text-[10px] text-slate-600">{contactParts.join(' · ')}</p>
                    )}
                  </div>
                  <div className="shrink-0 w-20 flex flex-col items-end justify-center">
                    {config.showQrVerify ? (
                      <div className="p-1 border border-slate-300 bg-white rounded-lg shadow-2xs">
                        <QRCodeSVG value={qrValue} size={52} />
                      </div>
                    ) : (
                      <div className="text-right text-[10px] font-mono text-slate-700">
                        <div>UDISE:</div>
                        <div className="font-bold">{settings.uDiseCode || 'MP-DHAR'}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {config.headerLayout === 'COMPACT' && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={logoSrc}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="h-15 w-15 rounded-full object-contain shrink-0 bg-white p-0.5 border-2 border-amber-400"
                    />
                    <div className="min-w-0">
                      <img
                        src={DEFAULT_SCHOOL_CREST}
                        alt={schoolName}
                        referrerPolicy="no-referrer"
                        className="h-14 sm:h-16 w-auto max-w-[390px] object-contain bg-white px-2 py-0.5 rounded border border-slate-200"
                      />
                      <p className="text-[10px] font-bold text-[#0018A8] truncate mt-0.5">
                        {addressLine}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[10px] font-mono text-slate-700 shrink-0 bg-white/80 px-2.5 py-1 rounded border border-slate-200">
                    <div className="font-bold text-[#D90429]">Ref: {refNo}</div>
                    <div>Date: {issueDate}</div>
                  </div>
                </div>
              )}
            </header>
          )}

          {/* Ref No & Date Strip + Ornamental Document Title Ribbon */}
          {!hideHeader && config.headerLayout !== 'COMPACT' && (
            <div className="flex items-center justify-between text-xs font-mono text-slate-700 mb-3 bg-white/80 px-3 py-1.5 rounded-lg border border-slate-200">
              <span>
                <strong style={{ color: palette.primary }}>Ref / पत्रांक:</strong>{' '}
                <span className="font-bold" style={{ color: palette.secondary }}>{refNo}</span>
              </span>
              <span>
                <strong style={{ color: palette.primary }}>Date / दिनांक:</strong>{' '}
                <span className="font-bold">{issueDate}</span>
              </span>
            </div>
          )}

          {docTitleEn && (
            <div className="text-center mb-5">
              <div
                className="inline-block px-6 py-1.5 rounded-lg border-2 shadow-2xs"
                style={{
                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                  borderColor: '#F59E0B',
                }}
              >
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                  {config.docLang === 'HI' && docTitleHi
                    ? docTitleHi
                    : config.docLang === 'BILINGUAL' && docTitleHi
                    ? `${docTitleEn} · ${docTitleHi}`
                    : docTitleEn}
                </h2>
              </div>
            </div>
          )}

          {/* Dynamic Document Body */}
          <div className="text-[13px] leading-relaxed text-slate-800">{children}</div>
        </div>

        {/* Official Document Footer (QR + Stamp + Signatures) */}
        {!hideFooter && (
          <footer className="mt-8 pt-4 border-t-2 border-slate-300/80">
            <div className="flex items-end justify-between gap-4">
              {/* Left Signature + Optional QR */}
              <div className="flex items-end gap-3">
                {config.showQrVerify && config.headerLayout !== 'DUAL_EMBLEM' && (
                  <div className="text-center">
                    <div className="p-1.5 bg-white border-2 border-slate-300 rounded-lg inline-block shadow-2xs">
                      <QRCodeSVG value={qrValue} size={54} />
                    </div>
                    <p className="text-[8px] font-mono font-bold text-slate-600 mt-0.5">SCAN TO VERIFY</p>
                  </div>
                )}
                {config.showSignatures && config.leftSignLabel && (
                  <div className="text-center min-w-[135px] pt-8">
                    <div
                      className="border-t-2 pt-1 text-[11px] font-bold"
                      style={{ borderColor: palette.primary, color: palette.primary }}
                    >
                      {config.leftSignLabel}
                    </div>
                  </div>
                )}
              </div>

              {/* Center Uploaded Seal or Middle Sign (No auto round computer stamp) */}
              <div className="flex flex-col items-center justify-end">
                {config.showSchoolStamp && settings.principalSealPath ? (
                  <img
                    src={settings.principalSealPath}
                    alt="Official School Seal"
                    referrerPolicy="no-referrer"
                    className="h-16 w-auto max-w-[140px] object-contain mb-1"
                  />
                ) : config.showSignatures && config.centerSignLabel ? (
                  <div className="text-center min-w-[125px] pt-10">
                    <div className="border-t-2 border-slate-600 pt-1 text-[11px] font-bold text-slate-800">
                      {config.centerSignLabel}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Right Principal Signature & Seal (Uploaded image or blank manual signing area) */}
              {config.showSignatures && config.rightSignLabel && (
                <div className="text-center min-w-[175px] flex flex-col items-center justify-end">
                  {settings.principalSignaturePath ? (
                    <img
                      src={settings.principalSignaturePath}
                      alt="Principal Signature"
                      referrerPolicy="no-referrer"
                      className="h-12 w-auto max-w-[150px] object-contain mb-1"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  {settings.principalName && (
                    <p className="text-[11px] font-bold text-slate-700 mb-1">
                      {settings.principalName}
                    </p>
                  )}
                  <div
                    className="w-full border-t-2 pt-1 text-[11px] font-extrabold"
                    style={{ borderColor: palette.secondary, color: palette.secondary }}
                  >
                    {config.rightSignLabel}
                  </div>
                </div>
              )}
            </div>

            {config.footerTagline && (
              <div
                className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-[9.5px] font-semibold text-slate-600"
              >
                <span>{config.footerTagline}</span>
                <span className="font-mono font-bold" style={{ color: palette.primary }}>
                  Ref: {refNo}
                </span>
              </div>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
