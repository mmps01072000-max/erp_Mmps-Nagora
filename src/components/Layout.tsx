import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  IndianRupee,
  Award,
  Briefcase,
  BookOpen,
  Megaphone,
  Printer,
  ShieldCheck,
  LogOut,
  AlertTriangle,
  RefreshCw,
  Palette,
  Menu,
  X,
  FileSpreadsheet,
  ChevronDown,
  ChevronRight,
  Download,
  Upload,
  HardDrive,
} from 'lucide-react';
import { StorageQuotaMode, useErp } from '../context/ErpContext';
import { ActiveTab } from '../types/erp';
import { DEFAULT_SCHOOL_CREST, resolveMediaUri } from '../lib/mediaUtils';
import { t } from '../lib/i18n';
import { PWAInstallButton } from './PWAControls';

export interface SubTabSelectEventDetail {
  tab: ActiveTab;
  subTab: string;
}

export function dispatchModuleSubTab(tab: ActiveTab, subTab: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<SubTabSelectEventDetail>('erp:select-subtab', {
        detail: { tab, subTab },
      })
    );
  }
}

interface LayoutProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  children: React.ReactNode;
}

type CanvasTintMode = 'AUTO_MODULE' | 'ROYAL_SKY' | 'WARM_GOLD' | 'EMERALD_MINT' | 'ROSE_LAVENDER';

interface SubMenuItem {
  id: string;
  labelHi: string;
  labelEn: string;
}

