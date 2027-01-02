import {
  IdCardStudioDesign,
  ProDocBorderFrame,
  ProDocFontFamily,
  ProDocPatternStyle,
  ProDocSharedDesign,
  ProDocumentStudioStore,
  ReportCardStudioDesign,
  SchoolSettings,
  TcStudioDesign,
} from '../types/erp';

export interface ProDocTemplatePreset {
  id: string;
  nameEn: string;
  nameHi: string;
  swatchPrimary: string;
  swatchAccent: string;
  swatchBg: string;
  patch: Partial<ProDocSharedDesign> & {
    tableHeaderBg?: string;
    tableHeaderText?: string;
    tableStripeBg?: string;
    tableBorderColor?: string;
    photoBorderColor?: string;
  };
}

export const PRO_DOC_TEMPLATES: ProDocTemplatePreset[] = [
  {
    id: 'MP_GOVT_OFFICIAL',
    nameEn: 'MP Govt Official (RSKMP / MPBSE)',
    nameHi: 'म.प्र. शासन आधिकारिक (RSKMP / MPBSE)',
    swatchPrimary: '#0F2744',
    swatchAccent: '#B45309',
    swatchBg: '#FFFEF9',
    patch: {
      templateId: 'MP_GOVT_OFFICIAL',
      docLang: 'BILINGUAL',
      bgMode: 'SOLID',
      bgColor: '#FFFEF9',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#FFFDF4',
      bgGradientAngle: 180,
      primaryColor: '#0F2744',
      accentColor: '#B45309',
      textColor: '#111827',
      borderFrame: 'DOUBLE_OFFICIAL',
      borderColor: '#0F2744',
      borderWidth: 3,
      headerLayout: 'BANNER_2COLOR',
      headerBgColor: '#FFFFFF',
      headerTextColor: '#0F2744',
      headerSubTextColor: '#334155',
      bannerTransparentBlend: true,
      showWatermark: true,
      watermarkMode: 'LOGO',
      watermarkOpacity: 0.08,
      patternStyle: 'NONE',
      patternOpacity: 0,
      fontFamily: 'DEVANAGARI_HINDI',
      tableHeaderBg: '#0F2744',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#F8FAFC',
      tableBorderColor: '#475569',
      photoBorderColor: '#0F2744',
    },
  },
  {
    id: 'ROYAL_NAVY_GOLD',
    nameEn: 'Royal Navy & Gold',
    nameHi: 'रॉयल नेवी एवं गोल्ड',
    swatchPrimary: '#0B1D51',
    swatchAccent: '#C59B27',
    swatchBg: '#FFFFFF',
    patch: {
      templateId: 'ROYAL_NAVY_GOLD',
      bgMode: 'GRADIENT',
      bgColor: '#FFFFFF',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#F4F7FC',
      bgGradientAngle: 160,
      primaryColor: '#0B1D51',
      accentColor: '#C59B27',
      textColor: '#0F172A',
      borderFrame: 'DOUBLE_OFFICIAL',
      borderColor: '#0B1D51',
      borderWidth: 3,
      headerLayout: 'DUAL_LOGO',
      headerBgColor: '#0B1D51',
      headerTextColor: '#FFFFFF',
      headerSubTextColor: '#FDE68A',
      patternStyle: 'ROYAL_CORNERS',
      patternOpacity: 0.08,
      tableHeaderBg: '#0B1D51',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#F1F5F9',
      tableBorderColor: '#94A3B8',
      photoBorderColor: '#C59B27',
    },
  },
  {
    id: 'CLASSIC_MPBSE_GAZETTE',
    nameEn: 'Classic Official Gazette',
    nameHi: 'क्लासिक सरकारी गजट',
    swatchPrimary: '#1E293B',
    swatchAccent: '#B45309',
    swatchBg: '#FFFDF7',
    patch: {
      templateId: 'CLASSIC_MPBSE_GAZETTE',
      bgMode: 'SOLID',
      bgColor: '#FFFDF7',
      bgGradientFrom: '#FFFDF7',
      bgGradientTo: '#FEF9E7',
      bgGradientAngle: 180,
      primaryColor: '#1E293B',
      accentColor: '#B45309',
      textColor: '#111827',
      borderFrame: 'ORNAMENTAL_GOLD',
      borderColor: '#92400E',
      borderWidth: 3,
      headerLayout: 'CENTER_LOGO',
      headerBgColor: '#FFFBEB',
      headerTextColor: '#1E293B',
      headerSubTextColor: '#92400E',
      patternStyle: 'GUILLOCHE',
      patternOpacity: 0.07,
      tableHeaderBg: '#1E293B',
      tableHeaderText: '#FEF3C7',
      tableStripeBg: '#FEFCE8',
      tableBorderColor: '#B45309',
      photoBorderColor: '#92400E',
    },
  },
  {
    id: 'EMERALD_INSTITUTIONAL',
    nameEn: 'Emerald Heritage',
    nameHi: 'एमरल्ड हेरिटेज',
    swatchPrimary: '#065F46',
    swatchAccent: '#D97706',
    swatchBg: '#F7FDFB',
    patch: {
      templateId: 'EMERALD_INSTITUTIONAL',
      bgMode: 'GRADIENT',
      bgColor: '#F7FDFB',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#ECFDF5',
      bgGradientAngle: 145,
      primaryColor: '#065F46',
      accentColor: '#D97706',
      textColor: '#064E3B',
      borderFrame: 'DOUBLE_OFFICIAL',
      borderColor: '#065F46',
      borderWidth: 3,
      headerLayout: 'LEFT_LOGO',
      headerBgColor: '#065F46',
      headerTextColor: '#FFFFFF',
      headerSubTextColor: '#A7F3D0',
      patternStyle: 'DOTS',
      patternOpacity: 0.07,
      tableHeaderBg: '#065F46',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#ECFDF5',
      tableBorderColor: '#6EE7B7',
      photoBorderColor: '#059669',
    },
  },
  {
    id: 'CRIMSON_ACADEMIC_CREST',
    nameEn: 'Crimson Academic Crest',
    nameHi: 'क्रिमसन एकेडमिक क्रेस्ट',
    swatchPrimary: '#9F1239',
    swatchAccent: '#1D4ED8',
    swatchBg: '#FFF8F9',
    patch: {
      templateId: 'CRIMSON_ACADEMIC_CREST',
      bgMode: 'GRADIENT',
      bgColor: '#FFFFFF',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#FFF1F2',
      bgGradientAngle: 150,
      primaryColor: '#9F1239',
      accentColor: '#1E3A8A',
      textColor: '#1F2937',
      borderFrame: 'BOLD_SOLID',
      borderColor: '#9F1239',
      borderWidth: 3,
      headerLayout: 'BANNER_STRIP',
      headerBgColor: '#9F1239',
      headerTextColor: '#FFFFFF',
      headerSubTextColor: '#FECDD3',
      patternStyle: 'DIAGONAL',
      patternOpacity: 0.05,
      tableHeaderBg: '#9F1239',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#FFF1F2',
      tableBorderColor: '#FDA4AF',
      photoBorderColor: '#9F1239',
    },
  },
  {
    id: 'MODERN_OCEAN_SLATE',
    nameEn: 'Modern Ocean Executive',
    nameHi: 'मॉडर्न ओशन एग्जीक्यूटिव',
    swatchPrimary: '#0369A1',
    swatchAccent: '#0F172A',
    swatchBg: '#F8FAFC',
    patch: {
      templateId: 'MODERN_OCEAN_SLATE',
      bgMode: 'GRADIENT',
      bgColor: '#FFFFFF',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#F0F9FF',
      bgGradientAngle: 135,
      primaryColor: '#0369A1',
      accentColor: '#0F172A',
      textColor: '#0F172A',
      borderFrame: 'MODERN_CLEAN',
      borderColor: '#0284C7',
      borderWidth: 2,
      headerLayout: 'LEFT_LOGO',
      headerBgColor: '#0F172A',
      headerTextColor: '#FFFFFF',
      headerSubTextColor: '#7DD3FC',
      patternStyle: 'GRID',
      patternOpacity: 0.05,
      tableHeaderBg: '#0369A1',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#F0F9FF',
      tableBorderColor: '#BAE6FD',
      photoBorderColor: '#0284C7',
    },
  },
  {
    id: 'MINIMAL_MONOCHROME',
    nameEn: 'Minimal Black & White',
    nameHi: 'क्लासिक ब्लैक एंड व्हाइट',
    swatchPrimary: '#111827',
    swatchAccent: '#4B5563',
    swatchBg: '#FFFFFF',
    patch: {
      templateId: 'MINIMAL_MONOCHROME',
      bgMode: 'SOLID',
      bgColor: '#FFFFFF',
      bgGradientFrom: '#FFFFFF',
      bgGradientTo: '#FFFFFF',
      bgGradientAngle: 180,
      primaryColor: '#111827',
      accentColor: '#374151',
      textColor: '#111827',
      borderFrame: 'CLASSIC_LEDGER',
      borderColor: '#111827',
      borderWidth: 2,
      headerLayout: 'CENTER_LOGO',
      headerBgColor: '#FFFFFF',
      headerTextColor: '#111827',
      headerSubTextColor: '#4B5563',
      patternStyle: 'NONE',
      patternOpacity: 0,
      tableHeaderBg: '#1F2937',
      tableHeaderText: '#FFFFFF',
      tableStripeBg: '#F9FAFB',
      tableBorderColor: '#4B5563',
      photoBorderColor: '#111827',
    },
  },
];

