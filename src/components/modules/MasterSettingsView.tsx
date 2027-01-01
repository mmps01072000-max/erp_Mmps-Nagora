import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  Globe,
  GraduationCap,
  IndianRupee,
  MessageCircle,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  ActiveTab,
  DEFAULT_PORTAL_PERMISSIONS,
  ErpMasterSettings,
  ErpSystemThemeId,
  OnlineResultConfig,
  PortalSelfServicePermissions,
  PrintStudioConfig,
  ProDocumentStudioStore,
  SchoolBellConfig,
  SchoolBellPresetId,
  SchoolBellSlot,
  SchoolBellType,
  SchoolSettings,
  ToggleColorTheme,
  UserRole,
  WebsiteThemeId,
} from '../../types/erp';
import { DEFAULT_PRINT_STUDIO_CONFIG } from '../DocumentPaperCanvas';
import { resolveProDocumentStudioStore } from '../../lib/documentStudioDefaults';
import {
  DEFAULT_ERP_MASTER_SETTINGS,
  DEFAULT_GRADE_SCALE,
  resolveErpMasterSettings,
} from '../../lib/erpMasterSettingsUtils';
import { generateId } from '../../lib/mediaUtils';
import { getMergedWebsiteConfig } from '../../lib/websiteThemeUtils';
import {
  ACCENT_TONE_STYLES,
  AccentTone,
  ColorToggleRow,
  SettingsSectionCard,
} from '../settings/SettingsUiPrimitives';
import { DocumentMasterSettingsPanel } from '../settings/DocumentMasterSettingsPanel';

type MasterTabId =
  | 'documents_master'
  | 'school_identity'
  | 'erp_interface'
  | 'students_udise'
  | 'finance_fees'
  | 'attendance_bell'
  | 'exams_results'
  | 'portals_security'
  | 'website_cloud';

interface CategoryTabDef {
  id: MasterTabId;
  labelHi: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: AccentTone;
  activeClass: string;
  iconBg: string;
  keywords: string;
}

const CATEGORY_TABS: CategoryTabDef[] = [
  {
    id: 'documents_master',
    labelHi: '1. डॉक्यूमेंट्स व प्रिंट',
    labelEn: '1. Documents & Print',
    icon: FileText,
    tone: 'indigo',
    activeClass: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm',
    iconBg: 'bg-indigo-100 text-indigo-700',
    keywords: 'document print id card report card tc certificate banner heading column row signature seal stamp watermark border paper font button tab pdf whatsapp margin',
  },
  {
    id: 'school_identity',
    labelHi: '2. विद्यालय व सत्र',
    labelEn: '2. School & Sessions',
    icon: Building2,
    tone: 'sky',
    activeClass: 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm',
    iconBg: 'bg-sky-100 text-sky-700',
    keywords: 'school name address udise board affiliation principal phone email session year academic',
  },
  {
    id: 'erp_interface',
    labelHi: '3. थीम, टैब व बटन',
    labelEn: '3. Theme, Tabs & UI',
    icon: Palette,
    tone: 'rose',
    activeClass: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm',
    iconBg: 'bg-rose-100 text-rose-700',
    keywords: 'theme color sidebar module rename hide tab button toggle density header greeting ticker font',
  },
  {
    id: 'students_udise',
    labelHi: '4. छात्र, कक्षा व UDISE+',
    labelEn: '4. Students & UDISE+',
    icon: Users,
    tone: 'emerald',
    activeClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm',
    iconBg: 'bg-emerald-100 text-emerald-700',
    keywords: 'student admission prefix class section roll udise aadhar samagra pen apaar sibling rules',
  },
  {
    id: 'finance_fees',
    labelHi: '5. फीस, रसीद व बैंक',
    labelEn: '5. Fees, Receipt & Bank',
    icon: IndianRupee,
    tone: 'amber',
    activeClass: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-sm',
    iconBg: 'bg-amber-100 text-amber-700',
    keywords: 'fee finance receipt late fine discount sibling upi qr bank ifsc account cashier terms',
  },
  {
    id: 'attendance_bell',
    labelHi: '6. उपस्थिति व घंटी',
    labelEn: '6. Attendance & Bell',
    icon: CalendarCheck,
    tone: 'teal',
    activeClass: 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm',
    iconBg: 'bg-teal-100 text-teal-700',
    keywords: 'attendance qr holiday absent whatsapp bell period timetable chutti voice volume time',
  },
  {
    id: 'exams_results',
    labelHi: '7. परीक्षा, ग्रेड व रिजल्ट',
    labelEn: '7. Exams & Result Portal',
    icon: Award,
    tone: 'purple',
    activeClass: 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm',
    iconBg: 'bg-purple-100 text-purple-700',
    keywords: 'exam marksheet grade scale pass percent rank online result portal fee lock promotion co-scholastic',
  },
  {
    id: 'portals_security',
    labelHi: '8. पोर्टल, रोल व सुरक्षा',
    labelEn: '8. Portals & Security',
    icon: ShieldCheck,
    tone: 'crimson',
    activeClass: 'bg-gradient-to-r from-red-600 to-rose-700 text-white shadow-sm',
    iconBg: 'bg-red-100 text-red-700',
    keywords: 'portal role permission admin teacher accountant clerk student parent password security lock',
  },
  {
    id: 'website_cloud',
    labelHi: '9. वेबसाइट, WA व क्लाउड',
    labelEn: '9. Website, WA & Cloud',
    icon: Globe,
    tone: 'navy',
    activeClass: 'bg-gradient-to-r from-[#0B1D51] to-[#1D4ED8] text-white shadow-sm',
    iconBg: 'bg-blue-100 text-blue-900',
    keywords: 'website cms hero banner principal message whatsapp template cloud sync backup export import reset',
  },
];

const ERP_MODULES_FOR_SIDEBAR: Array<{
  id: ActiveTab;
  defaultHi: string;
  defaultEn: string;
}> = [
  { id: 'students', defaultHi: 'छात्र एवं प्रवेश', defaultEn: 'Students & Admission' },
  { id: 'attendance', defaultHi: 'उपस्थिति एवं QR', defaultEn: 'Attendance & QR' },
  { id: 'finance', defaultHi: 'शुल्क एवं वित्त', defaultEn: 'Fees & Finance' },
  { id: 'accounts', defaultHi: 'आय-व्यय खाता बही', defaultEn: 'Income & Expense' },
  { id: 'exams', defaultHi: 'परीक्षा एवं प्रमाणपत्र', defaultEn: 'Exams & Results' },
  { id: 'faculty', defaultHi: 'शिक्षक एवं स्टाफ', defaultEn: 'Faculty & Staff' },
  { id: 'academics', defaultHi: 'कक्षाएं व टाइम-टेबल', defaultEn: 'Academics & Bell' },
  { id: 'operations', defaultHi: 'सूचना, बस व पुस्तकालय', defaultEn: 'Operations & Bus' },
  { id: 'documents', defaultHi: 'प्रिंट एवं डॉक्यूमेंट्स', defaultEn: 'Print & Documents' },
  { id: 'udise_plus', defaultHi: 'UDISE+ ऑटो-फिल', defaultEn: 'UDISE+ Auto-Fill' },
  { id: 'mp_registers', defaultHi: 'म.प्र. शासन रजिस्टर', defaultEn: 'MP Govt Registers' },
  { id: 'reports', defaultHi: 'रिपोर्ट्स एवं MIS', defaultEn: 'Reports & MIS' },
  { id: 'smart_hub', defaultHi: 'स्मार्ट एडवांस टूल्स', defaultEn: 'Smart 5-in-1 Hub' },
  { id: 'website', defaultHi: 'वेबसाइट सेटिंग व थीम्स', defaultEn: 'Website CMS' },
  { id: 'promotion', defaultHi: 'FB / Insta प्रचार', defaultEn: 'Social Promotion' },
];

const ERP_THEME_OPTIONS: Array<{
  id: ErpSystemThemeId;
  nameHi: string;
  nameEn: string;
  swatch: string;
}> = [
  { id: 'AUTO_MODULE', nameHi: 'ऑटो मल्टी-कलर (हर टैब अलग रंग)', nameEn: 'Auto Multi-Color', swatch: 'from-indigo-600 via-rose-500 to-emerald-500' },
  { id: 'MODERN_ROYAL_BLUE', nameHi: 'रॉयल ब्लू एग्जीक्यूटिव', nameEn: 'Modern Royal Blue', swatch: 'from-blue-700 via-indigo-700 to-sky-500' },
  { id: 'EMERALD_FRESH', nameHi: 'एमरल्ड फ्रेश नेचर', nameEn: 'Emerald Fresh', swatch: 'from-emerald-600 via-teal-600 to-cyan-500' },
  { id: 'TRENDING_VIOLET_ROSE', nameHi: 'ट्रेंडिंग वायलेट व रोज़', nameEn: 'Trending Violet Rose', swatch: 'from-purple-600 via-fuchsia-600 to-rose-500' },
  { id: 'CLASSIC_OLD_LEDGER', nameHi: 'क्लासिक गोल्ड लेजर', nameEn: 'Classic Gold Ledger', swatch: 'from-amber-600 via-orange-600 to-yellow-600' },
  { id: 'EXECUTIVE_SLATE', nameHi: 'एग्जीक्यूटिव स्लेट नेवी', nameEn: 'Executive Slate', swatch: 'from-slate-800 via-slate-700 to-blue-900' },
];

