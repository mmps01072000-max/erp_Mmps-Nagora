import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ExamMark,
  IdCardStudioDesign,
  ProDocSharedDesign,
  ReportCardStudioDesign,
  SchoolSettings,
  Student,
  TcStudioDesign,
} from '../types/erp';
import { DEFAULT_SCHOOL_CREST, formatDateDMY } from '../lib/mediaUtils';
import {
  formatBilingualLabel,
  getBorderFrameCss,
  getPatternBackgroundCss,
  getProDocFontCss,
} from '../lib/documentStudioDefaults';

function getStudentFullName(student: Student): string {
  return `${student.firstName || ''} ${student.lastName || ''}`.trim() || 'Student';
}

function dobToWords(dobIso?: string): string {
  if (!dobIso) return '________________________';
  const parts = dobIso.split('-');
  if (parts.length !== 3) return dobIso;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return dobIso;
  const ord =
    day === 1 || day === 21 || day === 31
      ? `${day}st`
      : day === 2 || day === 22
      ? `${day}nd`
      : day === 3 || day === 23
      ? `${day}rd`
      : `${day}th`;
  return `${ord} ${months[monthIdx]} ${year}`;
}

function computeGradeFromPct(
  pct: number,
  system: 'MP_RSKMP' | 'CBSE_9PT' = 'CBSE_9PT'
): { grade: string; remark: string } {
  if (system === 'MP_RSKMP') {
    if (pct >= 91) return { grade: 'A+', remark: 'उत्कृष्ट / Outstanding' };
    if (pct >= 81) return { grade: 'A', remark: 'बहुत अच्छा / Excellent' };
    if (pct >= 71) return { grade: 'B+', remark: 'अच्छा / Very Good' };
    if (pct >= 61) return { grade: 'B', remark: 'संतोषजनक / Good' };
    if (pct >= 51) return { grade: 'C+', remark: 'औसत / Average' };
    if (pct >= 33) return { grade: 'C', remark: 'उत्तीर्ण / Pass' };
    return { grade: 'D', remark: 'पुनरावृत्ति आवश्यक / Needs Improvement' };
  }
  if (pct >= 91) return { grade: 'A1', remark: 'Outstanding' };
  if (pct >= 81) return { grade: 'A2', remark: 'Excellent' };
  if (pct >= 71) return { grade: 'B1', remark: 'Very Good' };
  if (pct >= 61) return { grade: 'B2', remark: 'Good' };
  if (pct >= 51) return { grade: 'C1', remark: 'Fair' };
  if (pct >= 41) return { grade: 'C2', remark: 'Satisfactory' };
  if (pct >= 33) return { grade: 'D', remark: 'Pass' };
  return { grade: 'E', remark: 'Needs Improvement' };
}

interface HeaderSubMeta {
  enabled?: boolean;
  showBoardHeaderLine?: boolean;
  boardHeaderLine?: string;
  showUdiseLine?: boolean;
  udiseCode?: string;
  recognitionNo?: string;
  districtBlock?: string;
  mediumLabel?: string;
}

function buildBgStyle(design: ProDocSharedDesign): React.CSSProperties {
  if (design.bgMode === 'GRADIENT') {
    return {
      backgroundImage: `linear-gradient(${design.bgGradientAngle}deg, ${design.bgGradientFrom}, ${design.bgGradientTo})`,
    };
  }
  return {
    backgroundColor: design.bgColor || '#FFFFFF',
  };
}

function renderWatermarkLayer(design: ProDocSharedDesign, resolvedLogo: string) {
  if (!design.showWatermark) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 30,
        mixBlendMode: 'multiply',
      }}
    >
      {(design.watermarkMode === 'LOGO' || design.watermarkMode === 'BOTH') && resolvedLogo && (
        <img
          src={resolvedLogo}
          alt=""
          style={{
            width: `${design.watermarkSize}px`,
            height: `${design.watermarkSize}px`,
            maxWidth: '94%',
            maxHeight: '94%',
            objectFit: 'contain',
            borderRadius: '9999px',
            backgroundColor: 'transparent',
            opacity: design.watermarkOpacity,
            mixBlendMode: 'multiply',
            userSelect: 'none',
          }}
        />
      )}
      {(design.watermarkMode === 'TEXT' || design.watermarkMode === 'BOTH') && design.watermarkText && (
        <div
          style={{
            fontSize: `${Math.max(16, Math.round(design.watermarkSize * 0.16))}px`,
            fontWeight: 900,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: design.primaryColor,
            opacity: design.watermarkOpacity,
            transform: 'rotate(-24deg)',
            textAlign: 'center',
            marginTop: design.watermarkMode === 'BOTH' ? '8px' : '0',
            userSelect: 'none',
          }}
        >
          {design.watermarkText}
        </div>
      )}
    </div>
  );
}