export const PRO_DOC_FONT_OPTIONS: Array<{
  id: ProDocFontFamily;
  labelEn: string;
  labelHi: string;
  cssFamily: string;
}> = [
  {
    id: 'SANS_MODERN',
    labelEn: 'Modern Sans (Plus Jakarta / Clean)',
    labelHi: 'मॉडर्न सैंस (साफ़ एवं आधुनिक)',
    cssFamily: '"Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif',
  },
  {
    id: 'SERIF_CLASSIC',
    labelEn: 'Classic Academic Serif (Georgia)',
    labelHi: 'क्लासिक सेरिफ़ (पारंपरिक)',
    cssFamily: 'Georgia, "Noto Serif Devanagari", Cambria, serif',
  },
  {
    id: 'DEVANAGARI_HINDI',
    labelEn: 'Hindi Devanagari Crisp',
    labelHi: 'हिंदी देवनागरी स्पष्ट',
    cssFamily: '"Noto Sans Devanagari", "Mukta", "Kohinoor Devanagari", sans-serif',
  },
  {
    id: 'FORMAL_TIMES',
    labelEn: 'Official Gazette Times',
    labelHi: 'आधिकारिक गजट टाइम्स',
    cssFamily: '"Times New Roman", Times, "Noto Serif Devanagari", serif',
  },
  {
    id: 'GEOMETRIC_CLEAN',
    labelEn: 'Geometric Institutional',
    labelHi: 'जियोमेट्रिक क्लीन',
    cssFamily: '"Outfit", "Manrope", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: 'ROYAL_BOOK',
    labelEn: 'Royal Certificate Bookman',
    labelHi: 'रॉयल सर्टिफिकेट बुक',
    cssFamily: '"Palatino Linotype", "Book Antiqua", Palatino, serif',
  },
];

export function getProDocFontCss(font: ProDocFontFamily): string {
  return PRO_DOC_FONT_OPTIONS.find((f) => f.id === font)?.cssFamily || PRO_DOC_FONT_OPTIONS[0].cssFamily;
}

export function getPatternBackgroundCss(pattern: ProDocPatternStyle, color: string, opacity: number): React.CSSProperties {
  if (pattern === 'NONE' || opacity <= 0) return {};
  const encoded = encodeURIComponent(color);
  switch (pattern) {
    case 'DOTS':
      return {
        backgroundImage: `radial-gradient(${color} 1px, transparent 1px)`,
        backgroundSize: '14px 14px',
        opacity,
      };
    case 'GRID':
      return {
        backgroundImage: `linear-gradient(to right, ${color} 1px, transparent 1px), linear-gradient(to bottom, ${color} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
        opacity,
      };
    case 'DIAGONAL':
      return {
        backgroundImage: `repeating-linear-gradient(45deg, ${color} 0, ${color} 1px, transparent 0, transparent 14px)`,
        opacity,
      };
    case 'GUILLOCHE': {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><circle cx='20' cy='20' r='18' fill='none' stroke='${encoded}' stroke-width='0.8'/><circle cx='20' cy='20' r='10' fill='none' stroke='${encoded}' stroke-width='0.6'/><path d='M0 20 Q20 0 40 20 Q20 40 0 20Z' fill='none' stroke='${encoded}' stroke-width='0.6'/></svg>`;
      return {
        backgroundImage: `url("data:image/svg+xml,${svg}")`,
        backgroundSize: '40px 40px',
        opacity,
      };
    }
    case 'ROYAL_CORNERS': {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M24 4 L28 20 L44 24 L28 28 L24 44 L20 28 L4 24 L20 20 Z' fill='none' stroke='${encoded}' stroke-width='0.7'/></svg>`;
      return {
        backgroundImage: `url("data:image/svg+xml,${svg}")`,
        backgroundSize: '48px 48px',
        opacity,
      };
    }
    default:
      return {};
  }
}