const MODULE_SUB_MENUS: Partial<Record<ActiveTab, SubMenuItem[]>> = {
  students: [
    { id: 'directory', labelHi: '1. छात्र सूची (Student Directory)', labelEn: '1. Student Directory' },
    { id: 'bulk_edit', labelHi: '2. बल्क एडिट टेबल (Bulk Edit All)', labelEn: '2. Bulk Edit All Details' },
    { id: 'siblings_linker', labelHi: '3. भाई-बहन जोड़ें (Siblings Linker)', labelEn: '3. Manual & Mobile Sibling Linker' },
    { id: 'requests', labelHi: '4. ऑनलाइन प्रवेश (Online Admissions)', labelEn: '4. Online Admissions' },
    { id: 'whatsapp', labelHi: '5. WhatsApp संदेश केंद्र', labelEn: '5. WhatsApp Msg Hub' },
    { id: 'certificates', labelHi: '6. TC एवं प्रमाणपत्र', labelEn: '6. TC & Certificates' },
    { id: 'promotion', labelHi: '7. कक्षोन्नति व रोल नं. (Promotion)', labelEn: '7. Promotion & Roll No' },
    { id: 'documents', labelHi: '8. दस्तावेज़ चेकलिस्ट', labelEn: '8. Document Checklist' },
  ],
  attendance: [
    { id: 'register', labelHi: '1. दैनिक उपस्थिति रजिस्टर', labelEn: '1. Class Attendance Register' },
    { id: 'qr', labelHi: '2. QR कार्ड स्कैनर', labelEn: '2. QR Card Scanner' },
    { id: 'teachers', labelHi: '3. शिक्षक / स्टाफ उपस्थिति', labelEn: '3. Staff Attendance' },
    { id: 'monthly', labelHi: '4. मासिक उपस्थिति शीट', labelEn: '4. Monthly Attendance Sheet' },
  ],
  finance: [
    { id: 'collect', labelHi: '1. स्मार्ट फीस काउंटर', labelEn: '1. Smart Fee Counter' },
    { id: 'siblings', labelHi: '2. भाई-बहन संयुक्त रसीद (Siblings)', labelEn: '2. Siblings Combined Receipt' },
    { id: 'dues', labelHi: '3. गाँव कैटेगरी, बकाया एवं ड्यूज', labelEn: '3. Village Category & Dues' },
    { id: 'structures', labelHi: '4. गाँव × कक्षा फीस मास्टर', labelEn: '4. Village × Class Fee Matrix' },
    { id: 'expenses', labelHi: '5. विद्यालय खर्च (Expenses)', labelEn: '5. School Expenses' },
    { id: 'salaries', labelHi: '6. स्टाफ वेतन (Payroll)', labelEn: '6. Staff Payroll' },
  ],
  exams: [
    { id: 'exams', labelHi: '1. परीक्षा मास्टर (Exam Master)', labelEn: '1. Exam Master' },
    { id: 'datesheet', labelHi: '2. टाइम टेबल व प्रवेश पत्र (Admit Cards)', labelEn: '2. Date Sheet & Admit Cards' },
    { id: 'attendance', labelHi: '3. परीक्षा कक्ष उपस्थिति', labelEn: '3. Exam Room Attendance' },
    { id: 'seating', labelHi: '4. सीटिंग प्लान व डेस्क स्लिप', labelEn: '4. Seating Plan & Desk Slips' },
    { id: 'marks', labelHi: '5. अंक प्रविष्टि (Marks Entry)', labelEn: '5. Marks Entry Sheet' },
    { id: 'results', labelHi: '6. प्रगति पत्रक (Report Cards & Merit)', labelEn: '6. Report Cards & Merit' },
    { id: 'tc', labelHi: '7. TC एवं चरित्र प्रमाणपत्र', labelEn: '7. TC & Certificates' },
  ],
  academics: [
    { id: 'classes', labelHi: '1. कक्षाएं, वर्ग एवं विषय', labelEn: '1. Classes, Sections & Subjects' },
    { id: 'timetable', labelHi: '2. साप्ताहिक समय-सारणी (Timetable)', labelEn: '2. Weekly Class Timetable' },
    { id: 'homework', labelHi: '3. दैनिक गृहकार्य (Homework)', labelEn: '3. Daily Homework Diary' },
  ],
  operations: [
    { id: 'notices', labelHi: '1. द्विभाषी सूचना पटल (Notices)', labelEn: '1. Bilingual Notice Board' },
    { id: 'transport', labelHi: '2. बस रूट एवं वाहन (Transport)', labelEn: '2. Bus Routes & Vehicles' },
    { id: 'library', labelHi: '3. पुस्तकालय प्रबंधन (Library)', labelEn: '3. Library Books & Issue' },
    { id: 'leaves', labelHi: '4. अवकाश आवेदन (Leave Requests)', labelEn: '4. Leave Applications' },
  ],
  documents: [
    { id: 'studio', labelHi: '1. रॉयल डॉक्यूमेंट स्टूडियो', labelEn: '1. Royal Document Studio' },
    { id: 'bulk', labelHi: '2. कक्षावार बल्क जनरेटर', labelEn: '2. Bulk Class Generator' },
    { id: 'templates', labelHi: '3. कस्टम टेम्पलेट बिल्डर', labelEn: '3. Custom Template Builder' },
    { id: 'register', labelHi: '4. जारी प्रमाणपत्र रजिस्टर', labelEn: '4. Issued Document Register' },
  ],
  reports: [
    { id: 'ENROLLMENT_CATEGORY', labelHi: '1. नामांकन व जाति वर्ग (SC/ST/OBC/Gen)', labelEn: '1. Class & Category Matrix' },
    { id: 'FEE_DUES_COLLECTION', labelHi: '2. बकाया शुल्क (Fee Dues) सूची', labelEn: '2. Fee Dues & Defaulters' },
    { id: 'VILLAGE_TRANSPORT', labelHi: '3. गाँव-वार छात्र व शुल्क रिपोर्ट', labelEn: '3. Village-wise Report' },
    { id: 'SIBLING_FAMILY', labelHi: '4. भाई-बहन (Siblings) रिपोर्ट', labelEn: '4. Sibling & Family Report' },
    { id: 'ATTENDANCE_REGISTER', labelHi: '5. उपस्थिति (Attendance) रिपोर्ट', labelEn: '5. Attendance Analysis' },
    { id: 'SCHOLARSHIP_GOVT_AUDIT', labelHi: '6. समग्र / आधार / छात्रवृत्ति ऑडिट', labelEn: '6. Samagra & Aadhar Audit' },
    { id: 'EXAM_MERIT_SUMMARY', labelHi: '7. परीक्षा परिणाम व टॉपर्स मेरिट', labelEn: '7. Exam Result & Merit' },
    { id: 'CUSTOM_MASTER_SHEET', labelHi: '8. कस्टम मास्टर रजिस्टर (Custom Columns)', labelEn: '8. Custom Master Sheet' },
  ],
};