function renderBgOverlays(design: ProDocSharedDesign, resolvedLogo: string) {
  return (
    <>
      {design.bgMode === 'IMAGE' && design.bgImageUrl && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `url("${design.bgImageUrl}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: design.bgImageOpacity,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}
      {design.patternStyle !== 'NONE' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 0,
            ...getPatternBackgroundCss(design.patternStyle, design.primaryColor, design.patternOpacity),
          }}
        />
      )}
      {renderWatermarkLayer(design, resolvedLogo)}
    </>
  );
}

function renderBelowNameMetaLines(
  design: ProDocSharedDesign,
  compact: boolean,
  subMeta?: HeaderSubMeta
) {
  const isBannerLight =
    design.headerLayout === 'BANNER_2COLOR' &&
    (!design.headerBgColor ||
      design.headerBgColor.toUpperCase() === '#FFFFFF' ||
      design.headerBgColor.toUpperCase() === '#FFF' ||
      design.headerBgColor.toUpperCase() === '#FFFCF5');

  const subColor = isBannerLight ? '#334155' : design.headerSubTextColor;
  const accentTextColor = isBannerLight ? design.primaryColor : design.headerTextColor;

  const statutoryItems: Array<{ label: string; value: string; mono?: boolean }> = [];
  if (subMeta?.enabled && subMeta.showUdiseLine !== false) {
    if (subMeta.udiseCode) {
      statutoryItems.push({ label: 'U-DISE', value: subMeta.udiseCode, mono: true });
    }
    if (subMeta.recognitionNo) {
      statutoryItems.push({ label: 'मान्यता क्र.', value: subMeta.recognitionNo });
    }
    if (subMeta.districtBlock) {
      statutoryItems.push({ label: 'जिला/ब्लॉक', value: subMeta.districtBlock });
    }
    if (subMeta.mediumLabel) {
      statutoryItems.push({ label: 'माध्यम', value: subMeta.mediumLabel });
    }
  }

  const showAddress = design.showSubHeading !== false && Boolean(design.subHeading?.trim());
  const showBoard =
    Boolean(subMeta?.enabled) &&
    subMeta?.showBoardHeaderLine !== false &&
    Boolean(subMeta?.boardHeaderLine?.trim());

  if (!showAddress && !showBoard && statutoryItems.length === 0) return null;

  return (
    <div style={{ textAlign: 'center', width: '100%', marginTop: compact ? '2px' : '4px' }}>
      {showAddress && (
        <div
          style={{
            fontSize: `${Math.max(compact ? 7.5 : 9.5, Math.round(design.bodyFontSize * (compact ? 0.8 : 0.88)))}px`,
            fontWeight: 700,
            color: subColor,
            lineHeight: 1.3,
          }}
        >
          {design.subHeading}
        </div>
      )}
      {showBoard && (
        <div
          style={{
            fontSize: `${Math.max(8.5, Math.round(design.bodyFontSize * 0.82))}px`,
            fontWeight: 800,
            color: accentTextColor,
            marginTop: '2px',
            lineHeight: 1.25,
            opacity: 0.92,
          }}
        >
          {subMeta?.boardHeaderLine}
        </div>
      )}
      {statutoryItems.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px 10px',
            marginTop: '3px',
            fontSize: `${Math.max(8.5, Math.round(design.bodyFontSize * 0.82))}px`,
            color: subColor,
            lineHeight: 1.3,
          }}
        >
          {statutoryItems.map((item, idx) => (
            <React.Fragment key={item.label}>
              {idx > 0 && <span style={{ color: design.accentColor, fontWeight: 900 }}>·</span>}
              <span>
                <strong style={{ color: accentTextColor }}>{item.label}:</strong>{' '}
                <span style={{ fontWeight: 700, fontFamily: item.mono ? 'monospace' : 'inherit' }}>
                  {item.value}
                </span>
              </span>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

function renderDocumentHeader(
  design: ProDocSharedDesign,
  headerBannerUrl: string,
  roundedCrestUrl: string,
  compact = false,
  subMeta?: HeaderSubMeta
) {
  // Permanent Official Dual-Brand Header: Round Crest Logo + Stretched Full-Width Two-Color School Name Branding
  if (design.headerLayout === 'BANNER_2COLOR') {
    const bannerSrc = design.customLogoUrl || headerBannerUrl || DEFAULT_SCHOOL_CREST;
    const bannerHeight = design.bannerHeightPx || (compact ? 40 : 82);
    const crestSize = compact ? 40 : 72;
    const blendTransparent = design.bannerTransparentBlend !== false;

    return (
      <div
        style={{
          backgroundColor: design.headerBgColor || '#FFFFFF',
          padding: compact ? '6px 8px 5px' : '8px 14px 8px',
          borderBottom: `2.5px solid ${design.accentColor}`,
          borderRadius: compact
            ? `${Math.max(0, design.borderRadius - 4)}px ${Math.max(0, design.borderRadius - 4)}px 0 0`
            : '4px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          zIndex: 2,
          width: '100%',
        }}
      >
        {design.showLogo && bannerSrc && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '6px' : '12px',
              width: '100%',
            }}
          >
            {roundedCrestUrl && (
              <img
                src={roundedCrestUrl}
                alt="School Logo"
                style={{
                  width: `${crestSize}px`,
                  height: `${crestSize}px`,
                  borderRadius: '50%',
                  objectFit: 'contain',
                  backgroundColor: '#FFFFFF',
                  border: `1.5px solid ${design.accentColor}`,
                  padding: compact ? '1px' : '2px',
                  flexShrink: 0,
                }}
              />
            )}
            <img
              src={bannerSrc}
              alt={design.schoolNameEn || 'School Banner'}
              style={{
                flex: 1,
                minWidth: 0,
                width: '100%',
                height: `${bannerHeight}px`,
                objectFit: 'fill',
                display: 'block',
                mixBlendMode: blendTransparent ? 'multiply' : 'normal',
              }}
            />
          </div>
        )}
        {renderBelowNameMetaLines(design, compact, subMeta)}
      </div>
    );
  }

  const crestSrc = design.customLogoUrl || roundedCrestUrl;
  const brandBannerSrc = headerBannerUrl || DEFAULT_SCHOOL_CREST;
  const logoEl =
    design.showLogo && crestSrc ? (
      <img
        src={crestSrc}
        alt="School Logo"
        style={{
          width: `${design.logoSize}px`,
          height: `${design.logoSize}px`,
          objectFit: 'contain',
          backgroundColor: '#FFFFFF',
          borderRadius: '50%',
          padding: compact ? '2px' : '3px',
          border: `1.5px solid ${design.accentColor}`,
          flexShrink: 0,
        }}
      />
    ) : null;

  const schoolHeading = (
    <div style={{ flex: 1, minWidth: 0, textAlign: design.headerLayout === 'LEFT_LOGO' ? 'left' : 'center' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          padding: compact ? '2px 5px' : '4px 8px',
          border: `1px solid ${design.accentColor}`,
          width: '100%',
        }}
      >
        <img
          src={brandBannerSrc}
          alt={design.schoolNameEn || 'Madani Memorial Public School'}
          style={{
            width: '100%',
            height: `${compact ? 34 : 64}px`,
            objectFit: 'fill',
            display: 'block',
          }}
        />
      </div>
      {(design.docLang === 'HI' || design.docLang === 'BILINGUAL') && design.schoolNameHi && (
        <div
          style={{
            fontSize: `${Math.max(9, Math.round(design.headingFontSize * (design.docLang === 'HI' ? 1 : 0.78)))}px`,
            fontWeight: 800,
            color: design.docLang === 'HI' ? design.headerTextColor : design.headerSubTextColor,
            lineHeight: 1.2,
            marginTop: '1px',
          }}
        >
          {design.schoolNameHi}
        </div>
      )}
      {renderBelowNameMetaLines(design, compact, subMeta)}
    </div>
  );

  return (
    <div
      style={{
        backgroundColor: design.headerBgColor,
        padding: compact ? '7px 9px' : '12px 16px',
        borderBottom: `2.5px solid ${design.accentColor}`,
        borderRadius: compact
          ? `${Math.max(0, design.borderRadius - 4)}px ${Math.max(0, design.borderRadius - 4)}px 0 0`
          : '4px',
        display: 'flex',
        flexDirection: design.headerLayout === 'CENTER_LOGO' ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: design.headerLayout === 'LEFT_LOGO' ? 'flex-start' : 'space-between',
        gap: compact ? '6px' : '12px',
        position: 'relative',
        zIndex: 2,
      }}
    >
      {design.headerLayout !== 'BANNER_STRIP' && logoEl}
      {schoolHeading}
      {design.headerLayout === 'DUAL_LOGO' && logoEl}
    </div>
  );
}

// ============================================================================
// 1. CUSTOM ID CARD RENDERER
// ============================================================================
export interface CustomIdCardProps {
  design: IdCardStudioDesign;
  student: Student;
  studentPhotoUrl?: string;
  schoolLogoUrl: string;
  headerBannerUrl?: string;
  principalSignatureUrl?: string;
  principalSealUrl?: string;
  busRouteName?: string;
  session: string;
}

export const CustomIdCardRenderer: React.FC<CustomIdCardProps> = ({
  design,
  student,
  studentPhotoUrl,
  schoolLogoUrl,
  headerBannerUrl,
  principalSignatureUrl,
  principalSealUrl,
  busRouteName,
  session,
}) => {
  const resolvedBanner = headerBannerUrl || DEFAULT_SCHOOL_CREST;
  const resolvedSig = design.customSignatureUrl || principalSignatureUrl || '';
  const isHorizontal = design.orientation === 'HORIZONTAL';
  const widthPx = Math.round(design.cardWidthMm * 3.78);
  const heightPx = Math.round(design.cardHeightMm * 3.78);

  const resolveFieldValue = (key: string, customValue?: string): string => {
    if (customValue && customValue.trim()) return customValue;
    switch (key) {
      case 'admissionNo':
        return student.admissionNo || '—';
      case 'classSection':
        return `${student.className || '—'}${student.section ? ` - ${student.section}` : ''}`;
      case 'rollNo':
        return student.rollNo || '—';
      case 'fatherName':
        return student.fatherName || '—';
      case 'motherName':
        return student.motherName || '—';
      case 'dob':
        return student.dob ? formatDateDMY(student.dob) : '—';
      case 'phone':
        return student.guardianPhone || '—';
      case 'bloodGroup':
        return student.bloodGroup || 'O+';
      case 'samagraId':
        return student.sssmId || '—';
      case 'village':
        return student.villageCategory || student.address || '—';
      case 'busRoute':
        return busRouteName || 'Self / Local';
      case 'session':
        return session;
      default:
        return customValue || '—';
    }
  };

  const photoRadius =
    design.photoShape === 'CIRCLE' ? '9999px' : design.photoShape === 'ROUNDED' ? '10px' : '2px';

  const visibleRows = design.rows.filter((r) => r.visible);
  const docTitle = formatBilingualLabel(design.docTitleEn, design.docTitleHi, design.docLang);

  return (
    <div
      style={{
        width: `${widthPx}px`,
        minHeight: `${heightPx}px`,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: getProDocFontCss(design.fontFamily),
        color: design.textColor,
        boxSizing: 'border-box',
        ...buildBgStyle(design),
        ...getBorderFrameCss(
          design.borderFrame,
          design.borderColor,
          design.accentColor,
          design.borderWidth,
          design.borderRadius
        ),
      }}
    >
      {/* Center Watermark strictly uses the Rounded School Crest Logo */}
      {renderBgOverlays(design, schoolLogoUrl)}

      {/* Header (2-Color Logo + School Name Banner by default) */}
      {renderDocumentHeader(design, resolvedBanner, schoolLogoUrl, true)}

      {/* Document Title Strip */}
      <div
        style={{
          backgroundColor: design.accentColor,
          color: '#FFFFFF',
          textAlign: 'center',
          fontSize: `${design.titleFontSize}px`,
          fontWeight: 800,
          letterSpacing: '0.07em',
          padding: '2.5px 6px',
          position: 'relative',
          zIndex: 2,
          textTransform: 'uppercase',
        }}
      >
        {docTitle}
      </div>

      {/* Main Body */}
      <div
        style={{
          flex: 1,
          padding: `${design.pagePadding}px`,
          display: 'flex',
          flexDirection: isHorizontal ? 'row' : 'column',
          alignItems: isHorizontal ? 'stretch' : 'center',
          gap: isHorizontal ? '10px' : '6px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {/* Photo + Name column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-start',
            width: isHorizontal ? `${Math.max(82, design.photoSizePx + 18)}px` : '100%',
            flexShrink: 0,
          }}
        >
          <div style={{ position: 'relative' }}>
            <div
              style={{
                width: `${design.photoSizePx}px`,
                height: `${design.photoSizePx}px`,
                borderRadius: photoRadius,
                border: `2.5px solid ${design.photoBorderColor || design.accentColor}`,
                overflow: 'hidden',
                backgroundColor: '#E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {studentPhotoUrl ? (
                <img
                  src={studentPhotoUrl}
                  alt={getStudentFullName(student)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span style={{ fontSize: '20px', fontWeight: 900, color: design.primaryColor }}>
                  {getStudentFullName(student).charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            {design.showBloodBadge && student.bloodGroup && (
              <span
                style={{
                  position: 'absolute',
                  bottom: '-4px',
                  right: '-6px',
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '8px',
                  fontWeight: 900,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  border: '1px solid #FFFFFF',
                }}
              >
                {student.bloodGroup}
              </span>
            )}
          </div>

          <div
            style={{
              marginTop: '6px',
              fontSize: `${Math.max(10, design.bodyFontSize + 2)}px`,
              fontWeight: 900,
              color: design.primaryColor,
              textAlign: 'center',
              lineHeight: 1.2,
              textTransform: 'uppercase',
            }}
          >
            {getStudentFullName(student)}
          </div>
          {design.validUptoText && (
            <div
              style={{
                fontSize: `${Math.max(7.5, design.bodyFontSize - 1.5)}px`,
                fontWeight: 700,
                color: design.accentColor,
                marginTop: '1px',
              }}
            >
              {design.validUptoText}
            </div>
          )}
        </div>

        {/* Details Grid */}
        <div
          style={{
            flex: 1,
            width: '100%',
            display: 'grid',
            gridTemplateColumns: design.detailColumns === 2 ? 'repeat(2, minmax(0, 1fr))' : '1fr',
            gap: `${Math.max(2, design.rowPaddingY)}px 8px`,
            alignContent: 'start',
          }}
        >
          {visibleRows.map((row) => (
            <div
              key={row.id}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: '4px',
                fontSize: `${design.bodyFontSize}px`,
                lineHeight: 1.25,
                borderBottom: '1px dashed rgba(148,163,184,0.38)',
                paddingBottom: `${Math.max(1, Math.round(design.rowPaddingY / 2))}px`,
              }}
            >
              <span
                style={{
                  fontWeight: 700,
                  color: design.primaryColor,
                  minWidth: design.detailColumns === 2 ? '42%' : '38%',
                  flexShrink: 0,
                }}
              >
                {formatBilingualLabel(row.labelEn, row.labelHi, design.docLang)}:
              </span>
              <span style={{ fontWeight: 600, color: design.textColor, wordBreak: 'break-word' }}>
                {resolveFieldValue(row.key, row.customValue)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom QR + Signature + Barcode Strip */}
      <div
        style={{
          padding: `4px ${design.pagePadding}px 6px`,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '8px',
          position: 'relative',
          zIndex: 2,
          borderTop: `1px solid ${design.accentColor}55`,
        }}
      >
        {design.showQrCode ? (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              padding: '2px',
              borderRadius: '4px',
              border: '1px solid #CBD5E1',
            }}
          >
            <QRCodeSVG
              value={`MMPS|ID:${student.admissionNo}|NAME:${getStudentFullName(student)}|CLS:${student.className}`}
              size={34}
            />
          </div>
        ) : (
          <div />
        )}

        {design.showSchoolStamp && principalSealUrl && (
          <img
            src={principalSealUrl}
            alt="Seal"
            style={{ width: '32px', height: '32px', objectFit: 'contain', opacity: 0.88 }}
          />
        )}

        <div style={{ textAlign: 'right' }}>
          {resolvedSig && (
            <img
              src={resolvedSig}
              alt="Signature"
              style={{ height: '18px', objectFit: 'contain', marginLeft: 'auto', marginBottom: '1px' }}
            />
          )}
          <div
            style={{
              fontSize: `${Math.max(7.5, design.bodyFontSize - 1.5)}px`,
              fontWeight: 800,
              color: design.primaryColor,
              borderTop: `1px solid ${design.primaryColor}`,
              paddingTop: '1px',
            }}
          >
            {design.rightSignLabel || 'Principal'}
          </div>
        </div>
      </div>

      {design.showBarcodeStrip && (
        <div
          style={{
            backgroundColor: design.primaryColor,
            color: design.headerTextColor,
            fontSize: '7.5px',
            fontWeight: 700,
            textAlign: 'center',
            padding: '2.5px 6px',
            letterSpacing: '0.08em',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {design.footerNote || `ID: ${student.admissionNo} · ${design.schoolNameEn}`}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. CUSTOM REPORT CARD RENDERER
// ============================================================================
export interface CustomReportCardProps {
  design: ReportCardStudioDesign;
  student: Student;
  studentPhotoUrl?: string;
  schoolLogoUrl: string;
  headerBannerUrl?: string;
  principalSignatureUrl?: string;
  principalSealUrl?: string;
  examName: string;
  marks: ExamMark[];
  session: string;
  attendanceSummary?: { present: number; total: number; percent: number };
  classRank?: number | null;
  schoolSettings?: Partial<SchoolSettings>;
}

export const CustomReportCardRenderer: React.FC<CustomReportCardProps> = ({
  design,
  student,
  studentPhotoUrl,
  schoolLogoUrl,
  headerBannerUrl,
  principalSignatureUrl,
  principalSealUrl,
  examName,
  marks,
  session,
  attendanceSummary,
  classRank,
}) => {
  const resolvedBanner = headerBannerUrl || DEFAULT_SCHOOL_CREST;
  const resolvedSig = design.customSignatureUrl || principalSignatureUrl || '';
  const isLandscape = design.paperOrientation === 'LANDSCAPE';

  const effectiveMarks: ExamMark[] =
    marks.length > 0
      ? marks
      : [
          { id: 'm1', examId: 'demo', studentId: student.id, className: student.className, subject: 'English', maxMarks: 100, obtainedMarks: 86, theoryMarks: 68, practicalMarks: 18 },
          { id: 'm2', examId: 'demo', studentId: student.id, className: student.className, subject: 'Hindi', maxMarks: 100, obtainedMarks: 91, theoryMarks: 72, practicalMarks: 19 },
          { id: 'm3', examId: 'demo', studentId: student.id, className: student.className, subject: 'Mathematics', maxMarks: 100, obtainedMarks: 84, theoryMarks: 66, practicalMarks: 18 },
          { id: 'm4', examId: 'demo', studentId: student.id, className: student.className, subject: 'Science / EVS', maxMarks: 100, obtainedMarks: 88, theoryMarks: 69, practicalMarks: 19 },
          { id: 'm5', examId: 'demo', studentId: student.id, className: student.className, subject: 'Social Science', maxMarks: 100, obtainedMarks: 82, theoryMarks: 64, practicalMarks: 18 },
        ];

  const gradingSystem = design.gradingSystem || (design.mpGovtMode ? 'MP_RSKMP' : 'CBSE_9PT');
  const totalMax = effectiveMarks.reduce((s, m) => s + Number(m.maxMarks || 0), 0);
  const totalObt = effectiveMarks.reduce((s, m) => s + (m.isAbsent ? 0 : Number(m.obtainedMarks || 0)), 0);
  const overallPct = totalMax > 0 ? Number(((totalObt / totalMax) * 100).toFixed(2)) : 0;
  const overallGrade = computeGradeFromPct(overallPct, gradingSystem);
  const passedAll = effectiveMarks.every((m) => !m.isAbsent && Number(m.obtainedMarks || 0) >= Math.round(Number(m.maxMarks || 100) * 0.33));
  const division =
    !passedAll
      ? 'पुनः परीक्षा / Supplementary'
      : overallPct >= 60
      ? 'प्रथम श्रेणी / First Division'
      : overallPct >= 45
      ? 'द्वितीय श्रेणी / Second Division'
      : 'तृतीय श्रेणी / Third Division';

  const resolveInfoValue = (key: string, customValue?: string): string => {
    if (customValue && customValue.trim()) return customValue;
    switch (key) {
      case 'studentName':
        return getStudentFullName(student);
      case 'admissionNo':
        return student.admissionNo || '—';
      case 'classSection':
        return `${student.className || '—'}${student.section ? ` (${student.section})` : ''}`;
      case 'fatherName':
        return student.fatherName || '—';
      case 'motherName':
        return student.motherName || '—';
      case 'rollNo':
        return student.rollNo || '—';
      case 'dob':
        return student.dob ? formatDateDMY(student.dob) : '—';
      case 'samagraId':
        return student.sssmId || '—';
      case 'casteCategory':
        return student.caste || 'General';
      case 'session':
        return session;
      case 'phone':
        return student.guardianPhone || '—';
      case 'village':
        return student.villageCategory || student.address || '—';
      default:
        return customValue || '—';
    }
  };

  const visibleColumns = design.columns.filter((c) => c.visible);
  const visibleInfoRows = design.studentInfoRows.filter((r) => r.visible);
  const visibleCoScholastic = design.coScholasticRows.filter((r) => r.visible);

  return (
    <div
      style={{
        width: isLandscape ? '1040px' : '794px',
        minHeight: isLandscape ? '735px' : '1080px',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        padding: `${design.pagePadding}px`,
        boxSizing: 'border-box',
        fontFamily: getProDocFontCss(design.fontFamily),
        color: design.textColor,
        ...buildBgStyle(design),
        ...getBorderFrameCss(
          design.borderFrame,
          design.borderColor,
          design.accentColor,
          design.borderWidth,
          design.borderRadius
        ),
      }}
    >
      {/* Center Watermark strictly uses the Rounded School Crest Logo */}
      {renderBgOverlays(design, schoolLogoUrl)}

      {/* Header (2-Color Logo + School Name Banner + U-DISE/Recognition inline directly below school name) */}
      {renderDocumentHeader(design, resolvedBanner, schoolLogoUrl, false, {
        enabled: design.mpGovtMode !== false,
        showBoardHeaderLine: design.showBoardHeaderLine,
        boardHeaderLine: design.boardHeaderLine,
        showUdiseLine: design.showUdiseLine,
        udiseCode: design.udiseCode,
        recognitionNo: design.recognitionNo,
        districtBlock: design.districtBlock,
        mediumLabel: design.mediumLabel,
      })}

      {/* Report Card Title Banner */}
      <div
        style={{
          marginTop: '10px',
          marginBottom: '12px',
          textAlign: 'center',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            backgroundColor: design.accentColor,
            color: '#FFFFFF',
            padding: '4px 18px',
            borderRadius: '4px',
            fontSize: `${design.titleFontSize}px`,
            fontWeight: 900,
            letterSpacing: '0.06em',
          }}
        >
          {formatBilingualLabel(design.docTitleEn, design.docTitleHi, design.docLang)}
        </div>
        <div
          style={{
            fontSize: `${Math.max(10, design.bodyFontSize)}px`,
            fontWeight: 700,
            color: design.primaryColor,
            marginTop: '4px',
          }}
        >
          {examName || 'Annual Examination'} · Session {session}
        </div>
      </div>

      {/* Student Profile Grid + Generous Passport Photo Box */}
      <div
        style={{
          display: 'flex',
          gap: '14px',
          alignItems: 'center',
          marginBottom: '12px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: `repeat(${design.studentInfoColumns}, minmax(0, 1fr))`,
            gap: '6px 14px',
            padding: '10px 13px',
            border: `1.5px solid ${design.tableBorderColor}`,
            backgroundColor: 'transparent',
            borderRadius: '4px',
          }}
        >
          {visibleInfoRows.map((row) => (
            <div key={row.id} style={{ fontSize: `${design.bodyFontSize}px`, lineHeight: 1.38 }}>
              <span style={{ fontWeight: 700, color: design.primaryColor }}>
                {formatBilingualLabel(row.labelEn, row.labelHi, design.docLang)}:{' '}
              </span>
              <span style={{ fontWeight: 600 }}>{resolveInfoValue(row.key, row.customValue)}</span>
            </div>
          ))}
        </div>

        {design.showStudentPhoto && (
          <div
            style={{
              width: `${design.photoWidthPx || 102}px`,
              height: `${design.photoHeightPx || 124}px`,
              border: `2px solid ${design.primaryColor}`,
              borderRadius: '6px',
              padding: '3px',
              backgroundColor: '#FFFFFF',
              boxSizing: 'border-box',
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                flex: 1,
                width: '100%',
                border: `1px dashed ${design.accentColor}`,
                borderRadius: '3px',
                overflow: 'hidden',
                backgroundColor: '#F8FAFC',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {studentPhotoUrl ? (
                <img
                  src={studentPhotoUrl}
                  alt={getStudentFullName(student)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    color: '#64748B',
                    textAlign: 'center',
                    padding: '4px',
                    lineHeight: 1.35,
                  }}
                >
                  छात्र फोटो
                  <br />
                  Passport Photo
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Marks Table */}
      <div style={{ position: 'relative', zIndex: 2, marginBottom: '12px' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: `${design.bodyFontSize}px`,
            backgroundColor: 'transparent',
          }}
        >
          <thead>
            <tr>
              {visibleColumns.map((col) => (
                <th
                  key={col.id}
                  style={{
                    backgroundColor: design.tableHeaderBg,
                    color: design.tableHeaderText,
                    border: `1px solid ${design.tableBorderColor}`,
                    padding: `${design.rowPaddingY + 1}px 6px`,
                    textAlign: col.align,
                    fontWeight: 800,
                    width: col.widthPct ? `${col.widthPct}%` : undefined,
                  }}
                >
                  {formatBilingualLabel(col.labelEn, col.labelHi, design.docLang)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {effectiveMarks.map((mark, idx) => {
              const maxM = Number(mark.maxMarks || 100);
              const passM = Math.round(maxM * 0.33);
              const obtM = mark.isAbsent ? 0 : Number(mark.obtainedMarks || 0);
              const pct = maxM > 0 ? Number(((obtM / maxM) * 100).toFixed(1)) : 0;
              const g = mark.isAbsent
                ? { grade: 'AB', remark: 'Absent / अनुपस्थित' }
                : computeGradeFromPct(pct, gradingSystem);

              return (
                <tr
                  key={mark.id || idx}
                  style={{
                    backgroundColor: idx % 2 === 1 ? 'rgba(15, 23, 42, 0.035)' : 'transparent',
                  }}
                >
                  {visibleColumns.map((col) => {
                    let cellContent: React.ReactNode = col.customDefault || '—';
                    switch (col.key) {
                      case 'sno':
                        cellContent = idx + 1;
                        break;
                      case 'subject':
                        cellContent = <strong>{mark.subject}</strong>;
                        break;
                      case 'maxMarks':
                        cellContent = maxM;
                        break;
                      case 'passMarks':
                        cellContent = passM;
                        break;
                      case 'theoryMarks':
                        cellContent = mark.isAbsent ? 'AB' : (mark.theoryMarks ?? Math.round(obtM * 0.8));
                        break;
                      case 'practicalMarks':
                        cellContent = mark.isAbsent ? '—' : (mark.practicalMarks ?? obtM - Math.round(obtM * 0.8));
                        break;
                      case 'obtainedMarks':
                        cellContent = (
                          <strong style={{ color: obtM < passM ? '#DC2626' : design.primaryColor }}>
                            {mark.isAbsent ? 'AB' : obtM}
                          </strong>
                        );
                        break;
                      case 'percent':
                        cellContent = mark.isAbsent ? '0%' : `${pct}%`;
                        break;
                      case 'grade':
                        cellContent = <strong>{mark.grade || g.grade}</strong>;
                        break;
                      case 'remarks':
                        cellContent = mark.remarks || g.remark;
                        break;
                      default:
                        cellContent = col.customDefault || '—';
                    }
                    return (
                      <td
                        key={col.id}
                        style={{
                          border: `1px solid ${design.tableBorderColor}`,
                          padding: `${design.rowPaddingY}px 6px`,
                          textAlign: col.align,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {cellContent}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {/* Grand Total Row */}
            <tr style={{ backgroundColor: `${design.primaryColor}15`, fontWeight: 900 }}>
              {visibleColumns.map((col) => {
                let val: React.ReactNode = '';
                if (col.key === 'subject') val = design.docLang === 'HI' ? 'कुल योग (GRAND TOTAL)' : 'GRAND TOTAL / कुल योग';
                else if (col.key === 'maxMarks') val = totalMax;
                else if (col.key === 'obtainedMarks') val = totalObt;
                else if (col.key === 'percent') val = `${overallPct}%`;
                else if (col.key === 'grade') val = overallGrade.grade;
                else if (col.key === 'remarks') val = passedAll ? 'PASS' : 'PROMOTED / SUPP.';
                return (
                  <td
                    key={col.id}
                    style={{
                      border: `1.5px solid ${design.tableBorderColor}`,
                      padding: `${design.rowPaddingY + 1}px 6px`,
                      textAlign: col.align,
                      color: design.primaryColor,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {val}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Result Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: design.showRankAndDivision ? 'repeat(4, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
          gap: '8px',
          marginBottom: '12px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div style={{ border: `1.5px solid ${design.tableBorderColor}`, borderRadius: '4px', padding: '6px 8px', backgroundColor: 'rgba(255,255,255,0.88)' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
            {design.mpGovtMode ? 'वार्षिक परिणाम व कक्षोन्नति / Result' : 'Result / परिणाम'}
          </div>
          <div style={{ fontSize: `${design.bodyFontSize}px`, fontWeight: 900, color: passedAll ? '#15803D' : '#DC2626' }}>
            {passedAll
              ? design.promotedToClass
                ? `उत्तीर्ण · Promoted to ${design.promotedToClass}`
                : 'उत्तीर्ण / PASSED & PROMOTED'
              : 'पुनः परीक्षा / REMEDIAL'}
          </div>
        </div>
        <div style={{ border: `1.5px solid ${design.tableBorderColor}`, borderRadius: '4px', padding: '6px 8px', backgroundColor: 'rgba(255,255,255,0.88)' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Percentage & Grade</div>
          <div style={{ fontSize: `${design.bodyFontSize + 1}px`, fontWeight: 900, color: design.primaryColor, fontVariantNumeric: 'tabular-nums' }}>
            {overallPct}% ({overallGrade.grade})
          </div>
        </div>
        {design.showRankAndDivision && (
          <div style={{ border: `1.5px solid ${design.tableBorderColor}`, borderRadius: '4px', padding: '6px 8px', backgroundColor: 'rgba(255,255,255,0.88)' }}>
            <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Division / Rank</div>
            <div style={{ fontSize: `${design.bodyFontSize}px`, fontWeight: 800, color: design.primaryColor }}>
              {classRank ? `Rank #${classRank} · ` : ''}{division.split(' ')[0]} Div.
            </div>
          </div>
        )}
        {design.showAttendanceSummary && (
          <div style={{ border: `1.5px solid ${design.tableBorderColor}`, borderRadius: '4px', padding: '6px 8px', backgroundColor: 'rgba(255,255,255,0.88)' }}>
            <div style={{ fontSize: '9px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Attendance / उपस्थिति</div>
            <div style={{ fontSize: `${design.bodyFontSize}px`, fontWeight: 800, color: design.primaryColor, fontVariantNumeric: 'tabular-nums' }}>
              {attendanceSummary
                ? `${attendanceSummary.present}/${attendanceSummary.total} (${attendanceSummary.percent}%)`
                : '196 / 220 Days (89%)'}
            </div>
          </div>
        )}
      </div>

      {/* Co-Scholastic + Remarks */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: design.showCoScholastic && design.showRemarksBox ? '1fr 1fr' : '1fr',
          gap: '10px',
          marginBottom: '12px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {design.showCoScholastic && visibleCoScholastic.length > 0 && (
          <div style={{ border: `1px solid ${design.tableBorderColor}`, borderRadius: '4px', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.88)' }}>
            <div style={{ backgroundColor: design.tableHeaderBg, color: design.tableHeaderText, padding: '4px 8px', fontSize: '10px', fontWeight: 800 }}>
              Co-Scholastic & Character Grades / सह-शैक्षणिक मूल्यांकन
            </div>
            <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {visibleCoScholastic.map((cs) => (
                <div key={cs.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: `${Math.max(9.5, design.bodyFontSize - 0.5)}px`, borderBottom: '1px dashed #E2E8F0', paddingBottom: '2px' }}>
                  <span>{cs.label}</span>
                  <strong style={{ color: design.primaryColor }}>{cs.grade}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {design.showRemarksBox && (
          <div style={{ border: `1px solid ${design.tableBorderColor}`, borderRadius: '4px', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.88)' }}>
            <div style={{ backgroundColor: design.tableHeaderBg, color: design.tableHeaderText, padding: '4px 8px', fontSize: '10px', fontWeight: 800 }}>
              Class Teacher & Principal Remarks / टिप्पणी
            </div>
            <div style={{ padding: '8px', fontSize: `${design.bodyFontSize}px`, lineHeight: 1.45 }}>
              <p style={{ margin: 0 }}>
                <strong>Performance:</strong> {overallGrade.remark} progress during session {session}. Keep up the dedication and discipline.
              </p>
              <p style={{ margin: '6px 0 0', fontSize: '10px', color: '#475569' }}>
                Result Declaration Date: <strong>{formatDateDMY(new Date().toISOString().slice(0, 10))}</strong>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Grading Scale Legend */}
      {design.showGradingScale && (
        <div
          style={{
            border: `1px solid ${design.tableBorderColor}`,
            borderRadius: '4px',
            padding: '4px 8px',
            fontSize: '9.5px',
            textAlign: 'center',
            backgroundColor: design.tableStripeBg,
            marginBottom: '14px',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {gradingSystem === 'MP_RSKMP' ? (
            <>
              <strong>म.प्र. राज्य शिक्षा केंद्र (RSKMP / CCE) ग्रेडिंग प्रणाली:</strong>{' '}
              A+ (91–100% उत्कृष्ट) · A (81–90% बहुत अच्छा) · B+ (71–80% अच्छा) · B (61–70% संतोषजनक) · C+ (51–60% औसत) · C (33–50% उत्तीर्ण) · D (&lt;33% पुनरावृत्ति आवश्यक)
            </>
          ) : (
            <>
              <strong>Grading Scale:</strong> A1 (91-100%) · A2 (81-90%) · B1 (71-80%) · B2 (61-70%) · C1 (51-60%) · C2 (41-50%) · D (33-40% Pass) · E (&lt;33% Needs Improvement)
            </>
          )}
        </div>
      )}

      {/* Footer Signatures & QR */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: '14px',
          display: 'grid',
          gridTemplateColumns: design.showQrCode ? 'auto 1fr 1fr 1fr' : '1fr 1fr 1fr',
          alignItems: 'end',
          gap: '14px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {design.showQrCode && (
          <div style={{ backgroundColor: '#FFFFFF', padding: '4px', border: '1px solid #CBD5E1', borderRadius: '4px' }}>
            <QRCodeSVG
              value={`MMPS-RC|ADM:${student.admissionNo}|NAME:${getStudentFullName(student)}|PCT:${overallPct}%|SESSION:${session}`}
              size={52}
            />
          </div>
        )}
        <div style={{ textAlign: 'center' }}>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.leftSignLabel || 'Class Teacher'}
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.centerSignLabel || 'Parent Signature'}
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '2px' }}>
            {design.showSchoolStamp && principalSealUrl && (
              <img src={principalSealUrl} alt="Seal" style={{ height: '38px', objectFit: 'contain', opacity: 0.9 }} />
            )}
            {resolvedSig && (
              <img src={resolvedSig} alt="Principal Signature" style={{ height: '32px', objectFit: 'contain' }} />
            )}
          </div>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.rightSignLabel || 'Principal'}
          </div>
        </div>
      </div>

      {design.footerNote && (
        <div
          style={{
            marginTop: '8px',
            textAlign: 'center',
            fontSize: '9px',
            color: '#64748B',
            borderTop: '1px dashed #CBD5E1',
            paddingTop: '4px',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {design.footerNote}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. CUSTOM TRANSFER CERTIFICATE (TC) RENDERER
// ============================================================================
export interface CustomTcProps {
  design: TcStudioDesign;
  student: Student;
  studentPhotoUrl?: string;
  schoolLogoUrl: string;
  headerBannerUrl?: string;
  principalSignatureUrl?: string;
  principalSealUrl?: string;
  tcMeta: {
    tcNo: string;
    issueDate: string;
    leavingDate: string;
    reasonLeaving: string;
    conduct: string;
    examResult: string;
    promotionStatus: string;
    attendanceDays: string;
    feeStatus: string;
    remarks: string;
    subjectsStudied?: string;
    failedStatus?: string;
    feeConcession?: string;
    nccScout?: string;
    applicationDate?: string;
  };
  session: string;
}

export const CustomTransferCertificateRenderer: React.FC<CustomTcProps> = ({
  design,
  student,
  studentPhotoUrl,
  schoolLogoUrl,
  headerBannerUrl,
  principalSignatureUrl,
  principalSealUrl,
  tcMeta,
  session,
}) => {
  const resolvedBanner = headerBannerUrl || DEFAULT_SCHOOL_CREST;
  const resolvedSig = design.customSignatureUrl || principalSignatureUrl || '';
  const isLandscape = design.paperOrientation === 'LANDSCAPE';
  const visibleRows = design.rows.filter((r) => r.visible);

  const resolveTcValue = (key: string, customValue?: string): string => {
    if (customValue && customValue.trim()) return customValue;
    switch (key) {
      case 'studentName':
        return getStudentFullName(student);
      case 'fatherName':
        return student.fatherName || '—';
      case 'motherName':
        return student.motherName || '—';
      case 'nationality':
        return 'भारतीय / Indian';
      case 'casteCategory':
        return student.caste || 'General (सामान्य)';
      case 'nationalityCaste':
        return `Indian / ${student.caste || 'General'}`;
      case 'dobFigures':
        return student.dob ? formatDateDMY(student.dob) : '—';
      case 'dobWords':
        return dobToWords(student.dob);
      case 'samagraAadhar':
        return [student.sssmId ? `Samagra ID: ${student.sssmId}` : '', student.aadharNo ? `Aadhaar: ${student.aadharNo}` : '']
          .filter(Boolean)
          .join(' | ') || 'As per Scholar Register';
      case 'admissionDateClass':
        return `${student.admissionDate ? formatDateDMY(student.admissionDate) : '—'} (Class ${student.className || '—'})`;
      case 'lastClass':
        return `${student.className || '—'}${student.section ? ` - ${student.section}` : ''} (सत्र / Session ${session})`;
      case 'examResult':
        return tcMeta.examResult || 'उत्तीर्ण / Passed Annual Examination';
      case 'failedStatus':
        return tcMeta.failedStatus || 'नहीं / No';
      case 'subjectsStudied':
        return tcMeta.subjectsStudied || 'Hindi, English, Mathematics, Science / EVS, Social Science, Sanskrit';
      case 'promotionStatus':
        return tcMeta.promotionStatus || 'हाँ, अगली उच्च कक्षा में पदोन्नत / Yes, Promoted to Higher Class';
      case 'attendanceDays':
        return tcMeta.attendanceDays || '196 / 220 Days';
      case 'feeStatus':
        return tcMeta.feeStatus || 'समस्त शुल्क भुगतान पूर्ण / All School Dues Paid & Cleared';
      case 'feeConcession':
        return tcMeta.feeConcession || (student.isFeeConcession ? `Yes (${student.concessionPercent || 0}%)` : 'कोई नहीं / Nil');
      case 'nccScout':
        return tcMeta.nccScout || 'नहीं / N.A. (Active in School Sports & Yoga)';
      case 'applicationIssueDates':
        return `आवेदन: ${formatDateDMY(tcMeta.applicationDate || tcMeta.issueDate)} | जारी: ${formatDateDMY(tcMeta.issueDate)}`;
      case 'leavingDateReason':
        return `${tcMeta.leavingDate ? formatDateDMY(tcMeta.leavingDate) : formatDateDMY(tcMeta.issueDate)} — ${tcMeta.reasonLeaving || 'Higher Studies / Parent Transfer'}`;
      case 'leavingDate':
        return tcMeta.leavingDate ? formatDateDMY(tcMeta.leavingDate) : formatDateDMY(new Date().toISOString().slice(0, 10));
      case 'reasonLeaving':
        return tcMeta.reasonLeaving || 'Parent Transfer / Higher Studies';
      case 'conduct':
        return tcMeta.conduct || 'उत्तम / Good & Disciplined';
      case 'remarks':
        return tcMeta.remarks || 'उज्ज्वल भविष्य की शुभकामनाएँ / Best wishes for bright future.';
      default:
        return customValue || '—';
    }
  };

  return (
    <div
      style={{
        width: isLandscape ? '1040px' : '794px',
        minHeight: isLandscape ? '735px' : '1080px',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        padding: `${design.pagePadding}px`,
        boxSizing: 'border-box',
        fontFamily: getProDocFontCss(design.fontFamily),
        color: design.textColor,
        ...buildBgStyle(design),
        ...getBorderFrameCss(
          design.borderFrame,
          design.borderColor,
          design.accentColor,
          design.borderWidth,
          design.borderRadius
        ),
      }}
    >
      {/* Center Watermark strictly uses the Rounded School Crest Logo */}
      {renderBgOverlays(design, schoolLogoUrl)}

      {/* Header (2-Color Logo + School Name Banner + U-DISE/Recognition inline directly below school name) */}
      {renderDocumentHeader(design, resolvedBanner, schoolLogoUrl, false, {
        enabled: design.mpGovtMode !== false,
        showBoardHeaderLine: design.showBoardHeaderLine,
        boardHeaderLine: design.boardHeaderLine,
        showUdiseLine: design.showUdiseLine,
        udiseCode: design.udiseCode,
        recognitionNo: design.recognitionNo,
        districtBlock: design.districtBlock,
        mediumLabel: design.mediumLabel,
      })}

      {/* Centered TC Document Title Banner */}
      <div
        style={{
          marginTop: '8px',
          marginBottom: '8px',
          textAlign: 'center',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            backgroundColor: design.primaryColor,
            color: '#FFFFFF',
            padding: '5px 22px',
            borderRadius: '4px',
            fontSize: `${design.titleFontSize}px`,
            fontWeight: 900,
            letterSpacing: '0.06em',
          }}
        >
          {formatBilingualLabel(design.docTitleEn, design.docTitleHi, design.docLang)}
        </div>
      </div>

      {/* Registration Strip + Dedicated Spacious Student Passport Photo Column */}
      <div
        style={{
          marginBottom: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '5px 14px',
            padding: '9px 12px',
            border: `1px solid ${design.tableBorderColor}`,
            borderRadius: '4px',
            backgroundColor: 'rgba(255,255,255,0.88)',
            fontSize: `${Math.max(9.5, design.bodyFontSize - 0.5)}px`,
            fontWeight: 700,
            lineHeight: 1.4,
          }}
        >
          <div>
            <strong style={{ color: design.primaryColor }}>पुस्तक क्र. / Book No.:</strong>{' '}
            <span>{design.bookNo || '01'}</span>
          </div>
          <div>
            <strong style={{ color: design.primaryColor }}>TC क्रमांक / TC No.:</strong>{' '}
            <span style={{ color: design.primaryColor, fontWeight: 900 }}>{tcMeta.tcNo}</span>
          </div>
          <div>
            <strong style={{ color: design.primaryColor }}>दाखिल-खारिज / Scholar No.:</strong>{' '}
            <span>{student.admissionNo || '—'}</span>
          </div>
          <div>
            <strong style={{ color: design.primaryColor }}>जारी दिनांक / Issue Date:</strong>{' '}
            <span>{formatDateDMY(tcMeta.issueDate)}</span>
          </div>
          <div>
            <strong style={{ color: design.primaryColor }}>समग्र आईडी / Samagra ID:</strong>{' '}
            <span style={{ fontFamily: 'monospace' }}>{student.sssmId || '—'}</span>
          </div>
          <div>
            <strong style={{ color: design.primaryColor }}>शैक्षणिक सत्र / Session:</strong>{' '}
            <span>{session}</span>
          </div>
        </div>

        {design.showStudentPhoto && (
          <div
            style={{
              width: `${design.photoWidthPx || 98}px`,
              height: `${design.photoHeightPx || 120}px`,
              border: `2px solid ${design.primaryColor}`,
              borderRadius: '6px',
              padding: '3px',
              backgroundColor: '#FFFFFF',
              boxSizing: 'border-box',
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                flex: 1,
                width: '100%',
                border: `1px dashed ${design.accentColor}`,
                borderRadius: '3px',
                overflow: 'hidden',
                backgroundColor: '#F8FAFC',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {studentPhotoUrl ? (
                <img
                  src={studentPhotoUrl}
                  alt={getStudentFullName(student)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    color: '#64748B',
                    textAlign: 'center',
                    padding: '4px',
                    lineHeight: 1.35,
                  }}
                >
                  छात्र फोटो
                  <br />
                  Passport Photo
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TC Rows Table / 2-Column Grid */}
      <div style={{ position: 'relative', zIndex: 2, marginBottom: '12px' }}>
        {design.layoutColumns === 1 ? (
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: `${design.bodyFontSize}px`,
              backgroundColor: 'transparent',
            }}
          >
            <tbody>
              {visibleRows.map((row, idx) => (
                <tr
                  key={row.id}
                  style={{
                    backgroundColor: idx % 2 === 1 ? 'rgba(15, 23, 42, 0.035)' : 'transparent',
                  }}
                >
                  {design.showRowNumbers && (
                    <td
                      style={{
                        border: `1px solid ${design.tableBorderColor}`,
                        padding: `${design.rowPaddingY}px 7px`,
                        width: '36px',
                        textAlign: 'center',
                        fontWeight: 800,
                        color: design.primaryColor,
                      }}
                    >
                      {idx + 1}.
                    </td>
                  )}
                  <td
                    style={{
                      border: `1px solid ${design.tableBorderColor}`,
                      padding: `${design.rowPaddingY}px 9px`,
                      width: '48%',
                      fontWeight: 700,
                      color: design.primaryColor,
                    }}
                  >
                    {formatBilingualLabel(row.labelEn, row.labelHi, design.docLang)}
                  </td>
                  <td
                    style={{
                      border: `1px solid ${design.tableBorderColor}`,
                      padding: `${design.rowPaddingY}px 10px`,
                      fontWeight: 700,
                      color: design.textColor,
                    }}
                  >
                    {resolveTcValue(row.key, row.customValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '6px',
            }}
          >
            {visibleRows.map((row, idx) => (
              <div
                key={row.id}
                style={{
                  border: `1px solid ${design.tableBorderColor}`,
                  padding: `${design.rowPaddingY}px 8px`,
                  backgroundColor: idx % 2 === 1 ? 'rgba(15, 23, 42, 0.035)' : 'transparent',
                  borderRadius: '3px',
                  fontSize: `${design.bodyFontSize}px`,
                }}
              >
                <div style={{ fontWeight: 700, color: design.primaryColor, fontSize: `${Math.max(9, design.bodyFontSize - 1)}px` }}>
                  {design.showRowNumbers ? `${idx + 1}. ` : ''}
                  {formatBilingualLabel(row.labelEn, row.labelHi, design.docLang)}
                </div>
                <div style={{ fontWeight: 800, color: design.textColor, marginTop: '2px' }}>
                  {resolveTcValue(row.key, row.customValue)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Declaration Paragraph */}
      {design.showDeclarationNote && (
        <div
          style={{
            border: `1px dashed ${design.accentColor}`,
            backgroundColor: `${design.accentColor}12`,
            borderRadius: '4px',
            padding: '8px 12px',
            fontSize: `${Math.max(10, design.bodyFontSize - 0.5)}px`,
            lineHeight: 1.45,
            marginBottom: '16px',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {(design.docLang === 'EN' || design.docLang === 'BILINGUAL') && design.declarationTextEn && (
            <p style={{ margin: 0, fontWeight: 600 }}>{design.declarationTextEn}</p>
          )}
          {(design.docLang === 'HI' || design.docLang === 'BILINGUAL') && design.declarationTextHi && (
            <p style={{ margin: design.docLang === 'BILINGUAL' ? '4px 0 0' : 0, fontWeight: 600 }}>
              {design.declarationTextHi}
            </p>
          )}
        </div>
      )}

      {/* Signatures & QR Footer */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: '18px',
          display: 'grid',
          gridTemplateColumns: design.showQrCode ? 'auto 1fr 1fr 1fr' : '1fr 1fr 1fr',
          alignItems: 'end',
          gap: '14px',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {design.showQrCode && (
          <div style={{ backgroundColor: '#FFFFFF', padding: '4px', border: '1px solid #CBD5E1', borderRadius: '4px' }}>
            <QRCodeSVG
              value={`MMPS-TC|NO:${tcMeta.tcNo}|ADM:${student.admissionNo}|NAME:${getStudentFullName(student)}|DATE:${tcMeta.issueDate}`}
              size={54}
            />
          </div>
        )}
        <div style={{ textAlign: 'center' }}>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.leftSignLabel || 'Prepared By'}
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.centerSignLabel || 'Checked By'}
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '2px' }}>
            {design.showSchoolStamp && principalSealUrl && (
              <img src={principalSealUrl} alt="Seal" style={{ height: '40px', objectFit: 'contain', opacity: 0.9 }} />
            )}
            {resolvedSig && (
              <img src={resolvedSig} alt="Principal Signature" style={{ height: '32px', objectFit: 'contain' }} />
            )}
          </div>
          <div style={{ borderTop: `1.5px solid ${design.primaryColor}`, paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: design.primaryColor }}>
            {design.rightSignLabel || 'Principal'}
          </div>
        </div>
      </div>

      {/* Optional MP Govt BEO / DEO Countersignature Box for Inter-District / Inter-State Transfer */}
      {design.showBeoCountersign && (
        <div
          style={{
            marginTop: '10px',
            padding: '7px 12px',
            border: `1px dashed ${design.tableBorderColor}`,
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            fontSize: '9.5px',
            position: 'relative',
            zIndex: 2,
            backgroundColor: 'rgba(255,255,255,0.85)',
          }}
        >
          <div>
            <strong>प्रतिहस्ताक्षरित (Countersigned for Inter-District / Inter-State Transfer):</strong>
            <div style={{ color: '#475569', marginTop: '2px' }}>
              क्रमांक / Dispatch No.: ___________________ &nbsp;&nbsp; दिनांक / Date: _______________
            </div>
          </div>
          <div style={{ textAlign: 'center', minWidth: '185px' }}>
            <div style={{ borderTop: `1px solid ${design.primaryColor}`, paddingTop: '3px', fontWeight: 800, color: design.primaryColor }}>
              विकासखंड / जिला शिक्षा अधिकारी (BEO / DEO)
            </div>
          </div>
        </div>
      )}

      {design.footerNote && (
        <div
          style={{
            marginTop: '8px',
            textAlign: 'center',
            fontSize: '9px',
            color: '#64748B',
            borderTop: '1px dashed #CBD5E1',
            paddingTop: '4px',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {design.footerNote}
        </div>
      )}
    </div>
  );
};