export function getBorderFrameCss(
  frame: ProDocBorderFrame,
  color: string,
  accent: string,
  width: number,
  radius: number
): React.CSSProperties {
  const safeW = Math.max(1, width);
  switch (frame) {
    case 'NONE':
      return { border: '1px solid #E2E8F0', borderRadius: `${radius}px` };
    case 'DOUBLE_OFFICIAL':
      return {
        border: `${safeW}px double ${color}`,
        outline: `1.5px solid ${accent}`,
        outlineOffset: '-6px',
        borderRadius: `${radius}px`,
      };
    case 'ORNAMENTAL_GOLD':
      return {
        border: `${safeW}px solid ${accent}`,
        boxShadow: `inset 0 0 0 3px #FFFFFF, inset 0 0 0 5px ${color}`,
        borderRadius: `${radius}px`,
      };
    case 'BOLD_SOLID':
      return {
        border: `${safeW + 1}px solid ${color}`,
        borderRadius: `${radius}px`,
      };
    case 'CLASSIC_LEDGER':
      return {
        border: `${safeW}px solid ${color}`,
        outline: `1px solid ${color}`,
        outlineOffset: '-4px',
        borderRadius: `${radius}px`,
      };
    case 'MODERN_CLEAN':
    default:
      return {
        border: `${safeW}px solid ${color}`,
        borderRadius: `${radius}px`,
      };
  }
}

export function buildDefaultIdCardDesign(settings?: Partial<SchoolSettings>): IdCardStudioDesign {
  const schoolNameEn = settings?.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL';
  const subHeading =
    settings?.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001';
  return {
    templateId: 'ROYAL_NAVY_GOLD',
    docLang: 'BILINGUAL',
    bgMode: 'GRADIENT',
    bgColor: '#FFFFFF',
    bgGradientFrom: '#FFFFFF',
    bgGradientTo: '#F1F5FB',
    bgGradientAngle: 165,
    bgImageUrl: '',
    bgImageOpacity: 0.16,
    patternStyle: 'DOTS',
    patternOpacity: 0.06,
    primaryColor: '#0B1D51',
    accentColor: '#C59B27',
    textColor: '#0F172A',
    borderFrame: 'DOUBLE_OFFICIAL',
    borderColor: '#0B1D51',
    borderWidth: 2,
    borderRadius: 12,
    pagePadding: 10,
    headerLayout: 'BANNER_2COLOR',
    headerBgColor: '#FFFFFF',
    headerTextColor: '#0B1D51',
    headerSubTextColor: '#334155',
    schoolNameEn,
    schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
    subHeading,
    showSubHeading: true,
    docTitleEn: 'STUDENT IDENTITY CARD',
    docTitleHi: 'छात्र परिचय पत्र',
    showLogo: true,
    logoSize: 38,
    bannerHeightPx: 40,
    bannerTransparentBlend: true,
    customLogoUrl: '',
    showWatermark: true,
    watermarkMode: 'LOGO',
    watermarkText: 'MMPS NAGORA',
    watermarkOpacity: 0.08,
    watermarkSize: 138,
    fontFamily: 'SANS_MODERN',
    headingFontSize: 12,
    titleFontSize: 10,
    bodyFontSize: 9.5,
    rowPaddingY: 3,
    showQrCode: true,
    showSchoolStamp: false,
    leftSignLabel: 'Class Teacher',
    centerSignLabel: '',
    rightSignLabel: 'Principal Signature',
    customSignatureUrl: '',
    footerNote: settings?.phone ? `School Helpline: ${settings.phone}` : 'If found, please return to School Office.',
    orientation: 'VERTICAL',
    cardWidthMm: 62,
    cardHeightMm: 96,
    photoShape: 'ROUNDED',
    photoSizePx: 72,
    photoBorderColor: '#C59B27',
    detailColumns: 1,
    showBloodBadge: true,
    showBarcodeStrip: true,
    validUptoText: 'Session 2026-27',
    rows: [
      { id: 'r_adm', key: 'admissionNo', labelEn: 'Adm. No.', labelHi: 'प्रवेश क्र.', visible: true },
      { id: 'r_class', key: 'classSection', labelEn: 'Class', labelHi: 'कक्षा', visible: true },
      { id: 'r_roll', key: 'rollNo', labelEn: 'Roll No.', labelHi: 'रोल नं.', visible: true },
      { id: 'r_father', key: 'fatherName', labelEn: "Father's Name", labelHi: 'पिता का नाम', visible: true },
      { id: 'r_mother', key: 'motherName', labelEn: "Mother's Name", labelHi: 'माता का नाम', visible: false },
      { id: 'r_dob', key: 'dob', labelEn: 'Date of Birth', labelHi: 'जन्म तिथि', visible: true },
      { id: 'r_phone', key: 'phone', labelEn: 'Mobile No.', labelHi: 'मोबाइल', visible: true },
      { id: 'r_blood', key: 'bloodGroup', labelEn: 'Blood Group', labelHi: 'रक्त समूह', visible: false },
      { id: 'r_samagra', key: 'samagraId', labelEn: 'Samagra ID', labelHi: 'समग्र आईडी', visible: false },
      { id: 'r_village', key: 'village', labelEn: 'Village / Address', labelHi: 'ग्राम / पता', visible: true },
      { id: 'r_route', key: 'busRoute', labelEn: 'Bus Route', labelHi: 'बस रूट', visible: false },
    ],
  };
}

