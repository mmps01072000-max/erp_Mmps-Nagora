import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BellRing,
  BookOpen,
  Bus,
  Calendar,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  GraduationCap,
  IdCard,
  Image as ImageIcon,
  IndianRupee,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  Video,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import { useErpColorMode } from '../../lib/themeModeUtils';
import { DEFAULT_PORTAL_PASSWORD, DEFAULT_PORTAL_PERMISSIONS } from '../../types/erp';
import { StudentOnlineFeePayCard } from './StudentOnlineFeePayCard';
import {
  isValidAadhaar12,
  isValidSssm9,
  sanitizeAadhaar12,
  sanitizeMobile10,
  sanitizeSssm9,
} from '../../lib/validationUtils';
import {
  extractValid10DigitMobile,
  getLinkedSiblingsForStudent,
} from '../../lib/siblingUtils';
import { CombinedSiblingsDashboard } from './CombinedSiblingsDashboard';
import { HomeworkAttachmentList, HomeworkTextDisplay } from '../HomeworkAttachmentList';
import { StudentQuestionBankHomeworkCard } from '../StudentQuestionBankHomeworkCard';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  printElementWithStyles,
  printHtmlDocument,
  saveElementToJpeg,
  saveElementToPdf,
} from '../../lib/printUtils';
import {
  DEFAULT_MP_SCHOOL_HOLIDAYS,
  isSundayOrHoliday,
} from '../../lib/academicAutoGenerators';
import {
  getBrowserRouteSegments,
  setBrowserRoute,
} from '../../lib/routeUtils';
import {
  DEFAULT_ONLINE_RESULT_CONFIG,
  evaluateStudentPortalResultAccess,
  getGradeFromPercent,
  getLiveOnlineResultUrl,
  normalizeOnlineResultConfig,
} from '../../lib/onlineResultUtils';
import {
  MARKSHEET_DESIGN_OPTIONS,
  MarksheetDesignId,
  MarksheetRenderRow,
  MarksheetTemplateRenderer,
} from '../MarksheetTemplateRenderer';
import { FeeRecord, OnlineFeePaymentRequest } from '../../types/erp';
import { PortalNoticeBoardList } from '../PortalNoticeBoardList';
import { UserManualPdfModal } from '../manual/UserManualPdfModal';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { getTodayWeekdayName } from '../../lib/teacherAssignmentUtils';
import { StudentBusTrackingTab } from '../transport/StudentBusTrackingTab';
import { websiteSoundEngine } from '../../lib/websiteSoundEngine';
import { getHeaderBarBannerStyle, resolveBrandSizing } from '../../lib/brandSizingUtils';

const STUDENT_GLOSSY_MIX_PALETTES = [
  'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/85',
  'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#bae6fd]/85',
  'from-[#fde047] via-[#f59e0b] to-[#b45309] text-[#3b1506] border-[#fef08a]',
  'from-[#fb7185] via-[#e11d48] to-[#9f1239] text-white border-[#fecdd3]/85',
  'from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border-[#e9d5ff]/85',
  'from-[#2dd4bf] via-[#0d9488] to-[#115e59] text-white border-[#99f6e4]/85',
  'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fed7aa]/85',
  'from-[#818cf8] via-[#4f46e5] to-[#312e81] text-white border-[#c7d2fe]/85',
  'from-[#f472b6] via-[#db2777] to-[#831843] text-white border-[#fbcfe8]/85',
  'from-[#ef4444] via-[#991b1b] to-[#5e1410] text-amber-50 border-[#f5c46b]/85',
];

const STUDENT_SIDEBAR_SUB_PALETTES = [
  'from-[#10b981] via-[#059669] to-[#065f46] text-white border-[#6ee7b7]/65',
  'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#93c5fd]/65',
  'from-[#f59e0b] via-[#d97706] to-[#92400e] text-white border-[#fde68a]/70',
  'from-[#fb7185] via-[#e11d48] to-[#881337] text-white border-[#fda4af]/65',
  'from-[#a855f7] via-[#7e22ce] to-[#581c87] text-white border-[#d8b4fe]/65',
  'from-[#14b8a6] via-[#0f766e] to-[#134e4a] text-white border-[#5eead4]/65',
  'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fdba74]/65',
  'from-[#6366f1] via-[#4338ca] to-[#312e81] text-white border-[#a5b4fc]/65',
];

const STUDENT_MAIN_NAV_THEMES: Record<
  string,
  { activeGrad: string; iconBg: string; hubHeader: string }
> = {
  student_overview: {
    activeGrad: 'bg-gradient-to-b from-[#ef4444] via-[#D90429] to-[#881337]',
    iconBg: 'bg-rose-500/25 text-rose-200',
    hubHeader: 'bg-gradient-to-r from-[#9b2615] to-[#c95615]',
  },
  student_attendance: {
    activeGrad: 'bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857]',
    iconBg: 'bg-emerald-500/25 text-emerald-200',
    hubHeader: 'bg-gradient-to-r from-[#128a52] to-[#23a668]',
  },
  student_fees: {
    activeGrad: 'bg-gradient-to-b from-[#fbbf24] via-[#d97706] to-[#92400e]',
    iconBg: 'bg-amber-500/25 text-amber-200',
    hubHeader: 'bg-gradient-to-r from-[#c98412] to-[#e0a224]',
  },
  student_admit_card: {
    activeGrad: 'bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a]',
    iconBg: 'bg-sky-500/25 text-sky-200',
    hubHeader: 'bg-gradient-to-r from-[#1f56b5] to-[#2c72d6]',
  },
  student_report_card: {
    activeGrad: 'bg-gradient-to-b from-[#c084fc] via-[#9333ea] to-[#581c87]',
    iconBg: 'bg-purple-500/25 text-purple-200',
    hubHeader: 'bg-gradient-to-r from-[#7c30b5] to-[#9333ea]',
  },
  student_homework: {
    activeGrad: 'bg-gradient-to-b from-[#2dd4bf] via-[#0d9488] to-[#115e59]',
    iconBg: 'bg-teal-500/25 text-teal-200',
    hubHeader: 'bg-gradient-to-r from-[#0f8574] to-[#1aa18e]',
  },
  student_bus_tracking: {
    activeGrad: 'bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#9a3412]',
    iconBg: 'bg-orange-500/25 text-orange-200',
    hubHeader: 'bg-gradient-to-r from-[#c2410c] to-[#ea580c]',
  },
};

const STUDENT_HUB_TILE_STYLES = [
  {
    border: 'border-[#118c54]',
    bg: 'bg-gradient-to-r from-[#f1fbf6] via-white to-[#def5ea]',
    iconBg: 'bg-[#118c54] text-white',
    title: 'text-[#0c663d]',
    arrow: 'bg-[#c9efd6] text-[#0c663d]',
  },
  {
    border: 'border-[#2157b8]',
    bg: 'bg-gradient-to-r from-[#f0f6ff] via-white to-[#dce8ff]',
    iconBg: 'bg-[#2157b8] text-white',
    title: 'text-[#18418c]',
    arrow: 'bg-[#d0e1ff] text-[#18418c]',
  },
  {
    border: 'border-[#cc234d]',
    bg: 'bg-gradient-to-r from-[#fff3f6] via-white to-[#fadce5]',
    iconBg: 'bg-[#cc234d] text-white',
    title: 'text-[#9e1637]',
    arrow: 'bg-[#f4c0cf] text-[#9e1637]',
  },
  {
    border: 'border-[#c98412]',
    bg: 'bg-gradient-to-r from-[#fffbf0] via-white to-[#faecc8]',
    iconBg: 'bg-[#c98412] text-white',
    title: 'text-[#8c5a06]',
    arrow: 'bg-[#f5dfa4] text-[#8c5a06]',
  },
  {
    border: 'border-[#7c30b5]',
    bg: 'bg-gradient-to-r from-[#faf3ff] via-white to-[#ebd6fc]',
    iconBg: 'bg-[#7c30b5] text-white',
    title: 'text-[#5b1f8a]',
    arrow: 'bg-[#e3c4fa] text-[#5b1f8a]',
  },
  {
    border: 'border-[#0f8699]',
    bg: 'bg-gradient-to-r from-[#f0fbfd] via-white to-[#d6f2f7]',
    iconBg: 'bg-[#0f8699] text-white',
    title: 'text-[#0b5e6c]',
    arrow: 'bg-[#c5ecf3] text-[#0b5e6c]',
  },
];

export const STUDENT_PORTAL_TABS = [
  {
    id: 'student_overview',
    labelHi: '1. मुख्य डैशबोर्ड, प्रोफ़ाइल व आईडी कार्ड',
    labelEn: '1. Main Dashboard, Profile & ID Card',
    icon: IdCard,
  },
  {
    id: 'student_attendance',
    labelHi: '2. उपस्थिति व प्रतिशत (%)',
    labelEn: '2. Attendance & %',
    icon: CalendarCheck,
  },
  {
    id: 'student_fees',
    labelHi: '3. फीस रिकॉर्ड व रसीदें',
    labelEn: '3. Fee Record & Receipts',
    icon: IndianRupee,
  },
  {
    id: 'student_admit_card',
    labelHi: '4. परीक्षा प्रवेश पत्र (Admit Card)',
    labelEn: '4. Exam Admit Card',
    icon: FileText,
  },
  {
    id: 'student_report_card',
    labelHi: '5. प्रगति पत्रक (Report Card)',
    labelEn: '5. Report Card / Result',
    icon: Award,
  },
  {
    id: 'student_homework',
    labelHi: '6. गृहकार्य, समय-सारणी व सूचनाएं',
    labelEn: '6. Homework, Timetable & Leave',
    icon: BookOpen,
  },
  {
    id: 'student_bus_tracking',
    labelHi: '7. लाइव बस ट्रैकिंग (Live Bus GPS)',
    labelEn: '7. Live Bus GPS Tracking',
    icon: Bus,
  },
] as const;

export const STUDENT_SUB_MENUS: Record<
  string,
  Array<{ id: string; labelHi: string; labelEn: string }>
> = {
  student_overview: [
    {
      id: 'main_dashboard',
      labelHi: '1.1 मुख्य डैशबोर्ड व स्कूल नोटिस (Dashboard & Notices)',
      labelEn: '1.1 Main Dashboard & School Notices',
    },
    {
      id: 'student_profile',
      labelHi: '1.2 मेरी संपूर्ण छात्र प्रोफ़ाइल (My Complete Profile)',
      labelEn: '1.2 My Complete Student Profile',
    },
    {
      id: 'digital_id_card',
      labelHi: '1.3 डिजिटल क्यूआर आईडी कार्ड (Digital QR ID Card)',
      labelEn: '1.3 Digital QR Student ID Card',
    },
  ],
  student_attendance: [
    {
      id: 'att_summary',
      labelHi: '2.1 उपस्थिति प्रतिशत व सारांश (Attendance % Summary)',
      labelEn: '2.1 Attendance Percentage & Summary',
    },
    {
      id: 'att_monthly',
      labelHi: '2.2 मासिक उपस्थिति विवरण (Month-wise Attendance)',
      labelEn: '2.2 Month-wise Attendance Summary',
    },
    {
      id: 'att_daily',
      labelHi: '2.3 दैनिक उपस्थिति रजिस्टर (Daily Attendance Log)',
      labelEn: '2.3 Daily Attendance Register',
    },
  ],
  student_fees: [
    {
      id: 'fee_ledger',
      labelHi: '3.1 फीस खाता व बकाया विवरण (Fee Summary & Dues)',
      labelEn: '3.1 Fee Ledger & Pending Dues',
    },
    {
      id: 'fee_online_pay',
      labelHi: '3.2 ऑनलाइन फीस जमा करें (UPI QR / PhonePe)',
      labelEn: '3.2 Pay Fee Online (UPI QR / PhonePe)',
    },
    {
      id: 'fee_receipts',
      labelHi: '3.3 जमा फीस रसीदें व प्रिंट (Paid Receipts & Print)',
      labelEn: '3.3 Paid Fee Receipts & Print',
    },
  ],
  student_admit_card: [
    {
      id: 'admit_view',
      labelHi: '4.1 परीक्षा प्रवेश पत्र व समय-सारणी (Exam Admit Card)',
      labelEn: '4.1 Exam Admit Card & Timetable',
    },
    {
      id: 'admit_print',
      labelHi: '4.2 प्रवेश पत्र प्रिंट / PDF डाउनलोड (Print / Download PDF)',
      labelEn: '4.2 Print / Download Admit Card PDF',
    },
  ],
  student_report_card: [
    {
      id: 'result_marks',
      labelHi: '5.1 विषयवार अंक, प्रतिशत व ग्रेड (Subject Marks & Grade)',
      labelEn: '5.1 Subject-wise Marks, % & Grade',
    },
    {
      id: 'result_print',
      labelHi: '5.2 वार्षिक प्रगति पत्रक प्रिंट / PDF (Print Report Card)',
      labelEn: '5.2 Print / Download Report Card PDF',
    },
  ],
  student_homework: [
    {
      id: 'hw_daily',
      labelHi: '6.1 दैनिक गृहकार्य व असाइनमेंट (Daily Homework)',
      labelEn: '6.1 Daily Homework & Assignments',
    },
    {
      id: 'hw_timetable',
      labelHi: '6.2 कक्षा समय-सारणी (Class Timetable)',
      labelEn: '6.2 Class Period Timetable',
    },
    {
      id: 'hw_leave_notice',
      labelHi: '6.3 स्कूल नोटिस व अवकाश आवेदन (Notices & Leave Request)',
      labelEn: '6.3 School Notices & Leave Application',
    },
  ],
  student_bus_tracking: [
    {
      id: 'bus_live_map',
      labelHi: '7.1 लाइव बस मैप व स्पीड (Live GPS Map)',
      labelEn: '7.1 Live Bus GPS Map & Speed',
    },
    {
      id: 'bus_route_stops',
      labelHi: '7.2 बस स्टॉप प्रगति व ड्राइवर कॉल (Stops & Driver)',
      labelEn: '7.2 Bus Stops Timeline & Driver Contact',
    },
  ],
};

export type StudentPortalTabId = (typeof STUDENT_PORTAL_TABS)[number]['id'];

