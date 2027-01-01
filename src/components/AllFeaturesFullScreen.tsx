import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  BookMarked,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calculator,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  FolderCheck,
  Globe,
  GraduationCap,
  IdCard,
  IndianRupee,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Library,
  Megaphone,
  MessageCircle,
  Monitor,
  Package,
  Palette,
  PenTool,
  Printer,
  QrCode,
  Receipt,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ActiveTab } from '../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';
import { resolveBrandSizing } from '../lib/brandSizingUtils';
import { isSubTabAllowedForRole } from '../lib/permissionsUtils';
import { DisplayViewMode } from '../lib/viewModeUtils';

export interface AllFeaturesFullScreenProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFeature: (tab: ActiveTab, subTab?: string) => void;
  onOpenManual: () => void;
  allowedTabs: ActiveTab[];
  teacherCanTakeAttendance: boolean;
  defaultLaunchEnabled: boolean;
  onToggleDefaultLaunch: () => void;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
  backLabel?: string;
  forwardLabel?: string;
  displayViewMode?: DisplayViewMode;
  onChangeDisplayViewMode?: (mode: DisplayViewMode) => void;
}

interface AzFeatureItem {
  id: string;
  letter: string;
  isPrimaryLetterCard?: boolean;
  titleEn: string;
  titleHi: string;
  keywords: string;
  tab?: ActiveTab;
  subTab?: string;
  action?: 'OPEN_MANUAL';
  superAdminOnly?: boolean;
  requiresTeacherAttendance?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  /** Vibrant ERP-matched card styling */
  cardBg: string;
  cardBorder: string;
  iconGradient: string;
  letterBg: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Rich ERP-coordinated color palettes (Navy, Royal Blue, Crimson, Emerald, Amber, Indigo, Teal, Rose, Sky, Violet)
 * matching our ERP's MODULE_VISUAL_THEMES.
 */
const PALETTES = {
  royalBlue: {
    cardBg: 'bg-gradient-to-br from-blue-50 via-white to-indigo-50/90 hover:from-blue-100/80 hover:to-indigo-100/80',
    cardBorder: 'border-blue-200/90 hover:border-[#0018A8]',
    iconGradient: 'bg-gradient-to-br from-[#0B1D51] to-[#0018A8]',
    letterBg: 'bg-[#0018A8]',
  },
  crimson: {
    cardBg: 'bg-gradient-to-br from-rose-50 via-white to-red-50/90 hover:from-rose-100/80 hover:to-red-100/80',
    cardBorder: 'border-rose-200/90 hover:border-[#D90429]',
    iconGradient: 'bg-gradient-to-br from-[#D90429] to-rose-600',
    letterBg: 'bg-[#D90429]',
  },
  emerald: {
    cardBg: 'bg-gradient-to-br from-emerald-50 via-white to-teal-50/90 hover:from-emerald-100/80 hover:to-teal-100/80',
    cardBorder: 'border-emerald-200/90 hover:border-emerald-600',
    iconGradient: 'bg-gradient-to-br from-emerald-600 to-teal-600',
    letterBg: 'bg-emerald-600',
  },
  amber: {
    cardBg: 'bg-gradient-to-br from-amber-50 via-white to-orange-50/90 hover:from-amber-100/80 hover:to-orange-100/80',
    cardBorder: 'border-amber-200/90 hover:border-amber-600',
    iconGradient: 'bg-gradient-to-br from-amber-500 to-orange-600',
    letterBg: 'bg-amber-600',
  },
  indigo: {
    cardBg: 'bg-gradient-to-br from-indigo-50 via-white to-violet-50/90 hover:from-indigo-100/80 hover:to-violet-100/80',
    cardBorder: 'border-indigo-200/90 hover:border-indigo-600',
    iconGradient: 'bg-gradient-to-br from-indigo-600 to-violet-600',
    letterBg: 'bg-indigo-600',
  },
  teal: {
    cardBg: 'bg-gradient-to-br from-teal-50 via-white to-cyan-50/90 hover:from-teal-100/80 hover:to-cyan-100/80',
    cardBorder: 'border-teal-200/90 hover:border-teal-600',
    iconGradient: 'bg-gradient-to-br from-teal-600 to-cyan-600',
    letterBg: 'bg-teal-600',
  },
  sky: {
    cardBg: 'bg-gradient-to-br from-sky-50 via-white to-blue-50/90 hover:from-sky-100/80 hover:to-blue-100/80',
    cardBorder: 'border-sky-200/90 hover:border-sky-600',
    iconGradient: 'bg-gradient-to-br from-sky-600 to-blue-600',
    letterBg: 'bg-sky-600',
  },
  purple: {
    cardBg: 'bg-gradient-to-br from-purple-50 via-white to-fuchsia-50/90 hover:from-purple-100/80 hover:to-fuchsia-100/80',
    cardBorder: 'border-purple-200/90 hover:border-purple-600',
    iconGradient: 'bg-gradient-to-br from-purple-600 to-fuchsia-600',
    letterBg: 'bg-purple-600',
  },
};

const AZ_FEATURES: AzFeatureItem[] = [
  // A
  {
    id: 'a-attendance',
    letter: 'A',
    isPrimaryLetterCard: true,
    titleEn: 'Attendance Register',
    titleHi: 'छात्र उपस्थिति',
    keywords: 'attendance hajiri present absent register daily',
    tab: 'attendance',
    subTab: 'register',
    requiresTeacherAttendance: true,
    icon: CalendarCheck,
    ...PALETTES.teal,
  },
  {
    id: 'a-admit-cards',
    letter: 'A',
    titleEn: 'Admit Cards & Date Sheet',
    titleHi: 'प्रवेश पत्र व डेटशीट',
    keywords: 'admit card hall ticket date sheet exam schedule',
    tab: 'exams',
    subTab: 'datesheet',
    icon: ClipboardCheck,
    ...PALETTES.amber,
  },
  {
    id: 'a-accounts-passbook',
    letter: 'A',
    titleEn: 'Accounts Passbook',
    titleHi: 'स्कूल पासबुक',
    keywords: 'accounts passbook cashbook ledger balance bank',
    tab: 'accounts',
    subTab: 'passbook',
    icon: Wallet,
    ...PALETTES.emerald,
  },
  {
    id: 'a-admin-center',
    letter: 'A',
    titleEn: 'Admin Control Center',
    titleHi: 'एडमिन कंट्रोल',
    keywords: 'admin control permissions settings roles security',
    tab: 'admin',
    icon: ShieldCheck,
    ...PALETTES.royalBlue,
  },

  // B
  {
    id: 'b-bell-system',
    letter: 'B',
    isPrimaryLetterCard: true,
    titleEn: 'Bell System (Auto)',
    titleHi: 'ऑटो स्कूल घंटी',
    keywords: 'bell ghanti period ring alarm schedule sound',
    tab: 'academics',
    subTab: 'bell',
    icon: Bell,
    ...PALETTES.amber,
  },
  {
    id: 'b-bus-transport',
    letter: 'B',
    titleEn: 'Bus & Transport',
    titleHi: 'बस व परिवहन',
    keywords: 'bus transport vehicle route village driver van',
    tab: 'operations',
    subTab: 'transport',
    icon: Bus,
    ...PALETTES.sky,
  },
  {
    id: 'b-bulk-edit',
    letter: 'B',
    titleEn: 'Bulk Edit Students',
    titleHi: 'थोक छात्र संपादन',
    keywords: 'bulk edit students spreadsheet mass update samagra',
    tab: 'students',
    subTab: 'bulk_edit',
    icon: CheckSquare,
    ...PALETTES.royalBlue,
  },
  {
    id: 'b-bulk-certificates',
    letter: 'B',
    titleEn: 'Bulk Certificates',
    titleHi: 'थोक प्रमाण पत्र',
    keywords: 'bulk certificates print batch bonafide character',
    tab: 'documents',
    subTab: 'bulk',
    icon: Printer,
    ...PALETTES.indigo,
  },

  // C
  {
    id: 'c-classes-combined',
    letter: 'C',
    isPrimaryLetterCard: true,
    titleEn: 'Classes & Combined',
    titleHi: 'कक्षा व कंबाइंड बैच',
    keywords: 'classes sections combined batch nursery lkg ukg subjects',
    tab: 'academics',
    subTab: 'classes',
    icon: Layers,
    ...PALETTES.indigo,
  },
  {
    id: 'c-certificates-studio',
    letter: 'C',
    titleEn: 'Certificates (16 Types)',
    titleHi: '16 प्रमाण पत्र स्टूडियो',
    keywords: 'certificates studio bonafide character dob praman patra',
    tab: 'documents',
    subTab: 'studio',
    icon: BadgeCheck,
    ...PALETTES.crimson,
  },
  {
    id: 'c-custom-master-sheet',
    letter: 'C',
    titleEn: 'Custom Master Sheet',
    titleHi: 'कस्टम मास्टर शीट',
    keywords: 'custom master sheet columns report builder print',
    tab: 'reports',
    subTab: 'CUSTOM_MASTER_SHEET',
    icon: FileSpreadsheet,
    ...PALETTES.emerald,
  },

  // D
  {
    id: 'd-dashboard',
    letter: 'D',
    isPrimaryLetterCard: true,
    titleEn: 'Dashboard Home',
    titleHi: 'मुख्य डैशबोर्ड',
    keywords: 'dashboard home overview summary stats kpi command',
    tab: 'dashboard',
    subTab: 'overview',
    icon: LayoutDashboard,
    ...PALETTES.royalBlue,
  },
  {
    id: 'd-dues-defaulters',
    letter: 'D',
    titleEn: 'Dues & Defaulters',
    titleHi: 'बकाया फीस सूची',
    keywords: 'dues defaulters pending fee balance demand bill bakaya',
    tab: 'finance',
    subTab: 'dues',
    icon: Receipt,
    ...PALETTES.crimson,
  },
  {
    id: 'd-document-checklist',
    letter: 'D',
    titleEn: 'Document Checklist',
    titleHi: 'दस्तावेज़ जाँच सूची',
    keywords: 'documents checklist aadhaar samagra birth certificate tc',
    tab: 'students',
    subTab: 'documents',
    icon: FolderCheck,
    ...PALETTES.teal,
  },

  // E
  {
    id: 'e-exam-master',
    letter: 'E',
    isPrimaryLetterCard: true,
    titleEn: 'Exam Master',
    titleHi: 'परीक्षा प्रबंधन',
    keywords: 'exam master test setup quarterly annual pariksha',
    tab: 'exams',
    subTab: 'exams',
    icon: Award,
    ...PALETTES.crimson,
  },
  {
    id: 'e-expenses',
    letter: 'E',
    titleEn: 'Expenses Register',
    titleHi: 'खर्च रजिस्टर',
    keywords: 'expenses kharch voucher bill spending payment',
    tab: 'finance',
    subTab: 'expenses',
    icon: CreditCard,
    ...PALETTES.amber,
  },
  {
    id: 'e-enrollment-matrix',
    letter: 'E',
    titleEn: 'Enrollment Matrix',
    titleHi: 'नामांकन व जातिवार',
    keywords: 'enrollment category matrix sc st obc gen boys girls',
    tab: 'reports',
    subTab: 'ENROLLMENT_CATEGORY',
    icon: FileText,
    ...PALETTES.sky,
  },

  // F
  {
    id: 'f-fee-counter',
    letter: 'F',
    isPrimaryLetterCard: true,
    titleEn: 'Fee Counter & Receipt',
    titleHi: 'फीस काउंटर व रसीद',
    keywords: 'fee counter collect receipt payment tuition bus fees',
    tab: 'finance',
    subTab: 'collect',
    icon: IndianRupee,
    ...PALETTES.emerald,
  },
  {
    id: 'f-faculty-staff',
    letter: 'F',
    titleEn: 'Faculty & Staff',
    titleHi: 'शिक्षक व स्टाफ',
    keywords: 'faculty teachers staff employees directory assign class',
    tab: 'faculty',
    icon: Briefcase,
    ...PALETTES.indigo,
  },
  {
    id: 'f-fee-matrix',
    letter: 'F',
    titleEn: 'Fee Matrix Setup',
    titleHi: 'फीस संरचना मास्टर',
    keywords: 'fee matrix structure village class tuition bus rate',
    tab: 'finance',
    subTab: 'structures',
    icon: Calculator,
    ...PALETTES.royalBlue,
  },

  // G
  {
    id: 'g-govt-mp-registers',
    letter: 'G',
    isPrimaryLetterCard: true,
    titleEn: 'Govt MP Registers',
    titleHi: 'म.प्र. शासकीय पंजिका',
    keywords: 'govt mp registers panjika dakhil kharij scholar rskmp',
    tab: 'mp_registers',
    subTab: 'scholar_register',
    icon: Landmark,
    ...PALETTES.amber,
  },
  {
    id: 'g-gate-pass',
    letter: 'G',
    titleEn: 'Gate Pass & Visitors',
    titleHi: 'गेट पास व आगंतुक',
    keywords: 'gate pass visitors entry log security early leave',
    tab: 'operations',
    subTab: 'visitors',
    icon: UserCheck,
    ...PALETTES.sky,
  },

  // H
  {
    id: 'h-homework',
    letter: 'H',
    isPrimaryLetterCard: true,
    titleEn: 'Homework Hub',
    titleHi: 'गृहकार्य (PDF/JPG)',
    keywords: 'homework assignment diary pdf word jpg classwork',
    tab: 'academics',
    subTab: 'homework',
    icon: BookOpen,
    ...PALETTES.purple,
  },
  {
    id: 'h-holidays',
    letter: 'H',
    titleEn: 'Holiday Calendar',
    titleHi: 'अवकाश कैलेंडर',
    keywords: 'holiday calendar vacation chutti festival off days',
    tab: 'attendance',
    subTab: 'holidays',
    icon: CalendarDays,
    ...PALETTES.crimson,
  },

  // I
  {
    id: 'i-id-card',
    letter: 'I',
    isPrimaryLetterCard: true,
    titleEn: 'ID Card Designer',
    titleHi: 'पहचान पत्र (ID Card)',
    keywords: 'id card identity badge photo qr print pro designer',
    tab: 'documents',
    subTab: 'pro_id_card',
    icon: IdCard,
    ...PALETTES.sky,
  },
  {
    id: 'i-income-register',
    letter: 'I',
    titleEn: 'Income Register',
    titleHi: 'आय रजिस्टर (Income)',
    keywords: 'income register aay revenue cash inflow receipts',
    tab: 'accounts',
    subTab: 'income',
    icon: TrendingUp,
    ...PALETTES.emerald,
  },
  {
    id: 'i-inventory',
    letter: 'I',
    titleEn: 'Inventory & Stock',
    titleHi: 'स्टॉक व संपत्ति',
    keywords: 'inventory assets stock furniture lab equipment store',
    tab: 'operations',
    subTab: 'inventory',
    icon: Package,
    ...PALETTES.indigo,
  },

  // J
  {
    id: 'j-staff-ledger',
    letter: 'J',
    isPrimaryLetterCard: true,
    titleEn: 'Joining & Due Ledger',
    titleHi: 'स्टाफ बकाया / एडवांस',
    keywords: 'joining staff due advance balance ledger payout salary',
    tab: 'finance',
    subTab: 'salaries',
    icon: ClipboardList,
    ...PALETTES.teal,
  },

  // K
  {
    id: 'k-kakshonnati',
    letter: 'K',
    isPrimaryLetterCard: true,
    titleEn: 'Kakshonnati / Promote',
    titleHi: 'कक्षोन्नति / प्रमोशन',
    keywords: 'kakshonnati promotion promote next class session upgrade',
    tab: 'students',
    subTab: 'promotion',
    icon: GraduationCap,
    ...PALETTES.royalBlue,
  },

  // L
  {
    id: 'l-library',
    letter: 'L',
    isPrimaryLetterCard: true,
    titleEn: 'Library & Books',
    titleHi: 'पुस्तकालय (Library)',
    keywords: 'library books pustakalay issue return catalog',
    tab: 'operations',
    subTab: 'library',
    icon: Library,
    ...PALETTES.purple,
  },
  {
    id: 'l-leave-applications',
    letter: 'L',
    titleEn: 'Leave Applications',
    titleHi: 'अवकाश आवेदन',
    keywords: 'leave application chutti approve reject teacher student',
    tab: 'operations',
    subTab: 'leaves',
    icon: FileCheck2,
    ...PALETTES.crimson,
  },

  // M
  {
    id: 'm-marks-entry',
    letter: 'M',
    isPrimaryLetterCard: true,
    titleEn: 'Marks Entry Sheet',
    titleHi: 'अंक प्रविष्टि शीट',
    keywords: 'marks entry ank score grade exam result sheet',
    tab: 'exams',
    subTab: 'marks',
    icon: PenTool,
    ...PALETTES.amber,
  },
  {
    id: 'm-monthly-attendance',
    letter: 'M',
    titleEn: 'Monthly Attendance',
    titleHi: 'मासिक उपस्थिति',
    keywords: 'monthly attendance masik register summary percentage',
    tab: 'attendance',
    subTab: 'monthly',
    requiresTeacherAttendance: true,
    icon: Calendar,
    ...PALETTES.teal,
  },
  {
    id: 'm-monthly-pl',
    letter: 'M',
    titleEn: 'Monthly Profit & Loss',
    titleHi: 'मासिक लाभ-हानि',
    keywords: 'monthly profit loss income expense surplus report',
    tab: 'accounts',
    subTab: 'monthly',
    icon: TrendingUp,
    ...PALETTES.emerald,
  },
  {
    id: 'm-multi-school',
    letter: 'M',
    titleEn: 'Multi-School Manager',
    titleHi: 'मल्टी-स्कूल मैनेजर',
    keywords: 'multi school campus branch tenant super admin manager',
    tab: 'schools',
    superAdminOnly: true,
    icon: Building2,
    ...PALETTES.royalBlue,
  },

  // N
  {
    id: 'n-notice-board',
    letter: 'N',
    isPrimaryLetterCard: true,
    titleEn: 'Notice Board',
    titleHi: 'सूचना पटल (Notices)',
    keywords: 'notice board circular announcement suchna patal news',
    tab: 'operations',
    subTab: 'notices',
    icon: Megaphone,
    ...PALETTES.crimson,
  },

  // O
  {
    id: 'o-online-result',
    letter: 'O',
    isPrimaryLetterCard: true,
    titleEn: 'Online Result Portal',
    titleHi: 'ऑनलाइन रिज़ल्ट पोर्टल',
    keywords: 'online result portal fee gate publish website marksheet',
    tab: 'exams',
    subTab: 'online_portal',
    icon: Globe,
    ...PALETTES.sky,
  },
  {
    id: 'o-online-admissions',
    letter: 'O',
    titleEn: 'Online Admissions',
    titleHi: 'ऑनलाइन प्रवेश आवेदन',
    keywords: 'online admission inquiry request lead registration',
    tab: 'students',
    subTab: 'requests',
    icon: UserPlus,
    ...PALETTES.emerald,
  },

  // P
  {
    id: 'p-payroll-salary',
    letter: 'P',
    isPrimaryLetterCard: true,
    titleEn: 'Payroll & Salary Slip',
    titleHi: 'स्टाफ सैलरी व स्लिप',
    keywords: 'payroll salary slip vetan absent deduction bonus due advance',
    tab: 'finance',
    subTab: 'salaries',
    icon: Wallet,
    ...PALETTES.emerald,
  },
  {
    id: 'p-poster-studio',
    letter: 'P',
    titleEn: 'Poster Studio (Ads)',
    titleHi: 'पोस्टर व विज्ञापन',
    keywords: 'poster studio promotion banner social media ad festival',
    tab: 'promotion',
    subTab: 'poster_studio',
    icon: Sparkles,
    ...PALETTES.crimson,
  },
  {
    id: 'p-ptm-calendar',
    letter: 'P',
    titleEn: 'PTM & Calendar',
    titleHi: 'PTM व कैलेंडर',
    keywords: 'ptm parent teacher meeting academic calendar events',
    tab: 'academics',
    subTab: 'ptm',
    icon: CalendarDays,
    ...PALETTES.indigo,
  },

  // Q
  {
    id: 'q-qr-attendance',
    letter: 'Q',
    isPrimaryLetterCard: true,
    titleEn: 'QR Attendance Scan',
    titleHi: 'QR हाजिरी स्कैनर',
    keywords: 'qr attendance scanner camera barcode id scan',
    tab: 'attendance',
    subTab: 'qr',
    requiresTeacherAttendance: true,
    icon: QrCode,
    ...PALETTES.indigo,
  },
  {
    id: 'q-question-paper',
    letter: 'Q',
    titleEn: 'Question Paper Maker',
    titleHi: 'प्रश्न-पत्र निर्माता',
    keywords: 'question paper maker exam test print prashna patra',
    tab: 'smart_hub',
    subTab: 'question_paper',
    icon: FileText,
    ...PALETTES.amber,
  },

  // R
  {
    id: 'r-report-cards',
    letter: 'R',
    isPrimaryLetterCard: true,
    titleEn: 'Report Cards & Merit',
    titleHi: 'रिपोर्ट कार्ड व मेरिट',
    keywords: 'report card marksheet merit list topper rank result',
    tab: 'exams',
    subTab: 'results',
    icon: Award,
    ...PALETTES.royalBlue,
  },
  {
    id: 'r-rte-proforma',
    letter: 'R',
    titleEn: 'RTE 25% Proforma',
    titleHi: 'RTE 25% प्रतिपूर्ति',
    keywords: 'rte 25 reimbursement proforma mp govt free education',
    tab: 'mp_registers',
    subTab: 'rte_reimbursement_prapatra',
    icon: Landmark,
    ...PALETTES.amber,
  },

  // S
  {
    id: 's-student-directory',
    letter: 'S',
    isPrimaryLetterCard: true,
    titleEn: 'Student Directory',
    titleHi: 'विद्यार्थी डायरेक्टरी',
    keywords: 'student directory admissions profile search vidyarthi',
    tab: 'students',
    subTab: 'directory',
    icon: Users,
    ...PALETTES.sky,
  },
  {
    id: 's-siblings-fee',
    letter: 'S',
    titleEn: 'Siblings Combined Fee',
    titleHi: 'भाई-बहन संयुक्त फीस',
    keywords: 'siblings combined family fee bhai bahan receipt',
    tab: 'finance',
    subTab: 'siblings',
    icon: IndianRupee,
    ...PALETTES.emerald,
  },
  {
    id: 's-staff-attendance',
    letter: 'S',
    titleEn: 'Staff Attendance',
    titleHi: 'स्टाफ उपस्थिति',
    keywords: 'staff teacher attendance daily present absent half day',
    tab: 'attendance',
    subTab: 'teachers',
    icon: UserCheck,
    ...PALETTES.teal,
  },
  {
    id: 's-sessions-master',
    letter: 'S',
    titleEn: 'Sessions Master',
    titleHi: 'शैक्षणिक सत्र मास्टर',
    keywords: 'sessions academic year rollover 2025 2026 2027 satra',
    tab: 'academics',
    subTab: 'sessions',
    icon: Calendar,
    ...PALETTES.indigo,
  },
  {
    id: 's-syllabus-tracker',
    letter: 'S',
    titleEn: 'Syllabus Tracker',
    titleHi: 'पाठ्यक्रम ट्रैकर',
    keywords: 'syllabus course tracker chapters curriculum pathyakram',
    tab: 'academics',
    subTab: 'syllabus',
    icon: BookMarked,
    ...PALETTES.purple,
  },
  {
    id: 's-smart-hub',
    letter: 'S',
    titleEn: 'Smart 5-in-1 Hub',
    titleHi: 'स्मार्ट 5-इन-1 हब',
    keywords: 'smart hub 5 in 1 family fee card utilities tools',
    tab: 'smart_hub',
    subTab: 'family_fee',
    icon: Sparkles,
    ...PALETTES.amber,
  },
  {
    id: 's-master-settings',
    letter: 'S',
    titleEn: 'Settings (Master ERP)',
    titleHi: 'संपूर्ण ERP सेटिंग्स',
    keywords: 'settings master config toggles tabs buttons themes columns rows banners headings signatures',
    tab: 'settings',
    subTab: 'documents_master',
    icon: Settings,
    ...PALETTES.purple,
  },

  // T
  {
    id: 't-timetable',
    letter: 'T',
    isPrimaryLetterCard: true,
    titleEn: 'Timetable & Staff PDF',
    titleHi: 'टाइम-टेबल व PDF',
    keywords: 'timetable schedule periods teacher pdf print combined',
    tab: 'academics',
    subTab: 'timetable',
    icon: Clock,
    ...PALETTES.purple,
  },
  {
    id: 't-transfer-certificate',
    letter: 'T',
    titleEn: 'Transfer Certificate (TC)',
    titleHi: 'स्थानांतरण प्रमाण पत्र (TC)',
    keywords: 'transfer certificate tc pro leaving certificate',
    tab: 'documents',
    subTab: 'pro_tc',
    icon: FileCheck2,
    ...PALETTES.crimson,
  },
  {
    id: 't-themes-branding',
    letter: 'T',
    titleEn: 'Themes & Branding',
    titleHi: 'थीम व ब्रांडिंग',
    keywords: 'themes branding logo colors appearance customization',
    tab: 'website',
    subTab: 'themes',
    icon: Palette,
    ...PALETTES.amber,
  },

  // U
  {
    id: 'u-udise-matrix',
    letter: 'U',
    isPrimaryLetterCard: true,
    titleEn: 'U-DISE+ Enrollment',
    titleHi: 'U-DISE+ प्रपत्र',
    keywords: 'udise enrollment matrix govt portal data report',
    tab: 'mp_registers',
    subTab: 'udise_enrollment_prapatra',
    icon: FileSpreadsheet,
    ...PALETTES.teal,
  },
  {
    id: 'u-user-manuals',
    letter: 'U',
    titleEn: 'User Manuals (PDF)',
    titleHi: 'यूज़र मैनुअल (PDF)',
    keywords: 'user manual guide pdf handbook help training tutorial',
    action: 'OPEN_MANUAL',
    icon: BookOpen,
    ...PALETTES.amber,
  },

  // V
  {
    id: 'v-village-fee-report',
    letter: 'V',
    isPrimaryLetterCard: true,
    titleEn: 'Village Fee & Bus',
    titleHi: 'गाँव-वार फीस व बस',
    keywords: 'village wise transport bus fee report gaon summary',
    tab: 'reports',
    subTab: 'VILLAGE_TRANSPORT',
    icon: Bus,
    ...PALETTES.crimson,
  },
  {
    id: 'v-verification-qr-pass',
    letter: 'V',
    titleEn: 'Verify QR Gate Pass',
    titleHi: 'QR सत्यापन गेट पास',
    keywords: 'verification qr gate pass pickup security student',
    tab: 'smart_hub',
    subTab: 'qr_gatepass',
    icon: QrCode,
    ...PALETTES.indigo,
  },

  // W
  {
    id: 'w-website-cms',
    letter: 'W',
    isPrimaryLetterCard: true,
    titleEn: 'Website & CMS',
    titleHi: 'स्कूल वेबसाइट CMS',
    keywords: 'website cms live edit hero gallery public site mmpsnagora',
    tab: 'website',
    subTab: 'hero_admission',
    icon: Globe,
    ...PALETTES.royalBlue,
  },
  {
    id: 'w-whatsapp-center',
    letter: 'W',
    titleEn: 'WhatsApp Smart Hub',
    titleHi: 'व्हाट्सएप स्मार्ट केंद्र',
    keywords: 'whatsapp message reminder parents fee alert notice',
    tab: 'smart_hub',
    subTab: 'whatsapp_hub',
    icon: MessageCircle,
    ...PALETTES.emerald,
  },

  // X
  {
    id: 'x-excel-export',
    letter: 'X',
    isPrimaryLetterCard: true,
    titleEn: 'XLS / Excel Reports',
    titleHi: 'एक्सेल (XLS) रिपोर्ट',
    keywords: 'xls excel csv export download fee collection report',
    tab: 'reports',
    subTab: 'FEE_DUES_COLLECTION',
    icon: FileDown,
    ...PALETTES.emerald,
  },

  // Y
  {
    id: 'y-yearly-goswara',
    letter: 'Y',
    isPrimaryLetterCard: true,
    titleEn: 'Yearly Goswara',
    titleHi: 'वार्षिक गोश्वारा (RSKMP)',
    keywords: 'yearly result goswara rskmp annual pass fail summary',
    tab: 'mp_registers',
    subTab: 'result_goswara_prapatra',
    icon: FolderArchive,
    ...PALETTES.amber,
  },

  // Z
  {
    id: 'z-zero-paper-bulk-send',
    letter: 'Z',
    isPrimaryLetterCard: true,
    titleEn: 'Zero-Paper PDF Hub',
    titleHi: 'थोक PDF / JPEG हब',
    keywords: 'zero paper digital bulk send pdf jpeg share whatsapp',
    tab: 'documents',
    subTab: 'bulk_send',
    icon: Send,
    ...PALETTES.purple,
  },
];

function splitSchoolNameTwoColor(rawName: string): [string, string] {
  const clean = (rawName || 'MADANI MEMORIAL PUBLIC SCHOOL').trim().replace(/\s+/g, ' ');
  const words = clean.split(' ');
  if (words.length >= 4) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }
  if (words.length === 3) {
    return [words.slice(0, 2).join(' '), words[2]];
  }
  if (words.length === 2) {
    return [words[0], words[1]];
  }
  const half = Math.ceil(clean.length / 2);
  return [clean.slice(0, half), clean.slice(half)];
}