export function buildDefaultReportCardDesign(settings?: Partial<SchoolSettings>): ReportCardStudioDesign {
  const schoolNameEn = settings?.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL';
  const subHeading = `${settings?.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001'}${
    settings?.uDiseCode ? ` | UDISE: ${settings.uDiseCode}` : ''
  }`;
  return {
    templateId: 'MP_GOVT_OFFICIAL',
    docLang: 'BILINGUAL',
    bgMode: 'SOLID',
    bgColor: '#FFFEF9',
    bgGradientFrom: '#FFFFFF',
    bgGradientTo: '#F8FAFF',
    bgGradientAngle: 170,
    bgImageUrl: '',
    bgImageOpacity: 0.12,
    patternStyle: 'ROYAL_CORNERS',
    patternOpacity: 0.04,
    primaryColor: '#0F2744',
    accentColor: '#B45309',
    textColor: '#111827',
    borderFrame: 'DOUBLE_OFFICIAL',
    borderColor: '#0F2744',
    borderWidth: 3,
    borderRadius: 4,
    pagePadding: 20,
    headerLayout: 'BANNER_2COLOR',
    headerBgColor: '#FFFFFF',
    headerTextColor: '#0F2744',
    headerSubTextColor: '#334155',
    schoolNameEn,
    schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
    subHeading,
    showSubHeading: true,
    docTitleEn: 'ANNUAL PROGRESS REPORT CARD (RSKMP)',
    docTitleHi: 'वार्षिक मूल्यांकन प्रगति-पत्रक (अंकसूची)',
    showLogo: true,
    logoSize: 64,
    bannerHeightPx: 74,
    bannerTransparentBlend: true,
    customLogoUrl: '',
    showWatermark: true,
    watermarkMode: 'LOGO',
    watermarkText: 'MADANI MEMORIAL PUBLIC SCHOOL',
    watermarkOpacity: 0.08,
    watermarkSize: 280,
    fontFamily: 'DEVANAGARI_HINDI',
    headingFontSize: 19,
    titleFontSize: 13.5,
    bodyFontSize: 11,
    rowPaddingY: 5,
    showQrCode: true,
    showSchoolStamp: false,
    leftSignLabel: 'कक्षा अध्यापक / Class Teacher',
    centerSignLabel: 'अभिभावक हस्ताक्षर / Parent',
    rightSignLabel: 'प्राचार्य (पदमुद्रा) / Principal',
    customSignatureUrl: '',
    footerNote:
      'म.प्र. राज्य शिक्षा केंद्र (RSKMP, भोपाल) — कक्षा नर्सरी से 8वीं मूल्यांकन पद्धति अनुसार निर्मित आधिकारिक प्रगति पत्रक।',
    paperOrientation: 'PORTRAIT',
    tableHeaderBg: '#0F2744',
    tableHeaderText: '#FFFFFF',
    tableStripeBg: '#F8FAFC',
    tableBorderColor: '#475569',
    mpGovtMode: true,
    showBoardHeaderLine: true,
    showUdiseLine: true,
    boardHeaderLine:
      'मध्यप्रदेश शासन — स्कूल शिक्षा विभाग · राज्य शिक्षा केंद्र (RSKMP, भोपाल) मूल्यांकन पद्धति अनुसार',
    udiseCode: settings?.uDiseCode || '',
    recognitionNo: settings?.affiliationNo || '',
    districtBlock: 'विकासखंड बदनावर, जिला धार (म.प्र.)',
    mediumLabel: 'हिन्दी / अंग्रेज़ी माध्यम',
    gradingSystem: 'MP_RSKMP',
    studentInfoColumns: 3,
    studentInfoRows: [
      { id: 'rc_name', key: 'studentName', labelEn: 'Student Name', labelHi: 'विद्यार्थी का नाम', visible: true },
      { id: 'rc_adm', key: 'admissionNo', labelEn: 'Scholar Reg. No.', labelHi: 'दाखिल-खारिज क्र.', visible: true },
      { id: 'rc_class', key: 'classSection', labelEn: 'Class & Section', labelHi: 'कक्षा एवं वर्ग', visible: true },
      { id: 'rc_father', key: 'fatherName', labelEn: "Father's Name", labelHi: 'पिता का नाम', visible: true },
      { id: 'rc_mother', key: 'motherName', labelEn: "Mother's Name", labelHi: 'माता का नाम', visible: true },
      { id: 'rc_roll', key: 'rollNo', labelEn: 'Roll No.', labelHi: 'रोल नंबर', visible: true },
      { id: 'rc_dob', key: 'dob', labelEn: 'Date of Birth', labelHi: 'जन्म तिथि', visible: true },
      { id: 'rc_samagra', key: 'samagraId', labelEn: 'Samagra ID', labelHi: 'समग्र आईडी', visible: true },
      { id: 'rc_session', key: 'session', labelEn: 'Academic Session', labelHi: 'शैक्षणिक सत्र', visible: true },
    ],
    columns: [
      { id: 'col_sno', key: 'sno', labelEn: 'S.No', labelHi: 'क्र.', visible: true, align: 'center', widthPct: 6 },
      { id: 'col_subject', key: 'subject', labelEn: 'Subject', labelHi: 'विषय', visible: true, align: 'left', widthPct: 24 },
      { id: 'col_max', key: 'maxMarks', labelEn: 'Max Marks', labelHi: 'पूर्णांक', visible: true, align: 'center', widthPct: 10 },
      { id: 'col_pass', key: 'passMarks', labelEn: 'Pass Marks', labelHi: 'न्यूनतम', visible: false, align: 'center', widthPct: 9 },
      { id: 'col_theory', key: 'theoryMarks', labelEn: 'Written', labelHi: 'लिखित', visible: true, align: 'center', widthPct: 13 },
      { id: 'col_prac', key: 'practicalMarks', labelEn: 'Project / IA', labelHi: 'प्रोजेक्ट / आंतरिक', visible: true, align: 'center', widthPct: 13 },
      { id: 'col_obt', key: 'obtainedMarks', labelEn: 'Total Obtained', labelHi: 'कुल प्राप्तांक', visible: true, align: 'center', widthPct: 12 },
      { id: 'col_pct', key: 'percent', labelEn: '%', labelHi: 'प्रतिशत', visible: true, align: 'center', widthPct: 8 },
      { id: 'col_grade', key: 'grade', labelEn: 'Grade', labelHi: 'ग्रेड', visible: true, align: 'center', widthPct: 8 },
      { id: 'col_rem', key: 'remarks', labelEn: 'Remarks', labelHi: 'टिप्पणी', visible: false, align: 'left', widthPct: 12 },
    ],
    showAttendanceSummary: true,
    showCoScholastic: true,
    showGradingScale: true,
    showRankAndDivision: true,
    showRemarksBox: true,
    showStudentPhoto: true,
    coScholasticRows: [
      { id: 'cs_1', label: 'साहित्यिक एवं सांस्कृतिक (Literary & Cultural)', grade: 'A+', visible: true },
      { id: 'cs_2', label: 'वैज्ञानिक एवं सृजनात्मक (Scientific & Creative)', grade: 'A', visible: true },
      { id: 'cs_3', label: 'खेलकूद, योग एवं स्काउट (Sports, Yoga & Scout)', grade: 'A', visible: true },
      { id: 'cs_4', label: 'नियमितता, स्वच्छता एवं अनुशासन (Discipline & Hygiene)', grade: 'A+', visible: true },
      { id: 'cs_5', label: 'सहयोग एवं पर्यावरण संवेदनशीलता (Cooperation & Eco-Care)', grade: 'A+', visible: true },
    ],
  };
}

