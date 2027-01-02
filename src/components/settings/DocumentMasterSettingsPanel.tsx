import React, { useMemo, useRef, useState } from 'react';
import { formatStudentOptionLabel } from '../../lib/studentDisplayUtils';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Columns,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Palette,
  PenTool,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Sliders,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  DocumentBorderStyle,
  DocumentColorTheme,
  DocumentFontStyle,
  DocumentHeaderLayout,
  DocumentLogoBannerMode,
  DocumentPaperSize,
  DocumentTableStyle,
  DocumentWatermarkMode,
  ErpMasterSettings,
  ExamMark,
  MediaDoc,
  PrintStudioConfig,
  ProDocFieldRow,
  ProDocFontFamily,
  ProDocumentStudioStore,
  ProReportColumn,
  SchoolSettings,
  Student,
  ToggleColorTheme,
} from '../../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  DEFAULT_PRINT_STUDIO_CONFIG,
  DocumentPaperCanvas,
  getPageSizeCss,
} from '../DocumentPaperCanvas';
import {
  CustomIdCardRenderer,
  CustomReportCardRenderer,
  CustomTransferCertificateRenderer,
} from '../CustomDocumentRenderers';
import { PRO_DOC_FONT_OPTIONS } from '../../lib/documentStudioDefaults';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import { BrandSizeCustomizerModal } from '../BrandSizeCustomizerModal';
import { AccentTone, ColorToggleRow, SettingsSectionCard } from './SettingsUiPrimitives';

type DocSettingsSubTab =
  | 'banners_headings'
  | 'colors_borders_paper'
  | 'watermark_qr'
  | 'signatures_seals'
  | 'columns_rows'
  | 'tabs_buttons'
  | 'presets';

type LivePreviewDocType = 'certificate' | 'id_card' | 'report_card' | 'tc';
type DocRowTarget = 'id_card' | 'report_card' | 'tc';

interface DocumentMasterSettingsPanelProps {
  lang: 'en' | 'hi';
  activeSession: string;
  toggleStyle: ToggleColorTheme;
  settings: SchoolSettings;
  mediaCache: Record<string, MediaDoc>;
  students: Student[];
  examMarks: ExamMark[];
  masterSettings: ErpMasterSettings;
  printConfig: PrintStudioConfig;
  proStudio: ProDocumentStudioStore;
  onUpdateSchoolSettings: (patch: Partial<SchoolSettings>) => void;
  onUpdateMasterDocs: (
    updater: (prev: ErpMasterSettings['documents']) => ErpMasterSettings['documents']
  ) => void;
  onUpdatePrintConfig: (patch: Partial<PrintStudioConfig>) => void;
  onUpdateProStudio: (updater: (prev: ProDocumentStudioStore) => ProDocumentStudioStore) => void;
  onUploadAsset: (file: File, field: keyof SchoolSettings) => Promise<void>;
  onNotify: (msg: string) => void;
}

const SUB_TABS: Array<{
  id: DocSettingsSubTab;
  labelHi: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: AccentTone;
  activeBg: string;
}> = [
  {
    id: 'banners_headings',
    labelHi: 'बैनर व हेडिंग',
    labelEn: 'Banner & Headings',
    icon: Type,
    tone: 'indigo',
    activeBg: 'bg-indigo-600 text-white shadow-sm',
  },
  {
    id: 'colors_borders_paper',
    labelHi: 'रंग, बॉर्डर व पेपर',
    labelEn: 'Colors & Paper',
    icon: Palette,
    tone: 'rose',
    activeBg: 'bg-rose-600 text-white shadow-sm',
  },
  {
    id: 'watermark_qr',
    labelHi: 'वॉटरमार्क व QR',
    labelEn: 'Watermark & QR',
    icon: QrCode,
    tone: 'teal',
    activeBg: 'bg-teal-600 text-white shadow-sm',
  },
  {
    id: 'signatures_seals',
    labelHi: 'हस्ताक्षर, सील व लोगो',
    labelEn: 'Signs & Seals',
    icon: Stamp,
    tone: 'amber',
    activeBg: 'bg-amber-600 text-white shadow-sm',
  },
  {
    id: 'columns_rows',
    labelHi: 'कॉलम व रो (ID/RC/TC)',
    labelEn: 'Columns & Rows',
    icon: Columns,
    tone: 'emerald',
    activeBg: 'bg-emerald-600 text-white shadow-sm',
  },
  {
    id: 'tabs_buttons',
    labelHi: 'टैब, बटन व क्रमांक',
    labelEn: 'Tabs & Buttons',
    icon: Sliders,
    tone: 'sky',
    activeBg: 'bg-sky-600 text-white shadow-sm',
  },
  {
    id: 'presets',
    labelHi: '1-Click प्रो प्रीसेट्स',
    labelEn: 'Pro Presets',
    icon: Sparkles,
    tone: 'purple',
    activeBg: 'bg-purple-600 text-white shadow-sm',
  },
];

const BORDER_OPTIONS: Array<{ id: DocumentBorderStyle; label: string }> = [
  { id: 'ROYAL_DOUBLE', label: 'Royal Double Border + Corners' },
  { id: 'GOLD_ORNAMENTAL', label: 'Gold Ornamental Certificate' },
  { id: 'VINTAGE_SCROLL', label: 'Vintage Scroll + Dashed Inner' },
  { id: 'HERITAGE_FILIGREE', label: 'Heritage Filigree Multi-Frame' },
  { id: 'MODERN_EXECUTIVE', label: 'Modern Executive Top/Bottom Ribbon' },
  { id: 'TRICOLOR_ACADEMIC', label: 'Tricolor Academic Frame' },
  { id: 'MINIMAL_LETTERHEAD', label: 'Minimal Official Letterhead' },
  { id: 'NONE', label: 'No Border (Clean Sheet)' },
];

const THEME_OPTIONS: Array<{ id: DocumentColorTheme; label: string; dot: string }> = [
  { id: 'MMPS_ROYAL', label: 'MMPS Royal Navy & Crimson', dot: 'bg-[#0B1D51]' },
  { id: 'GOLD_NAVY', label: 'Imperial Gold & Navy', dot: 'bg-amber-600' },
  { id: 'EMERALD_GOLD', label: 'Emerald Green & Gold', dot: 'bg-emerald-700' },
  { id: 'MAROON_HERITAGE', label: 'Maroon Heritage Classic', dot: 'bg-rose-900' },
  { id: 'VIOLET_IMPERIAL', label: 'Violet Imperial Modern', dot: 'bg-purple-800' },
  { id: 'TEAL_ACADEMIC', label: 'Teal Academic Fresh', dot: 'bg-teal-700' },
  { id: 'SAFFRON_PATRIOTIC', label: 'Saffron & Green Academic', dot: 'bg-orange-600' },
  { id: 'CLASSIC_BW', label: 'Classic B&W Laser Saver', dot: 'bg-slate-800' },
];

const FONT_OPTIONS: Array<{ id: DocumentFontStyle; label: string }> = [
  { id: 'SERIF_FORMAL', label: 'Formal Classic Serif (Georgia)' },
  { id: 'SANS_MODERN', label: 'Modern Clean Sans (Jakarta)' },
  { id: 'ROYAL_CALLIGRAPHY', label: 'Royal Calligraphy (Palatino)' },
  { id: 'EXECUTIVE_BOOK', label: 'Executive Book (Garamond)' },
  { id: 'HINDI_DEVANAGARI_BOLD', label: 'Hindi Devanagari Bold' },
  { id: 'MONO_LEDGER', label: 'Monospace Official Ledger' },
];

const HEADER_LAYOUTS: Array<{ id: DocumentHeaderLayout; label: string }> = [
  { id: 'CENTERED', label: 'Centered Royal Header' },
  { id: 'ROYAL_BANNER_TEXT', label: 'Vector Title & Crest Banner' },
  { id: 'LEFT_LOGO', label: 'Left Logo + School Details' },
  { id: 'DUAL_EMBLEM', label: 'Dual Crest + Right QR Emblem' },
  { id: 'COMPACT', label: 'Compact Office Header' },
];

const LOGO_BANNER_MODES: Array<{ id: DocumentLogoBannerMode; label: string }> = [
  { id: 'CREST_AND_TEXT', label: 'Circular Crest + Editable Text Heading' },
  { id: 'DUAL_CREST_TEXT', label: 'Dual Left & Right Crest + Center Heading' },
  { id: 'BANNER_ONLY', label: 'Full Wide School Banner Image' },
  { id: 'CREST_AND_BANNER', label: 'Circular Crest + Wide Banner Image' },
];

const WATERMARK_MODES: Array<{ id: DocumentWatermarkMode; label: string }> = [
  { id: 'LOGO', label: 'School Crest Watermark' },
  { id: 'TEXT', label: 'Diagonal Text Watermark' },
  { id: 'BOTH', label: 'Crest + Diagonal Text Both' },
  { id: 'TILED_TEXT', label: 'Tiled Security Pattern' },
  { id: 'NONE', label: 'No Watermark' },
];

const PAPER_SIZES: Array<{ id: DocumentPaperSize; label: string }> = [
  { id: 'A4_PORTRAIT', label: 'A4 Portrait (210 × 297 mm)' },
  { id: 'A4_LANDSCAPE', label: 'A4 Landscape (297 × 210 mm)' },
  { id: 'A5_PORTRAIT', label: 'A5 Half-Sheet (148 × 210 mm)' },
  { id: 'LEGAL_PORTRAIT', label: 'Legal Portrait (216 × 356 mm)' },
];

const TABLE_STYLES: Array<{ id: DocumentTableStyle; label: string }> = [
  { id: 'ROYAL_GRID', label: 'Royal Bordered Grid' },
  { id: 'STRIPED_LEDGER', label: 'Zebra Striped Ledger' },
  { id: 'BOLD_BOX', label: 'Bold Framed Official Box' },
  { id: 'MINIMAL_CLEAN', label: 'Minimal Clean Underline' },
];