const WEBSITE_THEME_OPTIONS: Array<{ id: WebsiteThemeId; label: string }> = [
  { id: 'ROYAL_NAVY_CRIMSON', label: 'Royal Navy & Crimson Classic' },
  { id: 'CLASSIC_HERITAGE_OLD', label: 'Classic Heritage Gold' },
  { id: 'MODERN_INDIGO_GLASS', label: 'Modern Indigo Glass' },
  { id: 'EMERALD_ISLAMIC_ACADEMIC', label: 'Emerald Academic Heritage' },
  { id: 'GURUKUL_SAFFRON_GOLD', label: 'Gurukul Saffron & Gold' },
  { id: 'EXECUTIVE_DARK_LUXE', label: 'Executive Dark Luxe' },
];

const DEFAULT_BELL_CONFIG: SchoolBellConfig = {
  autoEnabled: false,
  volume: 85,
  voiceEnabled: true,
  skipSundays: true,
  skipHolidays: true,
  activePreset: 'REGULAR',
  slots: [],
};

const DEFAULT_RESULT_CONFIG: OnlineResultConfig = {
  isPortalEnabled: true,
  requireFeesClear: true,
  requireIdentityCheck: true,
  publishedExamIds: [],
  allowStudentIds: [],
  blockStudentIds: [],
  portalHeadingHi: 'वार्षिक परीक्षा परिणाम पोर्टल',
  portalHeadingEn: 'Online Examination Result Portal',
  customNoticeHi: 'कृपया अपना प्रवेश क्रमांक और जन्मतिथि दर्ज करके परिणाम देखें।',
  customNoticeEn: 'Please enter your Admission No. and DOB to view your official result.',
};