export function buildDefaultTcDesign(settings?: Partial<SchoolSettings>): TcStudioDesign {
  const schoolNameEn = settings?.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL';
  const subHeading = `${settings?.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001'}${
    settings?.uDiseCode ? ` | UDISE: ${settings.uDiseCode}` : ''
  }`;
  return {
    templateId: 'CLASSIC_MPBSE_GAZETTE',
    docLang: 'BILINGUAL',
    bgMode: 'SOLID',
    bgColor: '#FFFDF8',
    bgGradientFrom: '#FFFFFF',
    bgGradientTo: '#FEFCE8',
    bgGradientAngle: 180,
    bgImageUrl: '',
    bgImageOpacity: 0.1,
    patternStyle: 'GUILLOCHE',
    patternOpacity: 0.06,
    primaryColor: '#0B1D51',
    accentColor: '#B45309',
    textColor: '#111827',
    borderFrame: 'ORNAMENTAL_GOLD',
    borderColor: '#0B1D51',
    borderWidth: 3,
    borderRadius: 4,
    pagePadding: 22,
    headerLayout: 'BANNER_2COLOR',
    headerBgColor: '#FFFFFF',
    headerTextColor: '#0B1D51',
    headerSubTextColor: '#334155',
    schoolNameEn,
    schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
    subHeading,
    showSubHeading: true,
    docTitleEn: 'TRANSFER CERTIFICATE (T.C. / S.L.C.)',
    docTitleHi: 'स्थानांतरण प्रमाणपत्र (टी.सी.)',
    showLogo: true,
    logoSize: 64,
    bannerHeightPx: 74,
    bannerTransparentBlend: true,
    customLogoUrl: '',
    showWatermark: true,
    watermarkMode: 'LOGO',
    watermarkText: 'TRANSFER CERTIFICATE',
    watermarkOpacity: 0.08,
    watermarkSize: 280,
    fontFamily: 'FORMAL_TIMES',
    headingFontSize: 20,
    titleFontSize: 14,
    bodyFontSize: 11.5,
    rowPaddingY: 6,
    showQrCode: true,
    showSchoolStamp: true,
    leftSignLabel: 'Prepared By / लिपिक',
    centerSignLabel: 'Checked By / जाँचकर्ता',
    rightSignLabel: 'Principal with Seal / प्राचार्य',
    customSignatureUrl: '',
    footerNote: 'Certified that the above particulars are in accordance with the Scholar Register of the School.',
    paperOrientation: 'PORTRAIT',
    layoutColumns: 1,
    showRowNumbers: true,
    tableBorderColor: '#94A3B8',
    tableStripeBg: '#FAF8F2',
    showStudentPhoto: true,
    showDeclarationNote: true,
    declarationTextEn:
      'Certified that the above information is in accordance with the School Scholar Register and verified at the time of issue.',
    declarationTextHi:
      'प्रमाणित किया जाता है कि उपरोक्त समस्त विवरण विद्यालय के दाखिल-खारिज (स्कॉलर) रजिस्टर के अनुसार पूर्णतः सत्य है।',
    rows: [
      { id: 'tc_1', key: 'studentName', labelEn: 'Name of the Pupil', labelHi: 'छात्र / छात्रा का नाम', visible: true },
      { id: 'tc_2', key: 'fatherName', labelEn: "Father's / Guardian's Name", labelHi: 'पिता / अभिभावक का नाम', visible: true },
      { id: 'tc_3', key: 'motherName', labelEn: "Mother's Name", labelHi: 'माता का नाम', visible: true },
      { id: 'tc_4', key: 'nationalityCaste', labelEn: 'Nationality / Caste / Category', labelHi: 'राष्ट्रीयता / जाति / वर्ग', visible: true },
      { id: 'tc_5', key: 'dobFigures', labelEn: 'Date of Birth (in Figures)', labelHi: 'जन्म तिथि (अंकों में)', visible: true },
      { id: 'tc_6', key: 'dobWords', labelEn: 'Date of Birth (in Words)', labelHi: 'जन्म तिथि (शब्दों में)', visible: true },
      { id: 'tc_7', key: 'samagraAadhar', labelEn: 'Samagra ID / Aadhaar / PEN', labelHi: 'समग्र आईडी / आधार क्र.', visible: true },
      { id: 'tc_8', key: 'admissionDateClass', labelEn: 'Date of First Admission & Class', labelHi: 'प्रवेश तिथि एवं प्रथम कक्षा', visible: true },
      { id: 'tc_9', key: 'lastClass', labelEn: 'Class in which pupil last studied', labelHi: 'अंतिम अध्ययनरत कक्षा', visible: true },
      { id: 'tc_10', key: 'examResult', labelEn: 'School / Board Annual Exam Result', labelHi: 'वार्षिक परीक्षा परिणाम', visible: true },
      { id: 'tc_11', key: 'promotionStatus', labelEn: 'Whether qualified for promotion to higher class', labelHi: 'अगली कक्षा में पदोन्नति की पात्रता', visible: true },
      { id: 'tc_12', key: 'attendanceDays', labelEn: 'Total Working Days & Days Present', labelHi: 'कुल कार्यदिवस एवं उपस्थिति', visible: true },
      { id: 'tc_13', key: 'feeStatus', labelEn: 'Month up to which School Dues Paid', labelHi: 'शुल्क भुगतान स्थिति', visible: true },
      { id: 'tc_14', key: 'leavingDate', labelEn: 'Date of Leaving the School', labelHi: 'विद्यालय छोड़ने की तिथि', visible: true },
      { id: 'tc_15', key: 'reasonLeaving', labelEn: 'Reason for Leaving the School', labelHi: 'विद्यालय छोड़ने का कारण', visible: true },
      { id: 'tc_16', key: 'conduct', labelEn: 'General Conduct & Character', labelHi: 'सामान्य आचरण एवं चरित्र', visible: true },
      { id: 'tc_17', key: 'remarks', labelEn: 'Any Other Remarks', labelHi: 'अन्य विशेष टिप्पणी', visible: false },
    ],
    mpGovtMode: false,
    boardHeaderLine: 'मध्यप्रदेश शासन, स्कूल शिक्षा विभाग से मान्यता प्राप्त / Recognised by School Education Dept., Govt. of M.P.',
    udiseCode: settings?.uDiseCode || '',
    recognitionNo: settings?.affiliationNo || '',
    districtBlock: 'बदनावर, जिला धार (म.प्र.) / Block Badnawar, Dist. Dhar (M.P.)',
    mediumLabel: 'Hindi & English Medium',
    bookNo: '01',
    showBeoCountersign: false,
  };
}