const TITLE_BADGE_STYLES: Array<{
  id: NonNullable<PrintStudioConfig['titleBadgeStyle']>;
  labelHi: string;
  labelEn: string;
}> = [
  { id: 'PILL', labelHi: 'रॉयल पिल बैज', labelEn: 'Royal Pill Badge' },
  { id: 'RIBBON', labelHi: 'गोल्ड बॉर्डर रिबन', labelEn: 'Gold Ribbon Strip' },
  { id: 'GRADIENT_BANNER', labelHi: 'फुल ग्रेडिएंट पट्टी', labelEn: 'Full Gradient Bar' },
  { id: 'BOXED', labelHi: 'शैडो फ्रेम बॉक्स', labelEn: 'Framed Shadow Box' },
  { id: 'UNDERLINE', labelHi: 'डबल अंडरलाइन हेडिंग', labelEn: 'Double Underline' },
];

export const DocumentMasterSettingsPanel: React.FC<DocumentMasterSettingsPanelProps> = ({
  lang,
  activeSession,
  toggleStyle,
  settings,
  mediaCache,
  students,
  examMarks,
  masterSettings,
  printConfig,
  proStudio,
  onUpdateSchoolSettings,
  onUpdateMasterDocs,
  onUpdatePrintConfig,
  onUpdateProStudio,
  onUploadAsset,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<DocSettingsSubTab>('banners_headings');
  const [rowTarget, setRowTarget] = useState<DocRowTarget>('id_card');
  const [previewDocType, setPreviewDocType] = useState<LivePreviewDocType>('certificate');
  const [previewStudentId, setPreviewStudentId] = useState<string>('');
  const [previewZoom, setPreviewZoom] = useState<number>(62);
  const [showLivePreview, setShowLivePreview] = useState<boolean>(true);
  const [expandedPreview, setExpandedPreview] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const [newRowLabelEn, setNewRowLabelEn] = useState('');
  const [newRowLabelHi, setNewRowLabelHi] = useState('');
  const [newRowKey, setNewRowKey] = useState('custom');
  const [newColLabelEn, setNewColLabelEn] = useState('');
  const [newColLabelHi, setNewColLabelHi] = useState('');
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [brandSizerOpen, setBrandSizerOpen] = useState<boolean>(false);

  const previewRef = useRef<HTMLDivElement>(null);

  const mergedPrint: PrintStudioConfig = {
    ...DEFAULT_PRINT_STUDIO_CONFIG,
    ...printConfig,
  };

  const docCrestUrl = resolveDocumentLogo(settings, mediaCache);
  const bannerLogoUrl = resolveMediaUri(settings.logoPath, mediaCache, DEFAULT_SCHOOL_CREST);
  const sealUrl = resolveMediaUri(settings.principalSealPath, mediaCache);
  const signUrl = resolveMediaUri(settings.principalSignaturePath, mediaCache);

  const demoStudent: Student = useMemo(() => {
    const picked = students.find((s) => s.id === previewStudentId) || students[0];
    if (picked) return picked;
    return {
      id: 'sample_preview',
      admissionNo: 'MMPS-2026-101',
      rollNo: '01',
      firstName: 'Aarav',
      lastName: 'Patidar',
      fatherName: 'Rajesh Patidar',
      motherName: 'Sunita Patidar',
      className: 'Class 8',
      section: 'A',
      dob: '2013-07-14',
      gender: 'Male',
      caste: 'OBC',
      guardianPhone: '9826012345',
      villageCategory: 'Nagora',
      address: 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)',
      bloodGroup: 'O+',
      sssmId: '142536789',
      familyId: '45128910',
      aadharNo: '4589-2310-8812',
      qrCodeToken: 'MMPS-2026-101',
      isFeeConcession: false,
      concessionPercent: 0,
      photoUrl: '',
      busRouteId: '',
      bankAccountNo: '',
      ifscCode: '',
      admissionDate: '2022-04-05',
      status: 'ACTIVE',
      academicYear: activeSession,
    };
  }, [students, previewStudentId, activeSession]);

  const demoStudentPhoto = resolveMediaUri(demoStudent.photoUrl, mediaCache, undefined, demoStudent.id);

  const demoMarks: ExamMark[] = useMemo(() => {
    const real = examMarks.filter((m) => m.studentId === demoStudent.id);
    if (real.length > 0) return real.slice(0, 6);
    return [
      { id: 'm1', examId: 'demo', studentId: demoStudent.id, className: demoStudent.className, subject: 'Hindi (हिन्दी)', obtainedMarks: 88, maxMarks: 100, isAbsent: false, remarks: 'Good' },
      { id: 'm2', examId: 'demo', studentId: demoStudent.id, className: demoStudent.className, subject: 'English (अंग्रेज़ी)', obtainedMarks: 84, maxMarks: 100, isAbsent: false, remarks: 'Good' },
      { id: 'm3', examId: 'demo', studentId: demoStudent.id, className: demoStudent.className, subject: 'Mathematics (गणित)', obtainedMarks: 92, maxMarks: 100, isAbsent: false, remarks: 'Excellent' },
      { id: 'm4', examId: 'demo', studentId: demoStudent.id, className: demoStudent.className, subject: 'Science (विज्ञान)', obtainedMarks: 86, maxMarks: 100, isAbsent: false, remarks: 'Very Good' },
      { id: 'm5', examId: 'demo', studentId: demoStudent.id, className: demoStudent.className, subject: 'Social Science (सामाजिक विज्ञान)', obtainedMarks: 82, maxMarks: 100, isAbsent: false, remarks: 'Good' },
    ];
  }, [examMarks, demoStudent.id, demoStudent.className]);

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: keyof SchoolSettings,
    label: string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingField(String(field));
    try {
      await onUploadAsset(file, field);
      onNotify(lang === 'hi' ? `${label} सफलतापूर्वक अपलोड हो गया!` : `${label} uploaded!`);
    } finally {
      setUploadingField(null);
    }
  };

  const handleTestPrint = () => {
    if (!previewRef.current) return;
    printElementWithStyles(previewRef.current, `${settings.schoolName || 'MMPS'} - Sample Print`, {
      pageSizeCss: getPageSizeCss(mergedPrint.paperSize),
    });
  };

  const handleTestPdf = async () => {
    if (!previewRef.current || exportingPdf) return;
    setExportingPdf(true);
    try {
      await saveElementToPdf(
        previewRef.current,
        `MMPS_Preview_${previewDocType}_${todayIso()}.pdf`,
        { orientation: mergedPrint.paperSize === 'A4_LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT' }
      );
      onNotify(lang === 'hi' ? 'सैंपल PDF डाउनलोड हो गई!' : 'Sample PDF downloaded!');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleTestJpeg = async () => {
    if (!previewRef.current || exportingPdf) return;
    setExportingPdf(true);
    try {
      await saveElementToJpeg(
        previewRef.current,
        `MMPS_Preview_${previewDocType}_${todayIso()}`,
        { orientation: mergedPrint.paperSize === 'A4_LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT' }
      );
      onNotify(lang === 'hi' ? 'सैंपल HD JPEG डाउनलोड हो गई!' : 'Sample HD JPEG downloaded!');
    } finally {
      setExportingPdf(false);
    }
  };

  // Row & Column Helpers
  const activeRows: ProDocFieldRow[] =
    rowTarget === 'id_card'
      ? proStudio.idCard.rows
      : rowTarget === 'report_card'
      ? proStudio.reportCard.studentInfoRows
      : proStudio.tc.rows;

  const updateTargetRows = (updater: (rows: ProDocFieldRow[]) => ProDocFieldRow[]) => {
    onUpdateProStudio((prev) => {
      if (rowTarget === 'id_card') {
        return { ...prev, idCard: { ...prev.idCard, rows: updater(prev.idCard.rows) } };
      }
      if (rowTarget === 'report_card') {
        return {
          ...prev,
          reportCard: {
            ...prev.reportCard,
            studentInfoRows: updater(prev.reportCard.studentInfoRows),
          },
        };
      }
      return { ...prev, tc: { ...prev.tc, rows: updater(prev.tc.rows) } };
    });
  };

  const moveRow = (index: number, delta: -1 | 1) => {
    updateTargetRows((rows) => {
      const next = [...rows];
      const swap = index + delta;
      if (swap < 0 || swap >= next.length) return rows;
      [next[index], next[swap]] = [next[swap], next[index]];
      return next;
    });
  };

  const handleAddCustomRow = () => {
    const en = newRowLabelEn.trim();
    if (!en) return;
    const hi = newRowLabelHi.trim() || en;
    const row: ProDocFieldRow = {
      id: generateId('row'),
      key: newRowKey || 'custom',
      labelEn: en,
      labelHi: hi,
      visible: true,
      isCustom: true,
      customValue: '',
    };
    updateTargetRows((rows) => [...rows, row]);
    setNewRowLabelEn('');
    setNewRowLabelHi('');
    onNotify(lang === 'hi' ? `नया रो "${hi}" जुड़ गया!` : `Added row "${en}"!`);
  };

  const updateReportCols = (updater: (cols: ProReportColumn[]) => ProReportColumn[]) => {
    onUpdateProStudio((prev) => ({
      ...prev,
      reportCard: {
        ...prev.reportCard,
        columns: updater(prev.reportCard.columns),
      },
    }));
  };

  const moveCol = (index: number, delta: -1 | 1) => {
    updateReportCols((cols) => {
      const next = [...cols];
      const swap = index + delta;
      if (swap < 0 || swap >= next.length) return cols;
      [next[index], next[swap]] = [next[swap], next[index]];
      return next;
    });
  };

  const handleAddCustomColumn = () => {
    const en = newColLabelEn.trim();
    if (!en) return;
    const hi = newColLabelHi.trim() || en;
    const col: ProReportColumn = {
      id: generateId('col'),
      key: 'custom',
      labelEn: en,
      labelHi: hi,
      visible: true,
      align: 'center',
      isCustom: true,
      customDefault: '-',
    };
    updateReportCols((cols) => [...cols, col]);
    setNewColLabelEn('');
    setNewColLabelHi('');
    onNotify(lang === 'hi' ? `नया कॉलम "${hi}" जुड़ गया!` : `Added column "${en}"!`);
  };

  const applyMasterPreset = (presetId: string) => {
    if (presetId === 'ROYAL_MMPS') {
      onUpdatePrintConfig({
        colorTheme: 'MMPS_ROYAL',
        useCustomColors: false,
        headerGradientEnabled: false,
        borderStyle: 'ROYAL_DOUBLE',
        borderThicknessPx: 3.5,
        headerLayout: 'CENTERED',
        logoBannerMode: 'CREST_AND_TEXT',
        titleBadgeStyle: 'PILL',
        fontStyle: 'SERIF_FORMAL',
        watermarkMode: 'LOGO',
        watermarkOpacity: 0.08,
        showLogo: true,
        showQrVerify: true,
        showSchoolStamp: true,
        showSignatures: true,
        signatureColumns: 3,
      });
    } else if (presetId === 'GRADIENT_MODERN') {
      onUpdatePrintConfig({
        colorTheme: 'VIOLET_IMPERIAL',
        useCustomColors: true,
        customPrimaryColor: '#312E81',
        customSecondaryColor: '#E11D48',
        customGoldColor: '#D97706',
        customPaperBg: '#FFFFFF',
        headerGradientEnabled: true,
        headerGradientFrom: '#1E1B4B',
        headerGradientTo: '#BE123C',
        headerTextColor: '#FFFFFF',
        borderStyle: 'MODERN_EXECUTIVE',
        headerLayout: 'ROYAL_BANNER_TEXT',
        logoBannerMode: 'CREST_AND_TEXT',
        titleBadgeStyle: 'GRADIENT_BANNER',
        fontStyle: 'SANS_MODERN',
        watermarkMode: 'TEXT',
        watermarkOpacity: 0.07,
        signatureColumns: 3,
      });
    } else if (presetId === 'MP_GOVT_OFFICIAL') {
      onUpdatePrintConfig({
        colorTheme: 'SAFFRON_PATRIOTIC',
        useCustomColors: false,
        headerGradientEnabled: false,
        borderStyle: 'TRICOLOR_ACADEMIC',
        headerLayout: 'ROYAL_BANNER_TEXT',
        logoBannerMode: 'DUAL_CREST_TEXT',
        titleBadgeStyle: 'RIBBON',
        fontStyle: 'HINDI_DEVANAGARI_BOLD',
        watermarkMode: 'BOTH',
        watermarkOpacity: 0.07,
        docLang: 'BILINGUAL',
        signatureColumns: 4,
      });
    } else if (presetId === 'EMERALD_HERITAGE') {
      onUpdatePrintConfig({
        colorTheme: 'EMERALD_GOLD',
        useCustomColors: false,
        headerGradientEnabled: false,
        borderStyle: 'GOLD_ORNAMENTAL',
        headerLayout: 'DUAL_EMBLEM',
        logoBannerMode: 'CREST_AND_TEXT',
        titleBadgeStyle: 'BOXED',
        fontStyle: 'ROYAL_CALLIGRAPHY',
        watermarkMode: 'LOGO',
        watermarkOpacity: 0.09,
        signatureColumns: 3,
      });
    } else if (presetId === 'GRAND_GOLD_AWARD') {
      onUpdatePrintConfig({
        colorTheme: 'GOLD_NAVY',
        useCustomColors: false,
        headerGradientEnabled: true,
        headerGradientFrom: '#0F172A',
        headerGradientTo: '#B45309',
        headerTextColor: '#FEF3C7',
        borderStyle: 'HERITAGE_FILIGREE',
        headerLayout: 'ROYAL_BANNER_TEXT',
        logoBannerMode: 'DUAL_CREST_TEXT',
        titleBadgeStyle: 'RIBBON',
        fontStyle: 'EXECUTIVE_BOOK',
        watermarkMode: 'BOTH',
        watermarkOpacity: 0.08,
        showTopBlessingLine: true,
        signatureColumns: 3,
      });
    } else if (presetId === 'LASER_BW_SAVER') {
      onUpdatePrintConfig({
        colorTheme: 'CLASSIC_BW',
        useCustomColors: false,
        headerGradientEnabled: false,
        borderStyle: 'MINIMAL_LETTERHEAD',
        headerLayout: 'COMPACT',
        logoBannerMode: 'CREST_AND_TEXT',
        titleBadgeStyle: 'UNDERLINE',
        fontStyle: 'SANS_MODERN',
        watermarkMode: 'NONE',
        tableStyle: 'MINIMAL_CLEAN',
        signatureColumns: 2,
      });
    }
    onNotify(
      lang === 'hi'
        ? 'प्रो प्रीसेट लागू हो गया — दाईं ओर लाइव प्रीव्यू देखें!'
        : 'Pro preset applied — see live preview on the right!'
    );
  };

  return (
    <div className="space-y-3">
      {/* Compact 1-Row Colorful Sub-Tab Strip + Live Preview Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-1.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubTab(tab.id);
                  if (tab.id === 'columns_rows') {
                    setPreviewDocType(rowTarget);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  active
                    ? tab.activeBg
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowLivePreview((p) => !p)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer transition-colors ${
            showLivePreview
              ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
              : 'bg-slate-100 text-slate-600 border-slate-300'
          }`}
        >
          {showLivePreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{lang === 'hi' ? (showLivePreview ? 'लाइव प्रीव्यू ON' : 'लाइव प्रीव्यू OFF') : showLivePreview ? 'Live Preview ON' : 'Preview OFF'}</span>
        </button>
      </div>

      {/* Main Split-Screen Workspace: Left Controls + Right Sticky REAL WYSIWYG Preview */}
      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          showLivePreview && !expandedPreview ? 'xl:grid-cols-12' : ''
        }`}
      >
        {/* LEFT PANE: Rich Editable Controls */}
        {!expandedPreview && (
          <div className={showLivePreview ? 'xl:col-span-7 space-y-3' : 'space-y-3'}>
            {/* SUB-TAB 1: BANNERS & HEADINGS */}
            {subTab === 'banners_headings' && (
              <div className="space-y-3">
                <SettingsSectionCard
                  tone="indigo"
                  icon={<Type className="w-4 h-4" />}
                  title={lang === 'hi' ? 'स्कूल हेडिंग, हिंदी नाम व ब्लेसिंग लाइन' : 'School Headings, Hindi Name & Top Blessing'}
                  subtitle={lang === 'hi' ? 'हर सर्टिफिकेट, लेटर, TC व नोटिस के ऊपर छपने वाला टेक्स्ट सीधे एडिट करें' : 'Directly edit all text printed at the top of every document'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'स्कूल का नाम (English Heading)' : 'School Name (English)'}
                      </label>
                      <input
                        type="text"
                        value={settings.schoolName || ''}
                        onChange={(e) => onUpdateSchoolSettings({ schoolName: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'स्कूल का नाम (हिंदी हेडिंग)' : 'School Name (Hindi Heading)'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.schoolNameHi ?? ''}
                        onChange={(e) => onUpdatePrintConfig({ schoolNameHi: e.target.value })}
                        placeholder="मदनी मेमोरियल पब्लिक स्कूल, नागोरा..."
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'टॉप ब्लेसिंग / मोटो लाइन (जैसे ॥ विद्या ददाति विनयम् ॥)' : 'Top Blessing / Motto Line'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={mergedPrint.topBlessingLine || ''}
                          onChange={(e) => {
                            onUpdatePrintConfig({ topBlessingLine: e.target.value });
                            onUpdateMasterDocs((p) => ({
                              ...p,
                              banner: { ...p.banner, topBlessingLine: e.target.value },
                            }));
                          }}
                          className="flex-1 px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePrintConfig({ showTopBlessingLine: !mergedPrint.showTopBlessingLine })
                          }
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                            mergedPrint.showTopBlessingLine
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {mergedPrint.showTopBlessingLine ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Top Affiliation / Meta 3-Box Editor */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-indigo-900">
                        {lang === 'hi' ? 'ऊपरी मान्यता / Affiliation / UDISE पट्टी' : 'Top Recognition / Affiliation / UDISE Strip'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePrintConfig({ showTopMetaRow: mergedPrint.showTopMetaRow === false })
                        }
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-black cursor-pointer ${
                          mergedPrint.showTopMetaRow !== false
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {mergedPrint.showTopMetaRow !== false ? 'VISIBLE' : 'HIDDEN'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={mergedPrint.topMetaLeftText || ''}
                        onChange={(e) => onUpdatePrintConfig({ topMetaLeftText: e.target.value })}
                        placeholder="Left: Recognized by M.P. Board"
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={mergedPrint.topMetaCenterText || ''}
                        onChange={(e) => onUpdatePrintConfig({ topMetaCenterText: e.target.value })}
                        placeholder="Center: Affiliation No."
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={mergedPrint.topMetaRightText || ''}
                        onChange={(e) => onUpdatePrintConfig({ topMetaRightText: e.target.value })}
                        placeholder={`Right: UDISE+ ${settings.uDiseCode || ''}`}
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  {/* Ref No / Session / Date Ribbon Editor */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-indigo-900">
                        {lang === 'hi' ? 'क्रमांक / सत्र / दिनांक पट्टी के लेबल' : 'Ref No / Session / Date Ribbon Labels'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePrintConfig({ showRefDateRibbon: mergedPrint.showRefDateRibbon === false })
                        }
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-black cursor-pointer ${
                          mergedPrint.showRefDateRibbon !== false
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {mergedPrint.showRefDateRibbon !== false ? 'VISIBLE' : 'HIDDEN'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={mergedPrint.refNoLabel || ''}
                        onChange={(e) => onUpdatePrintConfig({ refNoLabel: e.target.value })}
                        placeholder="Ref. No. / क्रमांक:"
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={mergedPrint.sessionLabel || ''}
                        onChange={(e) => onUpdatePrintConfig({ sessionLabel: e.target.value })}
                        placeholder="Session / सत्र:"
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={mergedPrint.dateLabel || ''}
                        onChange={(e) => onUpdatePrintConfig({ dateLabel: e.target.value })}
                        placeholder="Date / दिनांक:"
                        className="px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </SettingsSectionCard>

                <SettingsSectionCard
                  tone="purple"
                  icon={<Layers className="w-4 h-4" />}
                  title={lang === 'hi' ? 'हेडर बैनर स्टाइल, ग्रेडिएंट रंग व टाइटल डिज़ाइन' : 'Header Layout, Gradient Banner & Title Badge'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'हेडर लेआउट' : 'Header Layout'}
                      </label>
                      <select
                        value={mergedPrint.headerLayout}
                        onChange={(e) =>
                          onUpdatePrintConfig({ headerLayout: e.target.value as DocumentHeaderLayout })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {HEADER_LAYOUTS.map((l) => (
                          <option key={l.id} value={l.id}>{l.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'लोगो व बैनर मोड' : 'Logo & Banner Mode'}
                      </label>
                      <select
                        value={mergedPrint.logoBannerMode || 'CREST_AND_TEXT'}
                        onChange={(e) =>
                          onUpdatePrintConfig({ logoBannerMode: e.target.value as DocumentLogoBannerMode })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {LOGO_BANNER_MODES.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'डॉक्यूमेंट भाषा (Language)' : 'Document Language'}
                      </label>
                      <select
                        value={mergedPrint.docLang}
                        onChange={(e) =>
                          onUpdatePrintConfig({ docLang: e.target.value as PrintStudioConfig['docLang'] })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="BILINGUAL">Bilingual (हिंदी + English)</option>
                        <option value="HI">केवल हिंदी (Hindi Only)</option>
                        <option value="EN">English Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'टाइटल हेडिंग स्टाइल (5 डिज़ाइन)' : 'Title Heading Style (5 Designs)'}
                      </label>
                      <select
                        value={mergedPrint.titleBadgeStyle || 'PILL'}
                        onChange={(e) =>
                          onUpdatePrintConfig({
                            titleBadgeStyle: e.target.value as PrintStudioConfig['titleBadgeStyle'],
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {TITLE_BADGE_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {lang === 'hi' ? st.labelHi : st.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Custom Gradient Header Toggle + Color Pickers */}
                  <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                    <ColorToggleRow
                      tone="purple"
                      toggleStyle={toggleStyle}
                      checked={Boolean(mergedPrint.headerGradientEnabled)}
                      onChange={(v) => onUpdatePrintConfig({ headerGradientEnabled: v })}
                      label={lang === 'hi' ? 'कस्टम रंगीन ग्रेडिएंट हेडर बैनर चालू करें' : 'Enable Custom Gradient Header Banner'}
                      description={lang === 'hi' ? 'अपनी पसंद के 2 रंग चुनकर शाही हेडर बैनर बनाएँ' : 'Pick custom start, end & text colors for the top school banner'}
                    />
                    {mergedPrint.headerGradientEnabled && (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-700 mb-1">Gradient Start</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={mergedPrint.headerGradientFrom || '#0B1D51'}
                              onChange={(e) => onUpdatePrintConfig({ headerGradientFrom: e.target.value })}
                              className="w-8 h-7 rounded cursor-pointer border border-slate-300"
                            />
                            <span className="text-[10px] font-mono font-bold text-slate-700">
                              {mergedPrint.headerGradientFrom || '#0B1D51'}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-700 mb-1">Gradient End</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={mergedPrint.headerGradientTo || '#D90429'}
                              onChange={(e) => onUpdatePrintConfig({ headerGradientTo: e.target.value })}
                              className="w-8 h-7 rounded cursor-pointer border border-slate-300"
                            />
                            <span className="text-[10px] font-mono font-bold text-slate-700">
                              {mergedPrint.headerGradientTo || '#D90429'}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-700 mb-1">Banner Text</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={mergedPrint.headerTextColor || '#FFFFFF'}
                              onChange={(e) => onUpdatePrintConfig({ headerTextColor: e.target.value })}
                              className="w-8 h-7 rounded cursor-pointer border border-slate-300"
                            />
                            <span className="text-[10px] font-mono font-bold text-slate-700">
                              {mergedPrint.headerTextColor || '#FFFFFF'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sliders: Title Size, Logo Zoom, Banner Zoom */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'हेडिंग साइज़' : 'Heading Size'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.headerTitleScalePct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={75}
                        max={145}
                        value={mergedPrint.headerTitleScalePct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ headerTitleScalePct: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'क्रेस्ट लोगो ज़ूम' : 'Crest Logo Zoom'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.logoZoomPct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={mergedPrint.logoZoomPct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ logoZoomPct: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'बैनर ऊँचाई (Height)' : 'Banner Height'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.bannerZoomPct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={60}
                        max={180}
                        value={mergedPrint.bannerZoomPct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ bannerZoomPct: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  {/* Full-Page Width Stretch % + Stretch Fit Mode + Live Drag-to-Stretch Modal */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/80 items-end">
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'नाम चौड़ाई स्ट्रेच (Width %)' : 'Name Banner Width %'}</span>
                        <span className="font-mono text-rose-700">{mergedPrint.bannerWidthPct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={45}
                        max={100}
                        value={mergedPrint.bannerWidthPct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ bannerWidthPct: Number(e.target.value) })}
                        className="w-full accent-rose-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        {lang === 'hi' ? 'स्ट्रेच मोड (Stretch Mode)' : 'Banner Stretch Mode'}
                      </label>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdatePrintConfig({ bannerFitMode: 'STRETCH' })}
                          className={`py-1.5 px-2 rounded-lg text-[10.5px] font-black border cursor-pointer ${
                            (mergedPrint.bannerFitMode || 'STRETCH') === 'STRETCH'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {lang === 'hi' ? '↔ पूरा स्ट्रेच' : '↔ Stretch'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdatePrintConfig({ bannerFitMode: 'CONTAIN' })}
                          className={`py-1.5 px-2 rounded-lg text-[10.5px] font-black border cursor-pointer ${
                            mergedPrint.bannerFitMode === 'CONTAIN'
                              ? 'bg-indigo-600 text-white border-indigo-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {lang === 'hi' ? '⬜ फिट (Fit)' : '⬜ Fit Ratio'}
                        </button>
                      </div>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setBrandSizerOpen(true)}
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#9b2615] to-[#b54513] hover:opacity-95 text-amber-100 border border-amber-300/80 text-[11px] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? 'लाइव ड्रैग व स्ट्रेच एडिटर'
                            : 'Live Drag & Stretch Studio'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <ColorToggleRow
                      tone="indigo"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.showLogo}
                      onChange={(v) => onUpdatePrintConfig({ showLogo: v })}
                      label={lang === 'hi' ? 'स्कूल लोगो दिखाएँ' : 'Show School Crest Logo'}
                    />
                    <ColorToggleRow
                      tone="sky"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.logoTransparentBlend !== false}
                      onChange={(v) => onUpdatePrintConfig({ logoTransparentBlend: v })}
                      label={lang === 'hi' ? 'लोगो सफ़ेद बैकग्राउंड हटाएँ' : 'Transparent Logo Blend'}
                    />
                  </div>
                </SettingsSectionCard>
              </div>
            )}

            {/* SUB-TAB 2: COLORS, BORDERS, PAPER & MARGINS */}
            {subTab === 'colors_borders_paper' && (
              <div className="space-y-3">
                <SettingsSectionCard
                  tone="rose"
                  icon={<Palette className="w-4 h-4" />}
                  title={lang === 'hi' ? 'रंग थीम और कस्टम हेक्स कलर पिकर' : 'Color Theme & Custom Hex Color Picker'}
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THEME_OPTIONS.map((th) => {
                      const active = !mergedPrint.useCustomColors && mergedPrint.colorTheme === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => onUpdatePrintConfig({ colorTheme: th.id, useCustomColors: false })}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-rose-600 bg-rose-50 ring-1 ring-rose-500'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-full shrink-0 ${th.dot}`} />
                          <span className="text-[11px] font-bold text-slate-800 leading-tight">{th.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Hex Color Overrides */}
                  <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2.5">
                    <ColorToggleRow
                      tone="rose"
                      toggleStyle={toggleStyle}
                      checked={Boolean(mergedPrint.useCustomColors)}
                      onChange={(v) => onUpdatePrintConfig({ useCustomColors: v })}
                      label={lang === 'hi' ? 'अपनी पसंद के कस्टम रंग (Custom Hex Colors) उपयोग करें' : 'Enable Full Custom Hex Colors'}
                      description={lang === 'hi' ? 'बॉर्डर, हेडिंग, गोल्ड एक्सेंट और पेपर का बैकग्राउंड खुद चुनें' : 'Override primary, secondary, gold accent & paper background'}
                    />
                    {mergedPrint.useCustomColors && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                        {[
                          { key: 'customPrimaryColor', label: 'Primary / Border', fallback: '#0B1D51' },
                          { key: 'customSecondaryColor', label: 'Secondary / Badge', fallback: '#D90429' },
                          { key: 'customGoldColor', label: 'Gold Accent', fallback: '#B45309' },
                          { key: 'customPaperBg', label: 'Paper Tint BG', fallback: '#FFFFFF' },
                        ].map((c) => {
                          const val = (mergedPrint[c.key as keyof PrintStudioConfig] as string) || c.fallback;
                          return (
                            <div key={c.key} className="bg-white p-2 rounded-lg border border-slate-200">
                              <label className="block text-[10px] font-bold text-slate-700 mb-1">{c.label}</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={val}
                                  onChange={(e) => onUpdatePrintConfig({ [c.key]: e.target.value })}
                                  className="w-7 h-7 rounded cursor-pointer border border-slate-300"
                                />
                                <span className="text-[10px] font-mono font-bold text-slate-700">{val}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </SettingsSectionCard>

                <SettingsSectionCard
                  tone="indigo"
                  icon={<FileText className="w-4 h-4" />}
                  title={lang === 'hi' ? 'बॉर्डर, पेपर साइज़, फ़ॉन्ट, टेबल व 4-साइड मार्जिन' : 'Borders, Paper Size, Fonts, Tables & 4-Side Margins'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'बॉर्डर स्टाइल (8 डिज़ाइन)' : 'Page Border Style (8 Designs)'}
                      </label>
                      <select
                        value={mergedPrint.borderStyle}
                        onChange={(e) =>
                          onUpdatePrintConfig({ borderStyle: e.target.value as DocumentBorderStyle })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {BORDER_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>{b.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'पेपर साइज़ (Paper Size)' : 'Paper Size & Orientation'}
                      </label>
                      <select
                        value={mergedPrint.paperSize}
                        onChange={(e) =>
                          onUpdatePrintConfig({ paperSize: e.target.value as DocumentPaperSize })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {PAPER_SIZES.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'प्रिंट फ़ॉन्ट स्टाइल' : 'Print Typography Font'}
                      </label>
                      <select
                        value={mergedPrint.fontStyle}
                        onChange={(e) =>
                          onUpdatePrintConfig({ fontStyle: e.target.value as DocumentFontStyle })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'टेबल स्टाइल' : 'Table Style'}
                        </label>
                        <select
                          value={mergedPrint.tableStyle || 'ROYAL_GRID'}
                          onChange={(e) =>
                            onUpdatePrintConfig({ tableStyle: e.target.value as DocumentTableStyle })
                          }
                          className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          {TABLE_STYLES.map((tb) => (
                            <option key={tb.id} value={tb.id}>{tb.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'सेल पैडिंग' : 'Cell Padding'}
                        </label>
                        <select
                          value={mergedPrint.tableCellPadding || 'NORMAL'}
                          onChange={(e) =>
                            onUpdatePrintConfig({
                              tableCellPadding: e.target.value as 'COMPACT' | 'NORMAL' | 'RELAXED',
                            })
                          }
                          className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="COMPACT">Compact</option>
                          <option value="NORMAL">Normal</option>
                          <option value="RELAXED">Relaxed</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Sliders: Border Thickness, Font Size, Line Height, Content Zoom */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'बॉर्डर मोटाई' : 'Border Width'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.borderThicknessPx ?? 3.5}px</span>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={8}
                        step={0.5}
                        value={mergedPrint.borderThicknessPx ?? 3.5}
                        onChange={(e) => onUpdatePrintConfig({ borderThicknessPx: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'फ़ॉन्ट साइज़' : 'Font Size'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.fontSizePct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={75}
                        max={145}
                        value={mergedPrint.fontSizePct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ fontSizePct: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'लाइन गैप' : 'Line Height'}</span>
                        <span className="font-mono text-indigo-700">{(mergedPrint.lineHeightScale ?? 1.6).toFixed(2)}</span>
                      </label>
                      <input
                        type="range"
                        min={1.15}
                        max={2.3}
                        step={0.05}
                        value={mergedPrint.lineHeightScale ?? 1.6}
                        onChange={(e) => onUpdatePrintConfig({ lineHeightScale: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'कंटेंट ज़ूम' : 'Content Zoom'}</span>
                        <span className="font-mono text-indigo-700">{mergedPrint.contentZoomPct ?? 100}%</span>
                      </label>
                      <input
                        type="range"
                        min={70}
                        max={135}
                        value={mergedPrint.contentZoomPct ?? 100}
                        onChange={(e) => onUpdatePrintConfig({ contentZoomPct: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  {/* Individual 4-Side Print Margins */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-extrabold text-slate-800 mb-2">
                      {lang === 'hi' ? '4-साइड पेज मार्जिन कंट्रोल (Top / Bottom / Left / Right)' : '4-Side Individual Print Margins (px)'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { key: 'marginTopPx', label: 'Top' },
                        { key: 'marginBottomPx', label: 'Bottom' },
                        { key: 'marginLeftPx', label: 'Left' },
                        { key: 'marginRightPx', label: 'Right' },
                      ].map((m) => {
                        const val =
                          (mergedPrint[m.key as keyof PrintStudioConfig] as number | undefined) ??
                          mergedPrint.pagePaddingPx ??
                          28;
                        return (
                          <div key={m.key}>
                            <label className="flex justify-between text-[10px] font-bold text-slate-700 mb-0.5">
                              <span>{m.label}</span>
                              <span className="font-mono text-indigo-700">{val}px</span>
                            </label>
                            <input
                              type="range"
                              min={10}
                              max={64}
                              value={val}
                              onChange={(e) => onUpdatePrintConfig({ [m.key]: Number(e.target.value) })}
                              className="w-full accent-indigo-600"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </SettingsSectionCard>
              </div>
            )}

            {/* SUB-TAB 3: WATERMARK & QR VERIFICATION */}
            {subTab === 'watermark_qr' && (
              <div className="space-y-3">
                <SettingsSectionCard
                  tone="teal"
                  icon={<QrCode className="w-4 h-4" />}
                  title={lang === 'hi' ? 'वॉटरमार्क, रोटेशन एंगल और QR सत्यापन' : 'Watermark, Rotation Angle & QR Verification'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'वॉटरमार्क मोड' : 'Watermark Mode'}
                      </label>
                      <select
                        value={mergedPrint.watermarkMode}
                        onChange={(e) =>
                          onUpdatePrintConfig({ watermarkMode: e.target.value as DocumentWatermarkMode })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        {WATERMARK_MODES.map((w) => (
                          <option key={w.id} value={w.id}>{w.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'वॉटरमार्क टेक्स्ट' : 'Custom Watermark Text'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.watermarkText || ''}
                        onChange={(e) => onUpdatePrintConfig({ watermarkText: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'हल्कापन (Opacity)' : 'Opacity'}</span>
                        <span className="font-mono text-teal-700">{Math.round((mergedPrint.watermarkOpacity ?? 0.08) * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0.02}
                        max={0.35}
                        step={0.01}
                        value={mergedPrint.watermarkOpacity ?? 0.08}
                        onChange={(e) => onUpdatePrintConfig({ watermarkOpacity: Number(e.target.value) })}
                        className="w-full accent-teal-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'वॉटरमार्क साइज़' : 'Watermark Size'}</span>
                        <span className="font-mono text-teal-700">{mergedPrint.watermarkSizePx ?? 320}px</span>
                      </label>
                      <input
                        type="range"
                        min={100}
                        max={520}
                        step={10}
                        value={mergedPrint.watermarkSizePx ?? 320}
                        onChange={(e) => onUpdatePrintConfig({ watermarkSizePx: Number(e.target.value) })}
                        className="w-full accent-teal-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'तिरछा एंगल (Angle)' : 'Rotation Angle'}</span>
                        <span className="font-mono text-teal-700">{mergedPrint.watermarkAngleDeg ?? -32}°</span>
                      </label>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        value={mergedPrint.watermarkAngleDeg ?? -32}
                        onChange={(e) => onUpdatePrintConfig({ watermarkAngleDeg: Number(e.target.value) })}
                        className="w-full accent-teal-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'QR कोड की जगह (Position)' : 'QR Verify Position'}
                      </label>
                      <select
                        value={mergedPrint.qrPosition || 'FOOTER_LEFT'}
                        onChange={(e) =>
                          onUpdatePrintConfig({
                            qrPosition: e.target.value as 'FOOTER_LEFT' | 'HEADER_RIGHT' | 'BOTH',
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="FOOTER_LEFT">Footer Left (नीचे बाईं ओर)</option>
                        <option value="HEADER_RIGHT">Header Right (ऊपर दाईं ओर)</option>
                        <option value="BOTH">Both Header & Footer (दोनों जगह)</option>
                      </select>
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'QR कोड साइज़' : 'QR Code Size'}</span>
                        <span className="font-mono text-teal-700">{mergedPrint.qrSizePx ?? 54}px</span>
                      </label>
                      <input
                        type="range"
                        min={38}
                        max={88}
                        value={mergedPrint.qrSizePx ?? 54}
                        onChange={(e) => onUpdatePrintConfig({ qrSizePx: Number(e.target.value) })}
                        className="w-full accent-teal-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <ColorToggleRow
                      tone="teal"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.showQrVerify}
                      onChange={(v) => onUpdatePrintConfig({ showQrVerify: v })}
                      label={lang === 'hi' ? 'डिजिटल QR सत्यापन कोड' : 'Digital QR Verification Code'}
                    />
                    <ColorToggleRow
                      tone="sky"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.showStudentPhoto}
                      onChange={(v) => onUpdatePrintConfig({ showStudentPhoto: v })}
                      label={lang === 'hi' ? 'छात्र फोटो बॉक्स दिखाएँ' : 'Show Student Photo Box'}
                    />
                  </div>
                </SettingsSectionCard>
              </div>
            )}

            {/* SUB-TAB 4: SIGNATURES, SEALS & IMAGE ASSETS */}
            {subTab === 'signatures_seals' && (
              <div className="space-y-3">
                <SettingsSectionCard
                  tone="amber"
                  icon={<PenTool className="w-4 h-4" />}
                  title={lang === 'hi' ? 'हस्ताक्षर कॉलम (2/3/4), पदनाम व सील साइज़' : 'Signature Columns (2/3/4), Labels & Seal Sizing'}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-700">
                      {lang === 'hi' ? 'हस्ताक्षर कॉलम संख्या:' : 'Signature Columns:'}
                    </span>
                    {([2, 3, 4] as const).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => onUpdatePrintConfig({ signatureColumns: cols })}
                        className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                          (mergedPrint.signatureColumns || 3) === cols
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {cols} {lang === 'hi' ? 'कॉलम' : 'Columns'}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? '1. बायाँ हस्ताक्षर (Class Teacher / Clerk)' : '1. Left Signature Title'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.leftSignLabel}
                        onChange={(e) => onUpdatePrintConfig({ leftSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? '2. दायाँ हस्ताक्षर (Principal)' : '2. Right Signature Title (Principal)'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.rightSignLabel}
                        onChange={(e) => onUpdatePrintConfig({ rightSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? '3. मध्य सील लेबल (Official Seal)' : '3. Center Official Seal Label'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.centerSignLabel}
                        onChange={(e) => onUpdatePrintConfig({ centerSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? '4. चौथा हस्ताक्षर (4-Column मोड में)' : '4. Fourth Sign Title (4-Col Mode)'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.fourthSignLabel || ''}
                        onChange={(e) => onUpdatePrintConfig({ fourthSignLabel: e.target.value })}
                        placeholder="Exam Controller / परीक्षा नियंत्रक"
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  {/* Seal & Signature Sliders + Built-in Vector Stamp Text */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'सील का आकार (Seal Size)' : 'Seal Size'}</span>
                        <span className="font-mono text-amber-700">{mergedPrint.sealSizePx ?? 72}px</span>
                      </label>
                      <input
                        type="range"
                        min={44}
                        max={125}
                        value={mergedPrint.sealSizePx ?? 72}
                        onChange={(e) => onUpdatePrintConfig({ sealSizePx: Number(e.target.value) })}
                        className="w-full accent-amber-600"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'हस्ताक्षर की ऊँचाई (Sign Height)' : 'Signature Height'}</span>
                        <span className="font-mono text-amber-700">{mergedPrint.signatureHeightPx ?? 48}px</span>
                      </label>
                      <input
                        type="range"
                        min={26}
                        max={80}
                        value={mergedPrint.signatureHeightPx ?? 48}
                        onChange={(e) => onUpdatePrintConfig({ signatureHeightPx: Number(e.target.value) })}
                        className="w-full accent-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'डिफ़ॉल्ट गोल मुहर ऊपरी टेक्स्ट' : 'Built-in Round Stamp Top Text'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.stampCustomTopText || ''}
                        onChange={(e) => onUpdatePrintConfig({ stampCustomTopText: e.target.value })}
                        placeholder="MADANI MEMORIAL"
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'डिफ़ॉल्ट गोल मुहर निचला टेक्स्ट' : 'Built-in Round Stamp Bottom Text'}
                      </label>
                      <input
                        type="text"
                        value={mergedPrint.stampCustomBottomText || ''}
                        onChange={(e) => onUpdatePrintConfig({ stampCustomBottomText: e.target.value })}
                        placeholder="NAGORA (M.P.)"
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {lang === 'hi' ? 'डॉक्यूमेंट फुटर टैगलाइन (सबसे नीचे की लाइन)' : 'Document Footer Tagline'}
                    </label>
                    <input
                      type="text"
                      value={mergedPrint.footerTagline || ''}
                      onChange={(e) => onUpdatePrintConfig({ footerTagline: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <ColorToggleRow
                      tone="amber"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.showSignatures}
                      onChange={(v) => onUpdatePrintConfig({ showSignatures: v })}
                      label={lang === 'hi' ? 'हस्ताक्षर पट्टी दिखाएँ' : 'Show Signature Strip'}
                    />
                    <ColorToggleRow
                      tone="emerald"
                      toggleStyle={toggleStyle}
                      checked={mergedPrint.showSchoolStamp}
                      onChange={(v) => onUpdatePrintConfig({ showSchoolStamp: v })}
                      label={lang === 'hi' ? 'स्कूल सील / मुहर दिखाएँ' : 'Show Official School Seal'}
                    />
                  </div>
                </SettingsSectionCard>

                {/* 4 Direct Media Asset Uploaders */}
                <SettingsSectionCard
                  tone="indigo"
                  icon={<ImageIcon className="w-4 h-4" />}
                  title={lang === 'hi' ? 'आधिकारिक लोगो, बैनर, सील व हस्ताक्षर अपलोड' : 'Upload Official Crest, Banner, Seal & Signature'}
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      {
                        field: 'documentLogoPath' as keyof SchoolSettings,
                        label: lang === 'hi' ? 'क्रेस्ट लोगो' : 'Crest Logo',
                        src: docCrestUrl,
                        resetVal: DEFAULT_DOCUMENT_CREST_LOGO,
                      },
                      {
                        field: 'logoPath' as keyof SchoolSettings,
                        label: lang === 'hi' ? 'बैनर इमेज' : 'Wide Banner',
                        src: bannerLogoUrl,
                        resetVal: DEFAULT_SCHOOL_CREST,
                      },
                      {
                        field: 'principalSealPath' as keyof SchoolSettings,
                        label: lang === 'hi' ? 'गोल सील' : 'School Seal',
                        src: sealUrl,
                        resetVal: '',
                      },
                      {
                        field: 'principalSignaturePath' as keyof SchoolSettings,
                        label: lang === 'hi' ? 'प्राचार्य हस्ताक्षर' : 'Principal Sign',
                        src: signUrl,
                        resetVal: '',
                      },
                    ].map((asset) => (
                      <div
                        key={String(asset.field)}
                        className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col items-center gap-2 text-center"
                      >
                        <div className="text-[11px] font-extrabold text-slate-800">{asset.label}</div>
                        <div className="w-full h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-1">
                          {asset.src ? (
                            <img src={asset.src} alt={asset.label} className="max-h-12 max-w-full object-contain" />
                          ) : (
                            <span className="text-[10px] text-slate-400">Not Uploaded</span>
                          )}
                        </div>
                        <div className="flex gap-1 w-full">
                          <label className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold cursor-pointer">
                            <Upload className="w-3 h-3" />
                            <span>{uploadingField === String(asset.field) ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => void handleFileChange(e, asset.field, asset.label)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => onUpdateSchoolSettings({ [asset.field]: asset.resetVal })}
                            title="Reset"
                            className="p-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:text-rose-600 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </SettingsSectionCard>
              </div>
            )}

            {/* SUB-TAB 5: COLUMNS & ROWS + DESIGN FOR ID CARD, REPORT CARD, TC */}
            {subTab === 'columns_rows' && (
              <div className="space-y-3">
                {/* Target Selector */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'id_card' as DocRowTarget, hi: 'ID Card (पहचान पत्र)', en: 'ID Card Designer', icon: CreditCard },
                    { id: 'report_card' as DocRowTarget, hi: 'Report Card (प्रगति पत्रक)', en: 'Report Card Designer', icon: Award },
                    { id: 'tc' as DocRowTarget, hi: 'TC (स्थानांतरण प्रमाणपत्र)', en: 'TC Designer', icon: FileCheck2 },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = rowTarget === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setRowTarget(item.id);
                          setPreviewDocType(item.id);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer transition-all ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{lang === 'hi' ? item.hi : item.en}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Direct Style / Color / Heading Editor for Selected Pro Document */}
                <SettingsSectionCard
                  tone="indigo"
                  icon={<Palette className="w-4 h-4" />}
                  title={
                    rowTarget === 'id_card'
                      ? lang === 'hi' ? 'ID Card रंग, हेडिंग व आकार' : 'ID Card Colors, Headings & Dimensions'
                      : rowTarget === 'report_card'
                      ? lang === 'hi' ? 'Report Card रंग, हेडिंग व लेआउट' : 'Report Card Colors, Headings & Layout'
                      : lang === 'hi' ? 'TC रंग, हेडिंग व ओरिएंटेशन' : 'TC Colors, Headings & Orientation'
                  }
                >
                  {rowTarget === 'id_card' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Card Title (English)</label>
                        <input
                          type="text"
                          value={proStudio.idCard.docTitleEn}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, idCard: { ...p.idCard, docTitleEn: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Card Title (Hindi)</label>
                        <input
                          type="text"
                          value={proStudio.idCard.docTitleHi}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, idCard: { ...p.idCard, docTitleHi: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Orientation</label>
                        <select
                          value={proStudio.idCard.orientation}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({
                              ...p,
                              idCard: { ...p.idCard, orientation: e.target.value as 'VERTICAL' | 'HORIZONTAL' },
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="VERTICAL">Vertical (Portrait)</option>
                          <option value="HORIZONTAL">Horizontal (Landscape)</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.idCard.primaryColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, idCard: { ...p.idCard, primaryColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Primary</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.idCard.accentColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, idCard: { ...p.idCard, accentColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Accent</span>
                      </div>
                      <div>
                        <select
                          value={proStudio.idCard.fontFamily}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({
                              ...p,
                              idCard: { ...p.idCard, fontFamily: e.target.value as ProDocFontFamily },
                            }))
                          }
                          className="w-full h-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          {PRO_DOC_FONT_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>{lang === 'hi' ? f.labelHi : f.labelEn}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {rowTarget === 'report_card' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Report Title (English)</label>
                        <input
                          type="text"
                          value={proStudio.reportCard.docTitleEn}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, reportCard: { ...p.reportCard, docTitleEn: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Report Title (Hindi)</label>
                        <input
                          type="text"
                          value={proStudio.reportCard.docTitleHi}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, reportCard: { ...p.reportCard, docTitleHi: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Font Family</label>
                        <select
                          value={proStudio.reportCard.fontFamily}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({
                              ...p,
                              reportCard: { ...p.reportCard, fontFamily: e.target.value as ProDocFontFamily },
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          {PRO_DOC_FONT_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>{lang === 'hi' ? f.labelHi : f.labelEn}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.reportCard.primaryColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, reportCard: { ...p.reportCard, primaryColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Primary</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.reportCard.accentColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, reportCard: { ...p.reportCard, accentColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Accent</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.reportCard.tableHeaderBg}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, reportCard: { ...p.reportCard, tableHeaderBg: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Table Header</span>
                      </div>
                    </div>
                  )}

                  {rowTarget === 'tc' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">TC Title (English)</label>
                        <input
                          type="text"
                          value={proStudio.tc.docTitleEn}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, tc: { ...p.tc, docTitleEn: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">TC Title (Hindi)</label>
                        <input
                          type="text"
                          value={proStudio.tc.docTitleHi}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, tc: { ...p.tc, docTitleHi: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">Orientation</label>
                        <select
                          value={proStudio.tc.paperOrientation}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({
                              ...p,
                              tc: { ...p.tc, paperOrientation: e.target.value as 'PORTRAIT' | 'LANDSCAPE' },
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="PORTRAIT">A4 Portrait</option>
                          <option value="LANDSCAPE">A4 Landscape</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.tc.primaryColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, tc: { ...p.tc, primaryColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Primary</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <input
                          type="color"
                          value={proStudio.tc.accentColor}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({ ...p, tc: { ...p.tc, accentColor: e.target.value } }))
                          }
                          className="w-7 h-7 rounded cursor-pointer"
                        />
                        <span className="text-[11px] font-bold text-slate-700">Accent</span>
                      </div>
                      <div>
                        <select
                          value={proStudio.tc.fontFamily}
                          onChange={(e) =>
                            onUpdateProStudio((p) => ({
                              ...p,
                              tc: { ...p.tc, fontFamily: e.target.value as ProDocFontFamily },
                            }))
                          }
                          className="w-full h-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                        >
                          {PRO_DOC_FONT_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>{lang === 'hi' ? f.labelHi : f.labelEn}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </SettingsSectionCard>

                {/* Interactive Rows Table */}
                <SettingsSectionCard
                  tone="emerald"
                  icon={<Columns className="w-4 h-4" />}
                  title={lang === 'hi' ? `रो (Rows) एडिटर — कुल ${activeRows.length} फ़ील्ड्स` : `Rows Manager — ${activeRows.length} Fields`}
                  subtitle={lang === 'hi' ? 'किसी भी रो का नाम बदलें, क्रम ऊपर-नीचे करें, छुपाएँ या नया कस्टम रो जोड़ें' : 'Rename, reorder, show/hide or add custom rows'}
                >
                  <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                    {activeRows.map((row, idx) => (
                      <div
                        key={row.id}
                        className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-2 rounded-lg border ${
                          row.visible ? 'bg-white border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveRow(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded bg-slate-100 hover:bg-emerald-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveRow(idx, 1)}
                            disabled={idx === activeRows.length - 1}
                            className="p-1 rounded bg-slate-100 hover:bg-emerald-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={row.labelEn}
                          onChange={(e) =>
                            updateTargetRows((rows) =>
                              rows.map((r) => (r.id === row.id ? { ...r, labelEn: e.target.value } : r))
                            )
                          }
                          placeholder="English Label"
                          className="flex-1 min-w-[100px] px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-md"
                        />
                        <input
                          type="text"
                          value={row.labelHi}
                          onChange={(e) =>
                            updateTargetRows((rows) =>
                              rows.map((r) => (r.id === row.id ? { ...r, labelHi: e.target.value } : r))
                            )
                          }
                          placeholder="हिंदी लेबल"
                          className="flex-1 min-w-[100px] px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateTargetRows((rows) =>
                              rows.map((r) => (r.id === row.id ? { ...r, visible: !r.visible } : r))
                            )
                          }
                          className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer ${
                            row.visible ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {row.visible ? 'ON' : 'OFF'}
                        </button>
                        {(row.isCustom || row.key === 'custom') && (
                          <button
                            type="button"
                            onClick={() => updateTargetRows((rows) => rows.filter((r) => r.id !== row.id))}
                            className="p-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add Custom Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200">
                    <input
                      type="text"
                      value={newRowLabelEn}
                      onChange={(e) => setNewRowLabelEn(e.target.value)}
                      placeholder="New Row (EN) e.g. APAAR ID"
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      value={newRowLabelHi}
                      onChange={(e) => setNewRowLabelHi(e.target.value)}
                      placeholder="नया रो (हिंदी)"
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <select
                      value={newRowKey}
                      onChange={(e) => setNewRowKey(e.target.value)}
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="custom">Custom Static Text</option>
                      <option value="sssmId">Samagra ID</option>
                      <option value="aadharNo">Aadhaar No.</option>
                      <option value="penNumber">PEN Number</option>
                      <option value="apaarId">APAAR ID</option>
                      <option value="bloodGroup">Blood Group</option>
                      <option value="villageCategory">Village / Route</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddCustomRow}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'रो जोड़ें' : 'Add Row'}</span>
                    </button>
                  </div>
                </SettingsSectionCard>

                {/* Report Card Marks Table Columns Editor */}
                {rowTarget === 'report_card' && (
                  <SettingsSectionCard
                    tone="purple"
                    icon={<Columns className="w-4 h-4" />}
                    title={lang === 'hi' ? 'अंकतालिका कॉलम एडिटर (Marks Table Columns)' : 'Report Card Marks Columns Editor'}
                  >
                    <div className="space-y-1.5">
                      {proStudio.reportCard.columns.map((col, idx) => (
                        <div
                          key={col.id}
                          className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-2 rounded-lg border ${
                            col.visible ? 'bg-white border-purple-200' : 'bg-slate-50 border-slate-200 opacity-65'
                          }`}
                        >
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveCol(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded bg-slate-100 hover:bg-purple-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCol(idx, 1)}
                              disabled={idx === proStudio.reportCard.columns.length - 1}
                              className="p-1 rounded bg-slate-100 hover:bg-purple-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={col.labelEn}
                            onChange={(e) =>
                              updateReportCols((cols) =>
                                cols.map((c) => (c.id === col.id ? { ...c, labelEn: e.target.value } : c))
                              )
                            }
                            className="flex-1 min-w-[90px] px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-md"
                          />
                          <input
                            type="text"
                            value={col.labelHi}
                            onChange={(e) =>
                              updateReportCols((cols) =>
                                cols.map((c) => (c.id === col.id ? { ...c, labelHi: e.target.value } : c))
                              )
                            }
                            className="flex-1 min-w-[90px] px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-md"
                          />
                          <select
                            value={col.align}
                            onChange={(e) =>
                              updateReportCols((cols) =>
                                cols.map((c) =>
                                  c.id === col.id
                                    ? { ...c, align: e.target.value as 'left' | 'center' | 'right' }
                                    : c
                                )
                              )
                            }
                            className="px-1.5 py-1 text-[10px] font-bold border border-slate-200 rounded-md bg-white"
                          >
                            <option value="left">L</option>
                            <option value="center">C</option>
                            <option value="right">R</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateReportCols((cols) =>
                                cols.map((c) => (c.id === col.id ? { ...c, visible: !c.visible } : c))
                              )
                            }
                            className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer ${
                              col.visible ? 'bg-purple-600 text-white' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {col.visible ? 'ON' : 'OFF'}
                          </button>
                          {(col.isCustom || col.key === 'custom') && (
                            <button
                              type="button"
                              onClick={() => updateReportCols((cols) => cols.filter((c) => c.id !== col.id))}
                              className="p-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                      <input
                        type="text"
                        value={newColLabelEn}
                        onChange={(e) => setNewColLabelEn(e.target.value)}
                        placeholder="New Column (EN) e.g. Practical"
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={newColLabelHi}
                        onChange={(e) => setNewColLabelHi(e.target.value)}
                        placeholder="नया कॉलम (हिंदी)"
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomColumn}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'कॉलम जोड़ें' : 'Add Column'}</span>
                      </button>
                    </div>
                  </SettingsSectionCard>
                )}
              </div>
            )}

            {/* SUB-TAB 6: TABS, BUTTONS, CUSTOM BUTTON LABELS & PREFIXES */}
            {subTab === 'tabs_buttons' && (
              <div className="space-y-3">
                <SettingsSectionCard
                  tone="sky"
                  icon={<Sliders className="w-4 h-4" />}
                  title={lang === 'hi' ? 'बटन के नाम (Custom Labels) व डॉक्यूमेंट क्रमांक प्रीफिक्स' : 'Editable Button Labels & Document Prefixes'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">Doc Ref Prefix</label>
                      <input
                        type="text"
                        value={masterSettings.documents.banner.docRefPrefix}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            banner: { ...p.banner, docRefPrefix: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">Fee Receipt Prefix</label>
                      <input
                        type="text"
                        value={masterSettings.documents.banner.receiptPrefix}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            banner: { ...p.banner, receiptPrefix: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">TC Book Prefix</label>
                      <input
                        type="text"
                        value={masterSettings.documents.banner.tcBookPrefix}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            banner: { ...p.banner, tcBookPrefix: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  {/* Custom Action Button Labels */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">Print Button (हिंदी)</label>
                      <input
                        type="text"
                        value={masterSettings.documents.buttons.printLabelHi}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            buttons: { ...p.buttons, printLabelHi: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">Print Button (English)</label>
                      <input
                        type="text"
                        value={masterSettings.documents.buttons.printLabelEn}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            buttons: { ...p.buttons, printLabelEn: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">PDF Button (हिंदी)</label>
                      <input
                        type="text"
                        value={masterSettings.documents.buttons.pdfLabelHi}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            buttons: { ...p.buttons, pdfLabelHi: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">WhatsApp Button (हिंदी)</label>
                      <input
                        type="text"
                        value={masterSettings.documents.buttons.whatsappLabelHi}
                        onChange={(e) =>
                          onUpdateMasterDocs((p) => ({
                            ...p,
                            buttons: { ...p.buttons, whatsappLabelHi: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </SettingsSectionCard>

                <SettingsSectionCard
                  tone="indigo"
                  icon={<Layers className="w-4 h-4" />}
                  title={lang === 'hi' ? 'डॉक्यूमेंट टैब्स व एक्शन बटन ON/OFF' : 'Document Tabs & Action Buttons Visibility'}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { k: 'proIdCard' as const, hi: 'प्रो ID Card डिज़ाइनर टैब', en: 'Pro ID Card Designer Tab', tone: 'indigo' as AccentTone },
                      { k: 'proReportCard' as const, hi: 'प्रो Report Card डिज़ाइनर टैब', en: 'Pro Report Card Designer Tab', tone: 'purple' as AccentTone },
                      { k: 'proTc' as const, hi: 'प्रो TC डिज़ाइनर टैब', en: 'Pro TC Designer Tab', tone: 'amber' as AccentTone },
                      { k: 'certificatesStudio' as const, hi: 'सभी 16 प्रमाणपत्र स्टूडियो', en: 'All 16 Certificates Studio', tone: 'sky' as AccentTone },
                      { k: 'bulkGenerator' as const, hi: 'कक्षावार बल्क प्रिंट टैब', en: 'Bulk Class Generator Tab', tone: 'rose' as AccentTone },
                      { k: 'bulkWhatsAppSend' as const, hi: 'बल्क WhatsApp PDF/JPEG हब', en: 'Bulk WhatsApp Send Hub', tone: 'emerald' as AccentTone },
                      { k: 'customTemplates' as const, hi: 'कस्टम टेम्पलेट बिल्डर', en: 'Custom Templates Builder', tone: 'teal' as AccentTone },
                      { k: 'issuedRegister' as const, hi: 'निर्गत प्रमाणपत्र रजिस्टर', en: 'Issued Document Register', tone: 'navy' as AccentTone },
                    ].map((tb) => (
                      <ColorToggleRow
                        key={tb.k}
                        tone={tb.tone}
                        toggleStyle={toggleStyle}
                        checked={masterSettings.documents.tabs[tb.k]}
                        onChange={(v) =>
                          onUpdateMasterDocs((p) => ({ ...p, tabs: { ...p.tabs, [tb.k]: v } }))
                        }
                        label={lang === 'hi' ? tb.hi : tb.en}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                    {[
                      { k: 'showPrintButton' as const, hi: 'प्रिंट (Print) बटन', en: 'Direct Print Button', tone: 'crimson' as AccentTone },
                      { k: 'showPdfDownloadButton' as const, hi: 'PDF डाउनलोड बटन', en: 'PDF Download Button', tone: 'emerald' as AccentTone },
                      { k: 'showWhatsAppSendButton' as const, hi: 'WhatsApp शेयर बटन', en: 'WhatsApp Share Button', tone: 'teal' as AccentTone },
                      { k: 'showBulkPrintButton' as const, hi: 'A4 प्रीव्यू / मल्टी-कॉपी बटन', en: 'A4 Multi-Up Preview Button', tone: 'indigo' as AccentTone },
                    ].map((btn) => (
                      <ColorToggleRow
                        key={btn.k}
                        tone={btn.tone}
                        toggleStyle={toggleStyle}
                        checked={masterSettings.documents.buttons[btn.k]}
                        onChange={(v) =>
                          onUpdateMasterDocs((p) => ({ ...p, buttons: { ...p.buttons, [btn.k]: v } }))
                        }
                        label={lang === 'hi' ? btn.hi : btn.en}
                      />
                    ))}
                  </div>
                </SettingsSectionCard>
              </div>
            )}

            {/* SUB-TAB 7: 1-CLICK PRO PRESETS */}
            {subTab === 'presets' && (
              <SettingsSectionCard
                tone="purple"
                icon={<Sparkles className="w-4 h-4" />}
                title={lang === 'hi' ? '1-Click प्रोफेशनल डॉक्यूमेंट थीम प्रीसेट्स' : '1-Click Pro Document Master Presets'}
                subtitle={lang === 'hi' ? 'किसी भी प्रीसेट पर क्लिक करें — तुरंत दाईं ओर लाइव प्रिंट प्रीव्यू बदल जाएगा!' : 'Click any preset to instantly transform borders, gradients, typography & layout'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'ROYAL_MMPS',
                      title: 'Royal MMPS Navy & Crimson',
                      desc: 'Double royal frame, serif calligraphy, crest watermark & 3-col signatures',
                      swatch: 'from-[#0B1D51] via-[#1E3A8A] to-[#D90429]',
                    },
                    {
                      id: 'GRADIENT_MODERN',
                      title: 'Modern Gradient Executive',
                      desc: 'Full colorful gradient header banner, clean sans font & crisp gradient title bar',
                      swatch: 'from-[#1E1B4B] via-[#7C3AED] to-[#BE123C]',
                    },
                    {
                      id: 'MP_GOVT_OFFICIAL',
                      title: 'MP Govt Official (4-Sign)',
                      desc: 'Tricolor border, dual crest, Hindi bold typography & 4 signature slots',
                      swatch: 'from-[#EA580C] via-[#F59E0B] to-[#15803D]',
                    },
                    {
                      id: 'EMERALD_HERITAGE',
                      title: 'Emerald & Gold Heritage',
                      desc: 'Ornamental gold border, right QR emblem & boxed certificate title',
                      swatch: 'from-[#064E3B] via-[#047857] to-[#B45309]',
                    },
                    {
                      id: 'GRAND_GOLD_AWARD',
                      title: 'Grand Gold Award Filigree',
                      desc: 'Navy-gold gradient header, blessing ribbon & multi-frame filigree border',
                      swatch: 'from-[#0F172A] via-[#B45309] to-[#F59E0B]',
                    },
                    {
                      id: 'LASER_BW_SAVER',
                      title: 'Classic B&W Laser Ink-Saver',
                      desc: 'Crisp black & white minimal letterhead — saves 90% printer toner',
                      swatch: 'from-slate-800 via-slate-600 to-slate-400',
                    },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => applyMasterPreset(pr.id)}
                      className="text-left p-3 rounded-xl border-2 border-slate-200 hover:border-purple-500 bg-white hover:bg-purple-50/40 transition-all cursor-pointer group"
                    >
                      <div className={`h-6 w-full rounded-lg bg-gradient-to-r ${pr.swatch} mb-2`} />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-purple-900">
                        {pr.title}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{pr.desc}</div>
                    </button>
                  ))}
                </div>
              </SettingsSectionCard>
            )}
          </div>
        )}

        {/* RIGHT PANE: STICKY LIVE REAL-TIME WYSIWYG DOCUMENT & PRINT PREVIEW DOCK */}
        {showLivePreview && (
          <div className={`${expandedPreview ? 'w-full' : 'xl:col-span-5'} xl:sticky xl:top-2 space-y-2`}>
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-lg overflow-hidden">
              {/* Preview Dock Top Bar */}
              <div className="px-3 py-2 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  {[
                    { id: 'certificate' as LivePreviewDocType, label: 'Certificate' },
                    { id: 'id_card' as LivePreviewDocType, label: 'ID Card' },
                    { id: 'report_card' as LivePreviewDocType, label: 'Report Card' },
                    { id: 'tc' as LivePreviewDocType, label: 'TC' },
                  ].map((dt) => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => {
                        setPreviewDocType(dt.id);
                        if (dt.id !== 'certificate') setRowTarget(dt.id);
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition-colors ${
                        previewDocType === dt.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {dt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleTestPrint}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    <span>{lang === 'hi' ? 'टेस्ट प्रिंट' : 'Test Print'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestPdf()}
                    disabled={exportingPdf}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3 h-3" />
                    <span>{exportingPdf ? '...' : 'PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestJpeg()}
                    disabled={exportingPdf}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <ImageIcon className="w-3 h-3" />
                    <span>{exportingPdf ? '...' : 'HD JPEG'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedPreview((p) => !p)}
                    title={expandedPreview ? 'Split View' : 'Full Width Preview'}
                    className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    {expandedPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Student Picker + Zoom Control Bar */}
              <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <select
                  value={demoStudent.id}
                  onChange={(e) => setPreviewStudentId(e.target.value)}
                  className="bg-slate-800 text-slate-100 border border-slate-700 rounded-md px-2 py-1 text-[10px] font-semibold max-w-[200px]"
                >
                  {students.length > 0 ? (
                    students.slice(0, 60).map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatStudentOptionLabel(s, { includeAdm: false })}
                      </option>
                    ))
                  ) : (
                    <option value="sample_preview">Sample Student (Class 8)</option>
                  )}
                </select>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-bold">Zoom {previewZoom}%</span>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={previewZoom}
                    onChange={(e) => setPreviewZoom(Number(e.target.value))}
                    className="w-20 accent-amber-400"
                  />
                </div>
              </div>

              {/* Live Document Canvas Viewport */}
              <div className="p-3 bg-slate-800/90 overflow-auto max-h-[72vh] flex justify-center">
                <div
                  style={{
                    transform: `scale(${previewZoom / 100})`,
                    transformOrigin: 'top center',
                    width: previewDocType === 'id_card' ? 'auto' : '794px',
                  }}
                >
                  <div ref={previewRef}>
                    {previewDocType === 'certificate' && (
                      <DocumentPaperCanvas
                        config={mergedPrint}
                        settings={settings}
                        logoSrc={docCrestUrl}
                        refNo={`${masterSettings.documents.banner.docRefPrefix || 'MMPS/DOC-'}001`}
                        issueDate={todayIso()}
                        docTitleEn="BONAFIDE & CHARACTER CERTIFICATE"
                        docTitleHi="अध्ययनरत एवं चरित्र प्रमाणपत्र"
                        docSubtitle={`Academic Session ${activeSession}`}
                        studentPhotoSrc={demoStudentPhoto}
                      >
                        <div className="space-y-3 py-2 text-justify">
                          <p>
                            This is to certify that Master/Miss{' '}
                            <strong className="underline">
                              {demoStudent.firstName} {demoStudent.lastName}
                            </strong>
                            , Son/Daughter of Shri{' '}
                            <strong>{demoStudent.fatherName || '—'}</strong> and Smt.{' '}
                            <strong>{demoStudent.motherName || '—'}</strong>, Admission No.{' '}
                            <strong>{demoStudent.admissionNo}</strong>, is a bonafide student of{' '}
                            <strong>
                              {demoStudent.className} ({demoStudent.section || 'A'})
                            </strong>{' '}
                            in this institution during the academic session{' '}
                            <strong>{activeSession}</strong>.
                          </p>
                          <table>
                            <thead>
                              <tr>
                                <th>Admission No.</th>
                                <th>Student Name</th>
                                <th>Class</th>
                                <th>Samagra ID</th>
                                <th>DOB</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td>{demoStudent.admissionNo}</td>
                                <td>
                                  {demoStudent.firstName} {demoStudent.lastName}
                                </td>
                                <td>{demoStudent.className}</td>
                                <td>{demoStudent.sssmId || '—'}</td>
                                <td>{demoStudent.dob || '—'}</td>
                              </tr>
                            </tbody>
                          </table>
                          <p>
                            According to school records, his/her conduct and character have been{' '}
                            <strong>Good &amp; Disciplined (उत्तम)</strong>. We wish him/her a
                            bright and successful future.
                          </p>
                        </div>
                      </DocumentPaperCanvas>
                    )}

                    {previewDocType === 'id_card' && (
                      <div className="p-4 flex justify-center">
                        <CustomIdCardRenderer
                          design={proStudio.idCard}
                          student={demoStudent}
                          studentPhotoUrl={demoStudentPhoto}
                          schoolLogoUrl={docCrestUrl}
                          headerBannerUrl={bannerLogoUrl}
                          principalSignatureUrl={signUrl}
                          principalSealUrl={sealUrl}
                          session={activeSession}
                        />
                      </div>
                    )}

                    {previewDocType === 'report_card' && (
                      <CustomReportCardRenderer
                        design={proStudio.reportCard}
                        student={demoStudent}
                        studentPhotoUrl={demoStudentPhoto}
                        schoolLogoUrl={docCrestUrl}
                        headerBannerUrl={bannerLogoUrl}
                        principalSignatureUrl={signUrl}
                        principalSealUrl={sealUrl}
                        examName="Annual Examination (वार्षिक परीक्षा)"
                        marks={demoMarks}
                        session={activeSession}
                        attendanceSummary={{ present: 196, total: 220, percent: 89 }}
                        classRank={1}
                        schoolSettings={settings}
                      />
                    )}

                    {previewDocType === 'tc' && (
                      <CustomTransferCertificateRenderer
                        design={proStudio.tc}
                        student={demoStudent}
                        studentPhotoUrl={demoStudentPhoto}
                        schoolLogoUrl={docCrestUrl}
                        headerBannerUrl={bannerLogoUrl}
                        principalSignatureUrl={signUrl}
                        principalSealUrl={sealUrl}
                        session={activeSession}
                        tcMeta={{
                          tcNo: `${masterSettings.documents.banner.tcBookPrefix || 'MMPS/TC/'}042`,
                          issueDate: todayIso(),
                          leavingDate: todayIso(),
                          reasonLeaving: 'Higher Studies / Parent Transfer',
                          conduct: 'Good & Disciplined',
                          examResult: 'Passed',
                          promotionStatus: 'Promoted to Next Class',
                          attendanceDays: '196 / 220',
                          feeStatus: 'All Dues Cleared',
                          remarks: 'Wishing a bright future.',
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <BrandSizeCustomizerModal
        isOpen={brandSizerOpen}
        onClose={() => setBrandSizerOpen(false)}
        initialSection="documents"
      />
    </div>
  );
};