export const MasterSettingsView: React.FC = () => {
  const {
    lang,
    setLang,
    activeSession,
    setActiveSession,
    coreDirectory,
    studentsData,
    academicOps,
    accessControl,
    mediaCache,
    syncStatus,
    lastSyncedAt,
    pendingSyncCount,
    updateCoreDirectory,
    updateAcademicOps,
    updateAccessControl,
    uploadMediaPhoto,
    waitForCloudSave,
    forceFullSync,
  } = useErp();

  const [activeTab, setActiveTab] = useState<MasterTabId>('documents_master');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);

  // Quick inline add states
  const [newSessionName, setNewSessionName] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const [newBellTime, setNewBellTime] = useState('08:30');
  const [newBellLabelHi, setNewBellLabelHi] = useState('');
  const [newBellType, setNewBellType] = useState<SchoolBellType>('PERIOD');
  const [newCoScholastic, setNewCoScholastic] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);

  useReportActiveSubTab('settings', activeTab);

  useEffect(() => {
    const onSelect = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === 'settings' && custom.detail?.subTab) {
        const matched = CATEGORY_TABS.find((c) => c.id === custom.detail.subTab);
        if (matched) setActiveTab(matched.id);
      }
    };
    window.addEventListener('erp:select-subtab', onSelect);
    return () => window.removeEventListener('erp:select-subtab', onSelect);
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  // Resolved live configs
  const masterSettings: ErpMasterSettings = useMemo(
    () => resolveErpMasterSettings(coreDirectory.customTemplateConfigs?.erpMasterSettings),
    [coreDirectory.customTemplateConfigs?.erpMasterSettings]
  );

  const printConfig: PrintStudioConfig = useMemo(() => {
    const raw = coreDirectory.customTemplateConfigs?.printStudioConfig as
      | Partial<PrintStudioConfig>
      | undefined;
    return { ...DEFAULT_PRINT_STUDIO_CONFIG, ...(raw || {}) };
  }, [coreDirectory.customTemplateConfigs?.printStudioConfig]);

  const proStudio: ProDocumentStudioStore = useMemo(
    () =>
      resolveProDocumentStudioStore(
        coreDirectory.customTemplateConfigs?.proDocumentStudio,
        coreDirectory.settings
      ),
    [coreDirectory.customTemplateConfigs?.proDocumentStudio, coreDirectory.settings]
  );

  const bellConfig: SchoolBellConfig = useMemo(
    () => ({ ...DEFAULT_BELL_CONFIG, ...(academicOps.bellConfig || {}) }),
    [academicOps.bellConfig]
  );

  const resultConfig: OnlineResultConfig = useMemo(
    () => ({ ...DEFAULT_RESULT_CONFIG, ...(academicOps.onlineResultConfig || {}) }),
    [academicOps.onlineResultConfig]
  );

  const portalPerms: PortalSelfServicePermissions = useMemo(
    () => ({ ...DEFAULT_PORTAL_PERMISSIONS, ...(accessControl.portalPermissions || {}) }),
    [accessControl.portalPermissions]
  );

  const websiteCfg = useMemo(
    () => getMergedWebsiteConfig(coreDirectory.websiteConfig, activeSession),
    [coreDirectory.websiteConfig, activeSession]
  );

  const toggleStyle: ToggleColorTheme = masterSettings.ui.toggleStyle;

  // Updaters
  const updateMasterSettings = (updater: (prev: ErpMasterSettings) => ErpMasterSettings) => {
    updateCoreDirectory((prev) => {
      const current = resolveErpMasterSettings(prev.customTemplateConfigs?.erpMasterSettings);
      const next: ErpMasterSettings = {
        ...updater(current),
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          erpMasterSettings: next,
        },
      };
    });
  };

  const updatePrintConfig = (patch: Partial<PrintStudioConfig>) => {
    updateCoreDirectory((prev) => {
      const cur = (prev.customTemplateConfigs?.printStudioConfig ||
        DEFAULT_PRINT_STUDIO_CONFIG) as PrintStudioConfig;
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          printStudioConfig: { ...DEFAULT_PRINT_STUDIO_CONFIG, ...cur, ...patch },
        },
      };
    });
  };

  const updateProStudio = (updater: (prev: ProDocumentStudioStore) => ProDocumentStudioStore) => {
    updateCoreDirectory((prev) => {
      const current = resolveProDocumentStudioStore(
        prev.customTemplateConfigs?.proDocumentStudio,
        prev.settings
      );
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          proDocumentStudio: updater(current),
        },
      };
    });
  };

  const updateSchoolSettings = (patch: Partial<SchoolSettings>) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const updateWebsiteField = (patch: Partial<typeof websiteCfg>) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      websiteConfig: {
        ...getMergedWebsiteConfig(prev.websiteConfig, prev.settings.activeAcademicYear || activeSession),
        ...patch,
      },
    }));
  };

  const updateBellConfig = (updater: (prev: SchoolBellConfig) => SchoolBellConfig) => {
    updateAcademicOps((prev) => ({
      ...prev,
      bellConfig: {
        ...updater({ ...DEFAULT_BELL_CONFIG, ...(prev.bellConfig || {}) }),
        lastUpdated: new Date().toISOString(),
      },
    }));
  };

  const updateResultConfig = (patch: Partial<OnlineResultConfig>) => {
    updateAcademicOps((prev) => ({
      ...prev,
      onlineResultConfig: {
        ...DEFAULT_RESULT_CONFIG,
        ...(prev.onlineResultConfig || {}),
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const updatePortalPerm = (patch: Partial<PortalSelfServicePermissions>) => {
    updateAccessControl((prev) => ({
      ...prev,
      portalPermissions: {
        ...DEFAULT_PORTAL_PERMISSIONS,
        ...(prev.portalPermissions || {}),
        ...patch,
      },
    }));
  };

  const handleUploadAsset = async (file: File, field: keyof SchoolSettings) => {
    const uri = await uploadMediaPhoto('SCHOOL_LOGO', `settings_${String(field)}`, file);
    updateSchoolSettings({ [field]: uri });
  };

  const handleSaveAllToCloud = async () => {
    setSavingCloud(true);
    try {
      const ok = await waitForCloudSave('core_directory');
      notify(
        ok
          ? lang === 'hi'
            ? 'सभी सेटिंग्स क्लाउड में पक्की सेव हो गईं!'
            : 'All settings saved to Cloud!'
          : lang === 'hi'
          ? 'लोकल में सेव — नेटवर्क आते ही क्लाउड सिंक होगा।'
          : 'Saved locally — will sync to Cloud when online.'
      );
    } finally {
      setSavingCloud(false);
    }
  };

  const handleExportSettingsJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schoolName: coreDirectory.settings.schoolName,
      settings: coreDirectory.settings,
      erpMasterSettings: masterSettings,
      printStudioConfig: printConfig,
      proDocumentStudio: proStudio,
      websiteConfig: websiteCfg,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MMPS_Master_Settings_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(lang === 'hi' ? 'सेटिंग्स बैकअप JSON डाउनलोड हो गया!' : 'Settings JSON exported!');
  };

  const handleImportSettingsJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: parsed.settings ? { ...prev.settings, ...parsed.settings } : prev.settings,
        websiteConfig: parsed.websiteConfig
          ? { ...getMergedWebsiteConfig(prev.websiteConfig, activeSession), ...parsed.websiteConfig }
          : prev.websiteConfig,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          ...(parsed.erpMasterSettings
            ? { erpMasterSettings: resolveErpMasterSettings(parsed.erpMasterSettings) }
            : {}),
          ...(parsed.printStudioConfig ? { printStudioConfig: parsed.printStudioConfig } : {}),
          ...(parsed.proDocumentStudio ? { proDocumentStudio: parsed.proDocumentStudio } : {}),
        },
      }));
      notify(lang === 'hi' ? 'सेटिंग्स सफलतापूर्वक इम्पोर्ट हो गईं!' : 'Settings imported!');
    } catch {
      notify(lang === 'hi' ? 'अमान्य JSON फ़ाइल!' : 'Invalid JSON file!');
    }
  };

  const filteredTabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CATEGORY_TABS;
    return CATEGORY_TABS.filter(
      (c) =>
        c.labelHi.toLowerCase().includes(q) ||
        c.labelEn.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // If search narrows to 1 category, auto-focus it
  useEffect(() => {
    if (searchQuery.trim() && filteredTabs.length > 0 && !filteredTabs.some((t) => t.id === activeTab)) {
      setActiveTab(filteredTabs[0].id);
    }
  }, [searchQuery, filteredTabs, activeTab]);

  const activeCategory = CATEGORY_TABS.find((c) => c.id === activeTab) || CATEGORY_TABS[0];

  return (
    <div className="space-y-2.5">
      {/* ULTRA-COMPACT 1-ROW STICKY COMMAND BAR (~48px height, ZERO wasted space!) */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border border-indigo-200/80 rounded-xl px-3 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${activeCategory.activeClass}`}>
            <Settings className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black text-slate-900 leading-tight truncate">
              {lang === 'hi' ? 'संपूर्ण ERP मास्टर सेटिंग्स' : 'Unified ERP Master Settings'}
            </h1>
            <p className="text-[10px] font-bold text-indigo-700 truncate">
              {lang === 'hi' ? activeCategory.labelHi : activeCategory.labelEn}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
          <div className="relative flex-1 max-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'सेटिंग खोजें (बैनर, फीस, घंटी...)' : 'Search any setting...'}
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          {toast && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold animate-pulse">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[180px] truncate">{toast}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('mmps_open_brand_sizer', {
                  detail: { section: 'website' },
                })
              )
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#d99116] text-xs font-black shadow-xs cursor-pointer whitespace-nowrap"
          >
            <span>{lang === 'hi' ? '↔ साइज़ / स्ट्रेच' : '↔ Size & Stretch'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveAllToCloud()}
            disabled={savingCloud}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-rose-600 hover:opacity-95 text-white text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {savingCloud
                ? lang === 'hi' ? 'सेव...' : 'Saving...'
                : lang === 'hi' ? 'Cloud सेव करें' : 'Save Cloud'}
            </span>
          </button>
        </div>
      </div>

      {/* COMPACT SPLIT-PANE WORKSPACE: Left Sticky Colorful Category Rail + Right Immediate Workspace */}
      <div className="flex flex-col lg:flex-row gap-3 items-start">
        {/* LEFT STICKY RAIL: Multi-Color Website-Style 3D Glossy Category Tabs */}
        <aside className="w-full lg:w-60 shrink-0 lg:sticky lg:top-16 bg-[#fffdf8] border-2 border-[#dfc79c] rounded-2xl p-2 shadow-sm">
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
            {filteredTabs.map((cat, idx) => {
              const Icon = cat.icon;
              const isActive = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playRoyalTabSound();
                    setActiveTab(cat.id);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-full text-left text-xs transition-all cursor-pointer shrink-0 lg:w-full ${getRoyalGlossyTabClass(idx, isActive)}`}
                >
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{lang === 'hi' ? cat.labelHi : cat.labelEn}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* RIGHT WORKSPACE PANE (Starts IMMEDIATELY at top of viewport!) */}
        <div className="flex-1 min-w-0 w-full space-y-3">
          {/* ================================================================= */}
          {/* TAB 1: PRO WYSIWYG DOCUMENTS & PRINT STUDIO                       */}
          {/* ================================================================= */}
          {activeTab === 'documents_master' && (
            <DocumentMasterSettingsPanel
              lang={lang}
              activeSession={activeSession}
              toggleStyle={toggleStyle}
              settings={coreDirectory.settings}
              mediaCache={mediaCache}
              students={studentsData.students}
              examMarks={academicOps.examMarks}
              masterSettings={masterSettings}
              printConfig={printConfig}
              proStudio={proStudio}
              onUpdateSchoolSettings={updateSchoolSettings}
              onUpdateMasterDocs={(updater) =>
                updateMasterSettings((p) => ({ ...p, documents: updater(p.documents) }))
              }
              onUpdatePrintConfig={updatePrintConfig}
              onUpdateProStudio={updateProStudio}
              onUploadAsset={handleUploadAsset}
              onNotify={notify}
            />
          )}

          {/* ================================================================= */}
          {/* TAB 2: SCHOOL IDENTITY, CONTACT & ACADEMIC SESSIONS               */}
          {/* ================================================================= */}
          {activeTab === 'school_identity' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="sky"
                icon={<Building2 className="w-4 h-4" />}
                title={lang === 'hi' ? 'विद्यालय प्रोफ़ाइल, UDISE कोड व प्राचार्य विवरण' : 'School Identity, UDISE Code & Principal Details'}
                subtitle={lang === 'hi' ? 'यहाँ किया गया बदलाव पूरे ERP, वेबसाइट और सभी प्रिंट डॉक्यूमेंट्स में लागू होता है' : 'Changes sync live across ERP, public website, and every printed document'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">School Name (English)</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.schoolName || ''}
                      onChange={(e) => updateSchoolSettings({ schoolName: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">स्कूल का नाम (हिंदी में)</label>
                    <input
                      type="text"
                      value={printConfig.schoolNameHi || ''}
                      onChange={(e) => updatePrintConfig({ schoolNameHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">UDISE+ Code</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.uDiseCode || ''}
                      onChange={(e) => updateSchoolSettings({ uDiseCode: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Board / Affiliation No.</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.affiliationNo || ''}
                      onChange={(e) => updateSchoolSettings({ affiliationNo: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Principal Name (प्राचार्य)</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.principalName || ''}
                      onChange={(e) => updateSchoolSettings({ principalName: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Official Phone / Helpline</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.phone || ''}
                      onChange={(e) => updateSchoolSettings({ phone: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Official Email</label>
                    <input
                      type="email"
                      value={coreDirectory.settings.email || ''}
                      onChange={(e) => updateSchoolSettings({ email: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Full School Address (पूरा पता)</label>
                    <input
                      type="text"
                      value={coreDirectory.settings.address || ''}
                      onChange={(e) => updateSchoolSettings({ address: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              </SettingsSectionCard>

              {/* Inline Academic Session Manager */}
              <SettingsSectionCard
                tone="indigo"
                icon={<GraduationCap className="w-4 h-4" />}
                title={lang === 'hi' ? 'शैक्षणिक सत्र प्रबंधन (Academic Sessions)' : 'Academic Sessions Manager'}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {(coreDirectory.sessions || []).map((sess) => {
                    const isCurr = sess.name === activeSession;
                    return (
                      <div
                        key={sess.id || sess.name}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${
                          isCurr
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <span>{sess.name}</span>
                        {!isCurr && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSession(sess.name);
                              updateSchoolSettings({ activeAcademicYear: sess.name });
                              notify(`Active session changed to ${sess.name}`);
                            }}
                            className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 hover:bg-indigo-200 text-[10px] cursor-pointer"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={newSessionName}
                    onChange={(e) => setNewSessionName(e.target.value)}
                    placeholder="e.g. 2027-28"
                    className="px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white w-40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newSessionName.trim();
                      if (!clean) return;
                      updateCoreDirectory((prev) => ({
                        ...prev,
                        sessions: [
                          ...(prev.sessions || []),
                          { id: generateId('sess'), name: clean, isActive: false },
                        ],
                      }));
                      setNewSessionName('');
                      notify(`Session ${clean} added!`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'नया सत्र जोड़ें' : 'Add Session'}</span>
                  </button>
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: ERP INTERFACE, THEMES, CUSTOM LABELS & HEADER CONTROLS     */}
          {/* ================================================================= */}
          {activeTab === 'erp_interface' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="rose"
                icon={<Palette className="w-4 h-4" />}
                title={lang === 'hi' ? 'ERP कलर थीम, टॉगल स्टाइल, डैशबोर्ड स्वागत व टिकर' : 'ERP Color Theme, Toggle Style, Greeting & Ticker'}
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ERP_THEME_OPTIONS.map((tOpt) => {
                    const isSel = (coreDirectory.websiteConfig?.erpSystemTheme || 'AUTO_MODULE') === tOpt.id;
                    return (
                      <button
                        key={tOpt.id}
                        type="button"
                        onClick={() => {
                          updateWebsiteField({ erpSystemTheme: tOpt.id });
                          try {
                            localStorage.setItem('mmps_erp_system_theme', tOpt.id);
                            window.dispatchEvent(new CustomEvent('erp:theme-changed', { detail: tOpt.id }));
                            window.dispatchEvent(new CustomEvent('mmps_erp_theme_changed', { detail: tOpt.id }));
                          } catch {
                            // ignore
                          }
                          notify(lang === 'hi' ? `थीम "${tOpt.nameHi}" लागू हो गई!` : `Applied ${tOpt.nameEn}!`);
                        }}
                        className={`text-left p-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                          isSel ? 'border-rose-600 bg-rose-50/70' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className={`h-4 w-full rounded-md bg-gradient-to-r ${tOpt.swatch} mb-1.5`} />
                        <div className="text-[11px] font-extrabold text-slate-900 truncate">
                          {lang === 'hi' ? tOpt.nameHi : tOpt.nameEn}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Toggle Style + Language + Font Scale + Accent Hex */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Toggle Switch Color Style</label>
                    <select
                      value={masterSettings.ui.toggleStyle}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          ui: { ...p.ui, toggleStyle: e.target.value as ToggleColorTheme },
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="VIBRANT_SPECTRUM">🌈 Vibrant Spectrum (Per Section)</option>
                      <option value="ROYAL_INDIGO">💎 Royal Indigo</option>
                      <option value="EMERALD_MINT">🌿 Emerald Mint</option>
                      <option value="SUNSET_GOLD">🌅 Sunset Amber Gold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Default ERP Language</label>
                    <select
                      value={lang}
                      onChange={(e) => {
                        const v = e.target.value as 'hi' | 'en';
                        setLang(v);
                        updateMasterSettings((p) => ({ ...p, ui: { ...p.ui, defaultLanguage: v } }));
                      }}
                      className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="hi">हिन्दी (Hindi Primary)</option>
                      <option value="en">English Primary</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Brand Accent Color</label>
                    <div className="flex items-center gap-2 border border-slate-300 rounded-lg px-2 py-1 bg-white">
                      <input
                        type="color"
                        value={masterSettings.ui.primaryAccentHex || '#4F46E5'}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            ui: { ...p.ui, primaryAccentHex: e.target.value },
                          }))
                        }
                        className="w-6 h-6 rounded cursor-pointer"
                      />
                      <span className="text-[11px] font-mono font-bold text-slate-700">
                        {masterSettings.ui.primaryAccentHex}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="flex justify-between text-[10px] font-bold text-slate-700 mb-1">
                      <span>UI Font Scale</span>
                      <span className="font-mono text-rose-700">{masterSettings.ui.fontScalePct}%</span>
                    </label>
                    <input
                      type="range"
                      min={90}
                      max={115}
                      value={masterSettings.ui.fontScalePct}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          ui: { ...p.ui, fontScalePct: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-rose-600"
                    />
                  </div>
                </div>

                {/* Editable Dashboard Greeting & Header Ticker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">डैशबोर्ड स्वागत संदेश (हिंदी)</label>
                    <input
                      type="text"
                      value={masterSettings.ui.dashboardWelcomeHi}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          ui: { ...p.ui, dashboardWelcomeHi: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Dashboard Welcome Message (English)</label>
                    <input
                      type="text"
                      value={masterSettings.ui.dashboardWelcomeEn}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          ui: { ...p.ui, dashboardWelcomeEn: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                {/* Header Toolbar Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                  <ColorToggleRow
                    tone="rose"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.ui.showHeaderThemePicker}
                    onChange={(v) => updateMasterSettings((p) => ({ ...p, ui: { ...p.ui, showHeaderThemePicker: v } }))}
                    label={lang === 'hi' ? 'हेडर में थीम पिकर दिखाएँ' : 'Show Header Theme Picker'}
                  />
                  <ColorToggleRow
                    tone="indigo"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.ui.showHeaderLanguageToggle}
                    onChange={(v) => updateMasterSettings((p) => ({ ...p, ui: { ...p.ui, showHeaderLanguageToggle: v } }))}
                    label={lang === 'hi' ? 'हेडर में हिंदी/English बटन' : 'Show Language Switcher'}
                  />
                  <ColorToggleRow
                    tone="sky"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.ui.showHeaderViewModeToggle}
                    onChange={(v) => updateMasterSettings((p) => ({ ...p, ui: { ...p.ui, showHeaderViewModeToggle: v } }))}
                    label={lang === 'hi' ? 'हेडर में मोबाइल/डेस्कटॉप व्यू बटन' : 'Show Mobile/Desktop Toggle'}
                  />
                  <ColorToggleRow
                    tone="emerald"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.ui.showHeaderBackupButton}
                    onChange={(v) => updateMasterSettings((p) => ({ ...p, ui: { ...p.ui, showHeaderBackupButton: v } }))}
                    label={lang === 'hi' ? 'हेडर में PC बैकअप/रीस्टोर बटन' : 'Show PC Backup / Restore'}
                  />
                </div>
              </SettingsSectionCard>

              {/* Inline Sidebar Module Rename & Show/Hide Table */}
              <SettingsSectionCard
                tone="indigo"
                icon={<Sliders className="w-4 h-4" />}
                title={lang === 'hi' ? 'साइडबार मॉड्यूल के नाम बदलें व Show/Hide करें' : 'Rename or Hide Sidebar Modules'}
                subtitle={lang === 'hi' ? 'किसी भी मॉड्यूल का हिंदी या अंग्रेजी नाम सीधे बदलें — तुरंत साइडबार में अपडेट होगा!' : 'Edit Hindi or English sidebar labels live or toggle module visibility'}
              >
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                  {ERP_MODULES_FOR_SIDEBAR.map((mod) => {
                    const isHidden = (masterSettings.ui.hiddenSidebarModules || []).includes(mod.id);
                    return (
                      <div
                        key={mod.id}
                        className={`flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 rounded-lg border ${
                          isHidden ? 'bg-slate-50 border-slate-200 opacity-65' : 'bg-white border-indigo-100'
                        }`}
                      >
                        <span className="text-[10px] font-mono font-bold uppercase text-indigo-700 w-24 shrink-0 truncate">
                          {mod.id}
                        </span>
                        <input
                          type="text"
                          value={masterSettings.ui.customModuleLabelsHi?.[mod.id] ?? mod.defaultHi}
                          onChange={(e) =>
                            updateMasterSettings((p) => ({
                              ...p,
                              ui: {
                                ...p.ui,
                                customModuleLabelsHi: {
                                  ...p.ui.customModuleLabelsHi,
                                  [mod.id]: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="हिंदी नाम"
                          className="flex-1 min-w-[120px] px-2 py-1 text-xs font-semibold border border-slate-200 rounded-md"
                        />
                        <input
                          type="text"
                          value={masterSettings.ui.customModuleLabelsEn?.[mod.id] ?? mod.defaultEn}
                          onChange={(e) =>
                            updateMasterSettings((p) => ({
                              ...p,
                              ui: {
                                ...p.ui,
                                customModuleLabelsEn: {
                                  ...p.ui.customModuleLabelsEn,
                                  [mod.id]: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="English Name"
                          className="flex-1 min-w-[120px] px-2 py-1 text-xs font-semibold border border-slate-200 rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateMasterSettings((p) => {
                              const cur = new Set(p.ui.hiddenSidebarModules || []);
                              if (cur.has(mod.id)) cur.delete(mod.id);
                              else cur.add(mod.id);
                              return { ...p, ui: { ...p.ui, hiddenSidebarModules: Array.from(cur) } };
                            })
                          }
                          className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold cursor-pointer shrink-0 ${
                            !isHidden ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                          }`}
                        >
                          {!isHidden ? 'VISIBLE' : 'HIDDEN'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: STUDENTS, CLASSES, ADMISSION RULES & UDISE+                */}
          {/* ================================================================= */}
          {activeTab === 'students_udise' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="emerald"
                icon={<Users className="w-4 h-4" />}
                title={lang === 'hi' ? 'प्रवेश क्रमांक, रोल नंबर, डिफ़ॉल्ट कक्षा व UDISE+ प्रोफ़ाइल' : 'Admission No., Roll Format, Defaults & UDISE+ Profile'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Admission No. Prefix</label>
                    <input
                      type="text"
                      value={masterSettings.students.admissionNoPrefix}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: { ...p.students, admissionNoPrefix: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Next Serial Number</label>
                    <input
                      type="number"
                      value={masterSettings.students.nextAdmissionSerial}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: { ...p.students, nextAdmissionSerial: Number(e.target.value) || 1 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Roll Number Format</label>
                    <select
                      value={masterSettings.students.rollNoFormat}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: {
                            ...p.students,
                            rollNoFormat: e.target.value as ErpMasterSettings['students']['rollNoFormat'],
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="NUMERIC_2DIGIT">01, 02, 03 (2-Digit)</option>
                      <option value="NUMERIC_SIMPLE">1, 2, 3 (Simple)</option>
                      <option value="CLASS_PREFIX">C8-01 (Class Prefix)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">UDISE School Category</label>
                    <input
                      type="text"
                      value={masterSettings.students.udiseSchoolCategory}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: { ...p.students, udiseSchoolCategory: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">UDISE Management Type</label>
                    <input
                      type="text"
                      value={masterSettings.students.udiseManagementType}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: { ...p.students, udiseManagementType: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Medium of Instruction</label>
                    <input
                      type="text"
                      value={masterSettings.students.udiseMedium}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          students: { ...p.students, udiseMedium: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'प्रवेश फॉर्म के नियम / निर्देश (हिंदी — Admission Form पर छपेंगे)' : 'Admission Form Rules & Instructions (Hindi)'}
                  </label>
                  <textarea
                    rows={2}
                    value={masterSettings.students.admissionRulesHi}
                    onChange={(e) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        students: { ...p.students, admissionRulesHi: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ColorToggleRow
                    tone="emerald"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.students.protectClass678AdmNoOnUdisePull}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        students: { ...p.students, protectClass678AdmNoOnUdisePull: v },
                      }))
                    }
                    label={lang === 'hi' ? 'UDISE+ पुल में Class 6/7/8 एडमिशन नं. सुरक्षित रखें' : 'Protect Class 6/7/8 Admission Nos on UDISE Pull'}
                  />
                  <ColorToggleRow
                    tone="teal"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.students.skipMaskedUdiseFields}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        students: { ...p.students, skipMaskedUdiseFields: v },
                      }))
                    }
                    label={lang === 'hi' ? 'मास्क (****1234) UDISE डेटा से असली डेटा न बदलें' : 'Never Overwrite Real Data with Masked UDISE Values'}
                  />
                  <ColorToggleRow
                    tone="sky"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.students.autoMatchSiblingsByPhone}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        students: { ...p.students, autoMatchSiblingsByPhone: v },
                      }))
                    }
                    label={lang === 'hi' ? 'मोबाइल नंबर से भाई-बहन स्वतः लिंक करें' : 'Auto-Link Siblings by Guardian Phone'}
                  />
                  <ColorToggleRow
                    tone="amber"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.students.requireSamagraOnAdmission}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        students: { ...p.students, requireSamagraOnAdmission: v },
                      }))
                    }
                    label={lang === 'hi' ? 'प्रवेश पर समग्र आईडी अनिवार्य करें' : 'Require Samagra ID on Admission'}
                  />
                </div>
              </SettingsSectionCard>

              {/* Inline Classes & Sections Quick Editor */}
              <SettingsSectionCard
                tone="sky"
                icon={<GraduationCap className="w-4 h-4" />}
                title={lang === 'hi' ? 'कक्षाएं (Classes) व वर्ग (Sections) डायरेक्ट एडिटर' : 'Quick Classes & Sections Manager'}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-sky-900">
                      {lang === 'hi' ? `कुल कक्षाएं (${coreDirectory.classes.length})` : `Classes (${coreDirectory.classes.length})`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {coreDirectory.classes.map((cls) => (
                        <span
                          key={cls.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold"
                        >
                          {cls.name}
                          <button
                            type="button"
                            onClick={() =>
                              updateCoreDirectory((p) => ({
                                ...p,
                                classes: p.classes.filter((c) => c.id !== cls.id),
                              }))
                            }
                            className="text-sky-500 hover:text-rose-600 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newClassName}
                        onChange={(e) => setNewClassName(e.target.value)}
                        placeholder="e.g. Class 9 / Nursery"
                        className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nm = newClassName.trim();
                          if (!nm) return;
                          updateCoreDirectory((p) => ({
                            ...p,
                            classes: [...p.classes, { id: generateId('cls'), name: nm }],
                          }));
                          setNewClassName('');
                          notify(`Class "${nm}" added!`);
                        }}
                        className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-indigo-900">
                      {lang === 'hi' ? `कुल वर्ग / Sections (${coreDirectory.sections.length})` : `Sections (${coreDirectory.sections.length})`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {coreDirectory.sections.map((sec) => (
                        <span
                          key={sec.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold"
                        >
                          Section {sec.name}
                          <button
                            type="button"
                            onClick={() =>
                              updateCoreDirectory((p) => ({
                                ...p,
                                sections: p.sections.filter((s) => s.id !== sec.id),
                              }))
                            }
                            className="text-indigo-500 hover:text-rose-600 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newSectionName}
                        onChange={(e) => setNewSectionName(e.target.value)}
                        placeholder="e.g. C or D"
                        className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nm = newSectionName.trim().toUpperCase();
                          if (!nm) return;
                          updateCoreDirectory((p) => ({
                            ...p,
                            sections: [...p.sections, { id: generateId('sec'), name: nm }],
                          }));
                          setNewSectionName('');
                          notify(`Section "${nm}" added!`);
                        }}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 5: FINANCE, RECEIPT CUSTOMIZER, LATE FEE & BANK/UPI DETAILS   */}
          {/* ================================================================= */}
          {activeTab === 'finance_fees' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="amber"
                icon={<IndianRupee className="w-4 h-4" />}
                title={lang === 'hi' ? 'फीस रसीद हेडिंग, शर्तें, लेट-फी व छूट नियम' : 'Fee Receipt Headings, Terms, Late Fee & Discount Rules'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">रसीद शीर्षक (हिंदी)</label>
                    <input
                      type="text"
                      value={masterSettings.finance.receiptTitleHi}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, receiptTitleHi: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Receipt Title (English)</label>
                    <input
                      type="text"
                      value={masterSettings.finance.receiptTitleEn}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, receiptTitleEn: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Cashier / Accountant Sign Label</label>
                    <input
                      type="text"
                      value={masterSettings.finance.cashierSignLabel}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, cashierSignLabel: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Late Fee ₹ / Day</label>
                    <input
                      type="number"
                      value={masterSettings.finance.lateFeePerDay}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, lateFeePerDay: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Sibling Discount %</label>
                    <input
                      type="number"
                      value={masterSettings.finance.siblingDiscountPercent}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, siblingDiscountPercent: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Receipts per A4 Page</label>
                    <select
                      value={masterSettings.finance.receiptCopiesPerA4}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, receiptCopiesPerA4: Number(e.target.value) as 1 | 2 | 3 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value={1}>1 Copy per A4 (Full)</option>
                      <option value={2}>2 Copies per A4 (Office + Parent)</option>
                      <option value={3}>3 Slips per A4 (Compact)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">रसीद फुटर शर्तें (हिंदी)</label>
                    <input
                      type="text"
                      value={masterSettings.finance.receiptFooterNoteHi}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, receiptFooterNoteHi: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Receipt Footer Terms (English)</label>
                    <input
                      type="text"
                      value={masterSettings.finance.receiptFooterNoteEn}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          finance: { ...p.finance, receiptFooterNoteEn: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                {/* Bank & UPI Details for Demand Bills & Online Payment */}
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                  <div className="text-[11px] font-extrabold text-amber-950">
                    {lang === 'hi' ? 'स्कूल UPI ID व बैंक खाता विवरण (डिमांड बिल व रसीद पर छपेगा)' : 'School UPI & Bank Account Details (Printed on Fee Slips)'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={masterSettings.finance.schoolUpiId}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, schoolUpiId: e.target.value } }))
                      }
                      placeholder="UPI ID e.g. mmpsnagora@sbi"
                      className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      value={masterSettings.finance.bankName}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, bankName: e.target.value } }))
                      }
                      placeholder="Bank Name (e.g. State Bank of India)"
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      value={masterSettings.finance.bankAccountNo}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, bankAccountNo: e.target.value } }))
                      }
                      placeholder="Account Number"
                      className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      value={masterSettings.finance.bankIfsc}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, bankIfsc: e.target.value } }))
                      }
                      placeholder="IFSC Code"
                      className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      value={masterSettings.finance.bankHolderName}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, bankHolderName: e.target.value } }))
                      }
                      placeholder="Account Holder Name"
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ColorToggleRow
                    tone="amber"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.finance.enableLateFeeFine}
                    onChange={(v) => updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, enableLateFeeFine: v } }))}
                    label={lang === 'hi' ? 'लेट-फी जुर्माना स्वतः जोड़ें' : 'Auto Apply Late Fee Fine'}
                  />
                  <ColorToggleRow
                    tone="emerald"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.finance.enableAutoSiblingDiscount}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, enableAutoSiblingDiscount: v } }))
                    }
                    label={lang === 'hi' ? 'भाई-बहन शुल्क छूट लागू करें' : 'Enable Auto Sibling Discount'}
                  />
                  <ColorToggleRow
                    tone="indigo"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.finance.showUpiQrOnDemandBill}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, showUpiQrOnDemandBill: v } }))
                    }
                    label={lang === 'hi' ? 'डिमांड स्लिप पर UPI QR कोड छापें' : 'Print UPI QR on Demand Bills'}
                  />
                  <ColorToggleRow
                    tone="rose"
                    toggleStyle={toggleStyle}
                    checked={masterSettings.finance.showPreviousDuesOnReceipt}
                    onChange={(v) =>
                      updateMasterSettings((p) => ({ ...p, finance: { ...p.finance, showPreviousDuesOnReceipt: v } }))
                    }
                    label={lang === 'hi' ? 'रसीद पर पिछला बकाया दिखाएँ' : 'Show Previous Dues on Receipt'}
                  />
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 6: ATTENDANCE TIMINGS & LIVE EDITABLE SCHOOL BELL TIMETABLE   */}
          {/* ================================================================= */}
          {activeTab === 'attendance_bell' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="teal"
                icon={<CalendarCheck className="w-4 h-4" />}
                title={lang === 'hi' ? 'विद्यालय समय, लेट-अराइवल कटऑफ व अनुपस्थिति संदेश' : 'School Timings, Cutoffs & Absent WhatsApp Template'}
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">School Start Time</label>
                    <input
                      type="time"
                      value={masterSettings.attendance.schoolStartTime}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, attendance: { ...p.attendance, schoolStartTime: e.target.value } }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Late Arrival After</label>
                    <input
                      type="time"
                      value={masterSettings.attendance.lateCutoffTime}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({ ...p, attendance: { ...p.attendance, lateCutoffTime: e.target.value } }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Min Attendance % Alert</label>
                    <input
                      type="number"
                      min={30}
                      max={100}
                      value={masterSettings.attendance.lowAttendanceAlertPercent}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          attendance: { ...p.attendance, lowAttendanceAlertPercent: Number(e.target.value) || 75 },
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Backdate Edit Limit (Days)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={masterSettings.attendance.backdateLimitDays}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          attendance: { ...p.attendance, backdateLimitDays: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'अनुपस्थिति WhatsApp संदेश टेम्पलेट ({student}, {class}, {date})' : 'Absent WhatsApp Template (Hindi)'}
                  </label>
                  <textarea
                    rows={2}
                    value={masterSettings.attendance.absentAlertTemplateHi}
                    onChange={(e) =>
                      updateMasterSettings((p) => ({
                        ...p,
                        attendance: { ...p.attendance, absentAlertTemplateHi: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </SettingsSectionCard>

              {/* LIVE EDITABLE AUTO SCHOOL BELL TIMETABLE */}
              <SettingsSectionCard
                tone="amber"
                icon={<Bell className="w-4 h-4" />}
                title={lang === 'hi' ? `स्वचालित स्कूल घंटी टाइम-टेबल एडिटर (${bellConfig.slots.length} पीरियड)` : `Auto School Bell Live Timetable Editor (${bellConfig.slots.length} Slots)`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  <ColorToggleRow
                    tone="amber"
                    toggleStyle={toggleStyle}
                    checked={bellConfig.autoEnabled}
                    onChange={(v) => updateBellConfig((p) => ({ ...p, autoEnabled: v }))}
                    label={lang === 'hi' ? 'ऑटो घंटी चालू करें' : 'Auto Bell Active'}
                  />
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Bell Schedule Preset</label>
                    <select
                      value={bellConfig.activePreset}
                      onChange={(e) =>
                        updateBellConfig((p) => ({ ...p, activePreset: e.target.value as SchoolBellPresetId }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="REGULAR">Regular Day (सामान्य दिन)</option>
                      <option value="SUMMER_MORNING">Summer Morning (सुबह की पाली)</option>
                      <option value="HALF_DAY_SATURDAY">Saturday Half-Day</option>
                      <option value="EXAM_DAY">Exam Day Bell</option>
                    </select>
                  </div>
                  <div>
                    <label className="flex justify-between text-[10px] font-bold text-slate-700 mb-1">
                      <span>Volume</span>
                      <span className="font-mono text-amber-700">{bellConfig.volume}%</span>
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={bellConfig.volume}
                      onChange={(e) => updateBellConfig((p) => ({ ...p, volume: Number(e.target.value) }))}
                      className="w-full accent-amber-600"
                    />
                  </div>
                </div>

                {/* Inline Editable Bell Slots Table */}
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                  {bellConfig.slots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-2 rounded-lg border border-amber-200 bg-white"
                    >
                      <input
                        type="time"
                        value={slot.time}
                        onChange={(e) =>
                          updateBellConfig((p) => ({
                            ...p,
                            slots: p.slots.map((s) => (s.id === slot.id ? { ...s, time: e.target.value } : s)),
                          }))
                        }
                        className="px-2 py-1 text-xs font-mono font-bold border border-slate-300 rounded-md w-28"
                      />
                      <input
                        type="text"
                        value={slot.labelHi}
                        onChange={(e) =>
                          updateBellConfig((p) => ({
                            ...p,
                            slots: p.slots.map((s) =>
                              s.id === slot.id ? { ...s, labelHi: e.target.value, labelEn: e.target.value } : s
                            ),
                          }))
                        }
                        placeholder="Period Name"
                        className="flex-1 min-w-[120px] px-2 py-1 text-xs font-semibold border border-slate-200 rounded-md"
                      />
                      <select
                        value={slot.type}
                        onChange={(e) =>
                          updateBellConfig((p) => ({
                            ...p,
                            slots: p.slots.map((s) =>
                              s.id === slot.id ? { ...s, type: e.target.value as SchoolBellType } : s
                            ),
                          }))
                        }
                        className="px-2 py-1 text-[11px] font-bold border border-slate-200 rounded-md bg-slate-50"
                      >
                        <option value="ASSEMBLY">Assembly</option>
                        <option value="PERIOD">Period</option>
                        <option value="RECESS">Recess</option>
                        <option value="DISMISSAL">Chutti</option>
                        <option value="EXAM">Exam</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateBellConfig((p) => ({
                            ...p,
                            slots: p.slots.map((s) => (s.id === slot.id ? { ...s, enabled: !s.enabled } : s)),
                          }))
                        }
                        className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer ${
                          slot.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {slot.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateBellConfig((p) => ({
                            ...p,
                            slots: p.slots.filter((s) => s.id !== slot.id),
                          }))
                        }
                        className="p-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add New Bell Slot */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="time"
                    value={newBellTime}
                    onChange={(e) => setNewBellTime(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    value={newBellLabelHi}
                    onChange={(e) => setNewBellLabelHi(e.target.value)}
                    placeholder="नया पीरियड नाम (जैसे 1st Period)"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <select
                    value={newBellType}
                    onChange={(e) => setNewBellType(e.target.value as SchoolBellType)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ASSEMBLY">Assembly</option>
                    <option value="PERIOD">Period</option>
                    <option value="RECESS">Recess / Lunch</option>
                    <option value="DISMISSAL">Chutti / Dismissal</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const lbl = newBellLabelHi.trim() || `${newBellType} Bell`;
                      const nextSlot: SchoolBellSlot = {
                        id: generateId('bell'),
                        time: newBellTime || '08:30',
                        labelHi: lbl,
                        labelEn: lbl,
                        type: newBellType,
                        tone: newBellType === 'DISMISSAL' ? 'LONG_DISMISSAL_BELL' : 'ELECTRIC_SCHOOL_BELL',
                        ringCount: newBellType === 'DISMISSAL' ? 3 : 1,
                        enabled: true,
                      };
                      updateBellConfig((p) => ({
                        ...p,
                        slots: [...p.slots, nextSlot].sort((a, b) => a.time.localeCompare(b.time)),
                      }));
                      setNewBellLabelHi('');
                      notify(`Bell slot "${lbl}" added!`);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'घंटी जोड़ें' : 'Add Bell'}</span>
                  </button>
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 7: EXAMS, LIVE GRADE SCALE EDITOR & ONLINE RESULT PORTAL      */}
          {/* ================================================================= */}
          {activeTab === 'exams_results' && (
            <div className="space-y-3">
              {/* Interactive Grade Scale Table */}
              <SettingsSectionCard
                tone="purple"
                icon={<Award className="w-4 h-4" />}
                title={lang === 'hi' ? 'ग्रेडिंग सिस्टम, उत्तीर्ण % व कस्टम ग्रेड स्केल टेबल' : 'Grading System, Passing % & Editable Grade Scale Table'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Grading Standard</label>
                    <select
                      value={masterSettings.exams.defaultGradingSystem}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          exams: { ...p.exams, defaultGradingSystem: e.target.value as 'MP_RSKMP' | 'CBSE_9PT' },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="MP_RSKMP">MP Board / RSKMP Grading</option>
                      <option value="CBSE_9PT">CBSE 9-Point Scale</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Minimum Passing %</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={masterSettings.exams.passingPercentage}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          exams: { ...p.exams, passingPercentage: Number(e.target.value) || 33 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        updateMasterSettings((p) => ({
                          ...p,
                          exams: { ...p.exams, gradeScale: DEFAULT_GRADE_SCALE },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs font-extrabold cursor-pointer"
                    >
                      Reset Default Grades
                    </button>
                  </div>
                </div>

                {/* Live Editable Grade Scale Rows */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 gap-1.5 text-[10px] font-extrabold text-slate-500 px-1">
                    <span className="col-span-2">Grade</span>
                    <span className="col-span-2">Min %</span>
                    <span className="col-span-2">Max %</span>
                    <span className="col-span-5">Remark (टिप्पणी)</span>
                    <span className="col-span-1 text-right">Del</span>
                  </div>
                  {masterSettings.exams.gradeScale.map((g, idx) => (
                    <div key={`${g.grade}_${idx}`} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        value={g.grade}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            exams: {
                              ...p.exams,
                              gradeScale: p.exams.gradeScale.map((row, i) =>
                                i === idx ? { ...row, grade: e.target.value } : row
                              ),
                            },
                          }))
                        }
                        className="col-span-2 px-2 py-1 text-xs font-extrabold text-center border border-purple-200 rounded-md bg-purple-50/40"
                      />
                      <input
                        type="number"
                        value={g.minPct}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            exams: {
                              ...p.exams,
                              gradeScale: p.exams.gradeScale.map((row, i) =>
                                i === idx ? { ...row, minPct: Number(e.target.value) } : row
                              ),
                            },
                          }))
                        }
                        className="col-span-2 px-2 py-1 text-xs font-mono border border-slate-200 rounded-md bg-white"
                      />
                      <input
                        type="number"
                        value={g.maxPct}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            exams: {
                              ...p.exams,
                              gradeScale: p.exams.gradeScale.map((row, i) =>
                                i === idx ? { ...row, maxPct: Number(e.target.value) } : row
                              ),
                            },
                          }))
                        }
                        className="col-span-2 px-2 py-1 text-xs font-mono border border-slate-200 rounded-md bg-white"
                      />
                      <input
                        type="text"
                        value={g.remark}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            exams: {
                              ...p.exams,
                              gradeScale: p.exams.gradeScale.map((row, i) =>
                                i === idx ? { ...row, remark: e.target.value } : row
                              ),
                            },
                          }))
                        }
                        className="col-span-5 px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateMasterSettings((p) => ({
                            ...p,
                            exams: {
                              ...p.exams,
                              gradeScale: p.exams.gradeScale.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="col-span-1 p-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 flex justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateMasterSettings((p) => ({
                        ...p,
                        exams: {
                          ...p.exams,
                          gradeScale: [
                            ...p.exams.gradeScale,
                            { grade: 'NEW', minPct: 0, maxPct: 32, remark: 'Custom Remark' },
                          ],
                        },
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Grade Row
                  </button>
                </div>

                {/* Co-Scholastic Areas Quick List */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-extrabold text-slate-800">
                    {lang === 'hi' ? 'सह-शैक्षणिक क्षेत्र (Co-Scholastic Areas)' : 'Co-Scholastic Areas'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {masterSettings.exams.defaultCoScholasticAreas.map((area, i) => (
                      <span
                        key={`${area}_${i}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 text-xs font-semibold"
                      >
                        {area}
                        <button
                          type="button"
                          onClick={() =>
                            updateMasterSettings((p) => ({
                              ...p,
                              exams: {
                                ...p.exams,
                                defaultCoScholasticAreas: p.exams.defaultCoScholasticAreas.filter((_, idx) => idx !== i),
                              },
                            }))
                          }
                          className="text-purple-400 hover:text-rose-600 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCoScholastic}
                      onChange={(e) => setNewCoScholastic(e.target.value)}
                      placeholder="Add e.g. Computer Skills / Yoga"
                      className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCoScholastic.trim()) return;
                        updateMasterSettings((p) => ({
                          ...p,
                          exams: {
                            ...p.exams,
                            defaultCoScholasticAreas: [...p.exams.defaultCoScholasticAreas, newCoScholastic.trim()],
                          },
                        }));
                        setNewCoScholastic('');
                      }}
                      className="px-3 py-1 rounded-lg bg-purple-600 text-white text-xs font-bold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </SettingsSectionCard>

              {/* Online Result Portal Full Text & Lock Editor */}
              <SettingsSectionCard
                tone="indigo"
                icon={<Globe className="w-4 h-4" />}
                title={lang === 'hi' ? 'ऑनलाइन रिजल्ट पोर्टल हेडिंग, नोटिस व फीस-गेट नियंत्रण' : 'Online Result Portal Headings, Notice & Fee Gate'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">पोर्टल मुख्य हेडिंग (हिंदी)</label>
                    <input
                      type="text"
                      value={resultConfig.portalHeadingHi || ''}
                      onChange={(e) => updateResultConfig({ portalHeadingHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Portal Main Heading (English)</label>
                    <input
                      type="text"
                      value={resultConfig.portalHeadingEn || ''}
                      onChange={(e) => updateResultConfig({ portalHeadingEn: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">रिजल्ट पोर्टल कस्टम सूचना (Custom Notice)</label>
                    <input
                      type="text"
                      value={resultConfig.customNoticeHi || ''}
                      onChange={(e) => updateResultConfig({ customNoticeHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ColorToggleRow
                    tone="emerald"
                    toggleStyle={toggleStyle}
                    checked={resultConfig.isPortalEnabled}
                    onChange={(v) => updateResultConfig({ isPortalEnabled: v })}
                    label={lang === 'hi' ? 'ऑनलाइन रिजल्ट पोर्टल लाइव चालू रखें' : 'Enable Public Online Result Portal'}
                  />
                  <ColorToggleRow
                    tone="rose"
                    toggleStyle={toggleStyle}
                    checked={resultConfig.requireFeesClear}
                    onChange={(v) => updateResultConfig({ requireFeesClear: v })}
                    label={lang === 'hi' ? 'बकाया फीस पर रिजल्ट लॉक (Fee Gate)' : 'Require Fee Clearance to View Result'}
                  />
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 8: PORTALS, ROLES & SECURITY MATRIX                           */}
          {/* ================================================================= */}
          {activeTab === 'portals_security' && (
            <div className="space-y-3">
              <SettingsSectionCard
                tone="crimson"
                icon={<ShieldCheck className="w-4 h-4" />}
                title={lang === 'hi' ? 'पोर्टल पासवर्ड, स्वागत संदेश व सुरक्षा नियम' : 'Portal Password, Welcome Notice & Security Rules'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Default Portal Password</label>
                    <input
                      type="text"
                      value={masterSettings.security.defaultPortalPassword}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          security: { ...p.security, defaultPortalPassword: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">अभिभावक / छात्र पोर्टल स्वागत संदेश</label>
                    <input
                      type="text"
                      value={masterSettings.security.portalWelcomeNoteHi}
                      onChange={(e) =>
                        updateMasterSettings((p) => ({
                          ...p,
                          security: { ...p.security, portalWelcomeNoteHi: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ColorToggleRow
                    tone="indigo"
                    toggleStyle={toggleStyle}
                    checked={portalPerms.allowStudentPasswordChange}
                    onChange={(v) => updatePortalPerm({ allowStudentPasswordChange: v })}
                    label={lang === 'hi' ? 'छात्र खुद अपना पासवर्ड बदल सकें' : 'Students Can Change Password'}
                  />
                  <ColorToggleRow
                    tone="sky"
                    toggleStyle={toggleStyle}
                    checked={portalPerms.allowStudentProfileEdit}
                    onChange={(v) => updatePortalPerm({ allowStudentProfileEdit: v })}
                    label={lang === 'hi' ? 'छात्र अपनी प्रोफ़ाइल/मोबाइल एडिट कर सकें' : 'Students Can Edit Profile'}
                  />
                  <ColorToggleRow
                    tone="emerald"
                    toggleStyle={toggleStyle}
                    checked={portalPerms.allowTeacherPasswordChange}
                    onChange={(v) => updatePortalPerm({ allowTeacherPasswordChange: v })}
                    label={lang === 'hi' ? 'शिक्षक खुद अपना पासवर्ड बदल सकें' : 'Teachers Can Change Password'}
                  />
                  <ColorToggleRow
                    tone="amber"
                    toggleStyle={toggleStyle}
                    checked={portalPerms.allowTeacherProfileEdit}
                    onChange={(v) => updatePortalPerm({ allowTeacherProfileEdit: v })}
                    label={lang === 'hi' ? 'शिक्षक अपनी प्रोफ़ाइल एडिट कर सकें' : 'Teachers Can Edit Profile'}
                  />
                </div>
              </SettingsSectionCard>

              {/* Interactive Role × Module Permission Matrix */}
              <SettingsSectionCard
                tone="navy"
                icon={<Users className="w-4 h-4" />}
                title={lang === 'hi' ? 'रोल अनुसार मॉड्यूल एक्सेस मैट्रिक्स (Role × Module)' : 'Role-Wise Module Access Matrix'}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="text-left p-2 font-extrabold border border-slate-200">Module</th>
                        {(['ADMIN', 'TEACHER', 'ACCOUNTANT', 'CLERK'] as UserRole[]).map((role) => (
                          <th key={role} className="text-center p-2 font-extrabold border border-slate-200">
                            {role}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ERP_MODULES_FOR_SIDEBAR.slice(0, 12).map((mod) => (
                        <tr key={mod.id} className="hover:bg-slate-50">
                          <td className="p-2 font-bold text-slate-800 border border-slate-200">
                            {lang === 'hi' ? mod.defaultHi : mod.defaultEn}
                          </td>
                          {(['ADMIN', 'TEACHER', 'ACCOUNTANT', 'CLERK'] as UserRole[]).map((role) => {
                            const list = accessControl.permissions?.[role] || [];
                            const has = list.includes(mod.id);
                            return (
                              <td key={role} className="text-center p-1.5 border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateAccessControl((prev) => {
                                      const cur = prev.permissions?.[role] || [];
                                      const next = cur.includes(mod.id)
                                        ? cur.filter((x) => x !== mod.id)
                                        : [...cur, mod.id];
                                      return {
                                        ...prev,
                                        permissions: { ...prev.permissions, [role]: next },
                                      };
                                    })
                                  }
                                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-black cursor-pointer ${
                                    has ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                                  }`}
                                >
                                  {has ? 'ON' : 'OFF'}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SettingsSectionCard>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 9: WEBSITE CMS, WHATSAPP TEMPLATES & CLOUD BACKUP             */}
          {/* ================================================================= */}
          {activeTab === 'website_cloud' && (
            <div className="space-y-3">
              {/* Public Website Live Text & Theme Editor */}
              <SettingsSectionCard
                tone="navy"
                icon={<Globe className="w-4 h-4" />}
                title={lang === 'hi' ? 'पब्लिक वेबसाइट बैनर, हेडलाइन, नोटिस व थीम एडिटर' : 'Public Website Banner, Headlines, Notice & Theme Editor'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">वेबसाइट डिज़ाइन थीम</label>
                    <select
                      value={websiteCfg.websiteTheme || 'ROYAL_NAVY_CRIMSON'}
                      onChange={(e) => updateWebsiteField({ websiteTheme: e.target.value as WebsiteThemeId })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      {WEBSITE_THEME_OPTIONS.map((w) => (
                        <option key={w.id} value={w.id}>{w.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">WhatsApp Inquiry Number</label>
                    <input
                      type="text"
                      value={websiteCfg.whatsappInquiryPhone || ''}
                      onChange={(e) => updateWebsiteField({ whatsappInquiryPhone: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">हीरो मुख्य शीर्षक (हिंदी)</label>
                    <input
                      type="text"
                      value={websiteCfg.heroTitleHi || ''}
                      onChange={(e) => updateWebsiteField({ heroTitleHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">Top Marquee Ticker (हिंदी)</label>
                    <input
                      type="text"
                      value={websiteCfg.marqueeTickerHi || ''}
                      onChange={(e) => updateWebsiteField({ marqueeTickerHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">प्राचार्य संदेश (Principal Message)</label>
                    <textarea
                      rows={2}
                      value={websiteCfg.principalMessageHi || ''}
                      onChange={(e) => updateWebsiteField({ principalMessageHi: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <ColorToggleRow
                  tone="emerald"
                  toggleStyle={toggleStyle}
                  checked={websiteCfg.admissionOpenEnabled}
                  onChange={(v) => updateWebsiteField({ admissionOpenEnabled: v })}
                  label={lang === 'hi' ? 'वेबसाइट पर "ADMISSION OPEN" बैनर चालू रखें' : 'Show "ADMISSION OPEN" Banner on Website'}
                />
              </SettingsSectionCard>

              {/* 4 Editable WhatsApp Message Templates */}
              <SettingsSectionCard
                tone="emerald"
                icon={<MessageCircle className="w-4 h-4" />}
                title={lang === 'hi' ? 'WhatsApp संदेश टेम्पलेट एडिटर (फीस, रिजल्ट, प्रवेश, अवकाश)' : 'Editable WhatsApp Message Templates'}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { k: 'feeReminderHi' as const, label: '1. फीस बकाया रिमाइंडर ({student}, {class}, {amount})' },
                    { k: 'resultAlertHi' as const, label: '2. परीक्षा परिणाम सूचना ({student}, {percent}, {grade})' },
                    { k: 'admissionWelcomeHi' as const, label: '3. नया प्रवेश स्वागत ({student}, {class}, {admNo})' },
                    { k: 'holidayNoticeHi' as const, label: '4. विद्यालय अवकाश सूचना ({date}, {reason})' },
                  ].map((tpl) => (
                    <div key={tpl.k}>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">{tpl.label}</label>
                      <textarea
                        rows={2}
                        value={masterSettings.whatsappTemplates[tpl.k]}
                        onChange={(e) =>
                          updateMasterSettings((p) => ({
                            ...p,
                            whatsappTemplates: { ...p.whatsappTemplates, [tpl.k]: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  ))}
                </div>
              </SettingsSectionCard>

              {/* Cloud Sync + Export / Import Settings JSON */}
              <SettingsSectionCard
                tone="indigo"
                icon={<Cloud className="w-4 h-4" />}
                title={lang === 'hi' ? 'क्लाउड सिंक व संपूर्ण सेटिंग्स बैकअप / रीस्टोर' : 'Cloud Sync & Full Settings Backup / Restore'}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="font-extrabold text-slate-800">
                      Status: {syncStatus === 'syncing' ? '🟡 Syncing...' : pendingSyncCount > 0 ? `🟠 Pending (${pendingSyncCount})` : '🟢 Cloud Synced'}
                    </span>
                    {lastSyncedAt && (
                      <span className="ml-2 text-[11px] text-slate-500">({lastSyncedAt})</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void forceFullSync()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Force Cloud Sync
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSettingsJson}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import JSON
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => void handleImportSettingsJson(e)}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateMasterSettings(() => DEFAULT_ERP_MASTER_SETTINGS);
                        updatePrintConfig(DEFAULT_PRINT_STUDIO_CONFIG);
                        notify(lang === 'hi' ? 'डिफ़ॉल्ट सेटिंग्स रीस्टोर हो गईं!' : 'Defaults restored!');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
                    </button>
                  </div>
                </div>
              </SettingsSectionCard>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