/**
 * 1-Click Official Madhya Pradesh Government (RSKMP / MPBSE CCE) Annual Progress Report Card Preset
 */
export function buildMpGovtOfficialReportCardDesign(
  settings?: Partial<SchoolSettings>
): ReportCardStudioDesign {
  const base = buildDefaultReportCardDesign(settings);
  return {
    ...base,
    templateId: 'MP_GOVT_OFFICIAL',
    docLang: 'BILINGUAL',
    bgMode: 'SOLID',
    bgColor: '#FFFEF9',
    primaryColor: '#0F2744',
    accentColor: '#B45309',
    textColor: '#111827',
    borderFrame: 'DOUBLE_OFFICIAL',
    borderColor: '#0F2744',
    borderWidth: 3,
    borderRadius: 2,
    pagePadding: 20,
    headerLayout: 'BANNER_2COLOR',
    headerBgColor: '#FFFFFF',
    headerTextColor: '#0F2744',
    headerSubTextColor: '#334155',
    showSubHeading: true,
    bannerHeightPx: 74,
    bannerTransparentBlend: true,
    showWatermark: true,
    watermarkMode: 'LOGO',
    watermarkOpacity: 0.08,
    watermarkSize: 280,
    patternStyle: 'NONE',
    patternOpacity: 0,
    fontFamily: 'DEVANAGARI_HINDI',
    headingFontSize: 19,
    titleFontSize: 13,
    bodyFontSize: 11,
    rowPaddingY: 5,
    docTitleEn: 'ANNUAL PROGRESS REPORT CARD (CCE)',
    docTitleHi: 'वार्षिक मूल्यांकन प्रगति-पत्रक (अंकसूची)',
    tableHeaderBg: '#0F2744',
    tableHeaderText: '#FFFFFF',
    tableStripeBg: '#F8FAFC',
    tableBorderColor: '#334155',
    mpGovtMode: true,
    showSchoolStamp: false,
    showBoardHeaderLine: true,
    showUdiseLine: true,
    boardHeaderLine:
      'मध्यप्रदेश शासन — स्कूल शिक्षा विभाग / राज्य शिक्षा केंद्र (RSKMP) एवं मा.शि.मं. (MPBSE) मूल्यांकन पद्धति अनुसार',
    udiseCode: settings?.uDiseCode || '',
    recognitionNo: settings?.affiliationNo || '',
    districtBlock: 'विकासखंड बदनावर, जिला धार (म.प्र.)',
    mediumLabel: 'हिन्दी / अंग्रेज़ी माध्यम',
    gradingSystem: 'MP_RSKMP',
    promotedToClass: '',
    photoWidthPx: 102,
    photoHeightPx: 124,
    studentInfoColumns: 3,
    studentInfoRows: [
      { id: 'mp_rc_name', key: 'studentName', labelEn: 'Student Name', labelHi: 'विद्यार्थी का नाम', visible: true },
      { id: 'mp_rc_scholar', key: 'admissionNo', labelEn: 'Scholar Reg. No.', labelHi: 'दाखिल-खारिज क्र.', visible: true },
      { id: 'mp_rc_samagra', key: 'samagraId', labelEn: 'Samagra ID', labelHi: 'समग्र आईडी', visible: true },
      { id: 'mp_rc_father', key: 'fatherName', labelEn: "Father's Name", labelHi: 'पिता का नाम', visible: true },
      { id: 'mp_rc_mother', key: 'motherName', labelEn: "Mother's Name", labelHi: 'माता का नाम', visible: true },
      { id: 'mp_rc_dob', key: 'dob', labelEn: 'Date of Birth', labelHi: 'जन्म तिथि', visible: true },
      { id: 'mp_rc_class', key: 'classSection', labelEn: 'Class & Section', labelHi: 'कक्षा एवं वर्ग', visible: true },
      { id: 'mp_rc_roll', key: 'rollNo', labelEn: 'Roll No.', labelHi: 'रोल नंबर', visible: true },
      { id: 'mp_rc_caste', key: 'casteCategory', labelEn: 'Category', labelHi: 'वर्ग / जाति', visible: true },
    ],
    columns: [
      { id: 'mp_col_sno', key: 'sno', labelEn: 'S.No', labelHi: 'क्र.', visible: true, align: 'center', widthPct: 6 },
      { id: 'mp_col_sub', key: 'subject', labelEn: 'Subject', labelHi: 'विषय', visible: true, align: 'left', widthPct: 24 },
      { id: 'mp_col_max', key: 'maxMarks', labelEn: 'Max Marks', labelHi: 'पूर्णांक', visible: true, align: 'center', widthPct: 10 },
      { id: 'mp_col_fa', key: 'practicalMarks', labelEn: 'Project / Internal', labelHi: 'प्रोजेक्ट / आंतरिक', visible: true, align: 'center', widthPct: 13 },
      { id: 'mp_col_sa', key: 'theoryMarks', labelEn: 'Annual Written', labelHi: 'वार्षिक लिखित', visible: true, align: 'center', widthPct: 13 },
      { id: 'mp_col_obt', key: 'obtainedMarks', labelEn: 'Total Obtained', labelHi: 'कुल प्राप्तांक', visible: true, align: 'center', widthPct: 12 },
      { id: 'mp_col_pct', key: 'percent', labelEn: '%', labelHi: 'प्रतिशत', visible: true, align: 'center', widthPct: 8 },
      { id: 'mp_col_grd', key: 'grade', labelEn: 'Grade', labelHi: 'ग्रेड', visible: true, align: 'center', widthPct: 8 },
      { id: 'mp_col_rem', key: 'remarks', labelEn: 'Remarks', labelHi: 'टिप्पणी', visible: false, align: 'left', widthPct: 12 },
    ],
    coScholasticRows: [
      { id: 'mp_cs_1', label: 'साहित्यिक एवं सांस्कृतिक गतिविधियाँ (Literary & Cultural)', grade: 'A', visible: true },
      { id: 'mp_cs_2', label: 'वैज्ञानिक एवं सृजनात्मक कौशल (Scientific & Creative)', grade: 'A', visible: true },
      { id: 'mp_cs_3', label: 'खेलकूद, योग एवं स्वास्थ्य शिक्षा (Sports, Yoga & Health)', grade: 'A+', visible: true },
      { id: 'mp_cs_4', label: 'कार्य शिक्षा एवं कला शिक्षा (Work & Art Education)', grade: 'A', visible: true },
      { id: 'mp_cs_5', label: 'नियमितता, समयबद्धता व स्वच्छता (Regularity & Cleanliness)', grade: 'A+', visible: true },
      { id: 'mp_cs_6', label: 'अनुशासन, सहयोग एवं नैतिक मूल्य (Discipline & Values)', grade: 'A+', visible: true },
    ],
    showAttendanceSummary: true,
    showCoScholastic: true,
    showGradingScale: true,
    showRankAndDivision: true,
    showRemarksBox: true,
    showStudentPhoto: true,
    leftSignLabel: 'कक्षा शिक्षक / Class Teacher',
    centerSignLabel: 'अभिभावक हस्ताक्षर / Parent',
    rightSignLabel: 'संस्था प्रमुख / प्राचार्य (सील सहित)',
    footerNote:
      'यह प्रगति-पत्रक मध्यप्रदेश शासन स्कूल शिक्षा विभाग / राज्य शिक्षा केंद्र (CCE) के निर्देशानुसार जारी किया गया है।',
  };
}