export const StudentPortalView: React.FC = () => {
  const {
    user,
    member,
    userRole,
    lang,
    setLang,
    activeSession,
    setActiveSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    mediaCache,
    updateStudentsData,
    updateAcademicOps,
    updateAccessControl,
    uploadMediaPhoto,
    signOut,
    syncStatus,
    reconnectAndPullSync,
  } = useErp();

  const { isDark, toggleColorMode } = useErpColorMode();

  const idCardRef = useRef<HTMLDivElement>(null);
  const admitCardRef = useRef<HTMLDivElement>(null);
  const reportCardRef = useRef<HTMLDivElement>(null);
  const receiptPreviewRef = useRef<HTMLDivElement>(null);
  const [previewReceipt, setPreviewReceipt] = useState<{
    record: FeeRecord;
    studentPaidAmount: number;
    studentBalanceAfter?: number;
    onlineReq?: OnlineFeePaymentRequest;
  } | null>(null);
  const [downloadingReceiptPdf, setDownloadingReceiptPdf] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [hwSubjectFilter, setHwSubjectFilter] = useState<string>('ALL');
  const [hwSearchQuery, setHwSearchQuery] = useState<string>('');
  const [completedHwIds, setCompletedHwIds] = useState<string[]>([]);
  const [hubSearchQuery, setHubSearchQuery] = useState<string>('');
  const brandSizing = resolveBrandSizing(coreDirectory.settings);
  const formattedTodayPill = useMemo(
    () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    []
  );

  // Determine which student panels Super Admin has allowed for STUDENT role
  const allowedStudentTabs = useMemo(() => {
    const configured = accessControl.permissions?.STUDENT;
    if (Array.isArray(configured) && configured.length > 0) {
      const filtered = STUDENT_PORTAL_TABS.filter(
        (tab) =>
          configured.includes(tab.id) ||
          // Ensure newly added Live Bus Tracking tab is available for existing saved permission configs
          (tab.id === 'student_bus_tracking' && configured.includes('student_overview'))
      );
      if (filtered.length > 0) return filtered;
    }
    return [...STUDENT_PORTAL_TABS];
  }, [accessControl.permissions]);

  const [activeTab, setActiveTab] = useState<string>(() => {
    const segs = getBrowserRouteSegments();
    if (segs[0] === 'student' && segs[1]) {
      const matched = STUDENT_PORTAL_TABS.find((t) => t.id === segs[1]);
      if (matched) return matched.id;
    }
    return allowedStudentTabs[0]?.id || 'student_overview';
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [expandedMenuId, setExpandedMenuId] = useState<string | null>(
    () => allowedStudentTabs[0]?.id || 'student_overview'
  );
  const [activeSubMenuId, setActiveSubMenuId] = useState<string>(() => {
    const segs = getBrowserRouteSegments();
    if (segs[0] === 'student' && segs[2]) {
      return segs[2];
    }
    return 'main_dashboard';
  });

  // Student Portal Back / Next Screen Navigation History Stack
  const [stuNavHistory, setStuNavHistory] = useState<{
    entries: Array<{ tab: string; subMenu: string }>;
    index: number;
  }>(() => ({
    entries: [{ tab: activeTab, subMenu: activeSubMenuId }],
    index: 0,
  }));
  const isReplayingStuNavRef = useRef(false);

  // Sync Student Portal active menu & sub-menu with browser address bar URL (https://mmpsnagora.in/student/<menu>/<subMenu>)
  useEffect(() => {
    setBrowserRoute(`/student/${activeTab}/${activeSubMenuId}`, isReplayingStuNavRef.current);
    if (isReplayingStuNavRef.current) return;
    setStuNavHistory((prev) => {
      const curr = prev.entries[prev.index];
      if (curr && curr.tab === activeTab && curr.subMenu === activeSubMenuId) return prev;
      const nextEntries = [
        ...prev.entries.slice(0, prev.index + 1),
        { tab: activeTab, subMenu: activeSubMenuId },
      ].slice(-60);
      return { entries: nextEntries, index: nextEntries.length - 1 };
    });
  }, [activeTab, activeSubMenuId]);

  const canStuGoBack = stuNavHistory.index > 0;
  const canStuGoForward = stuNavHistory.index < stuNavHistory.entries.length - 1;

  const replayStuNav = useCallback(
    (targetIdx: number) => {
      const target = stuNavHistory.entries[targetIdx];
      if (!target) return;
      isReplayingStuNavRef.current = true;
      setStuNavHistory((prev) => ({ ...prev, index: targetIdx }));
      setActiveTab(target.tab);
      setExpandedMenuId(target.tab);
      setActiveSubMenuId(target.subMenu);
      setMobileDrawerOpen(false);
      window.setTimeout(() => {
        isReplayingStuNavRef.current = false;
      }, 120);
    },
    [stuNavHistory.entries]
  );

  const handleStuBack = useCallback(() => {
    if (stuNavHistory.index > 0) replayStuNav(stuNavHistory.index - 1);
  }, [stuNavHistory.index, replayStuNav]);

  const handleStuForward = useCallback(() => {
    if (stuNavHistory.index < stuNavHistory.entries.length - 1) {
      replayStuNav(stuNavHistory.index + 1);
    }
  }, [stuNavHistory.index, stuNavHistory.entries.length, replayStuNav]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && canStuGoBack) {
        e.preventDefault();
        handleStuBack();
      } else if (e.key === 'ArrowRight' && canStuGoForward) {
        e.preventDefault();
        handleStuForward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canStuGoBack, canStuGoForward, handleStuBack, handleStuForward]);

  useEffect(() => {
    const onPopState = () => {
      const segs = getBrowserRouteSegments();
      if (segs[0] === 'student' && segs[1]) {
        const matchedTab = allowedStudentTabs.find((t) => t.id === segs[1]);
        if (matchedTab) {
          setActiveTab(matchedTab.id);
          setExpandedMenuId(matchedTab.id);
          if (segs[2]) {
            setActiveSubMenuId(segs[2]);
          }
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [allowedStudentTabs]);

  // Resolve the logged-in base Student record STRICTLY by unique entityId, exact 10-digit Mobile,
  // or exact Admission No — NEVER by student name (multiple students share identical names like "AAYAT PATEL"!)
  const baseStudent = useMemo(() => {
    const list = studentsData.students;
    if (list.length === 0) return null;

    const entityId = (member?.entityId || '').trim();
    const loginId = (member?.loginId || member?.authEmailKey || '').trim().toLowerCase();
    const loginDigits = sanitizeMobile10(loginId);

    return (
      list.find((s) => entityId && s.id === entityId) ||
      list.find(
        (s) =>
          s.status !== 'INACTIVE' &&
          loginDigits.length === 10 &&
          sanitizeMobile10(s.guardianPhone) === loginDigits
      ) ||
      (loginDigits.length !== 10
        ? list.find((s) => loginId && s.admissionNo.trim().toLowerCase() === loginId) ||
          list.find((s) => loginId && `stu${s.id.slice(-4)}`.toLowerCase() === loginId)
        : undefined) ||
      null
    );
  }, [studentsData.students, member]);

  // If the logged-in student's record isn't in local cache yet (e.g., slow mobile sync), pull fresh Cloud data once
  const autoSyncedMissingStudentRef = useRef<boolean>(false);
  useEffect(() => {
    if (!baseStudent && member?.role === 'STUDENT' && !autoSyncedMissingStudentRef.current) {
      autoSyncedMissingStudentRef.current = true;
      void reconnectAndPullSync();
    }
  }, [baseStudent, member?.role, reconnectAndPullSync]);

  // Strictly detect ALL transitively linked siblings by Manual Sibling Family Group ID (familyId)
  // OR exact 10-digit Guardian Mobile Number — NEVER by Father Name or Village
  const linkedSiblings = useMemo(
    () => getLinkedSiblingsForStudent(baseStudent, studentsData.students),
    [baseStudent, studentsData.students]
  );

  const [selectedSiblingId, setSelectedSiblingId] = useState<string>('');
  const [siblingViewMode, setSiblingViewMode] = useState<'INDIVIDUAL' | 'COMBINED'>('INDIVIDUAL');

  const currentStudent = useMemo(() => {
    if (selectedSiblingId) {
      const found = linkedSiblings.find((s) => s.id === selectedSiblingId);
      if (found) return found;
    }
    return baseStudent;
  }, [linkedSiblings, selectedSiblingId, baseStudent]);

  const currentSiblingIdx = useMemo(() => {
    if (!currentStudent || linkedSiblings.length === 0) return 0;
    const idx = linkedSiblings.findIndex((s) => s.id === currentStudent.id);
    return idx >= 0 ? idx : 0;
  }, [linkedSiblings, currentStudent]);

  const handleStepSibling = (delta: -1 | 1) => {
    if (linkedSiblings.length <= 1) return;
    const nextIdx = (currentSiblingIdx + delta + linkedSiblings.length) % linkedSiblings.length;
    setSelectedSiblingId(linkedSiblings[nextIdx].id);
    setSiblingViewMode('INDIVIDUAL');
  };

  const portalPerms = useMemo(
    () => ({
      ...DEFAULT_PORTAL_PERMISSIONS,
      ...(accessControl.portalPermissions || {}),
    }),
    [accessControl.portalPermissions]
  );
  const canEditStudentProfile = Boolean(portalPerms.allowStudentProfileEdit);
  const canChangeStudentPassword = Boolean(portalPerms.allowStudentPasswordChange);

  // Self-service Profile Edit & Password Change modal state
  const [accountModalMode, setAccountModalMode] = useState<'NONE' | 'PROFILE' | 'PASSWORD'>('NONE');
  const [editFatherName, setEditFatherName] = useState('');
  const [editMotherName, setEditMotherName] = useState('');
  const [editSssmId, setEditSssmId] = useState('');
  const [editAadharNo, setEditAadharNo] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [profileSaveMsg, setProfileSaveMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaveMsg, setPasswordSaveMsg] = useState<string | null>(null);
  const [passwordErrorMsg, setPasswordErrorMsg] = useState<string | null>(null);

  const openStudentProfileEditor = () => {
    if (!canEditStudentProfile || !currentStudent) return;
    setEditFatherName(currentStudent.fatherName || '');
    setEditMotherName(currentStudent.motherName || '');
    setEditSssmId(sanitizeSssm9(currentStudent.sssmId || ''));
    setEditAadharNo(sanitizeAadhaar12(currentStudent.aadharNo || ''));
    setEditDob(currentStudent.dob || '');
    setEditBloodGroup(currentStudent.bloodGroup || '');
    setEditAddress(currentStudent.address || '');
    setProfileSaveMsg(null);
    setProfileErrorMsg(null);
    setAccountModalMode('PROFILE');
  };

  const openStudentPasswordEditor = () => {
    if (!canChangeStudentPassword) return;
    setCurPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSaveMsg(null);
    setPasswordErrorMsg(null);
    setAccountModalMode('PASSWORD');
  };

  const handleSaveStudentProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrorMsg(null);
    setProfileSaveMsg(null);
    if (!canEditStudentProfile || !currentStudent) return;

    const cleanSssm = sanitizeSssm9(editSssmId);
    const cleanAadhar = sanitizeAadhaar12(editAadharNo);

    if (cleanSssm && !isValidSssm9(cleanSssm)) {
      setProfileErrorMsg(
        lang === 'hi'
          ? `समग्र आईडी (SSSM ID) ठीक 9 अंकों की होनी चाहिए (अभी ${cleanSssm.length} अंक हैं)।`
          : `Samagra ID (SSSM ID) must be exactly 9 digits (currently ${cleanSssm.length} digits).`
      );
      return;
    }
    if (cleanAadhar && !isValidAadhaar12(cleanAadhar)) {
      setProfileErrorMsg(
        lang === 'hi'
          ? `आधार नंबर ठीक 12 अंकों का होना चाहिए (अभी ${cleanAadhar.length} अंक हैं)।`
          : `Aadhar Number must be exactly 12 digits (currently ${cleanAadhar.length} digits).`
      );
      return;
    }

    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === currentStudent.id
          ? {
              ...s,
              fatherName: editFatherName.trim() || s.fatherName,
              motherName: editMotherName.trim() || s.motherName,
              sssmId: cleanSssm,
              aadharNo: cleanAadhar,
              dob: editDob.trim() || s.dob,
              bloodGroup: editBloodGroup.trim().slice(0, 10),
              address: editAddress.trim(),
            }
          : s
      ),
    }));
    setProfileSaveMsg(
      lang === 'hi'
        ? '✅ आपकी प्रोफाइल डिटेल (समग्र ID, आधार, माता-पिता का नाम आदि) सफलतापूर्वक अपडेट और क्लाउड पर सेव हो गई है!'
        : '✅ Your profile details (Samagra ID, Aadhar, Parents Name, etc.) have been updated and saved!'
    );
  };

  const handleChangeStudentPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErrorMsg(null);
    setPasswordSaveMsg(null);
    if (!canChangeStudentPassword || !currentStudent) {
      setPasswordErrorMsg('Super Admin द्वारा पासवर्ड बदलने की अनुमति बंद है।');
      return;
    }

    const enteredCur = curPassword.trim();
    const enteredNew = newPassword.trim();
    const enteredConfirm = confirmPassword.trim();

    if (enteredNew.length < 6) {
      setPasswordErrorMsg('नया पासवर्ड कम से कम 6 अक्षरों (characters) का होना चाहिए।');
      return;
    }
    if (enteredNew !== enteredConfirm) {
      setPasswordErrorMsg('नया पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खा रहे हैं।');
      return;
    }

    const mob10 = sanitizeMobile10(currentStudent.guardianPhone);
    const siblingIds = new Set(linkedSiblings.map((s) => s.id));
    siblingIds.add(currentStudent.id);

    const existingCreds = accessControl.credentials.filter(
      (c) =>
        c.entityType === 'STUDENT' &&
        (siblingIds.has(c.entityId) ||
          (mob10.length === 10 && sanitizeMobile10(c.username) === mob10))
    );
    const isLegacyOrDefault = (pwd?: string) => {
      if (!pwd || !pwd.trim()) return true;
      const t = pwd.trim();
      return t === DEFAULT_PORTAL_PASSWORD || /^MMPS@\d{4}$/i.test(t);
    };
    const customCred = existingCreds.find((c) => c.password && !isLegacyOrDefault(c.password));
    const expectedPwd = customCred?.password || existingCreds[0]?.password || '';

    const curValid =
      (expectedPwd && enteredCur === expectedPwd.trim()) ||
      (isLegacyOrDefault(expectedPwd) && enteredCur === DEFAULT_PORTAL_PASSWORD);

    if (!curValid) {
      setPasswordErrorMsg(
        `वर्तमान पासवर्ड सही नहीं है। (यदि आपने पहले नहीं बदला है, तो डिफ़ॉल्ट पासवर्ड ${DEFAULT_PORTAL_PASSWORD} डालें)`
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const targetUsername =
      mob10.length === 10
        ? mob10
        : currentStudent.admissionNo || `STU${currentStudent.id.slice(-4)}`;

    updateAccessControl((prev) => {
      const nextCreds = [...prev.credentials];
      const targets = linkedSiblings.length > 0 ? linkedSiblings : [currentStudent];

      targets.forEach((stu) => {
        const idx = nextCreds.findIndex(
          (c) => c.entityType === 'STUDENT' && c.entityId === stu.id
        );
        const stuMob = sanitizeMobile10(stu.guardianPhone);
        const uName =
          stuMob.length === 10 ? stuMob : targetUsername;
        if (idx >= 0) {
          nextCreds[idx] = {
            ...nextCreds[idx],
            username: uName,
            password: enteredNew,
            isActive: true,
            updatedAt: nowIso,
          };
        } else {
          nextCreds.unshift({
            id: generateId('cred'),
            entityType: 'STUDENT',
            entityId: stu.id,
            name: `${stu.firstName} ${stu.lastName}`.trim(),
            username: uName,
            password: enteredNew,
            roleOrClass: `${stu.className}-${stu.section}`,
            isActive: true,
            updatedAt: nowIso,
          });
        }
      });

      return { ...prev, credentials: nextCreds, updatedAt: nowIso };
    });

    setCurPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSaveMsg(
      lang === 'hi'
        ? '✅ पासवर्ड सफलतापूर्वक बदल दिया गया है! अगली बार लॉगिन में नया पासवर्ड उपयोग करें।'
        : '✅ Password updated successfully! Please use your new password for future logins.'
    );
  };

  const handlePortalPhotoUpload = async (file: File) => {
    if (!canEditStudentProfile || !currentStudent) return;
    setPhotoUploading(true);
    try {
      const dataUri = await uploadMediaPhoto(
        'STUDENT',
        currentStudent.id,
        file
      );
      if (dataUri) {
        updateStudentsData((prev) => ({
          ...prev,
          students: prev.students.map((s) =>
            s.id === currentStudent.id ? { ...s, photoUrl: dataUri } : s
          ),
        }));
      }
    } finally {
      setPhotoUploading(false);
    }
  };

  // Exam selection state for Admit Card & Report Card
  const studentClassExams = useMemo(() => {
    if (!currentStudent) return [];
    const matching = academicOps.exams.filter(
      (ex) =>
        ex.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() ||
        ex.className === 'ALL'
    );
    return matching.length > 0 ? matching : academicOps.exams;
  }, [academicOps.exams, currentStudent]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [marksheetDesign, setMarksheetDesign] =
    useState<MarksheetDesignId>('MP_RSKMP_OFFICIAL');
  const activeExam = useMemo(() => {
    if (selectedExamId) {
      const found = studentClassExams.find((e) => e.id === selectedExamId);
      if (found) return found;
    }
    return studentClassExams[studentClassExams.length - 1] || studentClassExams[0] || null;
  }, [studentClassExams, selectedExamId]);

  // Leave request form state
  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);

  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  const docLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  const studentPhoto = resolveMediaUri(
    currentStudent?.photoUrl || member?.photoUrl,
    mediaCache,
    undefined,
    currentStudent?.id || currentStudent?.admissionNo || member?.entityId || member?.loginId
  );

  // Attendance Calculation for this student
  const attendanceStats = useMemo(() => {
    if (!currentStudent) {
      return {
        records: [],
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        percentage: 0,
        monthlyMap: [] as Array<{
          month: string;
          total: number;
          present: number;
          absent: number;
          leave: number;
          percent: number;
        }>,
      };
    }
    const schoolHolidays =
      academicOps.holidays && academicOps.holidays.length > 0
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS;

    const records = academicOps.studentAttendance
      .filter(
        (r) =>
          r.studentId === currentStudent.id &&
          !isSundayOrHoliday(r.date, schoolHolidays).isOff
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = records.length;
    const present = records.filter((r) => r.status === 'PRESENT').length;
    const late = records.filter((r) => r.status === 'LATE').length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const leave = records.filter((r) => r.status === 'LEAVE').length;
    const effectivePresent = present + late;
    const percentage = total > 0 ? Math.round((effectivePresent / total) * 1000) / 10 : 0;

    const byMonth = new Map<
      string,
      { total: number; present: number; absent: number; leave: number }
    >();
    records.forEach((r) => {
      const ym = (r.date || '').slice(0, 7) || 'Unknown';
      const cur = byMonth.get(ym) || { total: 0, present: 0, absent: 0, leave: 0 };
      cur.total += 1;
      if (r.status === 'PRESENT' || r.status === 'LATE') cur.present += 1;
      else if (r.status === 'ABSENT') cur.absent += 1;
      else cur.leave += 1;
      byMonth.set(ym, cur);
    });

    const monthlyMap = Array.from(byMonth.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, m]) => ({
        month,
        ...m,
        percent: m.total > 0 ? Math.round((m.present / m.total) * 1000) / 10 : 0,
      }));

    return { records, total, present, absent, late, leave, percentage, monthlyMap };
  }, [academicOps.studentAttendance, academicOps.holidays, currentStudent]);

  // Fee Calculation & Receipts for this student
  const feeStats = useMemo(() => {
    if (!currentStudent) {
      return {
        villageName: 'Nagora',
        annualClassFee: 0,
        previousDues: 0,
        discount: 0,
        netPayableTotal: 0,
        totalPaid: 0,
        balanceDue: 0,
        receipts: [] as Array<{
          record: FeeRecord;
          studentPaidAmount: number;
          studentBalanceAfter?: number;
        }>,
      };
    }

    const stuId = currentStudent.id;
    const villageName =
      studentsData.studentRouteMap?.[stuId] ||
      currentStudent.villageCategory ||
      currentStudent.busRouteId ||
      'Nagora';

    // Look up Village × Class Fee Matrix
    const matchedGroup = coreDirectory.routeFeeGroups?.find(
      (g) => g.name.trim().toLowerCase() === villageName.trim().toLowerCase()
    );
    const matrixFee = matchedGroup?.classFees?.[currentStudent.className] || 0;
    const structureFee =
      financeData.feeStructures.find(
        (fs) => fs.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase()
      )?.totalAnnualFee || 0;
    const customFee = studentsData.studentCustomFees?.[stuId] || 0;

    const annualClassFee = customFee > 0 ? customFee : matrixFee > 0 ? matrixFee : structureFee;
    const previousDues = Number(studentsData.studentPreviousDues?.[stuId] || 0);
    const concessionDiscount =
      currentStudent.isFeeConcession && currentStudent.concessionPercent > 0
        ? Math.round((annualClassFee * currentStudent.concessionPercent) / 100)
        : 0;
    const manualDiscount = Number(studentsData.studentDiscounts?.[stuId] || 0);
    const discount = Math.max(concessionDiscount, manualDiscount);

    // Find all fee records belonging to this student without double-counting sibling combined receipts
    const receipts: Array<{
      record: FeeRecord;
      studentPaidAmount: number;
      studentDiscountAmount: number;
      studentOtherAmount: number;
      studentBalanceAfter?: number;
    }> = [];

    const seenRecordIds = new Set<string>();
    const seenSiblingGroupIds = new Set<string>();
    const cleanStuAdm = (currentStudent.admissionNo || '').trim().toLowerCase();

    // Pass 1: Direct records belonging to this student (FinanceView creates one per-sibling FeeRecord with rec.studentId === stuId)
    financeData.feeRecords.forEach((rec) => {
      const recAdm = (rec.admissionNo || '').trim().toLowerCase();
      const isDirectMatch =
        rec.studentId === stuId || (cleanStuAdm.length > 0 && recAdm === cleanStuAdm);

      if (isDirectMatch) {
        seenRecordIds.add(rec.id);
        if (rec.siblingGroupId) {
          seenSiblingGroupIds.add(rec.siblingGroupId);
        }
        receipts.push({
          record: rec,
          studentPaidAmount: Number(rec.amount || 0),
          studentDiscountAmount: Number(rec.discountAmount || 0),
          studentOtherAmount: Number(rec.otherAmount || 0),
          studentBalanceAfter: rec.balanceAfterPayment,
        });
      }
    });

    // Pass 2: Legacy combined sibling records where only a single parent FeeRecord was stored under a sibling's studentId
    financeData.feeRecords.forEach((rec) => {
      if (seenRecordIds.has(rec.id)) return;
      if (rec.siblingGroupId && seenSiblingGroupIds.has(rec.siblingGroupId)) return;

      if (rec.isSiblingCombined && Array.isArray(rec.siblingItems) && rec.siblingItems.length > 0) {
        const sibItem = rec.siblingItems.find(
          (item) =>
            item.studentId === stuId ||
            (cleanStuAdm.length > 0 &&
              (item.admissionNo || '').trim().toLowerCase() === cleanStuAdm)
        );
        if (sibItem) {
          seenRecordIds.add(rec.id);
          if (rec.siblingGroupId) {
            seenSiblingGroupIds.add(rec.siblingGroupId);
          }
          const paidForStu = Number(sibItem.paidNowAmount ?? sibItem.netAmount ?? 0);
          receipts.push({
            record: rec,
            studentPaidAmount: paidForStu,
            studentDiscountAmount: Number(sibItem.discountAmount || 0),
            studentOtherAmount: Number(sibItem.otherAmount || 0),
            studentBalanceAfter: sibItem.balanceAfterPayment,
          });
        }
      }
    });

    receipts.sort((a, b) => (b.record.paymentDate || '').localeCompare(a.record.paymentDate || ''));

    const totalPaid = receipts.reduce((sum, r) => sum + r.studentPaidAmount, 0);
    const totalReceiptDiscounts = receipts.reduce((sum, r) => sum + r.studentDiscountAmount, 0);
    const totalReceiptOther = receipts.reduce((sum, r) => sum + r.studentOtherAmount, 0);
    const totalEffectiveDiscount = discount + totalReceiptDiscounts;
    const netPayableTotal = Math.max(
      0,
      annualClassFee + previousDues + totalReceiptOther - totalEffectiveDiscount
    );
    const balanceDue = Math.max(0, netPayableTotal - totalPaid);

    return {
      villageName,
      annualClassFee,
      previousDues,
      discount: totalEffectiveDiscount,
      netPayableTotal,
      totalPaid,
      balanceDue,
      receipts,
    };
  }, [currentStudent, studentsData, coreDirectory.routeFeeGroups, financeData]);

  // Exam Schedule & Marks for Active Exam
  const examData = useMemo(() => {
    if (!currentStudent || !activeExam) {
      return {
        schedules: [],
        marksRows: [] as Array<
          MarksheetRenderRow & {
            hasEntry: boolean;
          }
        >,
        totalMax: 0,
        totalObtained: 0,
        percentage: 0,
        grade: '—',
        division: '—',
        divisionHi: 'परिणाम प्रतीक्षित',
        divisionEn: 'Result Awaited',
        overallStatus: 'AWAITING_MARKS' as 'PASS' | 'SUPPLEMENTARY' | 'FAIL' | 'AWAITING_MARKS',
        isPass: true,
      };
    }

    const schedules = (academicOps.examSchedules || [])
      .filter(
        (sch) =>
          sch.examId === activeExam.id &&
          sch.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase()
      )
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''));

    // Deduplicate marks for this student + exam by normalized subject (keep latest entry)
    const rawStudentMarks = academicOps.examMarks.filter(
      (m) => m.examId === activeExam.id && m.studentId === currentStudent.id
    );
    const dedupedMarkMap = new Map<string, (typeof rawStudentMarks)[number]>();
    for (const m of rawStudentMarks) {
      const key = (m.subject || '').trim().toLowerCase();
      if (!key) continue;
      dedupedMarkMap.set(key, m);
    }
    const studentMarks = Array.from(dedupedMarkMap.values());

    // Helper for consistent subject display order (schedules -> ERP subjects -> entry order)
    const scheduleOrder = new Map<string, number>();
    schedules.forEach((s, i) => {
      const key = (s.subject || '').trim().toLowerCase();
      if (key && !scheduleOrder.has(key)) scheduleOrder.set(key, i);
    });
    const erpSubjectOrder = new Map<string, number>();
    coreDirectory.subjects.forEach((s, i) => {
      const key = (s.name || '').trim().toLowerCase();
      if (key && !erpSubjectOrder.has(key)) erpSubjectOrder.set(key, i);
    });

    // CRITICAL FIX: Show ONLY subjects the student actually gave exams for (entered marks).
    // Never dump unrelated school-wide ERP subjects (e.g., EVS/Arabic/Urdu) with blank dashes!
    // Only fall back to this exam's scheduled subjects if no marks have been entered yet.
    const subjectNames =
      studentMarks.length > 0
        ? studentMarks
            .map((m, idx) => ({ name: m.subject.trim(), idx }))
            .sort((a, b) => {
              const ka = a.name.toLowerCase();
              const kb = b.name.toLowerCase();
              const sa = scheduleOrder.has(ka)
                ? scheduleOrder.get(ka)!
                : erpSubjectOrder.has(ka)
                ? 1000 + erpSubjectOrder.get(ka)!
                : 2000 + a.idx;
              const sb = scheduleOrder.has(kb)
                ? scheduleOrder.get(kb)!
                : erpSubjectOrder.has(kb)
                ? 1000 + erpSubjectOrder.get(kb)!
                : 2000 + b.idx;
              return sa - sb;
            })
            .map((item) => item.name)
        : Array.from(new Set(schedules.map((s) => (s.subject || '').trim()).filter(Boolean)));

    const passingPct = activeExam.passingPercent || 33;

    const marksRows = subjectNames.map((subj) => {
      const key = subj.trim().toLowerCase();
      const m = dedupedMarkMap.get(key);
      const sch = schedules.find(
        (item) => (item.subject || '').trim().toLowerCase() === key
      );
      const maxTheory = m?.maxTheoryMarks ?? sch?.maxTheoryMarks ?? 80;
      const maxPractical = m?.maxPracticalMarks ?? sch?.maxPracticalMarks ?? 0;
      const maxTotal =
        m?.maxMarks ?? (maxTheory + maxPractical > 0 ? maxTheory + maxPractical : 100);
      const isAbsent = Boolean(m?.isAbsent);
      const theory = m?.theoryMarks ?? (m ? m.obtainedMarks : undefined);
      const practical = m?.practicalMarks ?? 0;
      const obtained = isAbsent ? 0 : m ? m.obtainedMarks : 0;
      const passThreshold = Math.ceil(maxTotal * (passingPct / 100));
      const percent = maxTotal > 0 ? Math.round((obtained / maxTotal) * 1000) / 10 : 0;
      const passed = m ? !isAbsent && obtained >= passThreshold : true;
      const computedGrade = isAbsent ? 'AB' : m ? getGradeFromPercent(percent) : '—';

      return {
        subject: subj,
        hasEntry: Boolean(m),
        maxTheory,
        maxPractical,
        maxTotal,
        theory,
        practical,
        obtained,
        isAbsent,
        grade: computedGrade,
        passThreshold,
        passed,
        percent,
      };
    });

    const enteredRows = marksRows.filter((r) => r.hasEntry);
    const rowsToSum = enteredRows.length > 0 ? enteredRows : marksRows;
    const totalMax = rowsToSum.reduce((s, r) => s + r.maxTotal, 0);
    const totalObtained = rowsToSum.reduce((s, r) => s + r.obtained, 0);
    const percentage =
      enteredRows.length > 0 && totalMax > 0
        ? Math.round((totalObtained / totalMax) * 1000) / 10
        : 0;

    const grade = enteredRows.length === 0 ? '—' : getGradeFromPercent(percentage);
    const failedCount = enteredRows.filter((r) => !r.passed).length;

    const overallStatus: 'PASS' | 'SUPPLEMENTARY' | 'FAIL' | 'AWAITING_MARKS' =
      enteredRows.length === 0
        ? 'AWAITING_MARKS'
        : failedCount === 0
        ? 'PASS'
        : failedCount <= 2
        ? 'SUPPLEMENTARY'
        : 'FAIL';

    const divisionEn =
      overallStatus === 'AWAITING_MARKS'
        ? 'Result Awaited'
        : overallStatus !== 'PASS'
        ? overallStatus === 'SUPPLEMENTARY'
          ? 'Supplementary'
          : 'Needs Improvement'
        : percentage >= 75
        ? 'First Division (Distinction)'
        : percentage >= 60
        ? 'First Division'
        : percentage >= 45
        ? 'Second Division'
        : 'Third Division';

    const divisionHi =
      overallStatus === 'AWAITING_MARKS'
        ? 'परिणाम प्रतीक्षित'
        : overallStatus !== 'PASS'
        ? overallStatus === 'SUPPLEMENTARY'
          ? 'पूरक (Supplementary)'
          : 'सुधार आवश्यक'
        : percentage >= 75
        ? 'प्रथम श्रेणी (विशेष योग्यता)'
        : percentage >= 60
        ? 'प्रथम श्रेणी'
        : percentage >= 45
        ? 'द्वितीय श्रेणी'
        : 'तृतीय श्रेणी';

    const division = `${divisionEn} (${divisionHi})`;
    const isPass = overallStatus === 'PASS' || overallStatus === 'AWAITING_MARKS';

    return {
      schedules,
      marksRows,
      totalMax,
      totalObtained,
      percentage,
      grade,
      division,
      divisionHi,
      divisionEn,
      overallStatus,
      isPass,
    };
  }, [currentStudent, activeExam, academicOps.examSchedules, academicOps.examMarks, coreDirectory.subjects]);

  // Admin permission check: Student Portal Result & Marksheet visibility
  const onlineResultConfig = useMemo(
    () =>
      academicOps.onlineResultConfig
        ? normalizeOnlineResultConfig(academicOps.onlineResultConfig)
        : DEFAULT_ONLINE_RESULT_CONFIG,
    [academicOps.onlineResultConfig]
  );

  const portalResultAccess = useMemo(() => {
    if (!currentStudent) {
      return { canViewOnPortal: false, reason: 'PORTAL_RESTRICTED' as const };
    }
    return evaluateStudentPortalResultAccess(
      currentStudent.id,
      feeStats.balanceDue,
      onlineResultConfig
    );
  }, [currentStudent, feeStats.balanceDue, onlineResultConfig]);

  const canViewPortalResult = portalResultAccess.canViewOnPortal;
  const onlineResultPortalUrl = getLiveOnlineResultUrl();

  // Homework, Timetable & Notices for Student's Class
  const classHomework = useMemo(() => {
    if (!currentStudent) return [];
    return coreDirectory.homework
      .filter(
        (hw) =>
          hw.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() &&
          (!hw.section || hw.section === 'ALL' || hw.section === currentStudent.section)
      )
      .sort((a, b) => (b.assignedDate || '').localeCompare(a.assignedDate || ''));
  }, [coreDirectory.homework, currentStudent]);

  const classTimetable = useMemo(() => {
    if (!currentStudent) return [];
    return academicOps.timetableEntries
      .filter(
        (tt) =>
          tt.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() &&
          (!tt.section || tt.section === currentStudent.section)
      )
      .sort((a, b) => a.periodNo - b.periodNo);
  }, [academicOps.timetableEntries, currentStudent]);

  // Persist Student's local Homework Completion Checklist per student
  useEffect(() => {
    if (!currentStudent) {
      setCompletedHwIds([]);
      return;
    }
    try {
      const saved = localStorage.getItem(`mmps_stu_hw_done_${currentStudent.id}`);
      setCompletedHwIds(saved ? (JSON.parse(saved) as string[]) : []);
    } catch {
      setCompletedHwIds([]);
    }
  }, [currentStudent]);

  const toggleHomeworkDone = (hwId: string) => {
    if (!currentStudent) return;
    setCompletedHwIds((prev) => {
      const next = prev.includes(hwId) ? prev.filter((x) => x !== hwId) : [...prev, hwId];
      try {
        localStorage.setItem(`mmps_stu_hw_done_${currentStudent.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const hwSubjectOptions = useMemo(() => {
    const set = new Set<string>();
    classHomework.forEach((hw) => {
      if (hw.subject) set.add(hw.subject);
    });
    return Array.from(set);
  }, [classHomework]);

  const filteredClassHomework = useMemo(() => {
    const q = hwSearchQuery.trim().toLowerCase();
    return classHomework.filter((hw) => {
      if (hwSubjectFilter !== 'ALL' && hw.subject !== hwSubjectFilter) return false;
      if (!q) return true;
      return `${hw.subject} ${hw.title} ${hw.textHi || ''} ${hw.textEn || ''} ${hw.description || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [classHomework, hwSubjectFilter, hwSearchQuery]);

  const completedClassHwCount = useMemo(
    () => classHomework.filter((hw) => completedHwIds.includes(hw.id)).length,
    [classHomework, completedHwIds]
  );

  // Class Syllabus Progress for Student's Class
  const classSyllabus = useMemo(() => {
    if (!currentStudent) return [];
    return (academicOps.syllabusItems || []).filter(
      (sy) => sy.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase()
    );
  }, [academicOps.syllabusItems, currentStudent]);

  const classSyllabusAvgPct = useMemo(() => {
    if (classSyllabus.length === 0) return 0;
    const sum = classSyllabus.reduce((acc, s) => acc + (Number(s.completionPercent) || 0), 0);
    return Math.round(sum / classSyllabus.length);
  }, [classSyllabus]);

  const todayWeekdayName = useMemo(() => getTodayWeekdayName(), []);
  const todayClassPeriods = useMemo(
    () => classTimetable.filter((tt) => tt.day === todayWeekdayName),
    [classTimetable, todayWeekdayName]
  );

  const studentBusRoute = useMemo(() => {
    if (!currentStudent) return null;
    const routeKey = (
      studentsData.studentRouteMap?.[currentStudent.id] ||
      currentStudent.busRouteId ||
      currentStudent.villageCategory ||
      ''
    )
      .trim()
      .toLowerCase();
    if (!routeKey) return null;
    return (
      coreDirectory.transportRoutes.find(
        (r) =>
          r.id.toLowerCase() === routeKey ||
          r.routeName.toLowerCase() === routeKey ||
          (r.stops || []).some((st) => st.toLowerCase() === routeKey)
      ) || null
    );
  }, [currentStudent, studentsData.studentRouteMap, coreDirectory.transportRoutes]);

  const studentLibraryBooks = useMemo(() => {
    if (!currentStudent) return [];
    return (academicOps.libraryIssues || []).filter(
      (iss) =>
        iss.status === 'ISSUED' &&
        (iss.borrowerId === currentStudent.id ||
          iss.borrowerName.trim().toLowerCase() ===
            `${currentStudent.firstName} ${currentStudent.lastName}`.trim().toLowerCase())
    );
  }, [academicOps.libraryIssues, currentStudent]);

  const upcomingSchoolHolidays = useMemo(() => {
    const todayD = todayIso();
    const list =
      (academicOps.holidays || []).length > 0
        ? academicOps.holidays || []
        : DEFAULT_MP_SCHOOL_HOLIDAYS;
    return [...list]
      .filter((h) => (h.toDate || h.fromDate) >= todayD)
      .sort((a, b) => (a.fromDate || '').localeCompare(b.fromDate || ''))
      .slice(0, 4);
  }, [academicOps.holidays]);

  const upcomingClassExamPapers = useMemo(() => {
    const todayD = todayIso();
    return [...examData.schedules]
      .filter((es) => !es.examDate || es.examDate >= todayD)
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''))
      .slice(0, 4);
  }, [examData.schedules]);

  const studentNotices = useMemo(() => {
    const filtered = (coreDirectory.notices || [])
      .filter((n) => !n.targetRole || n.targetRole === 'ALL' || n.targetRole === 'STUDENT')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (filtered.length > 0) return filtered;
    return [
      {
        id: 'default_stu_notice_1',
        titleHi: 'विद्यालय समय, यूनिफॉर्म एवं दैनिक उपस्थिति के संबंध में आवश्यक सूचना',
        titleEn: 'Important Notice Regarding School Timing, Uniform & Daily Attendance',
        contentHi:
          'सभी विद्यार्थियों को सूचित किया जाता है कि प्रतिदिन निर्धारित स्कूल यूनिफॉर्म एवं आईडी कार्ड के साथ समय पर विद्यालय उपस्थित हों। 75% से अधिक उपस्थिति एवं समय पर गृहकार्य पूर्ण करना अनिवार्य है।',
        contentEn:
          'All students are hereby informed to attend school daily on time in proper school uniform with their ID card. Maintaining above 75% attendance and completing daily homework on time is mandatory.',
        date: todayIso(),
        targetRole: 'ALL' as const,
        isImportant: true,
      },
      {
        id: 'default_stu_notice_2',
        titleHi: 'परीक्षा प्रवेश पत्र (Admit Card), फीस रसीद एवं रिपोर्ट कार्ड पोर्टल सूचना',
        titleEn: 'Exam Admit Card, Fee Receipts & Report Card Portal Notice',
        contentHi:
          'छात्र इस पोर्टल के मेनू और सब-मेनू से अपनी दैनिक उपस्थिति (%), फीस की जमा रसीदें, परीक्षा प्रवेश पत्र (Admit Card), रिपोर्ट कार्ड एवं गृहकार्य कभी भी देख और डाउनलोड कर सकते हैं।',
        contentEn:
          'Students can view and download their daily attendance percentage, paid fee receipts, exam admit cards, report cards, and daily homework anytime using the portal menus and sub-menus.',
        date: todayIso(),
        targetRole: 'STUDENT' as const,
        isImportant: false,
      },
    ];
  }, [coreDirectory.notices]);

  const myLeaveRequests = useMemo(() => {
    if (!currentStudent) return [];
    return academicOps.leaveRequests.filter(
      (lv) => lv.applicantType === 'STUDENT' && lv.applicantId === currentStudent.id
    );
  }, [academicOps.leaveRequests, currentStudent]);

  const handlePrintSingleReceipt = (
    rec: FeeRecord,
    studentPaidAmount: number,
    studentBalanceAfter?: number
  ) => {
    if (!currentStudent) return;
    const s = coreDirectory.settings;
    const prevDuesAmt = Number(rec.previousDuesAmount || 0);
    const prevDuesSess = rec.previousDuesSession || '2025-26';
    const currSessAmt = Number(rec.tuitionAmount || 0) + Number(rec.transportAmount || 0);
    const otherAmt = Number(rec.otherAmount || 0);
    const discAmt = Number(rec.discountAmount || 0);
    const hasBreakup = prevDuesAmt > 0 || currSessAmt > 0 || otherAmt > 0 || discAmt > 0;
    const html = `
      <div style="position:relative; overflow:hidden; font-family: 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif; border: 3px double #0B1D51; border-radius: 14px; padding: 20px; background: #ffffff; color: #0f172a;">
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0;">
          <img src="${docLogo}" alt="" style="width:240px; height:240px; object-fit:contain; border-radius:50%; opacity:0.08;" />
        </div>
        <div style="position:relative; z-index:1; display:flex; align-items:center; justify-content:space-between; border-bottom: 2px solid #0B1D51; padding-bottom: 12px; margin-bottom: 14px;">
          <div style="display:flex; align-items:center; gap: 14px;">
            <img src="${docLogo}" alt="School Crest Logo" style="width: 72px; height: 72px; object-fit: contain; border-radius: 50%; border: 2.5px solid #F59E0B; background: #fff; padding: 2px; flex-shrink: 0;" />
            <div>
              <img src="${DEFAULT_SCHOOL_CREST}" alt="Madani Memorial Public School" style="height: 80px; width: 100%; max-width: 490px; object-fit: contain; object-position: left center; display: block;" />
              <p style="margin:3px 0 0; font-size: 12px; font-weight: 800; color: #1e3a8a;">मदनी मेमोरियल पब्लिक स्कूल, नगोरा · ${s.address}, ${s.district} (${s.state}) - ${s.pinCode}</p>
              <p style="margin:2px 0 0; font-size: 11px; color: #475569;">UDISE: ${s.uDiseCode || '—'} · Session: ${rec.academicYear || activeSession}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="background:#0B1D51; color:#fff; padding:4px 12px; border-radius:6px; font-size:12px; font-weight:800;">आधिकारिक शुल्क रसीद / FEE RECEIPT</div>
            <p style="margin:4px 0 0; font-size:12px; font-family:monospace; font-weight:800; color:#D90429;">Receipt No: ${rec.receiptNo}</p>
            <p style="margin:2px 0 0; font-size:11px; color:#334155;">Date: ${formatDateDMY(rec.paymentDate)}</p>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap: 8px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px; font-size:12px; margin-bottom:14px;">
          <div><strong>छात्र का नाम (Student Name):</strong> ${currentStudent.firstName} ${currentStudent.lastName}</div>
          <div><strong>प्रवेश क्र. (Admission No):</strong> ${currentStudent.admissionNo}</div>
          <div><strong>कक्षा व वर्ग (Class &amp; Sec):</strong> ${currentStudent.className} - ${currentStudent.section}</div>
          <div><strong>पिता का नाम (Father's Name):</strong> ${currentStudent.fatherName || '—'}</div>
          <div><strong>गाँव / रूट (Village Category):</strong> ${feeStats.villageName}</div>
          <div><strong>भुगतान माध्यम (Payment Mode):</strong> ${rec.paymentMode}</div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:16px;">
          <thead>
            <tr style="background:#0B1D51; color:#ffffff;">
              <th style="padding:8px 12px; text-align:left; border:1px solid #0B1D51;">विवरण (Particulars)</th>
              <th style="padding:8px 12px; text-align:right; border:1px solid #0B1D51;">राशि (Amount ₹)</th>
            </tr>
          </thead>
          <tbody>
            ${
              hasBreakup
                ? `
                  <tr>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700;">
                      1. चालू सत्र शिक्षण शुल्क (Current Session ${rec.academicYear || activeSession} Fee) — ${rec.feeType || 'Tuition Fee'}
                    </td>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; font-family:monospace;">
                      ${formatCurrency(currSessAmt > 0 ? currSessAmt : studentPaidAmount)}
                    </td>
                  </tr>
                  ${
                    prevDuesAmt > 0
                      ? `<tr>
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700; color:#b45309;">
                            2. पिछला सत्र बकाया जमा (Last Session Dues — Old Session: ${prevDuesSess})
                          </td>
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; color:#b45309; font-family:monospace;">
                            ${formatCurrency(prevDuesAmt)}
                          </td>
                        </tr>`
                      : ''
                  }
                  ${
                    otherAmt > 0
                      ? `<tr>
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700;">
                            3. अन्य शुल्क (Other Fee / Exam / Form / Tie-Belt)
                          </td>
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; font-family:monospace;">
                            ${formatCurrency(otherAmt)}
                          </td>
                        </tr>`
                      : ''
                  }
                  ${
                    discAmt > 0
                      ? `<tr style="background:#f0fdf4;">
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700; color:#15803d;">
                            4. विशेष छूट / रियायत (Less Concession / Discount)
                          </td>
                          <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; color:#15803d; font-family:monospace;">
                            - ${formatCurrency(discAmt)}
                          </td>
                        </tr>`
                      : ''
                  }
                `
                : `
                  <tr>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700;">
                      ${rec.feeType || 'School Tuition & Annual Fee'} ${rec.isSiblingCombined ? '(संयुक्त पारिवारिक रसीद में छात्र का हिस्सा)' : ''}
                    </td>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; font-family:monospace;">
                      ${formatCurrency(studentPaidAmount)}
                    </td>
                  </tr>
                `
            }
            ${
              studentBalanceAfter !== undefined
                ? `<tr style="background:#fffbeb;">
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700; color:#b45309;">रसीद के बाद शेष बकाया (Balance After Payment)</td>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; color:#b45309; font-family:monospace;">${formatCurrency(studentBalanceAfter)}</td>
                  </tr>`
                : ''
            }
          </tbody>
          <tfoot>
            <tr style="background:#ecfdf5; font-size:14px;">
              <td style="padding:10px 12px; border:1px solid #059669; font-weight:900; color:#065f46;">आज जमा कुल राशि (Total Paid Amount)</td>
              <td style="padding:10px 12px; border:1px solid #059669; text-align:right; font-weight:900; color:#065f46; font-family:monospace;">${formatCurrency(studentPaidAmount)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:24px; padding-top:12px; border-top:1px dashed #cbd5e1; font-size:11px;">
          <div>
            <p style="margin:0; color:#64748b;">Collected By: ${rec.collectedBy || 'School Office'}</p>
            <p style="margin:2px 0 0; color:#64748b;">Thank you for timely fee payment.</p>
          </div>
          <div style="text-align:center;">
            <div style="height:28px;"></div>
            <p style="margin:0; font-weight:800; color:#0B1D51; border-top:1px solid #0B1D51; padding-top:4px;">हस्ताक्षर एवं सील (Authorized Signatory)</p>
          </div>
        </div>
        ${
          rec.remarks?.trim()
            ? `<div style="margin-top:14px; padding:9px 12px; border-radius:10px; border:1.5px dashed #0B1D51; background:#FFFBEB; color:#0F172A; font-size:11.5px; line-height:1.5;">
                <div style="font-weight:900; color:#0B1D51; margin-bottom:3px; font-size:11px;">📝 भुगतान विवरण / अभिभावक हिसाब नोट (Payment Note &amp; Description):</div>
                <div style="white-space:pre-wrap; word-break:break-word; font-weight:600;">${rec.remarks
                  .trim()
                  .replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')}</div>
              </div>`
            : ''
        }
      </div>
    `;
    printHtmlDocument(`Fee_Receipt_${rec.receiptNo}_${currentStudent.firstName}`, html, {
      orientation: 'PORTRAIT',
      perPage: 1,
    });
  };

  const openReceiptForOnlineRequest = (
    req: OnlineFeePaymentRequest,
    mode: 'preview' | 'print'
  ) => {
    if (!currentStudent) return;
    const matched = feeStats.receipts.find(
      ({ record }) =>
        (req.generatedFeeRecordId && record.id === req.generatedFeeRecordId) ||
        (req.generatedReceiptNo && record.receiptNo === req.generatedReceiptNo) ||
        (req.utrNumber && record.remarks?.includes(req.utrNumber))
    );

    const record: FeeRecord = matched?.record || {
      id: req.generatedFeeRecordId || req.id,
      studentId: req.studentId,
      studentName: req.studentName,
      admissionNo: req.admissionNo,
      className: req.className,
      receiptNo: req.generatedReceiptNo || req.requestNo,
      amount: req.amount,
      feeType: req.feeMonthsNote?.trim() || 'Online UPI School Fee',
      paymentMode: req.paymentApp === 'Bank Transfer (NEFT/IMPS)' ? 'BANK_TRANSFER' : 'UPI',
      paymentDate: req.paidDate,
      academicYear: req.academicYear || activeSession,
      status: 'PAID',
      remarks: `Online ${req.paymentApp} · UTR: ${req.utrNumber} · Req: ${req.requestNo}`,
      collectedBy: req.reviewedBy || 'School Office (Online Verified)',
      tuitionAmount: req.amount,
      grossAmount: req.amount,
    };
    const studentPaidAmount = matched ? matched.studentPaidAmount : Number(req.amount || 0);
    const studentBalanceAfter =
      matched?.studentBalanceAfter !== undefined ? matched.studentBalanceAfter : feeStats.balanceDue;

    if (mode === 'print') {
      handlePrintSingleReceipt(record, studentPaidAmount, studentBalanceAfter);
      return;
    }

    setPreviewReceipt({
      record,
      studentPaidAmount,
      studentBalanceAfter,
      onlineReq: req,
    });
  };

  const handleDownloadPreviewReceiptPdf = async () => {
    if (!previewReceipt || !receiptPreviewRef.current || !currentStudent) return;
    setDownloadingReceiptPdf(true);
    try {
      const safeNo = (previewReceipt.record.receiptNo || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
      await saveElementToPdf(
        receiptPreviewRef.current,
        `Fee_Receipt_${safeNo}_${currentStudent.firstName}`
      );
    } finally {
      setDownloadingReceiptPdf(false);
    }
  };

  const handleDownloadPreviewReceiptJpeg = async () => {
    if (!previewReceipt || !receiptPreviewRef.current || !currentStudent) return;
    setDownloadingReceiptPdf(true);
    try {
      const safeNo = (previewReceipt.record.receiptNo || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
      await saveElementToJpeg(
        receiptPreviewRef.current,
        `Fee_Receipt_${safeNo}_${currentStudent.firstName}`
      );
    } finally {
      setDownloadingReceiptPdf(false);
    }
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !leaveReason.trim()) return;
    const item = {
      id: generateId('lv'),
      applicantType: 'STUDENT' as const,
      applicantId: currentStudent.id,
      applicantName: `${currentStudent.firstName} ${currentStudent.lastName}`,
      classOrRole: `${currentStudent.className}-${currentStudent.section}`,
      fromDate: leaveFrom,
      toDate: leaveTo,
      reason: leaveReason.trim(),
      status: 'PENDING' as const,
      createdAt: todayIso(),
    };
    updateAcademicOps((prev) => ({
      ...prev,
      leaveRequests: [item, ...prev.leaveRequests],
    }));
    setLeaveReason('');
    setLeaveNotice(
      lang === 'hi'
        ? '✅ आपका अवकाश आवेदन विद्यालय कार्यालय को भेज दिया गया है।'
        : '✅ Your leave application has been submitted to the school office.'
    );
    setTimeout(() => setLeaveNotice(null), 5000);
  };

  const displayLoginId =
    currentStudent?.admissionNo ||
    member?.loginId ||
    member?.authEmailKey ||
    user?.email ||
    'STU-ID';

  const sessions = coreDirectory.sessions?.length
    ? coreDirectory.sessions
    : [
        { id: 's1', name: '2025-26', isActive: false },
        { id: 's2', name: '2026-27', isActive: true },
      ];

  const playPortalClick = () => {
    try {
      websiteSoundEngine.playClick('primary');
    } catch {
      // Ignore audio errors
    }
  };

  const getAllowedSubMenusForTab = (tabId: string) => {
    const stuPerms = accessControl.permissions?.STUDENT || [];
    return (STUDENT_SUB_MENUS[tabId] || []).filter(
      (sub) => !stuPerms.includes(`!sub:${tabId}:${sub.id}`)
    );
  };

  const navigateToStudentMenu = (tabId: string, subMenuId?: string) => {
    playPortalClick();
    setSiblingViewMode('INDIVIDUAL');
    setActiveTab(tabId);
    setExpandedMenuId(tabId);
    const subMenus = getAllowedSubMenusForTab(tabId);
    const resolvedSub = subMenuId || subMenus[0]?.id || 'main_dashboard';
    setActiveSubMenuId(resolvedSub);
    setMobileDrawerOpen(false);
    window.setTimeout(() => {
      const targetEl = document.getElementById(`stu-sub-${resolvedSub}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
  };

  const activeMainTabMeta =
    allowedStudentTabs.find((t) => t.id === activeTab) || allowedStudentTabs[0];
  const activeTabSubMenus = getAllowedSubMenusForTab(activeTab);
  const activeSubMenuMeta =
    activeTabSubMenus.find((s) => s.id === activeSubMenuId) || activeTabSubMenus[0];

  return (
    <div className="mmps-royal-erp-shell mmps-cashbook-canvas h-screen w-full max-w-[100vw] overflow-hidden text-slate-900 flex flex-col">
      {/* Top Royal Accent Strip */}
      <div className="h-2 shrink-0 bg-gradient-to-r from-[#5e1410] via-[#f5c46b] to-[#c95615] no-print" />

      {/* Top Student Portal Header Bar Locked Inside Visible Screen: 3-Line Menu Toggle + Session + Language + User Photo, Role, ID & Logout */}
      <header className="w-full max-w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b-2 border-[#dfc79c] dark:border-slate-700 px-2.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm shrink-0 z-30 no-print overflow-x-hidden">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {/* 3-Line Hamburger Menu Button (मेनू व सब-मेनू टॉगल) */}
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) {
                setMobileDrawerOpen((prev) => !prev);
              } else {
                setSidebarOpen((prev) => !prev);
              }
            }}
            title={
              lang === 'hi'
                ? 'मेनू और सब-मेनू खोलें / बंद करें (Toggle Menu & Sub-Menus)'
                : 'Open / Close Menu & Sub-Menus'
            }
            className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#0B1D51] via-[#132C7A] to-slate-950 text-amber-200 border border-amber-300/80 cursor-pointer shrink-0 transition-all"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[11px] sm:text-xs font-extrabold">
              {lang === 'hi' ? 'मेनू' : 'Menu'}
            </span>
          </button>

          {/* Student Portal Back / Next Navigation Buttons */}
          <div
            className="inline-flex items-center rounded-full border border-[#dfc79c] bg-[#fdf7e9] p-0.5 shrink-0 shadow-2xs"
            role="group"
            aria-label={lang === 'hi' ? 'पिछली व अगली स्क्रीन' : 'Back and Next Screen'}
          >
            <button
              type="button"
              disabled={!canStuGoBack}
              onClick={() => {
                playPortalClick();
                handleStuBack();
              }}
              title={lang === 'hi' ? 'पिछली स्क्रीन (Alt + ←)' : 'Previous Screen (Alt + ←)'}
              className={`mmps-no-3d inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                canStuGoBack
                  ? 'text-[#7a1e14] hover:bg-[#7a1e14] hover:text-amber-100 cursor-pointer'
                  : 'text-slate-400 cursor-not-allowed'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'hi' ? 'पीछे' : 'Back'}</span>
            </button>
            <span className="w-px h-4 bg-[#dfc79c]" />
            <button
              type="button"
              disabled={!canStuGoForward}
              onClick={() => {
                playPortalClick();
                handleStuForward();
              }}
              title={lang === 'hi' ? 'अगली स्क्रीन (Alt + →)' : 'Next Screen (Alt + →)'}
              className={`mmps-no-3d inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                canStuGoForward
                  ? 'text-[#7a1e14] hover:bg-[#7a1e14] hover:text-amber-100 cursor-pointer'
                  : 'text-slate-400 cursor-not-allowed'
              }`}
            >
              <span className="hidden sm:inline">{lang === 'hi' ? 'आगे' : 'Next'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          <div className="mmps-keep-light w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white p-0.5 border-2 border-amber-400 shadow-2xs shrink-0 overflow-hidden">
            <img
              src={docLogo}
              alt="Madani Memorial Public School Logo"
              className="w-full h-full rounded-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="sr-only">
                {lang === 'hi'
                  ? 'मदनी मेमोरियल पब्लिक स्कूल — छात्र पोर्टल'
                  : 'MADANI MEMORIAL PUBLIC SCHOOL — STUDENT PORTAL'}
              </h1>
              <div className="mmps-keep-light bg-white rounded-lg px-1.5 py-0.5 border border-amber-300 shadow-2xs shrink min-w-0 overflow-hidden">
                <img
                  src={schoolLogo}
                  alt="Madani Memorial Public School"
                  style={getHeaderBarBannerStyle(brandSizing)}
                  className="block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#ef4444] via-[#D90429] to-[#9b031d] text-white border border-amber-300/80 text-[10px] font-extrabold shrink-0 shadow-2xs">
                <GraduationCap className="w-3 h-3 text-amber-200" />
                <span>{lang === 'hi' ? 'छात्र पोर्टल' : 'Student Portal'}</span>
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-600 font-semibold truncate mt-0.5">
              {coreDirectory.settings.address}, {coreDirectory.settings.district} (M.P.)
            </p>
          </div>
        </div>

        {/* Right Side (Always Visible on Main Screen): Session + Language + Student Photo, Name, Role, ID & Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end ml-auto">
          {/* Academic Session Selector */}
          <div className="flex items-center gap-1 bg-[#fdf7e9] border border-[#dfc79c] rounded-full px-2.5 py-1 shrink-0">
            <label
              htmlFor="student-session-select"
              className="text-[11px] font-extrabold text-[#7a1e14] whitespace-nowrap"
            >
              {lang === 'hi' ? 'सत्र:' : 'Session:'}
            </label>
            <select
              id="student-session-select"
              value={activeSession}
              onChange={(e) => setActiveSession(e.target.value)}
              className="text-xs font-mono font-extrabold bg-transparent text-[#0018A8] focus:outline-none cursor-pointer"
            >
              {sessions.map((s, idx) => (
                <option key={s.id || `stu_sess_${idx}`} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bilingual Language Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 bg-[#fdf7e9] border border-[#dfc79c] rounded-full shrink-0">
            <button
              type="button"
              onClick={() => {
                playPortalClick();
                setLang('en');
              }}
              className={`mmps-no-3d px-2.5 py-1 text-[11px] sm:text-xs font-extrabold rounded-full cursor-pointer transition-all ${
                lang === 'en'
                  ? 'mmps-btn-3d-sm bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white'
                  : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => {
                playPortalClick();
                setLang('hi');
              }}
              className={`mmps-no-3d px-2.5 py-1 text-[11px] sm:text-xs font-extrabold rounded-full cursor-pointer transition-all ${
                lang === 'hi'
                  ? 'mmps-btn-3d-sm bg-gradient-to-b from-[#fb7185] via-[#D90429] to-[#881337] text-white'
                  : 'text-slate-600'
              }`}
            >
              हिन्दी
            </button>
          </div>

          {/* Day / Dark Mode Toggle for Student Portal */}
          <button
            type="button"
            onClick={() => {
              playPortalClick();
              toggleColorMode();
            }}
            title={
              isDark
                ? lang === 'hi'
                  ? 'डे मोड (Light Mode) चालू करें'
                  : 'Switch to Day Mode'
                : lang === 'hi'
                ? 'डार्क मोड (Dark Mode) चालू करें'
                : 'Switch to Dark Mode'
            }
            className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-black cursor-pointer whitespace-nowrap shrink-0 transition-all ${
              isDark
                ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border-amber-200'
                : 'bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 text-amber-300 border-slate-500'
            }`}
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {isDark
                ? lang === 'hi'
                  ? 'डे मोड'
                  : 'Day'
                : lang === 'hi'
                ? 'डार्क मोड'
                : 'Dark'}
            </span>
          </button>

          {/* User Photo + Name + Role + Login ID + Top Logout Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-[#fff8e6] via-white to-[#fdf2f4] dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-[#dfc79c] dark:border-slate-700 rounded-full px-2 py-1 shadow-2xs shrink-0 max-w-full">
            {studentPhoto ? (
              <img
                src={studentPhoto}
                alt={currentStudent?.firstName || 'Student'}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border-2 border-[#0018A8] shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#0018A8] to-[#D90429] text-white text-xs font-black flex items-center justify-center shrink-0">
                {(
                  currentStudent?.firstName ||
                  member?.displayName ||
                  user?.displayName ||
                  'S'
                )[0].toUpperCase()}
              </div>
            )}

            <div className="text-left leading-tight min-w-0">
              <p className="text-[11px] sm:text-xs font-extrabold text-[#0B1D51] truncate max-w-[110px] sm:max-w-[150px]">
                {currentStudent
                  ? `${currentStudent.firstName} ${currentStudent.lastName}`
                  : member?.displayName || user?.displayName || 'Student'}
              </p>
              <div className="flex items-center gap-1 flex-wrap mt-0.5">
                <span className="px-1.5 py-0.2 rounded-full bg-[#0018A8] text-white text-[9px] sm:text-[10px] font-extrabold uppercase">
                  {userRole}
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono font-bold text-[#D90429] truncate max-w-[100px] sm:max-w-[130px]">
                  ID: {displayLoginId}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-red-800 text-white border border-rose-200/80 text-[11px] sm:text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'hi' ? 'लॉगआउट' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body Flex Wrapper: Left 3-Line Collapsible Menu + Sub-Menu Sidebar & Right Main Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Mobile Backdrop for 3-Line Menu Drawer */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden no-print"
            onClick={() => setMobileDrawerOpen(false)}
          />
        )}

        {/* Left Sidebar Navigation with Collapsible Menus & Sub-Menus */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-76 bg-gradient-to-b from-[#061236] via-[#0B1D51] to-[#132C7A] text-white flex flex-col shrink-0 transition-all duration-200 ease-in-out no-print shadow-2xl lg:shadow-lg border-r border-blue-900/60 ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          } ${
            sidebarOpen
              ? 'lg:translate-x-0 lg:w-76'
              : 'lg:-translate-x-full lg:w-0 lg:overflow-hidden lg:border-r-0'
          }`}
        >
          {/* Sidebar Header */}
          <div className="p-3.5 border-b border-white/15 flex items-center justify-between gap-2 bg-white/5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-black tracking-wide text-amber-300 uppercase truncate">
                  {lang === 'hi' ? 'छात्र मेनू व सब-मेनू' : 'STUDENT MENU & SUB-MENU'}
                </h2>
                <p className="text-[10px] text-blue-200 truncate">
                  {currentStudent
                    ? `${currentStudent.firstName} (${currentStudent.className}-${currentStudent.section})`
                    : displayLoginId}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                if (window.innerWidth >= 1024) setSidebarOpen(false);
              }}
              className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Expandable Multi-Color 3D Glossy Menu & Sub-Menu List (Matching Admin/Staff ERP) */}
          <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-2">
            {linkedSiblings.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  playPortalClick();
                  setSiblingViewMode('COMBINED');
                  setMobileDrawerOpen(false);
                }}
                className={`mmps-btn-3d-sm mmps-no-3d w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-full text-left text-xs font-black transition-all cursor-pointer border bg-gradient-to-b ${
                  siblingViewMode === 'COMBINED'
                    ? 'from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] ring-2 ring-amber-300 shadow-md'
                    : 'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/80'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {lang === 'hi'
                      ? `कंबाइन परिवार व्यू (${linkedSiblings.length} बच्चे)`
                      : `Combined Family (${linkedSiblings.length})`}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-[10px] font-mono">ALL</span>
              </button>
            )}
            {allowedStudentTabs.map((tab, tabIdx) => {
              const Icon = tab.icon;
              const isActive = siblingViewMode === 'INDIVIDUAL' && activeTab === tab.id;
              const subMenus = getAllowedSubMenusForTab(tab.id);
              const isExpanded = expandedMenuId === tab.id || isActive;
              const navTheme =
                STUDENT_MAIN_NAV_THEMES[tab.id] || STUDENT_MAIN_NAV_THEMES.student_overview;

              return (
                <div key={tab.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      playPortalClick();
                      setSiblingViewMode('INDIVIDUAL');
                      setActiveTab(tab.id);
                      setExpandedMenuId((prev) => (prev === tab.id ? null : tab.id));
                      if (subMenus.length > 0) {
                        setActiveSubMenuId(subMenus[0].id);
                      }
                    }}
                    className={`mmps-no-3d w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-all cursor-pointer ${
                      isActive
                        ? `mmps-btn-3d-sm ${navTheme.activeGrad} text-white font-extrabold ring-1 ring-amber-300/80 border border-white/30`
                        : 'text-blue-100 hover:bg-white/10 hover:text-white font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : navTheme.iconBg
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                      </span>
                      <span className="truncate leading-snug">
                        {lang === 'hi' ? tab.labelHi : tab.labelEn}
                      </span>
                    </div>
                    {subMenus.length > 0 &&
                      (isExpanded ? (
                        <ChevronDown className="w-4 h-4 shrink-0 opacity-90" />
                      ) : (
                        <ChevronRight className="w-4 h-4 shrink-0 opacity-75" />
                      ))}
                  </button>

                  {/* Collapsible Multi-Color Website-Style 3D Glossy Sub-Menu Pills */}
                  {subMenus.length > 0 && isExpanded && (
                    <div className="ml-3 pl-2.5 border-l-2 border-amber-400/65 space-y-1.5 py-1.5">
                      {subMenus.map((sub, subIdx) => {
                        const isSubActive = isActive && activeSubMenuId === sub.id;
                        const subPalette =
                          STUDENT_SIDEBAR_SUB_PALETTES[
                            (tabIdx * 2 + subIdx) % STUDENT_SIDEBAR_SUB_PALETTES.length
                          ];
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => navigateToStudentMenu(tab.id, sub.id)}
                            className={`mmps-btn-3d-sm mmps-no-3d w-full text-left px-3 py-1.5 rounded-full text-[11px] transition-all cursor-pointer flex items-center justify-between gap-1.5 bg-gradient-to-b border ${
                              isSubActive
                                ? 'from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] font-black ring-2 ring-amber-300 shadow-md scale-[1.02]'
                                : `${subPalette} font-bold opacity-90 hover:opacity-100`
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isSubActive ? 'bg-[#7a1e14] ring-2 ring-white/80' : 'bg-white/85'
                                }`}
                              />
                              <span className="truncate">
                                {lang === 'hi' ? sub.labelHi : sub.labelEn}
                              </span>
                            </span>
                            <ChevronRight className="w-3 h-3 shrink-0 opacity-85" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Sidebar Footer Logout */}
          <div className="p-3 border-t border-white/15 bg-black/25 space-y-2">
            <button
              type="button"
              onClick={signOut}
              className="mmps-btn-3d-sm mmps-no-3d w-full py-2 px-3 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-red-800 text-white border border-rose-200/70 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'hi' ? 'पोर्टल से लॉगआउट करें' : 'Logout from Portal'}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area with full 2D horizontal + vertical touch scroll support */}
        <main className="mmps-scroll-2d flex-1 min-h-0 w-full overflow-x-auto overflow-y-auto">
          <div className="max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {!currentStudent ? (
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center space-y-4 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#0B1D51]">
              {syncStatus === 'syncing'
                ? lang === 'hi'
                  ? '⏳ Cloud से छात्र रिकॉर्ड लोड हो रहा है...'
                  : '⏳ Syncing Student Record from Cloud...'
                : lang === 'hi'
                ? 'छात्र रिकॉर्ड अभी इस डिवाइस में सिंक नहीं हुआ है'
                : 'Student Profile Not Synced Yet'}
            </h2>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              {lang === 'hi'
                ? `आपकी लॉगिन आईडी (${displayLoginId}) के लिए ताज़ा छात्र डेटा Cloud से लोड किया जा रहा है। कृपया नीचे "Cloud से रिफ्रेश करें" बटन दबाएँ।`
                : `Fetching latest record for Login ID (${displayLoginId}) from Cloud. Please click Refresh below.`}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void reconnectAndPullSync()}
                className="px-4 py-2 rounded-xl bg-[#0B1D51] hover:bg-indigo-900 text-white text-xs font-black shadow cursor-pointer"
              >
                {lang === 'hi' ? '🔄 Cloud से रिफ्रेश करें' : '🔄 Refresh from Cloud'}
              </button>
              <button
                type="button"
                onClick={signOut}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow cursor-pointer"
              >
                {lang === 'hi' ? 'लॉगआउट' : 'Logout'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 1-CLICK SIBLING PROFILE SWITCHER + COMBINED FAMILY VIEW BAR */}
            {linkedSiblings.length > 1 && (
              <div className="mmps-cashbook-header text-white rounded-2xl p-3.5 sm:p-4 shadow-md border-2 border-[#f5c46b]/80 no-print space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#4a1806] flex items-center justify-center font-black shrink-0 shadow">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs sm:text-sm font-black text-amber-200">
                          {lang === 'hi'
                            ? `👨‍👩‍👧‍👦 सिंक किए गए भाई-बहन (Synced Siblings) — कुल ${linkedSiblings.length} बच्चे`
                            : `👨‍👩‍👧‍👦 Synced Siblings — ${linkedSiblings.length} Linked Children`}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-[10px] font-extrabold text-emerald-100">
                          {lang === 'hi'
                            ? '🔗 एक ही आईडी पर सभी बच्चे सिंक'
                            : '🔗 Unified Family Sync'}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-100/90">
                        {lang === 'hi'
                          ? 'सभी बच्चों की संयुक्त स्थिति (Combined) देखें या किसी भी बच्चे पर क्लिक करके अलग-अलग पूरा डैशबोर्ड खोलें:'
                          : 'View Combined Family Status for all children together or click any child to switch individual dashboards:'}
                      </p>
                    </div>
                  </div>

                  {/* Mode Switch + One-by-One Prev/Next Stepper */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playPortalClick();
                        setSiblingViewMode('COMBINED');
                      }}
                      className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border bg-gradient-to-b ${
                        siblingViewMode === 'COMBINED'
                          ? 'from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] ring-2 ring-amber-300 shadow-lg'
                          : 'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/80'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? `कंबाइन व्यू (सभी ${linkedSiblings.length} बच्चे)`
                          : `Combined View (All ${linkedSiblings.length})`}
                      </span>
                    </button>

                    <div className="inline-flex items-center rounded-full bg-black/30 border border-amber-300/40 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          playPortalClick();
                          handleStepSibling(-1);
                        }}
                        className="mmps-no-3d px-2.5 py-1 rounded-full hover:bg-white/15 text-[11px] font-black text-amber-200 cursor-pointer"
                        title={lang === 'hi' ? 'पिछला बच्चा' : 'Previous Child'}
                      >
                        ◀ {lang === 'hi' ? 'पिछला' : 'Prev'}
                      </button>
                      <span className="px-2 text-[10px] font-mono font-black text-white">
                        {siblingViewMode === 'COMBINED'
                          ? `ALL (${linkedSiblings.length})`
                          : `${currentSiblingIdx + 1}/${linkedSiblings.length}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playPortalClick();
                          handleStepSibling(1);
                        }}
                        className="mmps-no-3d px-2.5 py-1 rounded-full hover:bg-white/15 text-[11px] font-black text-amber-200 cursor-pointer"
                        title={lang === 'hi' ? 'अगला बच्चा' : 'Next Child'}
                      >
                        {lang === 'hi' ? 'अगला' : 'Next'} ▶
                      </button>
                    </div>
                  </div>
                </div>

                {/* Individual Child Quick-Switch Glossy 3D Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
                  {linkedSiblings.map((sib, sibIdx) => {
                    const isSelected =
                      siblingViewMode === 'INDIVIDUAL' && sib.id === currentStudent.id;
                    const sibPhoto = resolveMediaUri(
                      sib.photoUrl,
                      mediaCache,
                      undefined,
                      sib.id || sib.admissionNo
                    );
                    const sibPalette =
                      STUDENT_GLOSSY_MIX_PALETTES[sibIdx % STUDENT_GLOSSY_MIX_PALETTES.length];
                    return (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => {
                          playPortalClick();
                          setSelectedSiblingId(sib.id);
                          setSiblingViewMode('INDIVIDUAL');
                        }}
                        className={`mmps-btn-3d-sm mmps-no-3d flex items-center gap-2.5 px-3.5 py-1.5 rounded-full text-left transition-all cursor-pointer border bg-gradient-to-b ${
                          isSelected
                            ? 'from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] font-black ring-2 ring-amber-300 shadow-lg scale-[1.02]'
                            : `${sibPalette} font-bold opacity-92 hover:opacity-100`
                        }`}
                      >
                        {sibPhoto ? (
                          <img
                            src={sibPhoto}
                            alt={sib.firstName}
                            className="w-7 h-7 rounded-full object-cover border border-white/80 bg-white shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                              isSelected
                                ? 'bg-[#7a1e14] text-amber-200'
                                : 'bg-white/20 text-white'
                            }`}
                          >
                            {(sib.firstName || 'S')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="leading-tight">
                          <div className="text-xs font-black">
                            {sib.firstName} {sib.lastName}
                          </div>
                          <div
                            className={`text-[10px] font-mono ${
                              isSelected ? 'text-[#4a1806] font-extrabold' : 'opacity-90'
                            }`}
                          >
                            {sib.className}-{sib.section} · ID: {sib.admissionNo}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* COMBINED FAMILY VIEW vs INDIVIDUAL CHILD DASHBOARD */}
            {linkedSiblings.length > 1 && siblingViewMode === 'COMBINED' ? (
              <CombinedSiblingsDashboard
                lang={lang}
                activeSession={activeSession}
                siblings={linkedSiblings}
                studentsData={studentsData}
                coreDirectory={coreDirectory}
                financeData={financeData}
                academicOps={academicOps}
                mediaCache={mediaCache}
                schoolLogo={schoolLogo}
                onSelectChild={(studentId, targetTab) => {
                  playPortalClick();
                  setSelectedSiblingId(studentId);
                  setSiblingViewMode('INDIVIDUAL');
                  if (targetTab) {
                    navigateToStudentMenu(targetTab);
                  }
                }}
              />
            ) : (
              <>
              {/* ROYAL HERITAGE STUDENT PORTAL WORKSPACE (Exact Income & Expenses Style + 6 Stitched KPIs + Glossy Multi-Color Menus & Sub-Menus) */}
              <div className="mmps-cashbook-canvas mmps-royal-module-workspace rounded-2xl border border-[#e7d4b3] p-2.5 sm:p-4 space-y-3.5 relative overflow-hidden">
                {/* Subtle decorative royal sparkles matching Admin/Staff Cashbook & Module Hubs */}
                <div className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-15 no-print" aria-hidden="true">
                  <span className="mmps-coin-float absolute top-20 left-[12%] text-amber-600 font-black text-base">✦</span>
                  <span className="mmps-coin-float absolute top-36 right-[18%] text-emerald-600 font-black text-base" style={{ animationDelay: '1.6s' }}>✦</span>
                </div>

                {/* 1. ROYAL HERITAGE HEADER BAR (Identical to Admin/Staff Income & Expenses Modules) */}
                <div className="mmps-cashbook-header relative z-10 rounded-xl px-3.5 py-2.5 border border-[#f5c46b]/55 shadow-md flex flex-wrap items-center justify-between gap-2.5 text-white no-print">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {activeTab !== 'student_overview' && (
                      <button
                        type="button"
                        onClick={() => navigateToStudentMenu('student_overview', 'main_dashboard')}
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-[#7a1e14]" />
                        <span>{lang === 'hi' ? 'मुख्य डैशबोर्ड' : 'Main Dashboard'}</span>
                      </button>
                    )}
                    <div className="w-10 h-10 rounded-full bg-white p-0.5 border-2 border-amber-300 shadow-sm shrink-0 overflow-hidden">
                      <img
                        src={docLogo}
                        alt="School Crest"
                        className="w-full h-full rounded-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-royal-en text-sm sm:text-base font-black tracking-wide text-amber-100 leading-tight truncate">
                        {lang === 'hi'
                          ? activeMainTabMeta?.labelHi || 'छात्र डैशबोर्ड'
                          : activeMainTabMeta?.labelEn || 'STUDENT PORTAL HUB'}
                      </h2>
                      <p className="text-[10.5px] font-semibold text-amber-100/90 truncate">
                        {currentStudent.firstName} {currentStudent.lastName} ({currentStudent.className}-{currentStudent.section})
                        {activeSubMenuMeta
                          ? ` · ${lang === 'hi' ? activeSubMenuMeta.labelHi : activeSubMenuMeta.labelEn}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-bold text-amber-50 whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5 text-amber-300" />
                      <span>{lang === 'hi' ? `सत्र: ${activeSession}` : `Session: ${activeSession}`}</span>
                    </span>
                    <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-mono font-bold text-amber-50 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 text-amber-300" />
                      <span>{formattedTodayPill}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playPortalClick();
                        if (window.innerWidth < 1024) {
                          setMobileDrawerOpen((prev) => !prev);
                        } else {
                          setSidebarOpen((prev) => !prev);
                        }
                      }}
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border border-emerald-200/80 text-[11px] font-black cursor-pointer whitespace-nowrap"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'सभी मेनू' : 'All Menus'}</span>
                    </button>
                  </div>
                </div>

                {/* 2. PERSISTENT 6 STITCHED-BORDER COLORFUL KPI CARDS (Exact Income & Expenses Continuity) */}
                <div className="relative z-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => navigateToStudentMenu('student_attendance', 'att_summary')}
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#17969e] to-[#0e6b73]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>📊</span>
                      <span className="truncate">{lang === 'hi' ? 'उपस्थिति %' : 'Attendance %'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {attendanceStats.percentage}%
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToStudentMenu('student_fees', 'fee_receipts')}
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#1ca460] to-[#117341]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>💰</span>
                      <span className="truncate">{lang === 'hi' ? 'जमा फीस' : 'Paid Fee'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {formatCurrency(feeStats.totalPaid)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToStudentMenu('student_fees', 'fee_ledger')}
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#d9365f] to-[#a81c40]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>⏳</span>
                      <span className="truncate">{lang === 'hi' ? 'शेष बकाया' : 'Balance Due'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {formatCurrency(feeStats.balanceDue)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToStudentMenu('student_report_card', 'result_marks')}
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#8b40c9] to-[#632499]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>{canViewPortalResult ? '🏆' : '🔒'}</span>
                      <span className="truncate">{lang === 'hi' ? 'परीक्षा रिजल्ट' : 'Exam Result'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {canViewPortalResult
                        ? examData.percentage > 0
                          ? `${examData.percentage}% (${examData.grade})`
                          : '—'
                        : lang === 'hi'
                        ? 'ऑनलाइन पोर्टल'
                        : 'Online Portal'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToStudentMenu('student_homework', 'hw_daily')}
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#2f66cc] to-[#1c4496]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>📚</span>
                      <span className="truncate">{lang === 'hi' ? 'गृहकार्य पूर्ण' : 'Homework'}</span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {completedClassHwCount}/{classHomework.length}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigateToStudentMenu(
                        studentBusRoute ? 'student_bus_tracking' : 'student_homework',
                        studentBusRoute ? 'bus_live_map' : 'hw_leave_notice'
                      )
                    }
                    className="mmps-stitched-kpi text-center px-2.5 py-2.5 text-white cursor-pointer bg-gradient-to-b from-[#e0a224] to-[#b57a0d]"
                  >
                    <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                      <span>{studentBusRoute ? '🚌' : '📢'}</span>
                      <span className="truncate">
                        {studentBusRoute
                          ? lang === 'hi'
                            ? 'लाइव बस रूट'
                            : 'Live Bus'
                          : lang === 'hi'
                          ? 'स्कूल नोटिस'
                          : 'Notices'}
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                      {studentBusRoute ? studentBusRoute.routeName : `${studentNotices.length}`}
                    </div>
                  </button>
                </div>

                {/* 3. MULTI-COLOR MIXED WEBSITE-STYLE 3D GLOSSY MAIN MENU + SUB-MENU RIBBON */}
                <div className="relative z-10 bg-white/95 border-2 border-[#dfc79c] rounded-2xl p-2.5 sm:p-3 shadow-sm space-y-2.5 no-print">
                  {/* Main Menu Glossy Mixed-Color Buttons */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#efe0c2]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
                        <span className="text-xs sm:text-sm font-black text-[#7a1e14] truncate">
                          {lang === 'hi'
                            ? 'छात्र पोर्टल मुख्य मेन्यू (Main Menu Tabs)'
                            : 'Student Portal Main Menu Tabs'}
                        </span>
                      </div>
                      <span className="text-[10.5px] font-extrabold text-[#9b6a24]">
                        {lang === 'hi'
                          ? `${allowedStudentTabs.length} मुख्य मेन्यू · ${activeTabSubMenus.length} उप-मेन्यू`
                          : `${allowedStudentTabs.length} Menus · ${activeTabSubMenus.length} Sub-Menus`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {allowedStudentTabs.map((tab, idx) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        const palette =
                          STUDENT_GLOSSY_MIX_PALETTES[idx % STUDENT_GLOSSY_MIX_PALETTES.length];
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => navigateToStudentMenu(tab.id)}
                            className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b border text-[11px] sm:text-xs font-black cursor-pointer whitespace-nowrap transition-all ${palette} ${
                              isActive
                                ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#fdf7e9] scale-[1.03] brightness-110'
                                : 'opacity-90 hover:opacity-100'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                            {isActive && (
                              <span
                                className="w-2 h-2 rounded-full bg-amber-200 ring-2 ring-white/80 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Main Menu's Multi-Color Mixed 3D Glossy Sub-Menu Tabs */}
                  {activeTabSubMenus.length > 0 && (
                    <div className="pt-2 border-t border-[#efe0c2] space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-[#c98412] shrink-0" />
                          <span className="text-[11px] sm:text-xs font-black text-[#7a1e14] truncate">
                            {lang === 'hi'
                              ? `${activeMainTabMeta?.labelHi || ''} ▸ सभी उप-मेन्यू टैब (Sub-Menus)`
                              : `${activeMainTabMeta?.labelEn || ''} ▸ Sub-Menu Tabs`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {activeTabSubMenus.map((sub, subIdx) => {
                          const isCurrentSub = activeSubMenuId === sub.id;
                          const subPalette =
                            STUDENT_GLOSSY_MIX_PALETTES[
                              (subIdx + 3) % STUDENT_GLOSSY_MIX_PALETTES.length
                            ];
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => navigateToStudentMenu(activeTab, sub.id)}
                              className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b border text-[11px] font-black cursor-pointer whitespace-nowrap transition-all ${subPalette} ${
                                isCurrentSub
                                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#fdf7e9] scale-[1.03] brightness-110'
                                  : 'opacity-90 hover:opacity-100'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />
                              <span>{lang === 'hi' ? sub.labelHi : sub.labelEn}</span>
                              {isCurrentSub && (
                                <span
                                  className="w-2 h-2 rounded-full bg-amber-200 ring-2 ring-white/80 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. ROYAL HERITAGE FRAMED STUDENT WORKSPACE STAGE */}
                <div className="relative z-10 mmps-module-inner-stage bg-white/90 border-2 border-[#e2caa0] rounded-2xl p-2.5 sm:p-4 shadow-sm space-y-5">
            {/* TOP MAIN PAGE HERO: Left = Student Profile Photo & Complete Profile Info | Right = Official School Notice Board in BOTH Hindi & English */}
            <div id="stu-sub-main_dashboard" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* LEFT COLUMN (5 Cols): Student Profile Photo + Complete Profile Information */}
              <div className="lg:col-span-5 bg-gradient-to-br from-[#061236] via-[#0B1D51] to-[#132C7A] text-white rounded-2xl p-5 shadow-lg border-2 border-amber-400/80 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      <div className="relative">
                        {studentPhoto ? (
                          <img
                            src={studentPhoto}
                            alt={`${currentStudent.firstName} ${currentStudent.lastName}`}
                            className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl object-cover border-3 border-amber-400 shadow-md bg-white"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl bg-gradient-to-br from-amber-400 to-[#D90429] text-slate-950 font-black text-3xl flex flex-col items-center justify-center border-3 border-white shadow-md">
                            <UserIcon className="w-10 h-10 mb-1" />
                            <span className="text-xs font-extrabold">PHOTO</span>
                          </div>
                        )}
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-black whitespace-nowrap shadow">
                          Roll: {currentStudent.rollNo || '—'}
                        </span>
                      </div>
                      {canEditStudentProfile && (
                        <label className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-amber-300/40 text-[10px] font-extrabold cursor-pointer transition-colors no-print">
                          <Camera className="w-3 h-3" />
                          <span>
                            {photoUploading
                              ? '...'
                              : studentPhoto
                              ? lang === 'hi'
                                ? 'फोटो बदलें'
                                : 'Change Photo'
                              : lang === 'hi'
                              ? 'फोटो लगाएं'
                              : 'Upload Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) void handlePortalPhotoUpload(file);
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <div className="text-center sm:text-left space-y-1.5 min-w-0 flex-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-amber-300 text-[11px] font-extrabold">
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'hi' ? 'लॉगिन ID (मोबाइल):' : 'Login ID (Mobile):'}{' '}
                          <strong className="font-mono text-white">
                            {extractValid10DigitMobile(currentStudent.guardianPhone) || currentStudent.admissionNo}
                          </strong>
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                        {currentStudent.firstName} {currentStudent.lastName}
                      </h2>
                      <p className="text-xs sm:text-sm text-amber-300 font-extrabold">
                        {lang === 'hi' ? 'कक्षा एवं वर्ग:' : 'Class & Section:'}{' '}
                        {currentStudent.className} - {currentStudent.section}
                      </p>
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-1 text-[11px] text-blue-100">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10">
                          <MapPin className="w-3 h-3 text-amber-300" />
                          {feeStats.villageName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 font-mono">
                          <Phone className="w-3 h-3 text-emerald-300" />
                          {currentStudent.guardianPhone || '—'}
                        </span>
                      </div>

                      {/* Self-service Profile Edit & Change Password Quick Actions (Super Admin Controlled) */}
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-2 no-print">
                        {canEditStudentProfile ? (
                          <button
                            type="button"
                            onClick={openStudentProfileEditor}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer shadow-xs"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'प्रोफाइल बदलें' : 'Edit Profile'}</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[10px] font-bold text-blue-200">
                            <Lock className="w-3 h-3 text-amber-300" />
                            <span>{lang === 'hi' ? 'प्रोफाइल एडिट बंद' : 'Profile Edit Locked'}</span>
                          </span>
                        )}

                        {canChangeStudentPassword ? (
                          <button
                            type="button"
                            onClick={openStudentPasswordEditor}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-black cursor-pointer shadow-xs"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[10px] font-bold text-blue-200">
                            <Lock className="w-3 h-3 text-rose-300" />
                            <span>{lang === 'hi' ? 'पासवर्ड बदलना बंद' : 'Password Change Locked'}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Profile Key Details Table inside Hero */}
                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/15 text-xs">
                    <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                      <span className="text-[10px] text-blue-200 block">
                        {lang === 'hi' ? 'पिता का नाम (Father)' : "Father's Name"}
                      </span>
                      <strong className="font-bold text-white truncate block">
                        {currentStudent.fatherName || '—'}
                      </strong>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                      <span className="text-[10px] text-blue-200 block">
                        {lang === 'hi' ? 'माता का नाम (Mother)' : "Mother's Name"}
                      </span>
                      <strong className="font-bold text-white truncate block">
                        {currentStudent.motherName || '—'}
                      </strong>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                      <span className="text-[10px] text-blue-200 block">
                        {lang === 'hi' ? 'जन्म तिथि (DOB)' : 'Date of Birth'}
                      </span>
                      <strong className="font-mono font-bold text-amber-300 truncate block">
                        {formatDateDMY(currentStudent.dob)}
                      </strong>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                      <span className="text-[10px] text-blue-200 block">
                        {lang === 'hi' ? 'समग्र ID (Samagra ID)' : 'Samagra SSSM ID'}
                      </span>
                      <strong className="font-mono font-bold text-emerald-300 truncate block">
                        {currentStudent.sssmId || '—'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-blue-200">
                  <span>
                    {lang === 'hi' ? 'शैक्षणिक सत्र:' : 'Academic Session:'}{' '}
                    <strong className="text-amber-300 font-mono">{activeSession}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-extrabold">
                    ● {currentStudent.status || 'ACTIVE'}
                  </span>
                </div>
              </div>

              {/* RIGHT COLUMN (7 Cols): Official School Notice Board in BOTH Hindi & English Simultaneously */}
              <div className="lg:col-span-7 bg-white border-2 border-amber-400 rounded-2xl p-4 sm:p-5 shadow-md flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b-2 border-amber-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D90429] to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                        <BellRing className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-[#0B1D51]">
                          📢 स्कूल सूचना पटल / OFFICIAL SCHOOL NOTICE BOARD
                        </h3>
                        <p className="text-[11px] font-bold text-slate-600">
                          विद्यालय द्वारा जारी आधिकारिक सूचनाएं (हिन्दी एवं English दोनों भाषाओं में)
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-[#D90429] text-xs font-extrabold border border-rose-200">
                      {studentNotices.length} {lang === 'hi' ? 'सूचनाएं (Notices)' : 'Notices'}
                    </span>
                  </div>

                  {/* Latest Notice Expanded + Older Notices Minimized in Clickable List */}
                  <div className="max-h-[520px] overflow-y-auto pr-1">
                    <PortalNoticeBoardList
                      notices={studentNotices}
                      settings={coreDirectory.settings}
                      mediaCache={mediaCache}
                      lang={lang}
                    />
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-semibold">
                    {lang === 'hi'
                      ? '💡 बाईं ओर ऊपर 3-लाइन (☰ मेनू) बटन से सभी मेनू और सब-मेनू खोलें।'
                      : '💡 Use the top-left 3-line (☰ Menu) button to open all Menus & Sub-Menus.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('student_homework')}
                    className="inline-flex items-center gap-1 font-extrabold text-[#0018A8] hover:text-[#D90429] cursor-pointer"
                  >
                    <span>
                      {lang === 'hi' ? 'सभी सूचनाएं व गृहकार्य देखें' : 'View All Notices & Homework'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Multi-Color Glossy Sub-Menu Quick Strip right above Tab Content */}
            {activeTabSubMenus.length > 0 && (
              <div className="bg-[#fffdf8] border border-[#e7d4b3] rounded-2xl p-2 shadow-2xs overflow-x-auto no-print">
                <div className="flex items-center gap-2 min-w-max">
                  {activeTabSubMenus.map((sub, subIdx) => {
                    const isSubActive = activeSubMenuId === sub.id;
                    const palette =
                      STUDENT_GLOSSY_MIX_PALETTES[
                        (subIdx + 5) % STUDENT_GLOSSY_MIX_PALETTES.length
                      ];
                    return (
                      <button
                        key={`quick_${sub.id}`}
                        type="button"
                        onClick={() => navigateToStudentMenu(activeTab, sub.id)}
                        className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${palette} ${
                          isSubActive
                            ? 'ring-2 ring-amber-400 ring-offset-1 scale-[1.02] brightness-110'
                            : 'opacity-88 hover:opacity-100'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-90" />
                        <span>{lang === 'hi' ? sub.labelHi : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 1: MAIN DASHBOARD (Attendance, Fees, Exam Result, Homework Summary + Menu/Sub-Menu Options + Profile & Digital QR ID Card) */}
            {activeTab === 'student_overview' && (
              <div className="space-y-6">
                {/* 4-CARD COLORFUL STUDENT DASHBOARD SUMMARY WITH LIVE LEVEL LINES */}
                {(() => {
                  const feePaidPct =
                    feeStats.netPayableTotal > 0
                      ? Math.min(100, Math.round((feeStats.totalPaid / feeStats.netPayableTotal) * 100))
                      : 100;
                  const hwDonePct =
                    classHomework.length > 0
                      ? Math.round((completedClassHwCount / classHomework.length) * 100)
                      : 0;
                  return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Card 1: Attendance Summary — Emerald */}
                  <div
                    onClick={() => setActiveTab('student_attendance')}
                    className="bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/40 border border-emerald-200 hover:border-emerald-400 rounded-2xl p-4 shadow-2xs cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-emerald-900">
                          1. उपस्थिति / Attendance
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <CalendarCheck className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-baseline justify-between">
                        <div className="text-2xl font-black font-mono tabular-nums text-emerald-800">
                          {attendanceStats.percentage}%
                        </div>
                        <span className="text-xs font-bold font-mono tabular-nums text-slate-600">
                          {attendanceStats.present + attendanceStats.late} / {attendanceStats.total}{' '}
                          {lang === 'hi' ? 'दिन' : 'Days'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-emerald-200/75 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${Math.min(100, attendanceStats.percentage)}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums font-bold">
                        <span className="text-emerald-800">
                          उपस्थित: {attendanceStats.present + attendanceStats.late}
                        </span>
                        <span className="text-rose-600">
                          अनुपस्थित: {attendanceStats.absent}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-xs font-extrabold text-emerald-800">
                      <span>
                        {lang === 'hi' ? 'मासिक व दैनिक रजिस्टर देखें' : 'View Attendance Register'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Card 2: Fees & Receipts Summary — Amber */}
                  <div
                    onClick={() => setActiveTab('student_fees')}
                    className="bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 border border-amber-200 hover:border-amber-400 rounded-2xl p-4 shadow-2xs cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-950">
                          2. फीस व रसीदें / Fees
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
                          <IndianRupee className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="mt-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600 font-semibold">
                            {lang === 'hi' ? 'जमा फीस:' : 'Paid:'}
                          </span>
                          <strong className="font-mono tabular-nums font-extrabold text-emerald-700">
                            {formatCurrency(feeStats.totalPaid)}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-700 font-bold">
                            {lang === 'hi' ? 'शेष बकाया:' : 'Due:'}
                          </span>
                          <strong className="font-mono tabular-nums font-black text-[#D90429]">
                            {formatCurrency(feeStats.balanceDue)}
                          </strong>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-amber-200/75 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${feePaidPct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums font-bold">
                        <span className="text-emerald-800">जमा {feePaidPct}%</span>
                        <span className="text-rose-600">शेष {100 - feePaidPct}%</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-amber-100 flex items-center justify-between text-xs font-extrabold text-amber-900">
                      <span>
                        {lang === 'hi'
                          ? `रसीदें डाउनलोड करें (${feeStats.receipts.length})`
                          : `Download Receipts (${feeStats.receipts.length})`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Card 3: Exam Result & Admit Card Summary — Rose */}
                  <div
                    onClick={() => setActiveTab('student_report_card')}
                    className="bg-gradient-to-br from-rose-50/90 via-white to-rose-50/40 border border-rose-200 hover:border-rose-400 rounded-2xl p-4 shadow-2xs cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-rose-950">
                          3. एग्जाम रिजल्ट / Result
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                          {canViewPortalResult ? <Award className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                        </span>
                      </div>
                      {canViewPortalResult ? (
                        <>
                          <div className="mt-2.5 flex items-baseline justify-between">
                            <div className="text-2xl font-black font-mono tabular-nums text-[#0B1D51]">
                              {examData.percentage > 0 ? `${examData.percentage}%` : '—'}
                            </div>
                            <span className="text-xs font-extrabold text-rose-800 font-mono">
                              {lang === 'hi' ? 'ग्रेड:' : 'Grade:'} {examData.grade}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-rose-200/75 rounded-full overflow-hidden mt-2">
                            <div
                              className="h-full bg-rose-600 rounded-full transition-all"
                              style={{ width: `${Math.min(100, examData.percentage)}%` }}
                            />
                          </div>
                          <p className="text-[10.5px] text-slate-600 font-semibold mt-1 truncate">
                            {activeExam?.name || (lang === 'hi' ? 'वार्षिक परीक्षा परिणाम' : 'Annual Exam Result')}
                          </p>
                        </>
                      ) : (
                        <div className="mt-3 space-y-1.5">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-black">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>
                              {lang === 'hi' ? 'ऑनलाइन रिजल्ट पोर्टल पर उपलब्ध' : 'Online Result Portal Only'}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-600 font-semibold leading-snug">
                            {lang === 'hi'
                              ? 'परिणाम व मार्कशीट आधिकारिक ऑनलाइन रिजल्ट पोर्टल से देखें।'
                              : 'Check your exam result & marksheet on the official Online Result Portal.'}
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 pt-2 border-t border-rose-100 flex items-center justify-between text-xs font-extrabold text-[#D90429]">
                      <span>
                        {canViewPortalResult
                          ? lang === 'hi'
                            ? 'रिपोर्ट कार्ड व प्रवेश पत्र देखें'
                            : 'View Report & Admit Card'
                          : lang === 'hi'
                          ? 'ऑनलाइन रिजल्ट पोर्टल खोलें'
                          : 'Open Online Result Portal'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Card 4: Homework, Syllabus & Timetable Summary — Blue */}
                  <div
                    onClick={() => setActiveTab('student_homework')}
                    className="bg-gradient-to-br from-blue-50/90 via-white to-blue-50/40 border border-blue-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-blue-950">
                          4. गृहकार्य व सिलेबस
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-baseline justify-between">
                        <div className="text-2xl font-black font-mono tabular-nums text-blue-900">
                          {classHomework.length}
                        </div>
                        <span className="text-xs font-bold font-mono tabular-nums text-slate-600">
                          {classTimetable.length} {lang === 'hi' ? 'पीरियड' : 'Periods'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-blue-200/75 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{
                            width: `${classHomework.length > 0 ? hwDonePct : classSyllabusAvgPct}%`,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums font-bold">
                        <span className="text-blue-800">
                          पूर्ण: {completedClassHwCount}/{classHomework.length}
                        </span>
                        <span className="text-slate-600">सिलेबस: {classSyllabusAvgPct}%</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-blue-100 flex items-center justify-between text-xs font-extrabold text-[#0018A8]">
                      <span>
                        {lang === 'hi' ? 'होमवर्क व सिलेबस खोलें' : 'Open Homework & Syllabus'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
                  );
                })()}

                {/* SMART DAILY STUDENT & PARENT HUB: Today's Periods, Transport/Library & Upcoming Holidays */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 no-print">
                  {/* Col 1: Today's Periods & Upcoming Exams */}
                  <div className="bg-white border border-indigo-200 rounded-2xl p-4 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        <span>आज की कक्षा समय-सारणी ({todayWeekdayName})</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('student_homework')}
                        className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                      >
                        पूरा देखें →
                      </button>
                    </div>
                    {todayClassPeriods.length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">
                        आज ({todayWeekdayName}) के लिए कोई विशेष पीरियड दर्ज नहीं है।
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {todayClassPeriods.map((tt) => (
                          <div
                            key={tt.id}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50/70 border border-indigo-100 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-bold text-indigo-950 truncate">
                              P-{tt.periodNo} · {tt.subject}
                            </span>
                            <span className="font-mono text-[10.5px] text-indigo-700 shrink-0">
                              {tt.startTime}–{tt.endTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {upcomingClassExamPapers.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1">
                        <p className="text-[11px] font-extrabold text-rose-700">
                          आगामी परीक्षा पेपर ({upcomingClassExamPapers.length})
                        </p>
                        {upcomingClassExamPapers.slice(0, 2).map((es) => (
                          <div
                            key={es.id}
                            className="flex items-center justify-between text-[11px] text-slate-700"
                          >
                            <span className="font-semibold truncate">{es.subject}</span>
                            <span className="font-mono text-rose-700 shrink-0">
                              {formatDateDMY(es.examDate)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Col 2: Transport / Bus Route & Library Books */}
                  <div className="bg-white border border-teal-200 rounded-2xl p-4 shadow-2xs space-y-3">
                    <h3 className="text-xs font-black text-teal-950 flex items-center gap-1.5">
                      <Bus className="w-4 h-4 text-teal-600" />
                      <span>बस परिवहन व लाइब्रेरी विवरण</span>
                    </h3>
                    {studentBusRoute ? (
                      <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3 space-y-1 text-xs">
                        <p className="font-extrabold text-teal-950">{studentBusRoute.routeName}</p>
                        <p className="text-[11px] text-teal-900">
                          वाहन क्र.: <strong className="font-mono">{studentBusRoute.vehicleNo || '—'}</strong> · ड्राइवर:{' '}
                          <strong>{studentBusRoute.driverName || '—'}</strong>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('student_bus_tracking');
                              setExpandedMenuId('student_bus_tracking');
                              setActiveSubMenuId('bus_live_map');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <MapPin className="w-3 h-3" />
                            <span>लाइव बस ट्रैक करें</span>
                          </button>
                          {studentBusRoute.driverPhone && (
                            <a
                              href={`tel:${studentBusRoute.driverPhone}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-700 text-white text-[11px] font-bold"
                            >
                              <Phone className="w-3 h-3" />
                              <span>ड्राइवर कॉल</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-2">
                        <div>
                          गाँव / कैटेगरी:{' '}
                          <strong className="text-slate-900">
                            {currentStudent.villageCategory || 'Nagora (स्वयं आगमन / लोकल)'}
                          </strong>
                        </div>
                        {coreDirectory.transportRoutes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('student_bus_tracking');
                              setExpandedMenuId('student_bus_tracking');
                              setActiveSubMenuId('bus_live_map');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <MapPin className="w-3 h-3" />
                            <span>स्कूल बस लाइव लोकेशन देखें</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <p className="text-[11px] font-extrabold text-slate-700">
                        लाइब्रेरी से ली गई पुस्तकें ({studentLibraryBooks.length})
                      </p>
                      {studentLibraryBooks.length === 0 ? (
                        <p className="text-[11px] text-slate-500">
                          अभी कोई लाइब्रेरी पुस्तक बकाया नहीं है।
                        </p>
                      ) : (
                        studentLibraryBooks.slice(0, 2).map((bk) => (
                          <div
                            key={bk.id}
                            className="flex items-center justify-between text-[11px] text-slate-800"
                          >
                            <span className="font-bold truncate">{bk.bookTitle}</span>
                            <span className="font-mono text-amber-700 shrink-0">
                              वापसी: {formatDateDMY(bk.dueDate)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Col 3: Upcoming Holidays & Direct School Office Helpline */}
                  <div className="bg-white border border-violet-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-black text-violet-950 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-violet-600" />
                        <span>आगामी विद्यालय अवकाश (Upcoming Holidays)</span>
                      </h3>
                      {upcomingSchoolHolidays.length === 0 ? (
                        <p className="text-xs text-slate-500">कोई आगामी अवकाश दर्ज नहीं है।</p>
                      ) : (
                        <div className="space-y-1.5">
                          {upcomingSchoolHolidays.slice(0, 3).map((hol) => (
                            <div
                              key={hol.id}
                              className="px-2.5 py-1.5 rounded-lg bg-violet-50/70 border border-violet-100 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-bold text-violet-950 truncate">
                                {hol.titleHi || hol.title}
                              </span>
                              <span className="font-mono text-[10.5px] text-violet-700 shrink-0">
                                {formatDateDMY(hol.fromDate)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {(coreDirectory.settings.phone || coreDirectory.websiteConfig?.whatsappInquiryPhone) && (
                      <div className="pt-2.5 border-t border-violet-100 flex items-center gap-2">
                        <a
                          href={`tel:${coreDirectory.settings.phone || coreDirectory.websiteConfig?.whatsappInquiryPhone}`}
                          className="flex-1 py-1.5 px-2.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-[11px] font-bold inline-flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>ऑफिस कॉल</span>
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            coreDirectory.websiteConfig?.whatsappInquiryPhone ||
                              coreDirectory.settings.phone ||
                              '',
                            `नमस्ते, मैं छात्र *${currentStudent.firstName} ${currentStudent.lastName}* (${currentStudent.className}, प्रवेश क्र. ${currentStudent.admissionNo}) का अभिभावक बोल रहा हूँ। मुझे जानकारी चाहिए:`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>स्कूल WhatsApp</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* ROYAL HERITAGE INCOME & EXPENSES STYLE STUDENT MENUS & SUB-MENUS EXPLORER HUB */}
                <div className="mmps-cashbook-canvas border-2 border-[#dfc79c] rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3.5 no-print">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
                      <h3 className="text-sm sm:text-base font-black text-[#7a1e14] truncate">
                        {lang === 'hi'
                          ? 'छात्र डैशबोर्ड मेनू एवं सब-मेनू हब (Royal Student Hub)'
                          : 'Student Dashboard Menus & Sub-Menus Hub'}
                      </h3>
                      <div className="h-[2px] flex-1 bg-gradient-to-r from-[#d69f3a]/70 via-[#e8c67d]/50 to-transparent rounded-full hidden sm:block" />
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <div className="relative flex-1 sm:w-64">
                        <Search className="w-3.5 h-3.5 text-[#9b6a24] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={hubSearchQuery}
                          onChange={(e) => setHubSearchQuery(e.target.value)}
                          placeholder={
                            lang === 'hi' ? 'मेन्यू या सब-मेन्यू खोजें...' : 'Search menu or sub-menu...'
                          }
                          className="w-full h-8 pl-8 pr-7 rounded-full bg-white/95 border border-[#dbb56b] text-xs font-semibold text-slate-800 placeholder:text-[#9c7b46] focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-xs"
                        />
                        {hubSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setHubSearchQuery('')}
                            className="mmps-no-3d absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playPortalClick();
                          if (window.innerWidth < 1024) {
                            setMobileDrawerOpen(true);
                          } else {
                            setSidebarOpen((prev) => !prev);
                          }
                        }}
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#9b2615] via-[#7a1e14] to-[#5e1410] text-amber-100 border border-[#f5c46b]/80 text-[11px] font-black cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Menu className="w-3.5 h-3.5 text-amber-300" />
                        <span>{lang === 'hi' ? 'साइडबार (☰)' : 'Sidebar (☰)'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-start">
                    {allowedStudentTabs
                      .map((tab, tabIdx) => {
                        const q = hubSearchQuery.trim().toLowerCase();
                        const allSubs = getAllowedSubMenusForTab(tab.id);
                        const matchingTab =
                          !q ||
                          tab.labelHi.toLowerCase().includes(q) ||
                          tab.labelEn.toLowerCase().includes(q);
                        const filteredSubs = matchingTab
                          ? allSubs
                          : allSubs.filter(
                              (s) =>
                                s.labelHi.toLowerCase().includes(q) ||
                                s.labelEn.toLowerCase().includes(q)
                            );
                        if (!matchingTab && filteredSubs.length === 0) return null;
                        const Icon = tab.icon;
                        const navTheme =
                          STUDENT_MAIN_NAV_THEMES[tab.id] ||
                          STUDENT_MAIN_NAV_THEMES.student_overview;

                        return (
                          <section
                            key={tab.id}
                            className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() => navigateToStudentMenu(tab.id)}
                              className={`mmps-no-3d w-full ${navTheme.hubHeader} text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b-2 border-[#e0b868] cursor-pointer text-left hover:brightness-105 transition-all`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Sparkles className="w-4 h-4 text-amber-200 shrink-0" />
                                <h4 className="text-xs sm:text-sm font-extrabold tracking-wide truncate">
                                  {lang === 'hi' ? tab.labelHi : tab.labelEn}
                                </h4>
                              </div>
                              <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                            </button>

                            <div className="p-2.5 space-y-2">
                              {filteredSubs.map((sub, subIdx) => {
                                const st =
                                  STUDENT_HUB_TILE_STYLES[
                                    (tabIdx * 2 + subIdx) % STUDENT_HUB_TILE_STYLES.length
                                  ];
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => navigateToStudentMenu(tab.id, sub.id)}
                                    className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${st.border} ${st.bg} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`w-8 h-8 rounded-xl ${st.iconBg} flex items-center justify-center shadow-sm shrink-0`}
                                      >
                                        <Icon className="w-4 h-4" />
                                      </span>
                                      <div className="min-w-0">
                                        <div
                                          className={`text-xs font-extrabold leading-tight truncate ${st.title}`}
                                        >
                                          {lang === 'hi' ? sub.labelHi : sub.labelEn}
                                        </div>
                                      </div>
                                    </div>
                                    <span
                                      className={`w-6 h-6 rounded-full ${st.arrow} flex items-center justify-center shrink-0`}
                                    >
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })
                      .filter(Boolean)}
                  </div>
                </div>

                {/* Complete Student Profile Details & Printable Digital QR ID Card */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Complete Student Profile Details */}
                <div id="stu-sub-student_profile" className="lg:col-span-7 bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-base font-black text-[#0B1D51]">
                      {lang === 'hi'
                        ? '📋 मेरी संपूर्ण छात्र प्रोफ़ाइल (My Student Profile)'
                        : '📋 My Complete Student Profile'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      {currentStudent.status || 'ACTIVE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'छात्र का पूरा नाम' : 'Full Name'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.firstName} {currentStudent.lastName}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'प्रवेश क्र. (Admission / Login ID)' : 'Admission No'}
                      </span>
                      <strong className="text-sm font-mono text-[#0018A8]">
                        {currentStudent.admissionNo}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'कक्षा एवं वर्ग' : 'Class & Section'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.className} - {currentStudent.section} (Roll No:{' '}
                        {currentStudent.rollNo || '—'})
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'जन्म तिथि एवं लिंग' : 'Date of Birth & Gender'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {formatDateDMY(currentStudent.dob)} · {currentStudent.gender || '—'}{' '}
                        {currentStudent.bloodGroup ? `(${currentStudent.bloodGroup})` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'पिता का नाम' : "Father's Name"}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.fatherName || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'माता का नाम' : "Mother's Name"}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.motherName || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'अभिभावक मोबाइल नंबर' : 'Guardian Mobile'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.guardianPhone || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'गाँव / बस रूट एवं पता' : 'Village / Route & Address'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {feeStats.villageName}{' '}
                        {currentStudent.address ? `· ${currentStudent.address}` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'समग्र आईडी (SSSM ID) व परिवार ID' : 'Samagra & Family ID'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.sssmId || '—'}{' '}
                        {currentStudent.familyId ? `/ ${currentStudent.familyId}` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'आधार नंबर एवं जाति वर्ग' : 'Aadhar No & Category'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.aadharNo || '—'}{' '}
                        {currentStudent.caste ? `(${currentStudent.caste})` : ''}
                      </strong>
                    </div>
                  </div>

                  {/* Account Self-Service Bar (Super Admin Controlled) */}
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-[#0018A8]" />
                      <span>
                        {lang === 'hi'
                          ? 'प्रोफाइल व पासवर्ड सुरक्षा (Super Admin नियंत्रित)'
                          : 'Profile & Password Settings (Super Admin Controlled)'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!canEditStudentProfile}
                        onClick={openStudentProfileEditor}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold transition-colors ${
                          canEditStudentProfile
                            ? 'bg-[#0018A8] hover:bg-blue-900 text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {canEditStudentProfile ? <Edit2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{lang === 'hi' ? 'प्रोफाइल एडिट करें' : 'Edit Profile'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canChangeStudentPassword}
                        onClick={openStudentPasswordEditor}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold transition-colors ${
                          canChangeStudentPassword
                            ? 'bg-[#D90429] hover:bg-red-700 text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {canChangeStudentPassword ? <KeyRound className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{lang === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Printable Digital Student QR ID Card */}
                <div id="stu-sub-digital_id_card" className="lg:col-span-5 bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs flex flex-col items-center space-y-4">
                  <div className="w-full flex items-center justify-between">
                    <h3 className="text-base font-black text-[#0B1D51]">
                      {lang === 'hi' ? '🪪 डिजिटल छात्र परिचय पत्र' : '🪪 Digital Student ID Card'}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          printElementWithStyles(
                            idCardRef.current,
                            `Student_ID_Card_${currentStudent.admissionNo}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveElementToPdf(
                            idCardRef.current,
                            `Student_ID_Card_${currentStudent.admissionNo}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-emerald-200/80 text-xs font-black cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveElementToJpeg(
                            idCardRef.current,
                            `Student_ID_Card_${currentStudent.admissionNo}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>JPEG</span>
                      </button>
                    </div>
                  </div>

                  <div
                    ref={idCardRef}
                    className="mmps-print-sheet relative w-full max-w-sm bg-white border-2 border-[#0B1D51] rounded-2xl overflow-hidden shadow-md"
                  >
                    {/* Center Watermark */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                      <img
                        src={docLogo}
                        alt=""
                        className="w-36 h-36 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    <div className="relative z-10 bg-white border-b-2 border-[#0B1D51] p-2.5 text-center">
                      <div className="flex items-center gap-2 mb-1">
                        <img
                          src={docLogo}
                          alt="School Crest Logo"
                          className="w-12 h-12 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                          referrerPolicy="no-referrer"
                        />
                        <div className="text-left min-w-0 flex-1">
                          <img
                            src={DEFAULT_SCHOOL_CREST}
                            alt="Madani Memorial Public School"
                            className="h-13 w-full max-w-[265px] object-contain object-left mix-blend-multiply"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                      <span className="inline-block px-3 py-0.5 rounded bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-[10px] font-black uppercase tracking-wider">
                        STUDENT IDENTITY CARD · {activeSession}
                      </span>
                    </div>

                    <div className="relative z-10 p-4 flex items-start gap-3.5">
                      <div className="shrink-0 flex flex-col items-center gap-2">
                        {studentPhoto ? (
                          <img
                            src={studentPhoto}
                            alt={currentStudent.firstName}
                            className="w-20 h-24 rounded-xl object-cover border-2 border-[#0B1D51]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-20 h-24 rounded-xl bg-blue-50 border-2 border-[#0B1D51] flex items-center justify-center text-xs font-bold text-[#0B1D51]">
                            PHOTO
                          </div>
                        )}
                        <div className="p-1 bg-white border border-slate-200 rounded-lg">
                          <QRCodeSVG
                            value={currentStudent.qrCodeToken || currentStudent.admissionNo}
                            size={54}
                          />
                        </div>
                      </div>

                      <div className="flex-1 text-xs space-y-1.5">
                        <div className="text-sm font-black text-[#0B1D51]">
                          {currentStudent.firstName} {currentStudent.lastName}
                        </div>
                        <div>
                          <span className="text-slate-500">Class:</span>{' '}
                          <strong className="text-[#D90429]">
                            {currentStudent.className} ({currentStudent.section})
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Adm No:</span>{' '}
                          <strong className="font-mono">{currentStudent.admissionNo}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Roll No:</span>{' '}
                          <strong className="font-mono">{currentStudent.rollNo || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Father:</span>{' '}
                          <strong>{currentStudent.fatherName || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">DOB:</span>{' '}
                          <strong>{formatDateDMY(currentStudent.dob)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Phone:</span>{' '}
                          <strong className="font-mono">
                            {currentStudent.guardianPhone || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Village:</span>{' '}
                          <strong>{feeStats.villageName}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-100 border-t border-slate-200 px-4 py-2 flex items-center justify-between text-[10px] font-bold text-slate-700">
                      <span>Phone: {coreDirectory.settings.phone || 'School Office'}</span>
                      <span className="text-[#0B1D51]">Principal Sign</span>
                    </div>
                  </div>
                </div>
                </div>
              </div>
            )}

            {/* TAB 2: ATTENDANCE & PERCENTAGE */}
            {activeTab === 'student_attendance' && (
              <div className="space-y-5">
                <div id="stu-sub-att_summary" className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#1ca460] to-[#117341] text-white p-4 text-center">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'कुल उपस्थिति प्रतिशत' : 'Overall Attendance %'}
                    </span>
                    <div className="text-2xl font-black font-mono tabular-nums mt-1">
                      {attendanceStats.percentage}%
                    </div>
                  </div>
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#2f66cc] to-[#1c4496] text-white p-4 text-center">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'कुल कार्य दिवस' : 'Total Working Days'}
                    </span>
                    <div className="text-2xl font-black font-mono tabular-nums mt-1">
                      {attendanceStats.total}
                    </div>
                  </div>
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#17969e] to-[#0e6b73] text-white p-4 text-center">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'उपस्थित (Present)' : 'Present Days'}
                    </span>
                    <div className="text-2xl font-black font-mono tabular-nums mt-1">
                      {attendanceStats.present + attendanceStats.late}
                    </div>
                  </div>
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#d9365f] to-[#a81c40] text-white p-4 text-center">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'अनुपस्थित (Absent)' : 'Absent Days'}
                    </span>
                    <div className="text-2xl font-black font-mono tabular-nums mt-1">
                      {attendanceStats.absent}
                    </div>
                  </div>
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#e0a224] to-[#b57a0d] text-white p-4 text-center col-span-2 sm:col-span-1">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'अवकाश (Leave)' : 'Leave Days'}
                    </span>
                    <div className="text-2xl font-black font-mono tabular-nums mt-1">
                      {attendanceStats.leave}
                    </div>
                  </div>
                </div>

                {/* Month-wise Attendance Summary */}
                <div id="stu-sub-att_monthly" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#7a1e14]">
                    {lang === 'hi'
                      ? '📅 माह-वार उपस्थिति प्रतिशत विवरण (Month-wise Attendance %)'
                      : '📅 Month-wise Attendance Percentage Breakdown'}
                  </h3>
                  {attendanceStats.monthlyMap.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      {lang === 'hi'
                        ? 'अभी तक उपस्थिति रिकॉर्ड दर्ज नहीं किया गया है।'
                        : 'No attendance records found for this session yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                            <th className="py-2.5 px-3">{lang === 'hi' ? 'माह (Month)' : 'Month'}</th>
                            <th className="py-2.5 px-3 text-center">
                              {lang === 'hi' ? 'कुल दिन' : 'Total Days'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-emerald-700">
                              {lang === 'hi' ? 'उपस्थित' : 'Present'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-rose-700">
                              {lang === 'hi' ? 'अनुपस्थित' : 'Absent'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-amber-700">
                              {lang === 'hi' ? 'अवकाश' : 'Leave'}
                            </th>
                            <th className="py-2.5 px-3 text-right">
                              {lang === 'hi' ? 'प्रतिशत (%)' : 'Percentage'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {attendanceStats.monthlyMap.map((m) => (
                            <tr key={m.month}>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                                {m.month}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">{m.total}</td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                                {m.present}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-700">
                                {m.absent}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                                {m.leave}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-black text-[#0018A8]">
                                {m.percent}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Daily Attendance Log */}
                <div id="stu-sub-att_daily" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🕒 दैनिक उपस्थिति रजिस्टर लॉग (Daily Attendance History)'
                      : '🕒 Daily Attendance History'}
                  </h3>
                  <div className="max-h-80 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <th className="py-2 px-3">{lang === 'hi' ? 'दिनांक (Date)' : 'Date'}</th>
                          <th className="py-2 px-3">{lang === 'hi' ? 'कक्षा' : 'Class'}</th>
                          <th className="py-2 px-3">{lang === 'hi' ? 'स्थिति (Status)' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendanceStats.records.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 px-3 font-mono font-semibold">{r.date}</td>
                            <td className="py-2 px-3">
                              {r.className} - {r.section}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                                  r.status === 'PRESENT'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : r.status === 'ABSENT'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {attendanceStats.records.length === 0 && (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-slate-500">
                              No daily attendance entries yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Official School Holiday Calendar in Student Portal */}
                <div className="bg-white border-2 border-rose-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🎉 घोषित विद्यालय अवकाश कैलेंडर (Official School Holiday Calendar)'
                      : '🎉 Official School Holiday Calendar'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {(academicOps.holidays && academicOps.holidays.length > 0
                      ? academicOps.holidays
                      : DEFAULT_MP_SCHOOL_HOLIDAYS
                    ).map((hol) => (
                      <div
                        key={hol.id}
                        className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-[#0B1D51]">
                            {hol.titleHi || hol.title}
                          </div>
                          <div className="text-[11px] text-slate-600">{hol.title}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-white border border-rose-200 font-mono text-[10px] font-bold text-[#D90429] shrink-0">
                          {hol.fromDate === hol.toDate || !hol.toDate
                            ? hol.fromDate
                            : `${hol.fromDate} → ${hol.toDate}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: FEE RECORD & OFFICIAL RECEIPTS */}
            {activeTab === 'student_fees' && (
              <div className="space-y-5">
                <div id="stu-sub-fee_ledger" className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#2f66cc] to-[#1c4496] text-white p-4">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi'
                        ? `वार्षिक कक्षा शुल्क (${feeStats.villageName})`
                        : `Annual Fee (${feeStats.villageName})`}
                    </span>
                    <div className="text-xl font-black font-mono tabular-nums mt-1">
                      {formatCurrency(feeStats.annualClassFee)}
                    </div>
                    {feeStats.previousDues > 0 && (
                      <p className="text-[11px] text-amber-200 font-semibold mt-0.5">
                        + पिछला बकाया: {formatCurrency(feeStats.previousDues)}
                      </p>
                    )}
                  </div>

                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#8b40c9] to-[#632499] text-white p-4">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'छूट / रियायत (Concession)' : 'Discount / Concession'}
                    </span>
                    <div className="text-xl font-black font-mono tabular-nums mt-1">
                      {formatCurrency(feeStats.discount)}
                    </div>
                  </div>

                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#1ca460] to-[#117341] text-white p-4">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'कुल जमा शुल्क (Total Paid)' : 'Total Paid Fee'}
                    </span>
                    <div className="text-xl font-black font-mono tabular-nums mt-1">
                      {formatCurrency(feeStats.totalPaid)}
                    </div>
                  </div>

                  <div className="mmps-stitched-kpi bg-gradient-to-b from-[#d9365f] to-[#a81c40] text-white p-4">
                    <span className="text-xs font-bold text-white/90">
                      {lang === 'hi' ? 'वर्तमान शेष बकाया (Balance Due)' : 'Remaining Balance Due'}
                    </span>
                    <div className="text-xl font-black font-mono tabular-nums mt-1">
                      {formatCurrency(feeStats.balanceDue)}
                    </div>
                  </div>
                </div>

                {/* Combined Family Online Payment Shortcut (when family has 2+ linked siblings) */}
                {linkedSiblings.length > 1 && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-emerald-50 border-2 border-indigo-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                      <span className="w-8 h-8 rounded-xl bg-[#0B1D51] text-amber-300 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="font-black text-[#0B1D51]">
                          {lang === 'hi'
                            ? `क्या आप सभी ${linkedSiblings.length} बच्चों की संयुक्त फीस 1 ही UPI पेमेंट से भरना चाहते हैं?`
                            : `Want to pay fees for all ${linkedSiblings.length} linked children in 1 single UPI transfer?`}
                        </div>
                        <div className="text-[11px] text-slate-600 font-semibold">
                          {lang === 'hi'
                            ? 'संयुक्त परिवार डैशबोर्ड में एक ही QR से सभी भाई-बहनों की फीस जमा करें और संयुक्त रसीद पाएं।'
                            : 'Pay all siblings together via 1 UPI QR on the Combined Family Dashboard & get 1 combined receipt.'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSiblingViewMode('COMBINED');
                        window.setTimeout(() => {
                          document
                            .getElementById('combined-family-online-pay')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 120);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-black cursor-pointer shadow-xs shrink-0"
                    >
                      <span>
                        {lang === 'hi'
                          ? '👨‍👩‍👧‍👦 संयुक्त परिवार ऑनलाइन पेमेंट खोलें'
                          : '👨‍👩‍👧‍👦 Pay Combined Family Fees'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Online UPI Fee Payment (₹0 Commission Dynamic QR + Direct UPI App + Proof Upload) */}
                <div id="stu-sub-fee_online_pay">
                  <StudentOnlineFeePayCard
                    student={currentStudent}
                    balanceDue={feeStats.balanceDue}
                    activeSession={activeSession}
                    onViewApprovedReceipt={(req) => openReceiptForOnlineRequest(req, 'preview')}
                    onPrintApprovedReceipt={(req) => openReceiptForOnlineRequest(req, 'print')}
                  />
                </div>

                {/* Receipts Table */}
                <div id="stu-sub-fee_receipts" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🧾 मेरी जमा फीस रसीदें (My Official Fee Receipts)'
                      : '🧾 My Official Fee Receipts'}
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'रसीद क्र.' : 'Receipt No'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'विवरण' : 'Fee Type'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'माध्यम' : 'Mode'}</th>
                          <th className="py-2.5 px-3 text-right">
                            {lang === 'hi' ? 'जमा राशि (₹)' : 'Paid Amount'}
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            {lang === 'hi' ? 'रसीद देखें / डाउनलोड' : 'View / Download'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {feeStats.receipts.map(({ record, studentPaidAmount, studentBalanceAfter }) => {
                          const linkedOnlineReq = (financeData.onlinePaymentRequests || []).find(
                            (r) =>
                              r.status === 'APPROVED' &&
                              (r.generatedFeeRecordId === record.id ||
                                r.generatedFeeRecordIds?.includes(record.id) ||
                                (r.generatedReceiptNo &&
                                  (r.generatedReceiptNo === record.receiptNo ||
                                    record.receiptNo?.startsWith(`${r.generatedReceiptNo}-`))))
                          );
                          const isOnlineVerified =
                            Boolean(linkedOnlineReq) ||
                            String(record.receiptNo || '').startsWith('MMPS/ONL/');
                          return (
                          <tr key={record.id} className="hover:bg-blue-50/40">
                            <td className="py-2.5 px-3 font-mono font-bold text-[#0018A8]">
                              <div>{record.receiptNo}</div>
                              {isOnlineVerified && (
                                <span className="inline-flex items-center gap-0.5 mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-sans font-black">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  {lang === 'hi' ? 'ऑनलाइन वेरिफाइड' : 'Online Verified'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{formatDateDMY(record.paymentDate)}</td>
                            <td className="py-2.5 px-3 font-semibold">
                              {record.feeType}
                              {record.isSiblingCombined && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                                  Sibling Combined
                                </span>
                              )}
                              {linkedOnlineReq?.utrNumber && (
                                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                  UTR: {linkedOnlineReq.utrNumber}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">{record.paymentMode}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                              {formatCurrency(studentPaidAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewReceipt({
                                      record,
                                      studentPaidAmount,
                                      studentBalanceAfter,
                                      onlineReq: linkedOnlineReq,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <Download className="w-3 h-3" />
                                  <span>{lang === 'hi' ? 'देखें / PDF' : 'View / PDF'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePrintSingleReceipt(
                                      record,
                                      studentPaidAmount,
                                      studentBalanceAfter
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                          );
                        })}
                        {feeStats.receipts.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-500">
                              {lang === 'hi'
                                ? 'अभी तक कोई फीस रसीद दर्ज नहीं है।'
                                : 'No fee receipts recorded yet.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: EXAM ADMIT CARD (प्रवेश पत्र) */}
            {activeTab === 'student_admit_card' && (
              <div id="stu-sub-admit_view" className="space-y-4">
                <div id="stu-sub-admit_print" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-extrabold text-[#7a1e14]">
                      {lang === 'hi' ? 'परीक्षा चुनें (Select Exam):' : 'Select Examination:'}
                    </label>
                    <select
                      value={activeExam?.id || ''}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="h-9 px-3 rounded-full border border-[#dfc79c] bg-[#fdf7e9] text-xs font-bold text-[#0B1D51]"
                    >
                      {studentClassExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.className} · {ex.academicYear})
                        </option>
                      ))}
                      {studentClassExams.length === 0 && (
                        <option value="">Annual Examination {activeSession}</option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printElementWithStyles(
                          admitCardRef.current,
                          `Admit_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Exam'}`
                        )
                      }
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>
                        {lang === 'hi' ? 'प्रवेश पत्र प्रिंट करें' : 'Print Admit Card'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveElementToPdf(
                          admitCardRef.current,
                          `Admit_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Exam'}`
                        )
                      }
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-emerald-200/80 text-xs font-black cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Save PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveElementToJpeg(
                          admitCardRef.current,
                          `Admit_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Exam'}`
                        )
                      }
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'HD JPEG' : 'HD JPEG'}</span>
                    </button>
                  </div>
                </div>

                {/* Printable Admit Card Sheet */}
                <div className="overflow-x-auto">
                  <div
                    ref={admitCardRef}
                    className="mmps-print-sheet relative overflow-hidden bg-white border-4 border-double border-[#0B1D51] rounded-2xl p-6 max-w-4xl mx-auto shadow-md space-y-4 min-w-[640px]"
                  >
                    {/* Center Watermark */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                      <img
                        src={docLogo}
                        alt=""
                        className="w-64 h-64 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* School Header */}
                    <div className="relative z-10 flex items-center justify-between border-b-2 border-[#0B1D51] pb-3">
                      <img
                        src={docLogo}
                        alt="School Crest Logo"
                        className="h-20 w-20 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0 shadow-xs"
                        referrerPolicy="no-referrer"
                      />
                      <div className="text-center flex-1 px-4 flex flex-col items-center">
                        <img
                          src={DEFAULT_SCHOOL_CREST}
                          alt="Madani Memorial Public School"
                          className="h-22 w-full max-w-[600px] object-contain mix-blend-multiply"
                          referrerPolicy="no-referrer"
                        />
                        <div className="inline-block mt-1.5 px-4 py-1 rounded-md bg-[#0B1D51] text-white text-xs font-black uppercase tracking-wider">
                          परीक्षा प्रवेश पत्र / EXAMINATION ADMIT CARD ·{' '}
                          {activeExam?.name || `Annual Exam ${activeSession}`}
                        </div>
                      </div>
                      <div className="p-1.5 border border-slate-300 rounded-xl bg-white">
                        <QRCodeSVG
                          value={`ADMIT:${currentStudent.admissionNo}:${activeExam?.name || activeSession}`}
                          size={64}
                        />
                      </div>
                    </div>

                    {/* Student Details + Photo */}
                    <div className="grid grid-cols-12 gap-4 items-center bg-transparent border border-slate-300 rounded-xl p-4 text-xs">
                      <div className="col-span-9 grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-slate-500">छात्र/छात्रा का नाम (Student Name):</span>{' '}
                          <strong className="text-sm text-[#0B1D51]">
                            {currentStudent.firstName} {currentStudent.lastName}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">रोल नंबर (Roll No):</span>{' '}
                          <strong className="text-sm font-mono text-[#D90429]">
                            {currentStudent.rollNo || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">कक्षा एवं वर्ग (Class &amp; Sec):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.className} - {currentStudent.section}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">प्रवेश क्रमांक (Admission No):</span>{' '}
                          <strong className="font-mono text-slate-900">
                            {currentStudent.admissionNo}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">पिता का नाम (Father's Name):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.fatherName || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">माता का नाम (Mother's Name):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.motherName || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">जन्म तिथि (Date of Birth):</span>{' '}
                          <strong className="font-mono text-slate-900">
                            {formatDateDMY(currentStudent.dob)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">परीक्षा समय (Exam Shift):</span>{' '}
                          <strong className="text-slate-900">
                            {activeExam?.shiftTime || '09:00 AM - 12:00 PM'}
                          </strong>
                        </div>
                      </div>

                      <div className="col-span-3 flex flex-col items-center">
                        {studentPhoto ? (
                          <img
                            src={studentPhoto}
                            alt={currentStudent.firstName}
                            className="w-24 h-28 rounded-xl object-cover border-2 border-[#0B1D51]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-24 h-28 rounded-xl border-2 border-[#0B1D51] bg-white flex items-center justify-center text-xs font-bold text-slate-400">
                            STUDENT PHOTO
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Exam Time-Table / Date Sheet */}
                    <div>
                      <h4 className="text-xs font-black text-[#0B1D51] uppercase mb-2">
                        📅 परीक्षा समय-सारणी (Examination Subject Schedule / Date Sheet)
                      </h4>
                      <table className="w-full text-left text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-[#0B1D51] text-white">
                            <th className="py-2 px-3 border border-slate-300">क्र. (S.No)</th>
                            <th className="py-2 px-3 border border-slate-300">विषय (Subject)</th>
                            <th className="py-2 px-3 border border-slate-300">
                              दिनांक (Exam Date)
                            </th>
                            <th className="py-2 px-3 border border-slate-300">दिन (Day)</th>
                            <th className="py-2 px-3 border border-slate-300">समय (Time)</th>
                            <th className="py-2 px-3 border border-slate-300">कक्ष (Room)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {examData.schedules.length > 0 ? (
                            examData.schedules.map((sch, idx) => (
                              <tr key={sch.id} className="bg-transparent">
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                                  {sch.subject}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono font-bold text-[#0018A8]">
                                  {formatDateDMY(sch.examDate)}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {sch.dayName || '—'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {sch.startTime} - {sch.endTime}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {sch.roomNo || activeExam?.roomNo || 'Hall-1'}
                                </td>
                              </tr>
                            ))
                          ) : (
                            coreDirectory.subjects.map((sub, idx) => (
                              <tr key={sub.id} className="bg-transparent">
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                                  {sub.name}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {formatDateDMY(activeExam?.startDate, 'As per notice')}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">—</td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {activeExam?.shiftTime || '09:00 AM - 12:00 PM'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {activeExam?.roomNo || 'Hall-1'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Footer Signature: Principal Signature & Seal Only */}
                    <div className="pt-8 flex items-end justify-end text-xs font-bold text-[#0B1D51]">
                      <div className="text-center border-t-2 border-[#D90429] pt-1 px-6 text-[#D90429]">
                        प्राचार्य हस्ताक्षर एवं सील (Principal Signature &amp; Seal)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: PROGRESS REPORT CARD (प्रगति पत्रक / रिजल्ट) */}
            {activeTab === 'student_report_card' && (
              <div id="stu-sub-result_marks" className="space-y-4">
                {!canViewPortalResult ? (
                  <div className="bg-white border-2 border-[#dfc79c] rounded-2xl shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#1E3A8A] px-6 py-5 text-white">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
                          <Globe className="w-6 h-6 text-amber-300" />
                        </div>
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0B1D51] text-[10px] font-black uppercase">
                            <Lock className="w-3 h-3" />
                            <span>
                              {lang === 'hi' ? 'ऑनलाइन रिजल्ट पोर्टल पर देखें' : 'Online Result Portal'}
                            </span>
                          </span>
                          <h3 className="text-base sm:text-lg font-black mt-1">
                            {lang === 'hi'
                              ? 'परीक्षा परिणाम व मार्कशीट आधिकारिक ऑनलाइन रिजल्ट पोर्टल पर उपलब्ध है'
                              : 'Exam Result & Marksheet Available on Official Online Result Portal'}
                          </h3>
                        </div>
                      </div>
                    </div>

                    <div className="p-6 space-y-5">
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-950 font-semibold leading-relaxed">
                        {lang === 'hi'
                          ? 'स्टूडेंट पोर्टल पर रिजल्ट एवं मार्कशीट / रिपोर्ट कार्ड केवल विद्यालय प्रशासन (Admin) द्वारा Allow किए गए छात्रों को ही दिखाई जाती है। बाकी सभी विद्यार्थी अपना परीक्षा परिणाम देखने व PDF / HD JPEG में डाउनलोड करने के लिए नीचे दिए गए आधिकारिक ऑनलाइन रिजल्ट पोर्टल पर जाएं।'
                          : 'Result and Marksheet / Report Card inside the Student Portal are shown only when explicitly allowed by School Admin. All other students can check and download their result (PDF / HD JPEG) on the official Online Result Portal below.'}
                      </div>

                      {/* Quick Student Reference Details for Online Result Portal */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div>
                          <span className="text-slate-500 font-bold block">
                            {lang === 'hi' ? 'विद्यार्थी का नाम' : 'Student Name'}
                          </span>
                          <strong className="text-[#0B1D51] text-sm font-black">
                            {currentStudent.firstName} {currentStudent.lastName}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-bold block">
                            {lang === 'hi' ? 'रोल नंबर / प्रवेश संख्या' : 'Roll No. / Admission No.'}
                          </span>
                          <strong className="font-mono text-[#D90429] text-sm font-black">
                            {currentStudent.rollNo || '—'} / {currentStudent.admissionNo || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-bold block">
                            {lang === 'hi' ? 'कक्षा व सेक्शन' : 'Class & Section'}
                          </span>
                          <strong className="text-[#0018A8] text-sm font-black">
                            {currentStudent.className}
                            {currentStudent.section ? ` - ${currentStudent.section}` : ''}
                          </strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={onlineResultPortalUrl}
                          className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-sky-200/80 text-xs sm:text-sm font-black shadow-md"
                        >
                          <Globe className="w-4 h-4" />
                          <span>
                            {lang === 'hi'
                              ? 'आधिकारिक ऑनलाइन रिजल्ट पोर्टल खोलें'
                              : 'Open Official Online Result Portal'}
                          </span>
                          <ExternalLink className="w-4 h-4" />
                        </a>

                        {coreDirectory.settings.phone && (
                          <a
                            href={buildWhatsAppUrl(
                              coreDirectory.settings.phone,
                              `नमस्ते ${coreDirectory.settings.schoolName || 'School'}, मैं ${currentStudent.firstName} ${currentStudent.lastName} (कक्षा ${currentStudent.className}, रोल नं. ${currentStudent.rollNo}) के ऑनलाइन रिजल्ट अनुमति के संबंध में संपर्क कर रहा/रही हूँ।`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>
                              {lang === 'hi' ? 'विद्यालय कार्यालय से संपर्क करें' : 'Contact School Office'}
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                <div id="stu-sub-result_print" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-4 space-y-3 shadow-2xs no-print">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="text-xs font-extrabold text-[#7a1e14]">
                        {lang === 'hi' ? 'परीक्षा परिणाम चुनें:' : 'Select Exam Result:'}
                      </label>
                      <select
                        value={activeExam?.id || ''}
                        onChange={(e) => setSelectedExamId(e.target.value)}
                        className="h-9 px-3 rounded-full border border-[#dfc79c] bg-[#fdf7e9] text-xs font-bold text-[#0B1D51]"
                      >
                        {studentClassExams.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name} ({ex.className} · {ex.academicYear})
                          </option>
                        ))}
                        {studentClassExams.length === 0 && (
                          <option value="">Annual Examination {activeSession}</option>
                        )}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          printElementWithStyles(
                            reportCardRef.current,
                            `Report_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Result'}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>
                          {lang === 'hi' ? 'मार्कशीट प्रिंट करें' : 'Print Report Card'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveElementToPdf(
                            reportCardRef.current,
                            `Report_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Result'}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-emerald-200/80 text-xs font-black cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Save PDF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveElementToJpeg(
                            reportCardRef.current,
                            `Report_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Result'}`
                          )
                        }
                        className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>{lang === 'hi' ? 'HD JPEG' : 'HD JPEG'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Distinct Branded Marksheet Design Switcher (Multi-Color 3D Glossy Tabs) */}
                  <div className="pt-2.5 border-t border-[#efe0c2] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7a1e14]">
                      {lang === 'hi'
                        ? 'मार्कशीट डिज़ाइन / फॉर्मेट चुनें:'
                        : 'Marksheet Design & Format:'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {MARKSHEET_DESIGN_OPTIONS.map((opt, optIdx) => {
                        const isSelected = marksheetDesign === opt.id;
                        const optPalette =
                          STUDENT_GLOSSY_MIX_PALETTES[
                            (optIdx + 1) % STUDENT_GLOSSY_MIX_PALETTES.length
                          ];
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              playPortalClick();
                              setMarksheetDesign(opt.id);
                            }}
                            className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-b border text-xs font-black transition-all cursor-pointer ${optPalette} ${
                              isSelected
                                ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-white scale-[1.03] brightness-110'
                                : 'opacity-85 hover:opacity-100'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/80"
                              style={{ backgroundColor: opt.accentHex }}
                            />
                            <span>{lang === 'hi' ? opt.labelHi : opt.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Printable Multi-Design School-Branded Marksheet */}
                <div className="overflow-x-auto pb-2">
                  <div ref={reportCardRef} className="mmps-print-sheet min-w-[680px]">
                    <MarksheetTemplateRenderer
                      design={marksheetDesign}
                      lang={lang}
                      data={{
                        schoolName:
                          coreDirectory.settings.schoolName ||
                          'MADANI MEMORIAL PUBLIC SCHOOL',
                        schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
                        schoolAddress:
                          coreDirectory.settings.address ||
                          'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001',
                        udiseCode: coreDirectory.settings.uDiseCode || '23250117311',
                        affiliation:
                          coreDirectory.settings.affiliationNo ||
                          coreDirectory.settings.affiliationBoard ||
                          'MP-2018-8841',
                        schoolPhone: coreDirectory.settings.phone || '+91 6260078274',
                        docLogo,
                        examName: activeExam?.name || `Annual Examination ${activeSession}`,
                        examType: activeExam?.examType,
                        session: activeExam?.academicYear || activeSession,
                        studentName: `${currentStudent.firstName} ${currentStudent.lastName}`.trim(),
                        fatherName: currentStudent.fatherName || '—',
                        motherName: currentStudent.motherName || '—',
                        className: currentStudent.className,
                        section: currentStudent.section,
                        rollNo: currentStudent.rollNo || '—',
                        admissionNo: currentStudent.admissionNo || '—',
                        dob: currentStudent.dob,
                        sssmId: currentStudent.sssmId,
                        studentPhoto: studentPhoto || undefined,
                        attendanceLabel:
                          attendanceStats.total > 0
                            ? `${attendanceStats.percentage}% (${attendanceStats.present + attendanceStats.late}/${attendanceStats.total})`
                            : '—',
                        rows: examData.marksRows,
                        totalMax: examData.totalMax,
                        totalObtained: examData.totalObtained,
                        percentage: examData.percentage,
                        overallGrade: examData.grade,
                        divisionHi: examData.divisionHi,
                        divisionEn: examData.divisionEn,
                        overallStatus: examData.overallStatus,
                        verificationCode: `MMPS-${(currentStudent.admissionNo || 'STD')
                          .replace(/[^A-Z0-9]/gi, '')
                          .slice(-6)}-${(activeExam?.id || 'EX').slice(-4).toUpperCase()}`,
                      }}
                    />
                  </div>
                </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 6: HOMEWORK, TIMETABLE, NOTICES & LEAVE APPLICATION */}
            {activeTab === 'student_homework' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Homework & Timetable */}
                <div className="lg:col-span-7 space-y-5">
                  <div id="stu-sub-hw_daily" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-2xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#0018A8]" />
                        <span>
                          {lang === 'hi'
                            ? `दैनिक गृहकार्य (${currentStudent.className}-${currentStudent.section})`
                            : `Daily Homework (${currentStudent.className}-${currentStudent.section})`}
                        </span>
                      </h3>
                      {classHomework.length > 0 && (
                        <span className="text-xs font-mono font-extrabold text-emerald-700">
                          पूर्ण: {completedClassHwCount}/{classHomework.length}
                        </span>
                      )}
                    </div>

                    {/* Homework Completion Progress Bar + Subject Filter & Search */}
                    {classHomework.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-blue-600 to-emerald-600 rounded-full transition-all"
                              style={{
                                width: `${Math.round((completedClassHwCount / classHomework.length) * 100)}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-600">
                            <span>
                              पूर्ण किया: {completedClassHwCount} (
                              {Math.round((completedClassHwCount / classHomework.length) * 100)}%)
                            </span>
                            <span>शेष: {classHomework.length - completedClassHwCount}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex-1 min-w-[160px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={hwSearchQuery}
                              onChange={(e) => setHwSearchQuery(e.target.value)}
                              placeholder="विषय या पाठ खोजें..."
                              className="w-full h-8 pl-8 pr-2.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <select
                            value={hwSubjectFilter}
                            onChange={(e) => setHwSubjectFilter(e.target.value)}
                            className="h-8 px-2.5 text-xs font-bold border border-slate-200 rounded-lg bg-white text-slate-800"
                          >
                            <option value="ALL">सभी विषय ({classHomework.length})</option>
                            {hwSubjectOptions.map((sub) => (
                              <option key={sub} value={sub}>
                                {sub}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {filteredClassHomework.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        {lang === 'hi'
                          ? 'आपकी कक्षा के लिए अभी कोई नया गृहकार्य नहीं है।'
                          : 'No homework assigned for your class yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredClassHomework.map((hw) => {
                          const isDone = completedHwIds.includes(hw.id);
                          return (
                            <div
                              key={hw.id}
                              className={`p-3.5 rounded-xl border space-y-1.5 transition-colors ${
                                isDone
                                  ? 'bg-emerald-50/50 border-emerald-200'
                                  : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[11px] font-bold">
                                    {hw.subject}
                                  </span>
                                  {hw.questionBankHomework && (
                                    <span className="px-2 py-0.5 rounded bg-amber-400 text-[#0B1D51] text-[10.5px] font-black">
                                      🏆 परीक्षा प्रश्न बैंक ({hw.questionBankHomework.totalQuestions}Q)
                                    </span>
                                  )}
                                  {hw.teacherName && (
                                    <span className="text-[11px] text-slate-500 font-semibold">
                                      शिक्षक: {hw.teacherName}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-mono text-slate-500">
                                    {formatDateDMY(hw.assignedDate)} · अंतिम:{' '}
                                    {formatDateDMY(hw.dueDate)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleHomeworkDone(hw.id)}
                                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer border transition-colors ${
                                      isDone
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {isDone ? '✓ पूर्ण' : '○ पूर्ण करें'}
                                  </button>
                                </div>
                              </div>
                              <h4
                                className={`text-xs sm:text-sm font-extrabold ${
                                  isDone ? 'text-emerald-950 line-through' : 'text-slate-900'
                                }`}
                              >
                                {hw.title}
                              </h4>
                              <HomeworkTextDisplay
                                textHi={hw.textHi}
                                textEn={hw.textEn}
                                description={hw.description}
                                lang={lang}
                              />
                              {hw.questionBankHomework && (
                                <StudentQuestionBankHomeworkCard
                                  hw={hw}
                                  studentId={currentStudent.id}
                                  studentName={`${currentStudent.firstName} ${currentStudent.lastName}`.trim()}
                                  schoolName={
                                    coreDirectory.settings.schoolName ||
                                    'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'
                                  }
                                  schoolLogo={docLogo || schoolLogo || DEFAULT_SCHOOL_CREST}
                                  activeSession={activeSession}
                                  lang={lang}
                                />
                              )}
                              {hw.attachments && hw.attachments.length > 0 && (
                                <HomeworkAttachmentList
                                  attachments={hw.attachments}
                                  lang={lang}
                                  homeworkTitle={`${hw.subject}: ${hw.title}`}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Class Syllabus Progress Tracker */}
                  {classSyllabus.length > 0 && (
                    <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                          <FileCheck2 className="w-4 h-4 text-emerald-600" />
                          <span>मेरी कक्षा का पाठ्यक्रम प्रगति ({currentStudent.className})</span>
                        </h3>
                        <span className="text-xs font-mono font-black text-emerald-700">
                          {classSyllabusAvgPct}% पूर्ण
                        </span>
                      </div>
                      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                        {classSyllabus.map((sy) => (
                          <div
                            key={sy.id}
                            className="p-3 rounded-xl bg-emerald-50/40 border border-emerald-100 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-slate-900 truncate">
                                {sy.subject} · {sy.chapterNo}: {sy.chapterTitle}
                              </span>
                              <span className="font-mono font-extrabold text-emerald-700 shrink-0">
                                {sy.completionPercent}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-emerald-200/70 overflow-hidden">
                              <div
                                className="h-full bg-emerald-600 rounded-full"
                                style={{ width: `${sy.completionPercent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Class Timetable */}
                  <div id="stu-sub-hw_timetable" className="bg-white border-2 border-[#dfc79c] rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#D90429]" />
                      <span>
                        {lang === 'hi'
                          ? `⏰ कक्षा समय-सारणी (${currentStudent.className})`
                          : `⏰ Class Timetable (${currentStudent.className})`}
                      </span>
                    </h3>
                    {classTimetable.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No timetable periods published for {currentStudent.className} yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700">
                              <th className="py-2 px-3">Day</th>
                              <th className="py-2 px-3">Period</th>
                              <th className="py-2 px-3">Time</th>
                              <th className="py-2 px-3">Subject</th>
                              <th className="py-2 px-3">Teacher</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {classTimetable.map((tt) => (
                              <tr key={tt.id}>
                                <td className="py-2 px-3 font-semibold">{tt.day}</td>
                                <td className="py-2 px-3 font-mono">#{tt.periodNo}</td>
                                <td className="py-2 px-3 font-mono">
                                  {tt.startTime} - {tt.endTime}
                                </td>
                                <td className="py-2 px-3 font-bold text-[#0018A8]">{tt.subject}</td>
                                <td className="py-2 px-3">{tt.teacherName || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: School Notices & Student Leave Application */}
                <div id="stu-sub-hw_leave_notice" className="lg:col-span-5 space-y-5">
                  {/* Notices */}
                  <div className="bg-white border-2 border-amber-300 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#D90429]" />
                      <span>
                        {lang === 'hi'
                          ? '📢 विद्यालय सूचना पटल (School Notices)'
                          : '📢 School Notice Board'}
                      </span>
                    </h3>
                    <div className="max-h-[580px] overflow-y-auto pr-1">
                      <PortalNoticeBoardList
                        notices={studentNotices}
                        settings={coreDirectory.settings}
                        mediaCache={mediaCache}
                        lang={lang}
                      />
                    </div>
                  </div>

                  {/* Student Leave Application */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51]">
                      {lang === 'hi'
                        ? '✉️ अवकाश हेतु आवेदन (Apply for Leave)'
                        : '✉️ Apply for Student Leave'}
                    </h3>
                    {leaveNotice && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{leaveNotice}</span>
                      </div>
                    )}
                    <form onSubmit={handleLeaveSubmit} className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-slate-600 mb-1">
                            {lang === 'hi' ? 'कब से (From Date)' : 'From Date'}
                          </label>
                          <input
                            required
                            type="date"
                            value={leaveFrom}
                            onChange={(e) => setLeaveFrom(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">
                            {lang === 'hi' ? 'कब तक (To Date)' : 'To Date'}
                          </label>
                          <input
                            required
                            type="date"
                            value={leaveTo}
                            onChange={(e) => setLeaveTo(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">
                          {lang === 'hi' ? 'अवकाश का कारण (Reason)' : 'Reason for Leave'}
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={leaveReason}
                          onChange={(e) => setLeaveReason(e.target.value)}
                          placeholder={
                            lang === 'hi'
                              ? 'अवकाश का कारण लिखें...'
                              : 'Write reason for leave...'
                          }
                          className="w-full p-2.5 border border-slate-300 rounded-lg"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full h-9 rounded-xl bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'hi' ? 'आवेदन भेजें (Submit Leave)' : 'Submit Leave Request'}
                        </span>
                      </button>
                    </form>

                    {myLeaveRequests.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <div className="text-xs font-bold text-slate-700">
                          {lang === 'hi' ? 'मेरे अवकाश आवेदन:' : 'My Leave Requests:'}
                        </div>
                        {myLeaveRequests.map((lv) => (
                          <div
                            key={lv.id}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-mono font-bold">
                                {lv.fromDate} → {lv.toDate}
                              </div>
                              <div className="text-slate-600">{lv.reason}</div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                lv.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : lv.status === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {lv.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: LIVE SCHOOL BUS GPS TRACKING */}
            {activeTab === 'student_bus_tracking' && (
              <div id="stu-sub-bus_live_map">
                <div id="stu-sub-bus_route_stops" />
                <StudentBusTrackingTab
                  lang={lang}
                  schoolName={coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}
                  schoolPhone={coreDirectory.settings.phone || coreDirectory.websiteConfig?.whatsappInquiryPhone}
                  routes={coreDirectory.transportRoutes}
                  assignedRoute={studentBusRoute}
                  studentName={`${currentStudent.firstName} ${currentStudent.lastName}`.trim()}
                  studentClass={`${currentStudent.className}-${currentStudent.section}`}
                />
              </div>
            )}
                </div>
              </div>

            {/* Self-Service Modal for Student Profile Edit / Password Change (Works from ANY Tab) */}
            {accountModalMode !== 'NONE' && (
              <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
                <div className="w-full max-w-lg bg-white rounded-2xl border-2 border-[#0B1D51] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
                  <div className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white px-5 py-3.5 flex items-center justify-between sticky top-0 z-10">
                    <h4 className="text-sm font-black flex items-center gap-2">
                      {accountModalMode === 'PROFILE' ? (
                        <>
                          <Edit2 className="w-4 h-4 text-amber-300" />
                          <span>{lang === 'hi' ? 'छात्र प्रोफाइल अपडेट करें' : 'Update Student Profile'}</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4 text-emerald-300" />
                          <span>{lang === 'hi' ? 'लॉगिन पासवर्ड बदलें' : 'Change Login Password'}</span>
                        </>
                      )}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setAccountModalMode('NONE')}
                      className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {accountModalMode === 'PROFILE' && canEditStudentProfile && (
                    <form onSubmit={handleSaveStudentProfile} className="p-5 space-y-3 text-xs">
                      <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-[#0B1D51] font-semibold">
                        प्रवेश क्रमांक ({currentStudent.admissionNo}), कक्षा ({currentStudent.className}-{currentStudent.section}) और रजिस्टर्ड मोबाइल नंबर ({currentStudent.guardianPhone}) केवल विद्यालय कार्यालय द्वारा बदले जा सकते हैं।
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            पिता का नाम (Father&apos;s Name)
                          </label>
                          <input
                            type="text"
                            value={editFatherName}
                            onChange={(e) => setEditFatherName(e.target.value)}
                            placeholder="Father's Name"
                            className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            माता का नाम (Mother&apos;s Name)
                          </label>
                          <input
                            type="text"
                            value={editMotherName}
                            onChange={(e) => setEditMotherName(e.target.value)}
                            placeholder="Mother's Name"
                            className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-bold text-slate-700">
                              समग्र आईडी (Samagra / SSSM ID)
                            </label>
                            {editSssmId && (
                              <span
                                className={`text-[10px] font-mono font-bold ${
                                  editSssmId.length === 9 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {editSssmId.length}/9 अंक
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={9}
                            value={editSssmId}
                            onChange={(e) => setEditSssmId(sanitizeSssm9(e.target.value))}
                            placeholder="9 अंकों की समग्र ID डालें"
                            className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-bold text-slate-700">
                              आधार नंबर (Aadhar No.)
                            </label>
                            {editAadharNo && (
                              <span
                                className={`text-[10px] font-mono font-bold ${
                                  editAadharNo.length === 12 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {editAadharNo.length}/12 अंक
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={12}
                            value={editAadharNo}
                            onChange={(e) => setEditAadharNo(sanitizeAadhaar12(e.target.value))}
                            placeholder="12 अंकों का आधार नंबर डालें"
                            className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">जन्म तिथि (DOB)</label>
                          <input
                            type="date"
                            value={editDob}
                            onChange={(e) => setEditDob(e.target.value)}
                            className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">ब्लड ग्रुप (Blood Group)</label>
                          <input
                            type="text"
                            value={editBloodGroup}
                            onChange={(e) => setEditBloodGroup(e.target.value)}
                            placeholder="e.g. O+, B+"
                            className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">पता (Address)</label>
                        <textarea
                          rows={2}
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                          className="w-full p-2.5 border border-slate-300 rounded-lg"
                        />
                      </div>

                      {profileErrorMsg && (
                        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                          ⚠️ {profileErrorMsg}
                        </div>
                      )}
                      {profileSaveMsg && (
                        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                          {profileSaveMsg}
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setAccountModalMode('NONE')}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                        >
                          बंद करें
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-[#0018A8] hover:bg-blue-900 text-white font-bold cursor-pointer"
                        >
                          ✅ सेव करें (Save Profile)
                        </button>
                      </div>
                    </form>
                  )}

                  {accountModalMode === 'PASSWORD' && canChangeStudentPassword && (
                    <form onSubmit={handleChangeStudentPassword} className="p-5 space-y-3 text-xs">
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                        लॉगिन मोबाइल नंबर:{' '}
                        <strong className="font-mono">
                          {extractValid10DigitMobile(currentStudent.guardianPhone) || currentStudent.admissionNo}
                        </strong>
                        {' · '}नया पासवर्ड कम से कम 6 अक्षरों का रखें।
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          वर्तमान पासवर्ड (Current Password) *
                        </label>
                        <input
                          required
                          type="password"
                          value={curPassword}
                          onChange={(e) => setCurPassword(e.target.value)}
                          placeholder={`डिफ़ॉल्ट: ${DEFAULT_PORTAL_PASSWORD}`}
                          className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          नया पासवर्ड (New Password) *
                        </label>
                        <input
                          required
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="कम से कम 6 अक्षर (e.g. Rahul@2026)"
                          className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          नया पासवर्ड दोबारा डालें (Confirm New Password) *
                        </label>
                        <input
                          required
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="नया पासवर्ड कन्फर्म करें"
                          className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      {passwordErrorMsg && (
                        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                          ⚠️ {passwordErrorMsg}
                        </div>
                      )}
                      {passwordSaveMsg && (
                        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                          {passwordSaveMsg}
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setAccountModalMode('NONE')}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                        >
                          बंद करें
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-[#D90429] hover:bg-red-700 text-white font-bold cursor-pointer"
                        >
                          🔑 पासवर्ड अपडेट करें
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
              </>
            )}
          </>
        )}
          </div>
        </main>
      </div>

      {/* OFFICIAL FEE RECEIPT PREVIEW & 1-CLICK PDF DOWNLOAD MODAL */}
      {previewReceipt && currentStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setPreviewReceipt(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border-2 border-[#0B1D51] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Action Header */}
            <div className="bg-[#0B1D51] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="text-xs sm:text-sm font-black">
                  {lang === 'hi'
                    ? `आधिकारिक फीस रसीद — ${previewReceipt.record.receiptNo}`
                    : `Official Fee Receipt — ${previewReceipt.record.receiptNo}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingReceiptPdf}
                  onClick={() => void handleDownloadPreviewReceiptPdf()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {downloadingReceiptPdf
                      ? lang === 'hi'
                        ? 'डाउनलोड हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'PDF डाउनलोड'
                      : 'Download PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={downloadingReceiptPdf}
                  onClick={() => void handleDownloadPreviewReceiptJpeg()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-xs"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>HD JPEG</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handlePrintSingleReceipt(
                      previewReceipt.record,
                      previewReceipt.studentPaidAmount,
                      previewReceipt.studentBalanceAfter
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReceipt(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable / PDF-Downloadable Official Receipt Card */}
            <div className="p-4 sm:p-5 bg-slate-100 max-h-[80vh] overflow-y-auto">
              <div
                ref={receiptPreviewRef}
                className="relative bg-white border-[3px] border-double border-[#0B1D51] rounded-xl p-4 sm:p-5 text-slate-900 overflow-hidden shadow-xs"
              >
                {/* Watermark */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06]">
                  <img
                    src={docLogo}
                    alt=""
                    className="w-48 h-48 object-contain rounded-full"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* School Header */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0B1D51] pb-3 mb-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={docLogo}
                      alt="School Crest"
                      className="w-14 h-14 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <img
                        src={DEFAULT_SCHOOL_CREST}
                        alt={coreDirectory.settings.schoolName}
                        className="h-11 sm:h-14 w-auto max-w-full object-contain object-left block"
                        referrerPolicy="no-referrer"
                      />
                      <p className="text-[11px] font-bold text-[#1e3a8a] mt-0.5">
                        {coreDirectory.settings.address}, {coreDirectory.settings.district} ({coreDirectory.settings.state})
                      </p>
                      <p className="text-[10px] text-slate-500 font-semibold">
                        UDISE: {coreDirectory.settings.uDiseCode || '—'} · Session: {previewReceipt.record.academicYear || activeSession}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-block bg-[#0B1D51] text-white px-2.5 py-1 rounded text-[11px] font-black">
                      आधिकारिक शुल्क रसीद / FEE RECEIPT
                    </div>
                    <div className="mt-1 text-xs font-mono font-black text-[#D90429]">
                      No: {previewReceipt.record.receiptNo}
                    </div>
                    <div className="text-[11px] text-slate-600 font-semibold">
                      Date: {formatDateDMY(previewReceipt.record.paymentDate)}
                    </div>
                  </div>
                </div>

                {/* Verified Online Payment Strip */}
                {(previewReceipt.onlineReq ||
                  String(previewReceipt.record.receiptNo || '').startsWith('MMPS/ONL/')) && (
                  <div className="relative z-10 mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-black text-emerald-900">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      {lang === 'hi'
                        ? 'एडमिन द्वारा स्वीकृत ऑनलाइन UPI भुगतान (Verified & Approved ✓)'
                        : 'Admin Verified Online UPI Payment (Approved ✓)'}
                    </span>
                    {previewReceipt.onlineReq?.utrNumber && (
                      <span className="font-mono font-bold text-emerald-950 bg-white px-2 py-0.5 rounded border border-emerald-200">
                        UTR: {previewReceipt.onlineReq.utrNumber}
                      </span>
                    )}
                  </div>
                )}

                {/* Student & Payment Metadata Grid */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs mb-3.5">
                  <div>
                    <span className="text-slate-500 font-semibold">छात्र (Student): </span>
                    <strong className="text-[#0B1D51]">
                      {currentStudent.firstName} {currentStudent.lastName}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">प्रवेश क्र. (Adm No): </span>
                    <strong className="font-mono">{currentStudent.admissionNo}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">कक्षा (Class): </span>
                    <strong>
                      {currentStudent.className} - {currentStudent.section}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">पिता (Father): </span>
                    <strong>{currentStudent.fatherName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">गाँव / रूट (Village): </span>
                    <strong>{feeStats.villageName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">माध्यम (Mode): </span>
                    <strong>
                      {previewReceipt.onlineReq?.paymentApp
                        ? `${previewReceipt.record.paymentMode} (${previewReceipt.onlineReq.paymentApp})`
                        : previewReceipt.record.paymentMode}
                    </strong>
                  </div>
                </div>

                {/* Amount Particulars Table */}
                <table className="relative z-10 w-full text-xs border-collapse mb-3.5">
                  <thead>
                    <tr className="bg-[#0B1D51] text-white">
                      <th className="py-2 px-3 text-left border border-[#0B1D51]">
                        विवरण (Particulars)
                      </th>
                      <th className="py-2 px-3 text-right border border-[#0B1D51]">
                        राशि (Amount ₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-2 px-3 border border-slate-300 font-bold">
                        {previewReceipt.record.feeType || 'School Tuition & Annual Fee'}
                      </td>
                      <td className="py-2 px-3 border border-slate-300 text-right font-mono font-black">
                        {formatCurrency(previewReceipt.studentPaidAmount)}
                      </td>
                    </tr>
                    {previewReceipt.studentBalanceAfter !== undefined && (
                      <tr className="bg-amber-50">
                        <td className="py-2 px-3 border border-slate-300 font-bold text-amber-900">
                          वर्तमान शेष बकाया (Remaining Balance Due)
                        </td>
                        <td className="py-2 px-3 border border-slate-300 text-right font-mono font-black text-amber-900">
                          {formatCurrency(previewReceipt.studentBalanceAfter)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-emerald-50 text-sm">
                      <td className="py-2.5 px-3 border border-emerald-600 font-black text-emerald-900">
                        जमा कुल राशि (Total Paid Amount)
                      </td>
                      <td className="py-2.5 px-3 border border-emerald-600 text-right font-mono font-black text-emerald-900">
                        {formatCurrency(previewReceipt.studentPaidAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {previewReceipt.record.remarks && (
                  <div className="relative z-10 mb-3.5 px-3 py-2 rounded-lg bg-amber-50/70 border border-dashed border-[#0B1D51] text-[11px] text-slate-700 font-semibold">
                    <span className="font-black text-[#0B1D51]">नोट / विवरण: </span>
                    {previewReceipt.record.remarks}
                  </div>
                )}

                {/* Footer & Authorized Signatory */}
                <div className="relative z-10 flex items-end justify-between gap-3 pt-3 border-t border-dashed border-slate-300 text-[11px]">
                  <div className="text-slate-600">
                    <div>
                      Approved / Collected By:{' '}
                      <strong className="text-slate-800">
                        {previewReceipt.record.collectedBy || 'School Office'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Computer-generated official digital receipt — valid without physical stamp.
                    </div>
                  </div>
                  <div className="text-center shrink-0">
                    <div className="h-5" />
                    <div className="font-black text-[#0B1D51] border-t border-[#0B1D51] pt-1">
                      अधिकृत हस्ताक्षर (Authorized Signatory)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <UserManualPdfModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        initialRole="STUDENT"
        restrictToRole="STUDENT"
      />
    </div>
  );
};