export const AllFeaturesFullScreen: React.FC<AllFeaturesFullScreenProps> = ({
  isOpen,
  onClose,
  onSelectFeature,
  onOpenManual,
  allowedTabs,
  teacherCanTakeAttendance,
  defaultLaunchEnabled,
  onToggleDefaultLaunch,
  canGoBack = false,
  canGoForward = false,
  onGoBack,
  onGoForward,
  backLabel,
  forwardLabel,
  displayViewMode = 'desktop',
  onChangeDisplayViewMode,
}) => {
  const {
    lang,
    setLang,
    userRole,
    coreDirectory,
    mediaCache,
    activeSession,
    currentSchoolTenant,
    accessControl,
  } = useErp();

  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'ONE_PAGE_AZ' | 'ALL_TOOLS'>('ONE_PAGE_AZ');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // All accessible features based on role & granular permissions
  const accessibleFeatures = useMemo(() => {
    // STRICT STAFF PRIVACY FOR TEACHER PORTAL:
    // Never expose other staff members' attendance, directory, payroll, or admin staff tools in A-Z Features.
    const teacherHiddenIds = new Set([
      's-staff-attendance',
      'f-faculty-staff',
      'j-staff-ledger',
      'p-payroll-salary',
    ]);

    return AZ_FEATURES.filter((item) => {
      if (item.action === 'OPEN_MANUAL') return true;
      if (item.superAdminOnly && userRole !== 'SUPER_ADMIN') return false;
      if (userRole === 'TEACHER' && teacherHiddenIds.has(item.id)) return false;
      if (!item.tab) return false;
      if (!allowedTabs.includes(item.tab)) return false;
      if (item.requiresTeacherAttendance && userRole === 'TEACHER' && !teacherCanTakeAttendance) {
        return false;
      }
      if (
        item.subTab &&
        !isSubTabAllowedForRole(userRole, accessControl.permissions, item.tab, item.subTab)
      ) {
        return false;
      }
      return true;
    }).map((item) => {
      if (userRole === 'TEACHER' && item.id === 'l-leave-applications') {
        return {
          ...item,
          titleEn: 'My Leave Application',
          titleHi: 'मेरा अवकाश आवेदन (निजी)',
          subtitleEn: 'Only your own leave requests · Privacy Protected',
          subtitleHi: 'केवल आपका स्वयं का अवकाश आवेदन · अन्य स्टाफ गोपनीय',
        };
      }
      if (userRole === 'TEACHER' && item.id === 't-timetable') {
        return {
          ...item,
          titleEn: 'My Personal Timetable',
          titleHi: 'मेरी व्यक्तिगत समय-सारणी',
          subtitleEn: 'Only your assigned periods · Other staff hidden',
          subtitleHi: 'केवल आपके पीरियड्स · अन्य स्टाफ का टाइम टेबल गोपनीय',
        };
      }
      return item;
    });
  }, [allowedTabs, userRole, teacherCanTakeAttendance, accessControl.permissions]);

  // Build exactly 1 flagship card per A–Z letter (fits cleanly on 1 single page!)
  const onePageAzCards = useMemo(() => {
    const result: AzFeatureItem[] = [];
    for (const letter of ALPHABET) {
      const forLetter = accessibleFeatures.filter((f) => f.letter === letter);
      if (forLetter.length === 0) continue;
      const primary = forLetter.find((f) => f.isPrimaryLetterCard) || forLetter[0];
      result.push(primary);
    }
    return result;
  }, [accessibleFeatures]);

  // Displayed list: if searching, always search all 50+ tools; otherwise respect 1-page A-Z vs All Tools
  const displayedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return accessibleFeatures.filter((item) => {
        const hay = `${item.letter} ${item.titleEn} ${item.titleHi} ${item.keywords}`.toLowerCase();
        return hay.includes(q);
      });
    }
    if (viewMode === 'ONE_PAGE_AZ') {
      return onePageAzCards;
    }
    return accessibleFeatures;
  }, [searchQuery, viewMode, onePageAzCards, accessibleFeatures]);

  if (!isOpen) return null;

  const schoolName =
    currentSchoolTenant?.schoolName ||
    coreDirectory.settings.schoolName ||
    'MADANI MEMORIAL PUBLIC SCHOOL';
  const [schoolPart1, schoolPart2] = splitSchoolNameTwoColor(schoolName);
  const schoolAddress =
    currentSchoolTenant?.address ||
    coreDirectory.settings.address ||
    'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)';
  const mBannerLogoSrc = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );
  const roundLogoSrc =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  const handleFeatureClick = (item: AzFeatureItem) => {
    if (item.action === 'OPEN_MANUAL') {
      onClose();
      onOpenManual();
      return;
    }
    if (item.tab) {
      onSelectFeature(item.tab, item.subTab);
      onClose();
    }
  };

  const isMobileView = displayViewMode === 'mobile';

  return (
    <div
      className="fixed inset-0 z-50 h-full w-full bg-gradient-to-br from-blue-100 via-indigo-50 to-rose-100 text-slate-900 flex flex-col overflow-hidden no-print"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'A से Z सभी मॉड्यूल (एक पेज)' : 'A to Z All Modules Single Screen'}
    >
      {/* ERP Tricolor Top Accent Strip */}
      <div className="h-1 w-full shrink-0 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />

      {/* Ultra-Compact Royal Navy ERP Control Strip */}
      <div className="shrink-0 bg-gradient-to-r from-[#061236] via-[#0B1D51] to-[#132C7A] text-white px-2.5 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shadow-sm">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
          {/* Back / Next Navigation Buttons */}
          {(onGoBack || onGoForward) && (
            <div className="inline-flex items-center rounded-md bg-white/10 p-0.5 shrink-0">
              <button
                type="button"
                disabled={!canGoBack}
                onClick={onGoBack}
                title={
                  backLabel
                    ? `${lang === 'hi' ? 'पीछे जाएं' : 'Back'}: ${backLabel} (Alt + ←)`
                    : lang === 'hi'
                    ? 'पिछली स्क्रीन (Alt + ←)'
                    : 'Previous Screen (Alt + ←)'
                }
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                  canGoBack
                    ? 'text-white hover:bg-amber-400 hover:text-[#061236] cursor-pointer'
                    : 'text-blue-200/40 cursor-not-allowed'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === 'hi' ? 'पीछे' : 'Back'}</span>
              </button>
              <button
                type="button"
                disabled={!canGoForward}
                onClick={onGoForward}
                title={
                  forwardLabel
                    ? `${lang === 'hi' ? 'आगे जाएं' : 'Next'}: ${forwardLabel} (Alt + →)`
                    : lang === 'hi'
                    ? 'अगली स्क्रीन (Alt + →)'
                    : 'Next Screen (Alt + →)'
                }
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                  canGoForward
                    ? 'text-white hover:bg-amber-400 hover:text-[#061236] cursor-pointer'
                    : 'text-blue-200/40 cursor-not-allowed'
                }`}
              >
                <span className="hidden sm:inline">{lang === 'hi' ? 'आगे' : 'Next'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <LayoutGrid className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0 ${isMobileView ? 'hidden' : 'hidden sm:block'}`} />
          {!isMobileView && (
            <span className="font-['Plus_Jakarta_Sans'] text-[11px] sm:text-xs font-extrabold tracking-wide text-amber-200 whitespace-nowrap hidden md:inline">
              {lang === 'hi' ? 'A–Z सभी मॉड्यूल (1 पेज)' : 'A–Z All Modules (1-Page)'}
            </span>
          )}

          {/* Compact View Mode Toggle: 1-Page A-Z (26) vs All 50+ */}
          <div className="inline-flex items-center rounded-md bg-white/10 p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode('ONE_PAGE_AZ');
                setSearchQuery('');
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'ONE_PAGE_AZ' && !searchQuery
                  ? 'bg-amber-400 text-[#061236]'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              {`A–Z (${onePageAzCards.length})`}
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('ALL_TOOLS');
                setSearchQuery('');
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'ALL_TOOLS' && !searchQuery
                  ? 'bg-amber-400 text-[#061236]'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              {lang === 'hi'
                ? `सभी (${accessibleFeatures.length})`
                : `All (${accessibleFeatures.length})`}
            </button>
          </div>

          {/* Mobile View / Desktop View Switcher */}
          {onChangeDisplayViewMode && (
            <div
              className="inline-flex items-center rounded-md bg-white/15 border border-white/20 p-0.5 shrink-0"
              role="group"
              aria-label={lang === 'hi' ? 'मोबाइल या डेस्कटॉप व्यू चुनें' : 'Switch Mobile or Desktop View'}
            >
              <button
                type="button"
                onClick={() => onChangeDisplayViewMode('mobile')}
                title={lang === 'hi' ? 'मोबाइल व्यू (बड़ी स्क्रीन, बिना ज़ूम)' : 'Mobile View (Full Screen, No Zoom)'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  isMobileView
                    ? 'bg-emerald-400 text-[#061236] shadow-2xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                <Smartphone className="w-3 h-3 shrink-0" />
                <span>{lang === 'hi' ? 'मोबाइल' : 'Mobile'}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeDisplayViewMode('desktop')}
                title={lang === 'hi' ? 'डेस्कटॉप व्यू (पूरा चौड़ा लेआउट)' : 'Desktop View (Full Wide Layout)'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  !isMobileView
                    ? 'bg-white text-[#061236] shadow-2xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                <Monitor className="w-3 h-3 shrink-0" />
                <span>{lang === 'hi' ? 'डेस्कटॉप' : 'Desktop'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Compact Search + Login Default + Lang + Enter ERP */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end flex-1 sm:flex-initial">
          <div className={`relative ${isMobileView ? 'flex-1 min-w-[125px]' : 'w-40 sm:w-56'}`}>
            <Search className="w-3.5 h-3.5 text-blue-200 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'खोजें (फीस, सैलरी, TC...)' : 'Search (Fee, TC, Bell...)'}
              className="w-full pl-8 pr-6 py-1 rounded-md bg-white/15 hover:bg-white/20 focus:bg-white text-white focus:text-slate-900 placeholder:text-blue-200 focus:placeholder:text-slate-400 text-[11px] font-semibold focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {!isMobileView && (
            <label className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-blue-100 hover:text-white cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={defaultLaunchEnabled}
                onChange={onToggleDefaultLaunch}
                className="w-3.5 h-3.5 rounded accent-amber-400 cursor-pointer"
              />
              <span>{lang === 'hi' ? 'लॉगिन पर खुले' : 'Open on Login'}</span>
            </label>
          )}

          <div className="inline-flex items-center rounded-md bg-white/10 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                lang === 'en' ? 'bg-white text-[#0B1D51]' : 'text-blue-100 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                lang === 'hi' ? 'bg-[#D90429] text-white' : 'text-blue-100 hover:text-white'
              }`}
            >
              हिंदी
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gradient-to-r from-[#D90429] to-rose-600 hover:from-red-600 hover:to-rose-700 text-white text-[11px] font-extrabold cursor-pointer shadow-xs whitespace-nowrap shrink-0"
          >
            <span>{lang === 'hi' ? 'ERP में जाएं' : 'Enter ERP'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Official Round Crest Logo + Permanent Two-Color School Name Branding Header */}
      <header className={`shrink-0 bg-gradient-to-r from-white via-blue-50/75 to-rose-50/75 border-b border-blue-200/80 shadow-xs ${isMobileView ? 'px-2.5 py-1.5' : 'px-3 sm:px-6 py-2 sm:py-2.5'}`}>
        <div className={`${isMobileView ? 'w-full' : 'max-w-[1520px] mx-auto'} flex flex-row items-center justify-center gap-2.5 sm:gap-4`}>
          {/* Official Round Crest Logo */}
          <div className={`shrink-0 rounded-full p-0.5 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 shadow-sm ${isMobileView ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14'}`}>
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
              <img
                src={roundLogoSrc}
                alt={`${schoolName} Logo`}
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Subtle Vertical Gold-Navy Divider */}
          {!isMobileView && (
            <div className="hidden sm:block w-[2px] h-10 rounded-full bg-gradient-to-b from-[#0018A8] via-[#F59E0B] to-[#D90429] shrink-0" />
          )}

          {/* Permanent Full-Width Two-Color School Name Branding + Compact Address & Session Line */}
          <div className="text-left flex-1 min-w-0 max-w-3xl">
            <h1 className="sr-only">
              {schoolPart1} {schoolPart2}
            </h1>
            <div
              style={{ width: `${brandSizing.dashboardWidthPct}%` }}
              className="bg-white rounded-xl px-2.5 py-1 border border-amber-300/90 shadow-2xs max-w-full"
            >
              <img
                src={mBannerLogoSrc}
                alt={schoolName}
                style={{
                  width: '100%',
                  height: isMobileView ? '44px' : `clamp(48px, 5.5vw, ${brandSizing.dashboardHeightPx}px)`,
                  objectFit: brandSizing.dashboardFitMode === 'STRETCH' ? 'fill' : 'contain',
                }}
                className="block"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className={`mt-0.5 font-semibold text-slate-600 flex flex-wrap items-center gap-x-1.5 ${isMobileView ? 'text-[10px]' : 'text-[10px] sm:text-xs'}`}>
              <span className="truncate">{schoolAddress}</span>
              <span className="text-amber-500">·</span>
              <span className="text-[#0B1D51] font-bold whitespace-nowrap">
                {lang === 'hi' ? 'सत्र' : 'Session'}{' '}
                <span className="font-mono tabular-nums">{activeSession}</span>
              </span>
            </p>
          </div>
        </div>
      </header>

      {/* Main Colourful A–Z Modules Grid (100% Full-Screen Edge-to-Edge — Zero Blank Space) */}
      <main className={`flex-1 min-h-0 overflow-y-auto ${isMobileView ? 'px-2 pt-2 pb-4' : 'px-2.5 sm:px-5 lg:px-6 pt-2.5 sm:pt-3.5 pb-6'}`}>
        <div
          className={`w-full flex flex-col justify-start ${
            isMobileView ? 'max-w-none' : 'max-w-[1520px] mx-auto'
          }`}
        >
          {displayedItems.length === 0 ? (
            <div className="bg-white/95 border border-blue-200 rounded-2xl p-6 text-center max-w-sm mx-auto mt-6 shadow-sm">
              <p className="font-['Plus_Jakarta_Sans'] text-sm font-extrabold text-[#0B1D51]">
                {lang === 'hi' ? 'कोई मॉड्यूल नहीं मिला' : 'No matching module found'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setViewMode('ONE_PAGE_AZ');
                }}
                className="mt-3 px-4 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
              >
                {lang === 'hi' ? 'सभी A–Z मॉड्यूल दिखाएँ' : 'Show All A–Z Modules'}
              </button>
            </div>
          ) : (
            <div
              className={`grid w-full ${
                isMobileView
                  ? 'gap-2 grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                  : viewMode === 'ONE_PAGE_AZ' && !searchQuery
                  ? 'gap-2 sm:gap-2.5 grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7'
                  : 'gap-2 sm:gap-2.5 grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8'
              }`}
            >
              {displayedItems.map((item) => {
                const Icon = item.icon;
                const primaryLabel = lang === 'hi' ? item.titleHi : item.titleEn;
                const secondaryLabel = lang === 'hi' ? item.titleEn : item.titleHi;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleFeatureClick(item)}
                    className={`group relative w-full text-left rounded-xl border ${item.cardBg} ${item.cardBorder} ${
                      isMobileView ? 'p-3 min-h-[104px]' : 'p-2.5 sm:p-3'
                    } shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 flex flex-col items-center text-center justify-between gap-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0018A8]/40`}
                  >
                    {/* Crisp Corner A–Z Letter Monogram */}
                    <span
                      className={`absolute top-1.5 left-1.5 ${
                        isMobileView ? 'w-6 h-6 text-xs' : 'w-5 h-5 text-[11px]'
                      } rounded-md ${item.letterBg} text-white font-['Plus_Jakarta_Sans'] font-black flex items-center justify-center shadow-2xs`}
                    >
                      {item.letter}
                    </span>

                    {/* Vibrant ERP-Matched Icon Medallion */}
                    <div
                      className={`${
                        isMobileView ? 'w-12 h-12' : 'w-10 h-10 sm:w-11 sm:h-11'
                      } rounded-xl ${item.iconGradient} text-white flex items-center justify-center shadow-sm mt-0.5 transition-transform duration-150 group-hover:scale-110`}
                    >
                      <Icon className={isMobileView ? 'w-6 h-6' : 'w-5 h-5'} />
                    </div>

                    {/* Concise Bilingual Module Name */}
                    <div className="w-full min-w-0">
                      <div
                        className={`font-['Plus_Jakarta_Sans'] ${
                          isMobileView ? 'text-[13px]' : 'text-[11.5px] sm:text-[12.5px]'
                        } font-extrabold text-slate-900 group-hover:text-[#0B1D51] leading-tight line-clamp-1`}
                      >
                        {primaryLabel}
                      </div>
                      <div
                        className={`${
                          isMobileView ? 'text-[11px]' : 'text-[10px]'
                        } font-semibold text-slate-500 leading-tight line-clamp-1 mt-0.5`}
                      >
                        {secondaryLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