/**
 * 1-Click Official Madhya Pradesh Government (Shiksha Portal / RSKMP / DPI) Transfer Certificate Preset
 */
export function buildMpGovtOfficialTcDesign(
  settings?: Partial<SchoolSettings>
): TcStudioDesign {
  const base = buildDefaultTcDesign(settings);
  return {
    ...base,
    templateId: 'MP_GOVT_OFFICIAL',
    docLang: 'BILINGUAL',
    bgMode: 'SOLID',
    bgColor: '#FFFEF9',
    primaryColor: '#0F2744',
    accentColor: '#B45309',
    textColor: '#111827',
    borderFrame: 'DOUBLE_OFFICIAL',
    borderColor: '#0F2744',
    borderWidth: 3,
    borderRadius: 2,
    pagePadding: 20,
    headerLayout: 'BANNER_2COLOR',
    headerBgColor: '#FFFFFF',
    headerTextColor: '#0F2744',
    headerSubTextColor: '#334155',
    showSubHeading: true,
    bannerHeightPx: 74,
    bannerTransparentBlend: true,
    showWatermark: true,
    watermarkMode: 'LOGO',
    watermarkOpacity: 0.08,
    watermarkSize: 280,
    patternStyle: 'NONE',
    patternOpacity: 0,
    fontFamily: 'DEVANAGARI_HINDI',
    headingFontSize: 19,
    titleFontSize: 13,
    bodyFontSize: 10.5,
    rowPaddingY: 4,
    docTitleEn: 'TRANSFER CERTIFICATE (SCHOOL LEAVING CERTIFICATE)',
    docTitleHi: 'स्थानांतरण प्रमाण-पत्र (शाला त्याग प्रमाण-पत्र)',
    tableBorderColor: '#334155',
    tableStripeBg: '#F8FAFC',
    layoutColumns: 1,
    showRowNumbers: true,
    showStudentPhoto: true,
    showDeclarationNote: true,
    mpGovtMode: true,
    showBoardHeaderLine: true,
    showUdiseLine: true,
    boardHeaderLine:
      'मध्यप्रदेश शासन — स्कूल शिक्षा विभाग (लोक शिक्षण संचालनालय / राज्य शिक्षा केंद्र नियम अनुसार)',
    udiseCode: settings?.uDiseCode || '',
    recognitionNo: settings?.affiliationNo || '',
    districtBlock: 'विकासखंड बदनावर, जिला धार (म.प्र.)',
    mediumLabel: 'हिन्दी / अंग्रेज़ी माध्यम',
    bookNo: '01',
    showBeoCountersign: true,
    photoWidthPx: 98,
    photoHeightPx: 120,
    declarationTextEn:
      'Certified that the above particulars are in exact accordance with the original Scholar Admission Register (दाखिल-खारिज पंजी) of this school and verified as per MP School Education Department rules.',
    declarationTextHi:
      'प्रमाणित किया जाता है कि उपरोक्त समस्त प्रविष्टियाँ विद्यालय के मूल दाखिल-खारिज (स्कॉलर) रजिस्टर एवं म.प्र. स्कूल शिक्षा विभाग के नियमों के अनुसार पूर्णतः सत्य एवं शुद्ध हैं।',
    rows: [
      { id: 'mp_tc_1', key: 'studentName', labelEn: 'Name of the Pupil', labelHi: 'विद्यार्थी का नाम', visible: true },
      { id: 'mp_tc_2', key: 'motherName', labelEn: "Mother's Name", labelHi: 'माता का नाम', visible: true },
      { id: 'mp_tc_3', key: 'fatherName', labelEn: "Father's / Guardian's Name", labelHi: 'पिता / संरक्षक का नाम', visible: true },
      { id: 'mp_tc_4', key: 'nationality', labelEn: 'Nationality', labelHi: 'राष्ट्रीयता', visible: true },
      { id: 'mp_tc_5', key: 'casteCategory', labelEn: 'Caste & Social Category (SC/ST/OBC/Gen)', labelHi: 'जाति एवं वर्ग (अजा/अजजा/अपि/सामान्य)', visible: true },
      { id: 'mp_tc_6', key: 'samagraAadhar', labelEn: 'Samagra Student ID (9-Digit) / Aadhaar / PEN', labelHi: 'समग्र विद्यार्थी आईडी / आधार / PEN क्र.', visible: true },
      { id: 'mp_tc_7', key: 'admissionDateClass', labelEn: 'Date of First Admission in School with Class', labelHi: 'विद्यालय में प्रथम प्रवेश दिनांक एवं कक्षा', visible: true },
      { id: 'mp_tc_8', key: 'dobFigures', labelEn: 'Date of Birth (in Figures) as per Scholar Register', labelHi: 'जन्म तिथि (अंकों में) दाखिल-खारिज पंजी अनुसार', visible: true },
      { id: 'mp_tc_9', key: 'dobWords', labelEn: 'Date of Birth (in Words)', labelHi: 'जन्म तिथि (शब्दों में)', visible: true },
      { id: 'mp_tc_10', key: 'lastClass', labelEn: 'Class in which Pupil Last Studied', labelHi: 'विद्यार्थी ने अंतिम बार किस कक्षा में अध्ययन किया', visible: true },
      { id: 'mp_tc_11', key: 'examResult', labelEn: 'School / Board Annual Exam Last Taken & Result', labelHi: 'वार्षिक परीक्षा परिणाम (उत्तीर्ण / अनुत्तीर्ण)', visible: true },
      { id: 'mp_tc_12', key: 'failedStatus', labelEn: 'Whether Failed, if so Once / Twice in Same Class', labelHi: 'क्या उसी कक्षा में अनुत्तीर्ण रहा (हाँ / नहीं)', visible: true },
      { id: 'mp_tc_13', key: 'subjectsStudied', labelEn: 'Subjects Studied', labelHi: 'अध्ययन किए गए विषय', visible: true },
      { id: 'mp_tc_14', key: 'promotionStatus', labelEn: 'Whether Qualified for Promotion to Higher Class', labelHi: 'क्या अगली उच्च कक्षा में प्रवेश हेतु पात्र है', visible: true },
      { id: 'mp_tc_15', key: 'feeStatus', labelEn: 'Month up to which School Dues Paid', labelHi: 'किस माह तक विद्यालय शुल्क भुगतान किया गया', visible: true },
      { id: 'mp_tc_16', key: 'feeConcession', labelEn: 'Any Fee Concession / Scholarship Availed', labelHi: 'क्या कोई शुल्क रियायत / छात्रवृत्ति प्राप्त की', visible: true },
      { id: 'mp_tc_17', key: 'attendanceDays', labelEn: 'Total Working Days & Total Days Present', labelHi: 'शैक्षणिक सत्र के कुल कार्यदिवस एवं उपस्थिति', visible: true },
      { id: 'mp_tc_18', key: 'nccScout', labelEn: 'NCC / Scout-Guide / Games & Co-Curricular', labelHi: 'एन.सी.सी. / स्काउट-गाइड / खेलकूद गतिविधि', visible: true },
      { id: 'mp_tc_19', key: 'conduct', labelEn: 'General Conduct & Character', labelHi: 'सामान्य आचरण एवं चरित्र', visible: true },
      { id: 'mp_tc_20', key: 'applicationIssueDates', labelEn: 'Date of Application & Date of Issue of TC', labelHi: 'टी.सी. आवेदन दिनांक एवं जारी करने की दिनांक', visible: true },
      { id: 'mp_tc_21', key: 'leavingDateReason', labelEn: 'Date & Reason for Leaving the School', labelHi: 'विद्यालय छोड़ने की दिनांक एवं कारण', visible: true },
      { id: 'mp_tc_22', key: 'remarks', labelEn: 'Any Other Remarks', labelHi: 'अन्य कोई टिप्पणी', visible: true },
    ],
    leftSignLabel: 'तैयारकर्ता / लिपिक (Prepared By)',
    centerSignLabel: 'कक्षा शिक्षक / जाँचकर्ता (Checked By)',
    rightSignLabel: 'संस्था प्रमुख / प्राचार्य हस्ताक्षर व पदमुद्रा',
    footerNote:
      'म.प्र. शिक्षा पोर्टल (Shiksha Portal / RSKMP) एवं स्कूल शिक्षा विभाग नियमावली अनुसार निर्गत।',
  };
}