const MODULE_VISUAL_THEMES: Record<
  ActiveTab,
  {
    bgCanvas: string;
    activeNavGradient: string;
    iconBadgeBg: string;
    topBannerGradient: string;
    accentBorder: string;
    badgeLabelEn: string;
    badgeLabelHi: string;
  }
> = {
  dashboard: {
    bgCanvas: 'bg-gradient-to-br from-blue-100/75 via-indigo-50/70 to-rose-100/65',
    activeNavGradient: 'bg-gradient-to-r from-[#D90429] via-[#E11D48] to-[#1D4ED8]',
    iconBadgeBg: 'bg-rose-500/20 text-rose-200',
    topBannerGradient: 'from-[#0B1D51] via-[#0018A8] to-[#D90429]',
    accentBorder: 'border-blue-200/90',
    badgeLabelEn: 'Executive Command Center',
    badgeLabelHi: 'मुख्य कमांड डैशबोर्ड',
  },
  students: {
    bgCanvas: 'bg-gradient-to-br from-sky-100/80 via-blue-50/75 to-indigo-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#0284C7] via-[#0018A8] to-[#4F46E5]',
    iconBadgeBg: 'bg-sky-500/20 text-sky-200',
    topBannerGradient: 'from-[#0018A8] via-[#0284C7] to-[#0B1D51]',
    accentBorder: 'border-sky-200/90',
    badgeLabelEn: 'Student Directory & Bulk Suite',
    badgeLabelHi: 'छात्र प्रवेश एवं बल्क अपडेट कक्ष',
  },
  attendance: {
    bgCanvas: 'bg-gradient-to-br from-emerald-100/75 via-teal-50/75 to-cyan-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#0284C7]',
    iconBadgeBg: 'bg-emerald-500/20 text-emerald-200',
    topBannerGradient: 'from-[#065F46] via-[#059669] to-[#0284C7]',
    accentBorder: 'border-emerald-200/90',
    badgeLabelEn: 'Smart Attendance & QR Hub',
    badgeLabelHi: 'दैनिक उपस्थिति एवं QR स्कैनर',
  },
  finance: {
    bgCanvas: 'bg-gradient-to-br from-amber-100/75 via-orange-50/65 to-emerald-100/65',
    activeNavGradient: 'bg-gradient-to-r from-[#D97706] via-[#EA580C] to-[#059669]',
    iconBadgeBg: 'bg-amber-500/20 text-amber-200',
    topBannerGradient: 'from-[#0B1D51] via-[#B45309] to-[#065F46]',
    accentBorder: 'border-amber-200/90',
    badgeLabelEn: 'Fees, Sibling Counter & Accounts',
    badgeLabelHi: 'शुल्क काउंटर, बकाया एवं खाता बही',
  },
  exams: {
    bgCanvas: 'bg-gradient-to-br from-rose-100/75 via-amber-50/65 to-indigo-100/75',
    activeNavGradient: 'bg-gradient-to-r from-[#D90429] via-[#9333EA] to-[#0018A8]',
    iconBadgeBg: 'bg-purple-500/20 text-purple-200',
    topBannerGradient: 'from-[#881337] via-[#D90429] to-[#0B1D51]',
    accentBorder: 'border-rose-200/90',
    badgeLabelEn: 'Examination, Admit & Report Cards',
    badgeLabelHi: 'परीक्षा नियंत्रण, प्रवेश पत्र एवं प्रगति पत्रक',
  },
  faculty: {
    bgCanvas: 'bg-gradient-to-br from-violet-100/80 via-purple-50/70 to-fuchsia-100/65',
    activeNavGradient: 'bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-[#0018A8]',
    iconBadgeBg: 'bg-violet-500/20 text-violet-200',
    topBannerGradient: 'from-[#4C1D95] via-[#6D28D9] to-[#0B1D51]',
    accentBorder: 'border-violet-200/90',
    badgeLabelEn: 'Faculty & Staff HR Directory',
    badgeLabelHi: 'शिक्षक एवं स्टाफ प्रबंधन',
  },
  academics: {
    bgCanvas: 'bg-gradient-to-br from-cyan-100/80 via-sky-50/70 to-blue-100/75',
    activeNavGradient: 'bg-gradient-to-r from-[#0891B2] via-[#0284C7] to-[#1D4ED8]',
    iconBadgeBg: 'bg-cyan-500/20 text-cyan-200',
    topBannerGradient: 'from-[#164E63] via-[#0284C7] to-[#0B1D51]',
    accentBorder: 'border-cyan-200/90',
    badgeLabelEn: 'Classes, Subjects & Timetable',
    badgeLabelHi: 'कक्षाएं, विषय, समय-सारणी एवं गृहकार्य',
  },
  operations: {
    bgCanvas: 'bg-gradient-to-br from-orange-100/75 via-amber-50/70 to-rose-100/65',
    activeNavGradient: 'bg-gradient-to-r from-[#EA580C] via-[#D97706] to-[#D90429]',
    iconBadgeBg: 'bg-orange-500/20 text-orange-200',
    topBannerGradient: 'from-[#7C2D12] via-[#EA580C] to-[#0B1D51]',
    accentBorder: 'border-orange-200/90',
    badgeLabelEn: 'Notices, Transport & Library',
    badgeLabelHi: 'सूचना पटल, बस रूट एवं पुस्तकालय',
  },
  documents: {
    bgCanvas: 'bg-gradient-to-br from-amber-100/80 via-rose-50/65 to-blue-100/75',
    activeNavGradient: 'bg-gradient-to-r from-[#B45309] via-[#D90429] to-[#0018A8]',
    iconBadgeBg: 'bg-amber-400/25 text-amber-200',
    topBannerGradient: 'from-[#0B1D51] via-[#B45309] to-[#D90429]',
    accentBorder: 'border-amber-200/90',
    badgeLabelEn: 'Royal Print & Certificate Studio',
    badgeLabelHi: 'आधिकारिक प्रमाणपत्र एवं प्रिंट स्टूडियो',
  },
  reports: {
    bgCanvas: 'bg-gradient-to-br from-teal-100/80 via-blue-50/75 to-amber-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#0F766E] via-[#0018A8] to-[#D90429]',
    iconBadgeBg: 'bg-teal-400/25 text-teal-200',
    topBannerGradient: 'from-[#0B1D51] via-[#0F766E] to-[#D90429]',
    accentBorder: 'border-teal-200/90',
    badgeLabelEn: 'Reports, Category Matrix & UDISE MIS Hub',
    badgeLabelHi: 'समग्र रिपोर्ट्स, जाति वर्ग (SC/ST/OBC/Gen) एवं MIS केंद्र',
  },
  admin: {
    bgCanvas: 'bg-gradient-to-br from-indigo-100/80 via-slate-100/75 to-rose-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#0B1D51] via-[#1D4ED8] to-[#D90429]',
    iconBadgeBg: 'bg-indigo-500/20 text-indigo-200',
    topBannerGradient: 'from-[#081742] via-[#0018A8] to-[#D90429]',
    accentBorder: 'border-indigo-200/90',
    badgeLabelEn: 'Super Admin Security & Cloud Sync',
    badgeLabelHi: 'सुपर एडमिन सुरक्षा एवं क्लाउड नियंत्रण',
  },
};