export function resolveProDocumentStudioStore(
  raw: unknown,
  settings?: Partial<SchoolSettings>
): ProDocumentStudioStore {
  const defId = buildDefaultIdCardDesign(settings);
  const defRc = buildMpGovtOfficialReportCardDesign(settings);
  const defTc = buildMpGovtOfficialTcDesign(settings);
  if (!raw || typeof raw !== 'object') {
    return {
      idCard: defId,
      reportCard: defRc,
      tc: defTc,
      savedPresets: [],
    };
  }
  const obj = raw as Partial<ProDocumentStudioStore>;
  return {
    idCard: {
      ...defId,
      ...(obj.idCard || {}),
      rows: Array.isArray(obj.idCard?.rows) && obj.idCard.rows.length > 0 ? obj.idCard.rows : defId.rows,
    },
    reportCard: {
      ...defRc,
      ...(obj.reportCard || {}),
      studentInfoRows:
        Array.isArray(obj.reportCard?.studentInfoRows) && obj.reportCard.studentInfoRows.length > 0
          ? obj.reportCard.studentInfoRows
          : defRc.studentInfoRows,
      columns:
        Array.isArray(obj.reportCard?.columns) && obj.reportCard.columns.length > 0
          ? obj.reportCard.columns
          : defRc.columns,
      coScholasticRows:
        Array.isArray(obj.reportCard?.coScholasticRows) && obj.reportCard.coScholasticRows.length > 0
          ? obj.reportCard.coScholasticRows
          : defRc.coScholasticRows,
    },
    tc: {
      ...defTc,
      ...(obj.tc || {}),
      rows: Array.isArray(obj.tc?.rows) && obj.tc.rows.length > 0 ? obj.tc.rows : defTc.rows,
    },
    savedPresets: Array.isArray(obj.savedPresets) ? obj.savedPresets : [],
  };
}

export function formatBilingualLabel(
  labelEn: string,
  labelHi: string,
  docLang: 'EN' | 'HI' | 'BILINGUAL'
): string {
  if (docLang === 'EN') return labelEn;
  if (docLang === 'HI') return labelHi || labelEn;
  if (!labelHi || labelHi === labelEn) return labelEn;
  return `${labelEn} / ${labelHi}`;
}