export const Layout: React.FC<LayoutProps> = ({ activeTab, setActiveTab, children }) => {
  const {
    user,
    userRole,
    lang,
    setLang,
    activeSession,
    setActiveSession,
    syncStatus,
    lastSyncedAt,
    syncError,
    storageMode,
    setStorageMode,
    downloadFullPcBackup,
    restoreFullPcBackup,
    coreDirectory,
    mediaCache,
    accessControl,
    reconnectAndPullSync,
    forceFullSync,
    signOut,
  } = useErp();

  const [canvasTint, setCanvasTint] = useState<CanvasTintMode>('AUTO_MODULE');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    [activeTab]: true,
  });
  const [activeSubTabs, setActiveSubTabs] = useState<Record<string, string>>({
    students: 'directory',
    attendance: 'register',
    finance: 'collect',
    exams: 'exams',
    academics: 'classes',
    operations: 'notices',
    documents: 'studio',
    reports: 'ENROLLMENT_CATEGORY',
  });

  useEffect(() => {
    setExpandedModules((prev) => ({ ...prev, [activeTab]: true }));
  }, [activeTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (custom.detail?.tab && custom.detail?.subTab) {
        setActiveSubTabs((prev) => ({
          ...prev,
          [custom.detail.tab]: custom.detail.subTab,
        }));
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);

  const logoSrc = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  const allowedTabs =
    userRole === 'SUPER_ADMIN'
      ? ['dashboard', 'students', 'attendance', 'finance', 'exams', 'faculty', 'academics', 'operations', 'documents', 'reports', 'admin']
      : Array.from(
          new Set([
            ...(accessControl.permissions[userRole] || [
              'dashboard',
              'students',
              'attendance',
              'finance',
              'exams',
              'faculty',
              'academics',
              'operations',
            ]),
            'documents',
            'reports',
          ])
        );

  const navItems: Array<{ id: ActiveTab; labelKey: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
    { id: 'students', labelKey: 'navStudents', icon: Users },
    { id: 'attendance', labelKey: 'navAttendance', icon: CalendarCheck },
    { id: 'finance', labelKey: 'navFinance', icon: IndianRupee },
    { id: 'exams', labelKey: 'navExams', icon: Award },
    { id: 'faculty', labelKey: 'navFaculty', icon: Briefcase },
    { id: 'academics', labelKey: 'navAcademics', icon: BookOpen },
    { id: 'operations', labelKey: 'navOperations', icon: Megaphone },
    { id: 'documents', labelKey: 'navDocuments', icon: Printer },
    { id: 'reports', labelKey: 'navReports', icon: FileSpreadsheet },
    ...(userRole === 'SUPER_ADMIN'
      ? [{ id: 'admin' as ActiveTab, labelKey: 'navAdmin', icon: ShieldCheck }]
      : []),
  ];

  const visibleNav = navItems.filter((item) => allowedTabs.includes(item.id));
  const sessions = coreDirectory.sessions?.length
    ? coreDirectory.sessions
    : [
        { id: 's1', name: '2025-26', isActive: false },
        { id: 's2', name: '2026-27', isActive: true },
      ];

  const currentModuleTheme = MODULE_VISUAL_THEMES[activeTab] || MODULE_VISUAL_THEMES.dashboard;

  const resolvedCanvasBg =
    canvasTint === 'ROYAL_SKY'
      ? 'bg-gradient-to-br from-sky-100/85 via-blue-50/80 to-indigo-100/80'
      : canvasTint === 'WARM_GOLD'
      ? 'bg-gradient-to-br from-amber-100/80 via-yellow-50/75 to-orange-100/75'
      : canvasTint === 'EMERALD_MINT'
      ? 'bg-gradient-to-br from-emerald-100/80 via-teal-50/75 to-cyan-100/75'
      : canvasTint === 'ROSE_LAVENDER'
      ? 'bg-gradient-to-br from-rose-100/80 via-fuchsia-50/70 to-violet-100/80'
      : currentModuleTheme.bgCanvas;

  return (
    <div
      className={`h-screen overflow-hidden flex ${resolvedCanvasBg} text-slate-900 transition-colors duration-300`}
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Desktop Independent Scroll Sidebar & Mobile Slide-Over Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 lg:static lg:z-auto w-72 h-screen shrink-0 bg-gradient-to-b from-[#061236] via-[#0B1D51] to-[#132C7A] text-white flex flex-col border-r border-blue-950 shadow-xl transition-transform duration-200 overflow-hidden no-print ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Rainbow / Royal Accent Strip */}
        <div className="h-2 shrink-0 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />

        {/* Official Uploaded School Logo & Name Banner inside Crisp White Header Card */}
        <div className="p-3 border-b border-white/15 bg-white/5 flex items-center gap-2 shrink-0">
          <div className="flex-1 bg-gradient-to-r from-white via-blue-50/40 to-white rounded-xl p-1.5 shadow-md border-2 border-amber-400/70">
            <img
              src={logoSrc}
              alt="Madani Memorial Public School — Nagora, Badnawar, Dhar (MP)"
              className="w-full h-12 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Independent Sidebar Scroll Area with Sub-Menus */}
        <nav className="flex-1 min-h-0 px-2.5 py-3 space-y-1.5 overflow-y-auto overscroll-contain">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const itemTheme = MODULE_VISUAL_THEMES[item.id];
            const subItems = MODULE_SUB_MENUS[item.id];
            const isExpanded = Boolean(expandedModules[item.id]);
            const currentSub = activeSubTabs[item.id];

            return (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (subItems && subItems.length > 0) {
                        setExpandedModules((prev) => ({
                          ...prev,
                          [item.id]: isActive ? !prev[item.id] : true,
                        }));
                      } else {
                        setMobileNavOpen(false);
                      }
                    }}
                    className={`flex-1 flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                      isActive
                        ? `${itemTheme.activeNavGradient} text-white font-extrabold shadow-md ring-1 ring-white/30`
                        : 'text-blue-100 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : itemTheme.iconBadgeBg
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                      </span>
                      <span className="truncate">{t(lang, item.labelKey)}</span>
                    </span>

                    {subItems && subItems.length > 0 && (
                      <span className="shrink-0 text-white/80">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </span>
                    )}
                  </button>
                </div>

                {/* Collapsible Sub-Menu Items for Each Module */}
                {subItems && subItems.length > 0 && isExpanded && (
                  <div className="ml-4 pl-2.5 border-l-2 border-amber-400/50 space-y-1 py-1">
                    {subItems.map((sub) => {
                      const isSubActive = isActive && currentSub === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setActiveSubTabs((prev) => ({ ...prev, [item.id]: sub.id }));
                            // Dispatch right away and also on next tick in case module is mounting for the first time
                            dispatchModuleSubTab(item.id, sub.id);
                            setTimeout(() => dispatchModuleSubTab(item.id, sub.id), 35);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                            isSubActive
                              ? 'bg-amber-400 text-slate-950 font-extrabold shadow-xs'
                              : 'text-blue-100/90 hover:bg-white/12 hover:text-white font-medium'
                          }`}
                        >
                          <span className="truncate">
                            {lang === 'hi' ? sub.labelHi : sub.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 text-xs text-blue-200 space-y-2 bg-black/25 shrink-0">
          <PWAInstallButton lang={lang} variant="sidebar" />
          <div className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/10 flex items-center justify-between gap-2">
            <span className="truncate font-semibold text-amber-300">
              {userRole.replace('_', ' ')}
            </span>
            <span className="font-mono text-[11px] text-rose-200 shrink-0">mmps_nagora</span>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-rose-700 hover:from-red-700 hover:to-rose-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(lang, 'signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell with Separate Independent Scroll Bar */}
      <div className="flex-1 min-w-0 h-screen flex flex-col overflow-hidden">
        {/* Top Colorful Accent Ribbon */}
        <div
          className={`h-1.5 shrink-0 bg-gradient-to-r ${currentModuleTheme.topBannerGradient} no-print`}
        />

        {/* Top Status & Theme Bar */}
        <header className="min-h-14 bg-white/90 backdrop-blur-md border-b border-blue-200/80 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0 shadow-2xs no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#0B1D51] text-white hover:bg-[#0018A8] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden md:flex items-center gap-1.5 text-sm font-extrabold tracking-tight whitespace-nowrap">
              <span className="text-[#D90429]">MADANI MEMORIAL</span>
              <span className="text-[#0018A8]">PUBLIC SCHOOL</span>
            </div>
            <span className="hidden md:inline text-slate-300">|</span>
            <span
              className={`hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-extrabold text-white bg-gradient-to-r ${currentModuleTheme.topBannerGradient} whitespace-nowrap`}
            >
              {lang === 'hi' ? currentModuleTheme.badgeLabelHi : currentModuleTheme.badgeLabelEn}
            </span>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
              {storageMode === 'LOCAL_UNLIMITED' ? (
                <span className="text-emerald-700 font-bold">
                  💻 {lang === 'hi' ? 'लोकल अनलिमिटेड DB (0 कोटा)' : 'Local Unlimited DB (0 Quota)'}
                </span>
              ) : syncStatus === 'error' ? (
                <span className="text-red-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t(lang, 'offlineLabel')}
                </span>
              ) : syncStatus === 'syncing' ? (
                <span className="text-amber-700">🟡 {t(lang, 'syncingLabel')}</span>
              ) : (
                <span className="text-emerald-700">🟢 {t(lang, 'liveSyncLabel')}</span>
              )}
              <button
                type="button"
                onClick={() => {
                  if (storageMode === 'LOCAL_UNLIMITED') {
                    void forceFullSync();
                  } else {
                    void reconnectAndPullSync();
                  }
                }}
                title={
                  lang === 'hi'
                    ? 'क्लाउड से ताज़ा डेटा सिंक या अपलोड करें'
                    : 'Pull or push latest data with Cloud'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#0018A8] text-[11px] font-bold cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>{lang === 'hi' ? 'सिंक करें' : 'Sync'}</span>
              </button>
            </div>
            {lastSyncedAt && (
              <span className="hidden 2xl:inline text-xs text-slate-500 font-mono whitespace-nowrap">
                · {lastSyncedAt}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Permanent Zero-Quota Storage Mode Selector + 1-Click PC Backup / Restore */}
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-300 px-2 py-1 rounded-lg">
              <HardDrive className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <select
                value={storageMode}
                onChange={(e) => setStorageMode(e.target.value as StorageQuotaMode)}
                aria-label="Storage Quota Mode"
                className="text-[11px] font-extrabold text-emerald-950 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="HYBRID_SAVER">
                  ⚡ Smart Quota-Saver (लोकल अनलिमिटेड + बैच क्लाउड)
                </option>
                <option value="LOCAL_UNLIMITED">
                  💻 100% Local Unlimited DB (बिना किसी क्लाउड कोटा के चलाएँ)
                </option>
              </select>
              <button
                type="button"
                onClick={() => {
                  downloadFullPcBackup();
                  setBackupNotice(
                    lang === 'hi'
                      ? '✅ पूरे स्कूल का डेटा आपके कंप्यूटर में डाउनलोड हो गया है!'
                      : '✅ Full School ERP Backup downloaded to your computer!'
                  );
                  setTimeout(() => setBackupNotice(null), 5000);
                }}
                title={
                  lang === 'hi'
                    ? 'पूरे स्कूल का डेटा कंप्यूटर हार्ड-ड्राइव में सेव करें (.json)'
                    : 'Download full school database backup to PC (.json)'
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>{lang === 'hi' ? 'PC बैकअप' : 'PC Backup'}</span>
              </button>
              <label
                title={
                  lang === 'hi'
                    ? 'कंप्यूटर में सेव की गई बैकअप फ़ाइल रीस्टोर करें'
                    : 'Restore school database backup from PC (.json)'
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>{lang === 'hi' ? 'रीस्टोर' : 'Restore'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const ok = await restoreFullPcBackup(file);
                    setBackupNotice(
                      ok
                        ? lang === 'hi'
                          ? '✅ कंप्यूटर बैकअप सफलतापूर्वक रीस्टोर हो गया!'
                          : '✅ PC Backup restored successfully!'
                        : lang === 'hi'
                        ? '⚠️ बैकअप फ़ाइल मान्य नहीं है।'
                        : '⚠️ Invalid backup file.'
                    );
                    setTimeout(() => setBackupNotice(null), 5000);
                  }}
                />
              </label>
            </div>

            {/* PWA Install App Button */}
            <PWAInstallButton lang={lang} compact />

            {/* Page Light Background Color Theme Switcher */}
            <div className="hidden sm:flex items-center gap-1.5 bg-gradient-to-r from-blue-50 via-rose-50 to-amber-50 border border-blue-200 px-2.5 py-1 rounded-lg">
              <Palette className="w-3.5 h-3.5 text-[#D90429] shrink-0" />
              <select
                value={canvasTint}
                onChange={(e) => setCanvasTint(e.target.value as CanvasTintMode)}
                aria-label="Page Background Color Theme"
                className="text-[11px] font-bold text-[#0B1D51] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="AUTO_MODULE">🎨 Auto Page Color (हर पेज अलग रंग)</option>
                <option value="ROYAL_SKY">💎 Sky Blue Tint (हल्का नीला)</option>
                <option value="WARM_GOLD">✨ Golden Cream Tint (सुनहरा क्रीम)</option>
                <option value="EMERALD_MINT">🌿 Mint Emerald Tint (हल्का हरा)</option>
                <option value="ROSE_LAVENDER">🌸 Rose Lavender Tint (गुलाबी-लैवेंडर)</option>
              </select>
            </div>

            {/* Academic Session Switcher */}
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="session-select"
                className="hidden xl:inline text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                {t(lang, 'academicSession')}:
              </label>
              <select
                id="session-select"
                value={activeSession}
                onChange={(e) => setActiveSession(e.target.value)}
                className="h-8 px-2.5 text-xs font-mono font-bold bg-blue-50/70 border border-blue-200 rounded-lg text-[#0018A8] focus:outline-none focus:border-[#0018A8]"
              >
                {sessions.map((s, idx) => (
                  <option key={s.id || `sess_${idx}`} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Bilingual Language Toggle */}
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-[#0018A8] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lang === 'hi'
                    ? 'bg-[#D90429] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* User Badge */}
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-slate-200">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="w-8 h-8 rounded-full object-cover border-2 border-[#0018A8]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#D90429] to-[#0018A8] text-white text-xs font-bold flex items-center justify-center shadow-2xs">
                  {(user?.displayName || user?.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="hidden lg:block text-left leading-tight">
                <p className="text-xs font-bold text-slate-900 max-w-[140px] truncate">
                  {user?.displayName || user?.email}
                </p>
                <p className="text-[11px] text-[#D90429] font-mono font-semibold truncate max-w-[140px]">
                  {userRole}
                </p>
              </div>
            </div>
          </div>
        </header>

        {backupNotice && (
          <div className="mx-6 mt-3 p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 flex items-center justify-between gap-3 shrink-0 no-print">
            <span>{backupNotice}</span>
            <button
              type="button"
              onClick={() => setBackupNotice(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {syncError && (
          <div className="mx-6 mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
            <span>Firestore Sync Notice: {syncError}</span>
            <button
              type="button"
              onClick={() => reconnectAndPullSync()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {lang === 'hi'
                  ? 'अभी दोबारा सिंक करें (Reconnect Sync)'
                  : 'Reconnect & Pull Data'}
              </span>
            </button>
          </div>
        )}

        {/* Dedicated Independent Main Content Scroll Container */}
        <main className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto overscroll-contain">
          {children}
        </main>
      </div>
    </div>
  );
};
