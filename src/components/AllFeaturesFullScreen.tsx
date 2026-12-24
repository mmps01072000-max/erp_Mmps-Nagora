import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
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
  Package,
  Palette,
  PenTool,
  Printer,
  QrCode,
  Receipt,
  Search,
  Send,
  ShieldCheck,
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
import { resolveDocumentLogo } from '../lib/mediaUtils';
import { isSubTabAllowedForRole } from '../lib/permissionsUtils';

export interface AllFeaturesFullScreenProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFeature: (tab: ActiveTab, subTab?: string) => void;
  onOpenManual: () => void;
  allowedTabs: ActiveTab[];
  teacherCanTakeAttendance: boolean;
  defaultLaunchEnabled: boolean;
  onToggleDefaultLaunch: () => void;
}

type FeatureCategory =
  | 'ALL'
  | 'CORE'
  | 'FINANCE'
  | 'ACADEMICS'
  | 'STAFF_OPS'
  | 'DOCS_GOVT_WEB';

interface AzFeatureItem {
  id: string;
  letter: string;
  titleEn: string;
  titleHi: string;
  descEn: string;
  descHi: string;
  keywords: string;
  category: Exclude<FeatureCategory, 'ALL'>;
  tab?: ActiveTab;
  subTab?: string;
  action?: 'OPEN_MANUAL';
  superAdminOnly?: boolean;
  requiresTeacherAttendance?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  iconBgClass: string;
  iconColorClass: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const CATEGORY_TABS: Array<{ id: FeatureCategory; labelEn: string; labelHi: string }> = [
  { id: 'ALL', labelEn: 'All Features', labelHi: 'सभी फीचर्स' },
  { id: 'CORE', labelEn: 'Core & Students', labelHi: 'मुख्य व विद्यार्थी' },
  { id: 'FINANCE', labelEn: 'Fees & Accounts', labelHi: 'फीस व हिसाब-किताब' },
  { id: 'ACADEMICS', labelEn: 'Exams & Academics', labelHi: 'परीक्षा व शैक्षणिक' },
  { id: 'STAFF_OPS', labelEn: 'Staff & Operations', labelHi: 'स्टाफ व संचालन' },
  { id: 'DOCS_GOVT_WEB', labelEn: 'Docs, MP & Web', labelHi: 'दस्तावेज़, MP व वेब' },
];

const AZ_FEATURES: AzFeatureItem[] = [
  // A
  {
    id: 'a-attendance',
    letter: 'A',
    titleEn: 'Attendance Register',
    titleHi: 'छात्र उपस्थिति रजिस्टर',
    descEn: 'Daily class-wise student roll call & absent alerts',
    descHi: 'दैनिक कक्षा-वार छात्र हाजिरी और अनुपस्थिति अलर्ट',
    keywords: 'attendance hajiri present absent register daily roll call',
    category: 'CORE',
    tab: 'attendance',
    subTab: 'register',
    requiresTeacherAttendance: true,
    icon: CalendarCheck,
    iconBgClass: 'bg-teal-50',
    iconColorClass: 'text-teal-700',
  },
  {
    id: 'a-admit-cards',
    letter: 'A',
    titleEn: 'Admit Cards & Date Sheet',
    titleHi: 'प्रवेश पत्र व टाइम-टेबल',
    descEn: 'Exam timetable & bulk printable student admit cards',
    descHi: 'परीक्षा समय-सारणी और एक साथ प्रवेश पत्र प्रिंट',
    keywords: 'admit card hall ticket date sheet exam schedule pravesh patra',
    category: 'ACADEMICS',
    tab: 'exams',
    subTab: 'datesheet',
    icon: ClipboardCheck,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },
  {
    id: 'a-accounts-passbook',
    letter: 'A',
    titleEn: 'Accounts Passbook',
    titleHi: 'स्कूल पासबुक व बैलेंस',
    descEn: 'Complete school cashbook, bank ledger & net balance',
    descHi: 'संपूर्ण स्कूल कैशबुक, बैंक खाता व नेट बैलेंस',
    keywords: 'accounts passbook cashbook ledger balance bank hisab kitab',
    category: 'FINANCE',
    tab: 'accounts',
    subTab: 'passbook',
    icon: Wallet,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 'a-admin-center',
    letter: 'A',
    titleEn: 'Admin Control Center',
    titleHi: 'एडमिन कंट्रोल व अनुमतियाँ',
    descEn: 'Role permissions, staff portal salary & system settings',
    descHi: 'यूज़र अनुमतियाँ, स्टाफ पोर्टल सैलरी व सिस्टम सेटिंग्स',
    keywords: 'admin control permissions settings roles security portal',
    category: 'CORE',
    tab: 'admin',
    icon: ShieldCheck,
    iconBgClass: 'bg-slate-100',
    iconColorClass: 'text-slate-800',
  },

  // B
  {
    id: 'b-bell-system',
    letter: 'B',
    titleEn: 'Bell System (Auto Ring)',
    titleHi: 'ऑटो स्कूल घंटी सिस्टम',
    descEn: 'Automated period bell schedules & mobile staff ring alerts',
    descHi: 'पीरियड के समय ऑटो घंटी और स्टाफ मोबाइल अलर्ट',
    keywords: 'bell ghanti period ring alarm schedule sound',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'bell',
    icon: Bell,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },
  {
    id: 'b-bulk-edit',
    letter: 'B',
    titleEn: 'Bulk Edit Students',
    titleHi: 'थोक छात्र संपादन (Bulk Edit)',
    descEn: 'Spreadsheet-style rapid edits for Samagra, Aadhaar & fees',
    descHi: 'समग्र ID, आधार, मोबाइल व विवरण एक साथ एडिट करें',
    keywords: 'bulk edit students spreadsheet mass update samagra aadhaar',
    category: 'CORE',
    tab: 'students',
    subTab: 'bulk_edit',
    icon: CheckSquare,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },
  {
    id: 'b-bus-transport',
    letter: 'B',
    titleEn: 'Bus & Transport Routes',
    titleHi: 'बस व परिवहन रूट प्रबंधन',
    descEn: 'Village routes, bus stops, drivers & transport mapping',
    descHi: 'गाँव के रूट, बस स्टॉप, ड्राइवर व किराया प्रबंधन',
    keywords: 'bus transport vehicle route village driver stop van',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'transport',
    icon: Bus,
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-700',
  },
  {
    id: 'b-bulk-certificates',
    letter: 'B',
    titleEn: 'Bulk Print Certificates',
    titleHi: 'थोक प्रमाण पत्र प्रिंट',
    descEn: 'Class-wide batch printing of bonafide & school certificates',
    descHi: 'पूरी कक्षा के प्रमाण पत्र एक साथ प्रिंट करें',
    keywords: 'bulk certificates print batch bonafide character',
    category: 'DOCS_GOVT_WEB',
    tab: 'documents',
    subTab: 'bulk',
    icon: Printer,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },

  // C
  {
    id: 'c-classes-combined',
    letter: 'C',
    titleEn: 'Classes & Combined Batches',
    titleHi: 'कक्षाएँ व कंबाइंड बैच',
    descEn: 'Configure classes, sections & combined groups (Nursery+LKG+UKG)',
    descHi: 'कक्षाएँ, सेक्शन और संयुक्त कक्षाएँ (Nursery+LKG+UKG) सेट करें',
    keywords: 'classes sections combined batch nursery lkg ukg subjects',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'classes',
    icon: Layers,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 'c-certificates-studio',
    letter: 'C',
    titleEn: 'Certificates Studio (16 Types)',
    titleHi: '16 प्रकार के प्रमाण पत्र स्टूडियो',
    descEn: 'Bonafide, Character, DOB, Fee Paid, RTE & Merit certificates',
    descHi: 'बोनाफाइड, चरित्र, जन्मतिथि, शुल्क व मेरिट सर्टिफिकेट',
    keywords: 'certificates studio bonafide character dob praman patra',
    category: 'DOCS_GOVT_WEB',
    tab: 'documents',
    subTab: 'studio',
    icon: BadgeCheck,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },
  {
    id: 'c-custom-master-sheet',
    letter: 'C',
    titleEn: 'Custom Master Sheet',
    titleHi: 'कस्टम मास्टर शीट निर्माता',
    descEn: 'Pick your own student columns & export instant printable sheets',
    descHi: 'अपनी पसंद के कॉलम चुनकर कस्टम प्रिंट व एक्सेल शीट बनाएँ',
    keywords: 'custom master sheet columns report builder print',
    category: 'DOCS_GOVT_WEB',
    tab: 'reports',
    subTab: 'CUSTOM_MASTER_SHEET',
    icon: FileSpreadsheet,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },

  // D
  {
    id: 'd-dashboard',
    letter: 'D',
    titleEn: 'Dashboard Command Center',
    titleHi: 'डैशबोर्ड मुख्य नियंत्रण कक्ष',
    descEn: 'Live school KPIs, fee collection, attendance & quick insights',
    descHi: 'स्कूल के मुख्य आँकड़े, आज की फीस, हाजिरी व त्वरित स्थिति',
    keywords: 'dashboard home overview summary stats kpi command',
    category: 'CORE',
    tab: 'dashboard',
    subTab: 'overview',
    icon: LayoutDashboard,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0B1D51]',
  },
  {
    id: 'd-dues-defaulters',
    letter: 'D',
    titleEn: 'Dues & Village Defaulters',
    titleHi: 'बकाया फीस व गाँव-वार लिस्ट',
    descEn: 'Pending fee tracker, demand bills & village defaulter lists',
    descHi: 'बकाया शुल्क सूची, डिमांड स्लिप और गाँव-वार बकाया',
    keywords: 'dues defaulters pending fee balance demand bill bakaya',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'dues',
    icon: Receipt,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },
  {
    id: 'd-document-checklist',
    letter: 'D',
    titleEn: 'Document Checklist',
    titleHi: 'छात्र दस्तावेज़ जाँच सूची',
    descEn: 'Track Aadhaar, Samagra, TC, Birth Certificate & Photos',
    descHi: 'आधार, समग्र, टीसी, जन्म प्रमाण पत्र व फोटो की स्थिति',
    keywords: 'documents checklist aadhaar samagra birth certificate tc photo',
    category: 'CORE',
    tab: 'students',
    subTab: 'documents',
    icon: FolderCheck,
    iconBgClass: 'bg-teal-50',
    iconColorClass: 'text-teal-700',
  },

  // E
  {
    id: 'e-exam-master',
    letter: 'E',
    titleEn: 'Exam Master Setup',
    titleHi: 'परीक्षा मास्टर सेटअप',
    descEn: 'Create quarterly, half-yearly, annual & unit test schedules',
    descHi: 'त्रैमासिक, अर्धवार्षिक, वार्षिक व टेस्ट परीक्षाएँ बनाएँ',
    keywords: 'exam master test setup quarterly annual pariksha',
    category: 'ACADEMICS',
    tab: 'exams',
    subTab: 'exams',
    icon: Award,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },
  {
    id: 'e-expenses',
    letter: 'E',
    titleEn: 'Expenses Register',
    titleHi: 'खर्च रजिस्टर (Expenses)',
    descEn: 'Record school bills, maintenance, stationery & fuel vouchers',
    descHi: 'स्कूल के सभी खर्च, बिल, डीजल व मेंटेनेंस का रिकॉर्ड',
    keywords: 'expenses kharch voucher bill spending payment',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'expenses',
    icon: CreditCard,
    iconBgClass: 'bg-orange-50',
    iconColorClass: 'text-orange-700',
  },
  {
    id: 'e-enrollment-matrix',
    letter: 'E',
    titleEn: 'Enrollment & Category Matrix',
    titleHi: 'नामांकन व जातिवार संख्या',
    descEn: 'Class × Gender × Category (SC/ST/OBC/GEN) official count',
    descHi: 'कक्षा, बालक-बालिका व जातिवार (SC/ST/OBC/GEN) विवरण',
    keywords: 'enrollment category matrix sc st obc gen boys girls count',
    category: 'DOCS_GOVT_WEB',
    tab: 'reports',
    subTab: 'ENROLLMENT_CATEGORY',
    icon: FileText,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },

  // F
  {
    id: 'f-fee-counter',
    letter: 'F',
    titleEn: 'Fee Counter & Receipts',
    titleHi: 'फीस काउंटर व रसीद',
    descEn: 'Collect tuition/bus fees & print instant official receipts',
    descHi: 'ट्यूशन व बस फीस जमा करें और तुरंत पक्की रसीद प्रिंट करें',
    keywords: 'fee counter collect receipt payment tuition bus fees',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'collect',
    icon: IndianRupee,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 'f-faculty-staff',
    letter: 'F',
    titleEn: 'Faculty & Staff Directory',
    titleHi: 'शिक्षक व स्टाफ डायरेक्टरी',
    descEn: 'Staff profiles, assigned classes, login credentials & salaries',
    descHi: 'शिक्षक प्रोफ़ाइल, कक्षा आवंटन, लॉगिन आईडी व वेतन सेटिंग',
    keywords: 'faculty teachers staff employees directory assign class',
    category: 'STAFF_OPS',
    tab: 'faculty',
    icon: Briefcase,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 'f-fee-matrix',
    letter: 'F',
    titleEn: 'Fee Matrix (Village × Class)',
    titleHi: 'फीस संरचना (गाँव × कक्षा)',
    descEn: 'Configure class tuition & village-wise bus fee structures',
    descHi: 'कक्षा-वार ट्यूशन फीस और गाँव-वार बस शुल्क तय करें',
    keywords: 'fee matrix structure village class tuition bus rate',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'structures',
    icon: Calculator,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },

  // G
  {
    id: 'g-gate-pass',
    letter: 'G',
    titleEn: 'Gate Pass & Visitors',
    titleHi: 'गेट पास व आगंतुक रजिस्टर',
    descEn: 'Campus visitor entry log & early student leave gate pass',
    descHi: 'स्कूल आगंतुक एंट्री लॉग और छात्र गेट पास जारी करें',
    keywords: 'gate pass visitors entry log security early leave',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'visitors',
    icon: UserCheck,
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-700',
  },
  {
    id: 'g-govt-mp-registers',
    letter: 'G',
    titleEn: 'Govt MP Registers (7 Panjikas)',
    titleHi: 'म.प्र. शासकीय पंजिकाएँ (7 रजिस्टर)',
    descEn: 'Dakhil-Kharij, TC, Scholarship, RTE & Inspection registers',
    descHi: 'दाखिल-खारिज, टीसी, छात्रवृत्ति, RTE व निरीक्षण पंजिकाएँ',
    keywords: 'govt mp registers panjika dakhil kharij scholar register rskmp',
    category: 'DOCS_GOVT_WEB',
    tab: 'mp_registers',
    subTab: 'scholar_register',
    icon: Landmark,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // H
  {
    id: 'h-homework',
    letter: 'H',
    titleEn: 'Homework (PDF / Word / JPG)',
    titleHi: 'गृहकार्य व असाइनमेंट हब',
    descEn: 'Assign daily class homework with downloadable attachments',
    descHi: 'कक्षा-वार दैनिक होमवर्क PDF, Word या फोटो के साथ भेजें',
    keywords: 'homework assignment diary pdf word jpg classwork',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'homework',
    icon: BookOpen,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 'h-holidays',
    letter: 'H',
    titleEn: 'Holiday Calendar',
    titleHi: 'अवकाश कैलेंडर (Holidays)',
    descEn: 'Mark school holidays & festivals across the academic session',
    descHi: 'शैक्षणिक सत्र की सभी छुट्टियाँ और त्योहार दर्ज करें',
    keywords: 'holiday calendar vacation chutti festival off days',
    category: 'ACADEMICS',
    tab: 'attendance',
    subTab: 'holidays',
    icon: CalendarDays,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },

  // I
  {
    id: 'i-id-card',
    letter: 'I',
    titleEn: 'ID Card Pro Designer',
    titleHi: 'पहचान पत्र (ID Card) डिज़ाइनर',
    descEn: 'High-resolution student & staff ID cards with QR & Crest',
    descHi: 'छात्र और स्टाफ के आकर्षक HD पहचान पत्र प्रिंट करें',
    keywords: 'id card identity badge photo qr print pro designer',
    category: 'DOCS_GOVT_WEB',
    tab: 'documents',
    subTab: 'pro_id_card',
    icon: IdCard,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0B1D51]',
  },
  {
    id: 'i-income-register',
    letter: 'I',
    titleEn: 'Income Register',
    titleHi: 'आय रजिस्टर (Income)',
    descEn: 'Track fees, grants, donations & miscellaneous school income',
    descHi: 'फीस, अनुदान व अन्य विद्यालय आय का पूरा लेखा-जोखा',
    keywords: 'income register aay revenue cash inflow receipts',
    category: 'FINANCE',
    tab: 'accounts',
    subTab: 'income',
    icon: TrendingUp,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 'i-inventory',
    letter: 'I',
    titleEn: 'Inventory & School Assets',
    titleHi: 'स्टॉक व संपत्ति रजिस्टर',
    descEn: 'Manage furniture, lab equipment, sports & stationery stock',
    descHi: 'फर्नीचर, लैब, खेल सामग्री व स्कूल संपत्ति का स्टॉक',
    keywords: 'inventory assets stock furniture lab equipment store',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'inventory',
    icon: Package,
    iconBgClass: 'bg-slate-100',
    iconColorClass: 'text-slate-700',
  },

  // J
  {
    id: 'j-staff-ledger',
    letter: 'J',
    titleEn: 'Joining & Staff Due/Advance Ledger',
    titleHi: 'स्टाफ बकाया व एडवांस खाता',
    descEn: 'Per-staff running due balance, advance carry-forward & payout log',
    descHi: 'हर स्टाफ का बकाया (Due) व एडवांस (Advance) बैलेंस रिकॉर्ड',
    keywords: 'joining staff due advance balance ledger payout account',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'salaries',
    icon: ClipboardList,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // K
  {
    id: 'k-kakshonnati',
    letter: 'K',
    titleEn: 'Kakshonnati / Class Promotion',
    titleHi: 'कक्षोन्नति / अगली कक्षा में प्रमोशन',
    descEn: 'Promote passed students to the next class & academic session',
    descHi: 'उत्तीर्ण विद्यार्थियों को अगली कक्षा व नए सत्र में प्रमोट करें',
    keywords: 'kakshonnati promotion promote next class session upgrade',
    category: 'CORE',
    tab: 'students',
    subTab: 'promotion',
    icon: GraduationCap,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },

  // L
  {
    id: 'l-library',
    letter: 'L',
    titleEn: 'Library Books & Issue Log',
    titleHi: 'पुस्तकालय (Library) प्रबंधन',
    descEn: 'Catalog library books, issue to students & track returns',
    descHi: 'पुस्तकों का स्टॉक, छात्रों को इश्यू व वापसी का हिसाब',
    keywords: 'library books pustakalay issue return catalog',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'library',
    icon: Library,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 'l-leave-applications',
    letter: 'L',
    titleEn: 'Leave Applications',
    titleHi: 'अवकाश आवेदन व स्वीकृति',
    descEn: 'Approve or reject teacher & student leave requests quickly',
    descHi: 'शिक्षक व छात्र अवकाश आवेदनों की स्वीकृति व रिकॉर्ड',
    keywords: 'leave application chutti approve reject teacher student',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'leaves',
    icon: FileCheck2,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },

  // M
  {
    id: 'm-marks-entry',
    letter: 'M',
    titleEn: 'Marks Entry Sheet',
    titleHi: 'अंक प्रविष्टि शीट (Marks Entry)',
    descEn: 'Fast subject-wise marks entry with automatic grade calculation',
    descHi: 'विषय-वार अंक भरें और ऑटो ग्रेड व प्रतिशत प्राप्त करें',
    keywords: 'marks entry ank score grade exam result sheet',
    category: 'ACADEMICS',
    tab: 'exams',
    subTab: 'marks',
    icon: PenTool,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },
  {
    id: 'm-monthly-attendance',
    letter: 'M',
    titleEn: 'Monthly Attendance Sheet',
    titleHi: 'मासिक उपस्थिति रजिस्टर',
    descEn: 'Full-month P/A/L grid with attendance percentage summary',
    descHi: 'पूरे महीने की उपस्थिति सारणी व प्रतिशत रिपोर्ट',
    keywords: 'monthly attendance masik register summary percentage',
    category: 'CORE',
    tab: 'attendance',
    subTab: 'monthly',
    requiresTeacherAttendance: true,
    icon: Calendar,
    iconBgClass: 'bg-teal-50',
    iconColorClass: 'text-teal-700',
  },
  {
    id: 'm-monthly-pl',
    letter: 'M',
    titleEn: 'Monthly Profit & Loss',
    titleHi: 'मासिक आय-व्यय व लाभ-हानि',
    descEn: 'Month-by-month income vs expense comparison & net surplus',
    descHi: 'हर महीने की कुल आय, कुल खर्च और शुद्ध बचत विश्लेषण',
    keywords: 'monthly profit loss income expense surplus financial report',
    category: 'FINANCE',
    tab: 'accounts',
    subTab: 'monthly',
    icon: TrendingUp,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 'm-multi-school',
    letter: 'M',
    titleEn: 'Multi-School Manager',
    titleHi: 'मल्टी-स्कूल ब्रांच मैनेजर',
    descEn: 'Create, switch & manage multiple school campuses centrally',
    descHi: 'एक ही पोर्टल से कई स्कूल शाखाओं का प्रबंधन करें',
    keywords: 'multi school campus branch tenant super admin manager',
    category: 'CORE',
    tab: 'schools',
    superAdminOnly: true,
    icon: Building2,
    iconBgClass: 'bg-slate-100',
    iconColorClass: 'text-[#0B1D51]',
  },

  // N
  {
    id: 'n-notice-board',
    letter: 'N',
    titleEn: 'Notice Board (Bilingual)',
    titleHi: 'सूचना पटल (Notice Board)',
    descEn: 'Publish Hindi & English circulars for staff, students & parents',
    descHi: 'शिक्षकों, छात्रों व अभिभावकों के लिए आधिकारिक सूचनाएँ',
    keywords: 'notice board circular announcement suchna patal news',
    category: 'STAFF_OPS',
    tab: 'operations',
    subTab: 'notices',
    icon: Megaphone,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },

  // O
  {
    id: 'o-online-result',
    letter: 'O',
    titleEn: 'Online Result Portal & Fee Gate',
    titleHi: 'ऑनलाइन रिज़ल्ट पोर्टल व फीस गेट',
    descEn: 'Publish web results with optional fee-clearance verification',
    descHi: 'वेबसाइट पर ऑनलाइन रिज़ल्ट जारी करें (फीस जाँच सुविधा सहित)',
    keywords: 'online result portal fee gate publish website marksheet',
    category: 'ACADEMICS',
    tab: 'exams',
    subTab: 'online_portal',
    icon: Globe,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },
  {
    id: 'o-online-admissions',
    letter: 'O',
    titleEn: 'Online Admission Inquiries',
    titleHi: 'ऑनलाइन प्रवेश आवेदन',
    descEn: 'Review website admission leads & convert to enrolled students',
    descHi: 'वेबसाइट से आए प्रवेश आवेदनों को एक क्लिक में एडमिट करें',
    keywords: 'online admission inquiry request lead new student registration',
    category: 'CORE',
    tab: 'students',
    subTab: 'requests',
    icon: UserPlus,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },

  // P
  {
    id: 'p-payroll-salary',
    letter: 'P',
    titleEn: 'Payroll & Auto Salary Slip',
    titleHi: 'स्टाफ सैलरी व ऑटो वेतन पर्ची',
    descEn: 'Auto per-day absent deduction, bonus, due/advance & PDF slip',
    descHi: 'अनुपस्थिति कटौती, बोनस, बकाया/एडवांस व पक्की सैलरी स्लिप',
    keywords: 'payroll salary slip vetan absent deduction bonus due advance',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'salaries',
    icon: Wallet,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 'p-poster-studio',
    letter: 'P',
    titleEn: 'Poster Studio (HD Ads)',
    titleHi: 'पोस्टर व विज्ञापन स्टूडियो',
    descEn: 'Create admission banners, festival greetings & topper posters',
    descHi: 'एडमिशन बैनर, त्योहार शुभकामना व टॉपर पोस्टर तैयार करें',
    keywords: 'poster studio promotion banner social media ad festival',
    category: 'DOCS_GOVT_WEB',
    tab: 'promotion',
    subTab: 'poster_studio',
    icon: Sparkles,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },
  {
    id: 'p-ptm-calendar',
    letter: 'P',
    titleEn: 'PTM & Academic Calendar',
    titleHi: 'अभिभावक बैठक (PTM) व कैलेंडर',
    descEn: 'Schedule parent-teacher meetings & yearly academic events',
    descHi: 'पेरेंट-टीचर मीटिंग और वार्षिक शैक्षणिक कार्यक्रम तय करें',
    keywords: 'ptm parent teacher meeting academic calendar events',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'ptm',
    icon: CalendarDays,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },

  // Q
  {
    id: 'q-qr-attendance',
    letter: 'Q',
    titleEn: 'QR Attendance Scanner',
    titleHi: 'QR कोड हाजिरी स्कैनर',
    descEn: 'Instant camera QR scan for rapid student entry attendance',
    descHi: 'ID कार्ड का QR कोड स्कैन करके तुरंत उपस्थिति दर्ज करें',
    keywords: 'qr attendance scanner camera barcode id scan',
    category: 'CORE',
    tab: 'attendance',
    subTab: 'qr',
    requiresTeacherAttendance: true,
    icon: QrCode,
    iconBgClass: 'bg-teal-50',
    iconColorClass: 'text-teal-700',
  },
  {
    id: 'q-question-paper',
    letter: 'Q',
    titleEn: 'Question Paper Maker',
    titleHi: 'प्रश्न-पत्र निर्माता (Question Paper)',
    descEn: 'Build formatted bilingual exam question papers ready to print',
    descHi: 'सुंदर प्रिंट-रेडी हिंदी/अंग्रेज़ी प्रश्न-पत्र आसानी से बनाएँ',
    keywords: 'question paper maker exam test print prashna patra',
    category: 'ACADEMICS',
    tab: 'smart_hub',
    subTab: 'question_paper',
    icon: FileText,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // R
  {
    id: 'r-report-cards',
    letter: 'R',
    titleEn: 'Report Cards & Merit List',
    titleHi: 'रिपोर्ट कार्ड व मेरिट सूची',
    descEn: 'Official marksheets, class toppers, rank list & bulk print',
    descHi: 'आधिकारिक अंकसूची, कक्षा टॉपर, रैंक व एक साथ प्रिंट',
    keywords: 'report card marksheet merit list topper rank result',
    category: 'ACADEMICS',
    tab: 'exams',
    subTab: 'results',
    icon: Award,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0B1D51]',
  },
  {
    id: 'r-rte-proforma',
    letter: 'R',
    titleEn: 'RTE 25% Reimbursement Proforma',
    titleHi: 'RTE 25% प्रतिपूर्ति प्रपत्र',
    descEn: 'MP Govt RTE free-seat student register & claim proforma',
    descHi: 'म.प्र. शासन RTE 25% निःशुल्क छात्र सूची व प्रतिपूर्ति प्रपत्र',
    keywords: 'rte 25 reimbursement proforma mp govt free education claim',
    category: 'DOCS_GOVT_WEB',
    tab: 'mp_registers',
    subTab: 'rte_reimbursement_prapatra',
    icon: Landmark,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // S
  {
    id: 's-student-directory',
    letter: 'S',
    titleEn: 'Student Directory & Admissions',
    titleHi: 'विद्यार्थी डायरेक्टरी व प्रवेश',
    descEn: 'Complete student profiles, new admission form & search',
    descHi: 'सभी विद्यार्थियों का रिकॉर्ड, नया प्रवेश फॉर्म व खोज',
    keywords: 'student directory admissions profile search vidyarthi',
    category: 'CORE',
    tab: 'students',
    subTab: 'directory',
    icon: Users,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },
  {
    id: 's-siblings-fee',
    letter: 'S',
    titleEn: 'Siblings Combined Fee',
    titleHi: 'भाई-बहन संयुक्त फीस काउंटर',
    descEn: 'Collect combined family fees for siblings on one receipt',
    descHi: 'एक ही परिवार के भाई-बहनों की फीस एक साथ जमा करें',
    keywords: 'siblings combined family fee bhai bahan receipt',
    category: 'FINANCE',
    tab: 'finance',
    subTab: 'siblings',
    icon: IndianRupee,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },
  {
    id: 's-staff-attendance',
    letter: 'S',
    titleEn: 'Staff Attendance Register',
    titleHi: 'शिक्षक व स्टाफ उपस्थिति',
    descEn: 'Daily teacher Present/Absent/Half-Day log linked to payroll',
    descHi: 'स्टाफ की दैनिक हाजिरी (सीधे ऑटो सैलरी कटौती से जुड़ी)',
    keywords: 'staff teacher attendance daily present absent half day payroll',
    category: 'STAFF_OPS',
    tab: 'attendance',
    subTab: 'teachers',
    icon: UserCheck,
    iconBgClass: 'bg-teal-50',
    iconColorClass: 'text-teal-700',
  },
  {
    id: 's-sessions-master',
    letter: 'S',
    titleEn: 'Sessions Master & Roll-Over',
    titleHi: 'शैक्षणिक सत्र प्रबंधन',
    descEn: 'Add new academic years, switch active session & carry data',
    descHi: 'नया शैक्षणिक सत्र बनाएँ व सुरक्षित सत्र परिवर्तन करें',
    keywords: 'sessions academic year rollover 2025 2026 2027 satra',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'sessions',
    icon: Calendar,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 's-syllabus-tracker',
    letter: 'S',
    titleEn: 'Syllabus Tracker',
    titleHi: 'पाठ्यक्रम (Syllabus) ट्रैकर',
    descEn: 'Track chapter-wise course completion across all classes',
    descHi: 'प्रत्येक कक्षा और विषय के पाठ्यक्रम की प्रगति देखें',
    keywords: 'syllabus course tracker chapters curriculum pathyakram',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'syllabus',
    icon: BookMarked,
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-700',
  },
  {
    id: 's-smart-hub',
    letter: 'S',
    titleEn: 'Smart 5-in-1 Utility Hub',
    titleHi: 'स्मार्ट 5-इन-1 टूल हब',
    descEn: 'Family fee card, WhatsApp hub, question paper & QR pass',
    descHi: 'फैमिली फीस कार्ड, व्हाट्सएप हब, पेपर मेकर व QR गेट पास',
    keywords: 'smart hub 5 in 1 family fee card utilities tools',
    category: 'CORE',
    tab: 'smart_hub',
    subTab: 'family_fee',
    icon: Sparkles,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // T
  {
    id: 't-timetable',
    letter: 'T',
    titleEn: 'Timetable & Staff PDF Print',
    titleHi: 'टाइम-टेबल व टीचर PDF प्रिंट',
    descEn: 'Class & combined batch periods with large readable staff PDFs',
    descHi: 'कक्षा व कंबाइंड बैच टाइम-टेबल और बड़े अक्षरों में टीचर प्रिंट',
    keywords: 'timetable schedule periods teacher pdf print combined class',
    category: 'ACADEMICS',
    tab: 'academics',
    subTab: 'timetable',
    icon: Clock,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },
  {
    id: 't-transfer-certificate',
    letter: 'T',
    titleEn: 'Transfer Certificate (TC Pro)',
    titleHi: 'स्थानांतरण प्रमाण पत्र (TC Pro)',
    descEn: 'Official bilingual MP Board format TC with auto counter',
    descHi: 'आधिकारिक म.प्र. प्रारूप स्थानांतरण प्रमाण पत्र (TC) प्रिंट',
    keywords: 'transfer certificate tc pro leaving certificate sthanantaran',
    category: 'DOCS_GOVT_WEB',
    tab: 'documents',
    subTab: 'pro_tc',
    icon: FileCheck2,
    iconBgClass: 'bg-rose-50',
    iconColorClass: 'text-[#D90429]',
  },
  {
    id: 't-themes-branding',
    letter: 'T',
    titleEn: 'Themes & School Branding',
    titleHi: 'थीम, लोगो व ब्रांडिंग स्टूडियो',
    descEn: 'Customize school crest logo, ERP colors & website appearance',
    descHi: 'स्कूल लोगो, ERP रंग-थीम और वेबसाइट लुक बदलें',
    keywords: 'themes branding logo colors appearance customization',
    category: 'DOCS_GOVT_WEB',
    tab: 'website',
    subTab: 'themes',
    icon: Palette,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // U
  {
    id: 'u-udise-matrix',
    letter: 'U',
    titleEn: 'U-DISE+ Enrollment Matrix',
    titleHi: 'U-DISE+ नामांकन प्रपत्र',
    descEn: 'Ready-to-submit U-DISE+ class, age & category data sheets',
    descHi: 'U-DISE+ पोर्टल हेतु तैयार कक्षा, आयु व जातिवार रिपोर्ट',
    keywords: 'udise enrollment matrix govt portal data report',
    category: 'DOCS_GOVT_WEB',
    tab: 'mp_registers',
    subTab: 'udise_enrollment_prapatra',
    icon: FileSpreadsheet,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },
  {
    id: 'u-user-manuals',
    letter: 'U',
    titleEn: 'User Manuals (Printable PDF)',
    titleHi: 'यूज़र गाइड व मैनुअल (PDF)',
    descEn: 'Step-by-step Hindi & English ERP handbook for Admin & Staff',
    descHi: 'एडमिन व शिक्षकों के लिए सरल हिंदी/अंग्रेज़ी उपयोग पुस्तिका',
    keywords: 'user manual guide pdf handbook help training tutorial',
    category: 'CORE',
    action: 'OPEN_MANUAL',
    icon: BookOpen,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // V
  {
    id: 'v-village-fee-report',
    letter: 'V',
    titleEn: 'Village-Wise Fee & Bus Report',
    titleHi: 'गाँव-वार फीस व बस रिपोर्ट',
    descEn: 'Village strength, bus students, collection & due summary',
    descHi: 'प्रत्येक गाँव के छात्र, बस उपयोग, जमा व बकाया फीस विवरण',
    keywords: 'village wise transport bus fee report gaon summary',
    category: 'FINANCE',
    tab: 'reports',
    subTab: 'VILLAGE_TRANSPORT',
    icon: Bus,
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-700',
  },
  {
    id: 'v-verification-qr-pass',
    letter: 'V',
    titleEn: 'Verification QR Gate Pass',
    titleHi: 'QR सत्यापन गेट पास',
    descEn: 'Generate verifiable QR gate passes for safe student pickup',
    descHi: 'सुरक्षित छात्र पिकअप के लिए सत्यापित QR गेट पास बनाएँ',
    keywords: 'verification qr gate pass pickup security student pass',
    category: 'STAFF_OPS',
    tab: 'smart_hub',
    subTab: 'qr_gatepass',
    icon: QrCode,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-700',
  },

  // W
  {
    id: 'w-website-cms',
    letter: 'W',
    titleEn: 'Website Live CMS Manager',
    titleHi: 'स्कूल वेबसाइट लाइव मैनेजर',
    descEn: 'Edit hero banner, admission notice, gallery & school website',
    descHi: 'वेबसाइट का मुख्य बैनर, गैलरी, सूचनाएँ व एडमिशन पेज बदलें',
    keywords: 'website cms live edit hero gallery public site mmpsnagora',
    category: 'DOCS_GOVT_WEB',
    tab: 'website',
    subTab: 'hero_admission',
    icon: Globe,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0018A8]',
  },
  {
    id: 'w-whatsapp-center',
    letter: 'W',
    titleEn: 'WhatsApp Smart Message Hub',
    titleHi: 'व्हाट्सएप स्मार्ट संदेश केंद्र',
    descEn: 'Send fee reminders, absent alerts & notices on WhatsApp',
    descHi: 'फीस रिमाइंडर, हाजिरी व स्कूल सूचनाएँ सीधे WhatsApp पर भेजें',
    keywords: 'whatsapp message reminder parents fee alert notice',
    category: 'STAFF_OPS',
    tab: 'smart_hub',
    subTab: 'whatsapp_hub',
    icon: MessageCircle,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },

  // X
  {
    id: 'x-excel-export',
    letter: 'X',
    titleEn: 'XLS / Excel Export Reports',
    titleHi: 'एक्सेल (XLS) व फीस रिपोर्ट डाउनलोड',
    descEn: 'Export fee collection, dues & student registers to Excel/CSV',
    descHi: 'फीस संग्रह, बकाया व छात्र सूचियाँ Excel/CSV में डाउनलोड करें',
    keywords: 'xls excel csv export download fee collection report sheet',
    category: 'FINANCE',
    tab: 'reports',
    subTab: 'FEE_DUES_COLLECTION',
    icon: FileDown,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-700',
  },

  // Y
  {
    id: 'y-yearly-goswara',
    letter: 'Y',
    titleEn: 'Yearly Result Goswara (RSKMP)',
    titleHi: 'वार्षिक परीक्षाफल गोश्वारा (RSKMP)',
    descEn: 'Official MP Board annual pass/fail & grade summary register',
    descHi: 'म.प्र. शासन वार्षिक परीक्षाफल व ग्रेडवार गोश्वारा प्रपत्र',
    keywords: 'yearly result goswara rskmp annual pass fail summary mp board',
    category: 'DOCS_GOVT_WEB',
    tab: 'mp_registers',
    subTab: 'result_goswara_prapatra',
    icon: FolderArchive,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-700',
  },

  // Z
  {
    id: 'z-zero-paper-bulk-send',
    letter: 'Z',
    titleEn: 'Zero-Paper Bulk PDF / JPEG Hub',
    titleHi: 'डिजिटल PDF / JPEG थोक वितरण हब',
    descEn: 'Generate & share ID cards, receipts & results digitally via PDF',
    descHi: 'बिना कागज बर्बाद किए थोक PDF/JPEG दस्तावेज़ तैयार व शेयर करें',
    keywords: 'zero paper digital bulk send pdf jpeg share whatsapp print',
    category: 'DOCS_GOVT_WEB',
    tab: 'documents',
    subTab: 'bulk_send',
    icon: Send,
    iconBgClass: 'bg-blue-50',
    iconColorClass: 'text-[#0B1D51]',
  },
];

/**
 * Splits any school name into two balanced visual parts so the school title renders
 * in an executive Two-Color composition (Royal Navy + Crimson Red).
 * Example: "MADANI MEMORIAL PUBLIC SCHOOL" -> ["MADANI MEMORIAL", "PUBLIC SCHOOL"]
 */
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
  const [selectedCategory, setSelectedCategory] = useState<FeatureCategory>('ALL');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close cleanly on ESC key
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

  // Filter catalog strictly by logged-in user's permissions
  const accessibleFeatures = useMemo(() => {
    return AZ_FEATURES.filter((item) => {
      if (item.action === 'OPEN_MANUAL') return true;
      if (item.superAdminOnly && userRole !== 'SUPER_ADMIN') return false;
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
    });
  }, [allowedTabs, userRole, teacherCanTakeAttendance, accessControl.permissions]);

  // Features filtered by category & search (before letter filter so alphabet bar stays accurate)
  const categoryAndSearchFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleFeatures.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const haystack = `${item.letter} ${item.titleEn} ${item.titleHi} ${item.descEn} ${item.descHi} ${item.keywords}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [accessibleFeatures, selectedCategory, searchQuery]);

  // Letters that have at least one feature in the current category/search
  const availableLettersSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of categoryAndSearchFiltered) {
      set.add(item.letter);
    }
    return set;
  }, [categoryAndSearchFiltered]);

  // Final displayed features grouped by A-Z letter
  const groupedByLetter = useMemo(() => {
    const map = new Map<string, AzFeatureItem[]>();
    for (const item of categoryAndSearchFiltered) {
      if (selectedLetter && item.letter !== selectedLetter) continue;
      const list = map.get(item.letter) || [];
      list.push(item);
      map.set(item.letter, list);
    }
    return ALPHABET.filter((l) => map.has(l)).map((letter) => ({
      letter,
      items: map.get(letter) || [],
    }));
  }, [categoryAndSearchFiltered, selectedLetter]);

  const totalDisplayedCount = useMemo(
    () => groupedByLetter.reduce((sum, grp) => sum + grp.items.length, 0),
    [groupedByLetter]
  );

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
  const schoolUdise = coreDirectory.settings.uDiseCode || '';
  const circularLogoSrc = resolveDocumentLogo(coreDirectory.settings, mediaCache);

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

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedLetter(null);
    searchInputRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F8FAFC] text-slate-900 overflow-y-auto overscroll-contain flex flex-col no-print"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'A से Z सभी फीचर्स स्क्रीन' : 'A to Z All Features Directory'}
    >
      {/* Top Heritage Accent Hairline */}
      <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-[#0B1D51] via-[#D97706] to-[#D90429]" />

      {/* Sticky 3-Zone Slim Utility Top Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0B1D51] text-amber-300 flex items-center justify-center shrink-0">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-['Plus_Jakarta_Sans'] font-extrabold text-sm text-[#0B1D51] tracking-tight truncate">
                {lang === 'hi' ? 'A–Z संपूर्ण फीचर हब' : 'A–Z All Features Hub'}
              </span>
              <span className="hidden sm:inline text-slate-300">·</span>
              <span className="hidden sm:inline font-mono tabular-nums text-xs font-semibold text-slate-500">
                {accessibleFeatures.length}{' '}
                {lang === 'hi' ? 'फीचर्स उपलब्ध' : 'Modules Ready'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Set as Default Login Screen Toggle */}
          <label className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={defaultLaunchEnabled}
              onChange={onToggleDefaultLaunch}
              className="w-3.5 h-3.5 rounded accent-[#0B1D51] cursor-pointer"
            />
            <span>
              {lang === 'hi' ? 'लॉगिन पर यही स्क्रीन खुले' : 'Open on Login'}
            </span>
          </label>

          {/* Language Switcher */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#0B1D51] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                lang === 'hi'
                  ? 'bg-[#D90429] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिंदी
            </button>
          </div>

          {/* Close / Return to ERP */}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{lang === 'hi' ? 'ERP में जाएं' : 'Enter ERP'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Attractive Two-Color School Name + Official Circular Crest Hero Banner */}
      <section className="bg-white border-b border-slate-200 relative overflow-hidden">
        {/* Subtle Architectural Background Accent */}
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 15%, rgba(11, 29, 81, 0.05) 0%, transparent 42%), radial-gradient(circle at 88% 20%, rgba(217, 4, 41, 0.05) 0%, transparent 42%)',
          }}
        />

        <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row items-center justify-center md:justify-between gap-5 sm:gap-7">
            {/* Brand Composition: Circular Gold & Navy Medallion Logo + Two-Color School Name */}
            <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-4 sm:gap-5 min-w-0">
              {/* Official School Crest Medallion */}
              <div className="relative shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-[3px] bg-gradient-to-br from-[#0B1D51] via-[#D97706] to-[#D90429] shadow-md">
                  <div className="w-full h-full rounded-full bg-white p-1 flex items-center justify-center overflow-hidden">
                    <img
                      src={circularLogoSrc}
                      alt={schoolName}
                      className="w-full h-full object-contain rounded-full"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
              </div>

              {/* Two-Color School Title + Unboxed Clean Metadata */}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 mb-1">
                  {lang === 'hi'
                    ? 'स्मार्ट स्कूल प्रबंधन प्रणाली · A से Z संपूर्ण फीचर्स'
                    : 'Smart School Management System · Complete A–Z Suite'}
                </p>

                <h1 className="font-['Plus_Jakarta_Sans'] font-extrabold tracking-tight text-2xl sm:text-3xl lg:text-[38px] leading-[1.12] uppercase">
                  <span className="text-[#0B1D51]">{schoolPart1}</span>{' '}
                  <span className="text-[#D90429]">{schoolPart2}</span>
                </h1>

                {/* Refined Architectural Dual-Tone Rule */}
                <div className="mt-2.5 mb-2.5 flex items-center justify-center sm:justify-start gap-1.5">
                  <span className="h-[3px] w-16 rounded-full bg-[#0B1D51]" />
                  <span className="h-[3px] w-6 rounded-full bg-[#D97706]" />
                  <span className="h-[3px] w-12 rounded-full bg-[#D90429]" />
                </div>

                {/* Clean Inline Metadata (No Static Pill Boxes) */}
                <p className="text-xs sm:text-sm font-medium text-slate-600 flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-0.5">
                  <span>{schoolAddress}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-[#0B1D51]">
                    {lang === 'hi' ? 'सत्र' : 'Session'}{' '}
                    <span className="font-mono tabular-nums">{activeSession}</span>
                  </span>
                  {schoolUdise && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        U-DISE: {schoolUdise}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Right Quick Search Box inside Hero for Zero-Friction Discovery */}
            <div className="w-full md:w-80 lg:w-96 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (selectedLetter) setSelectedLetter(null);
                  }}
                  placeholder={
                    lang === 'hi'
                      ? 'कोई भी फीचर खोजें... (फीस, सैलरी, TC, हाजिरी)'
                      : 'Search any feature... (Fee, Salary, TC, Bell)'
                  }
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 focus:border-[#0B1D51] focus:bg-white focus:outline-none text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Mobile Default Home Toggle + Result Counter */}
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                <span className="font-medium">
                  {lang === 'hi' ? 'दिख रहे फीचर्स:' : 'Showing:'}{' '}
                  <strong className="font-mono tabular-nums text-slate-800">
                    {totalDisplayedCount}
                  </strong>
                  {' / '}
                  <span className="font-mono tabular-nums">{accessibleFeatures.length}</span>
                </span>
                <label className="md:hidden inline-flex items-center gap-1.5 font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={defaultLaunchEnabled}
                    onChange={onToggleDefaultLaunch}
                    className="w-3.5 h-3.5 rounded accent-[#0B1D51] cursor-pointer"
                  />
                  <span>{lang === 'hi' ? 'लॉगिन पर खुले' : 'Open on Login'}</span>
                </label>
                <span className="hidden md:inline text-slate-400">
                  {lang === 'hi' ? 'किसी भी कार्ड पर क्लिक करें' : 'Click any card to open'}
                </span>
              </div>
            </div>
          </div>

          {/* Category Filter Segmented Controls + A–Z Interactive Alphabet Strip */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col gap-3">
            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {CATEGORY_TABS.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setSelectedLetter(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#0B1D51] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'hi' ? cat.labelHi : cat.labelEn}
                  </button>
                );
              })}

              {(searchQuery || selectedCategory !== 'ALL' || selectedLetter) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="ml-auto text-xs font-bold text-[#D90429] hover:underline cursor-pointer px-2 py-1"
                >
                  {lang === 'hi' ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
                </button>
              )}
            </div>

            {/* Interactive A–Z Alphabet Index Strip */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className={`px-2.5 h-8 rounded-lg text-xs font-extrabold shrink-0 transition-colors cursor-pointer ${
                  selectedLetter === null
                    ? 'bg-[#D90429] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'hi' ? 'A–Z सभी' : 'A–Z All'}
              </button>
              {ALPHABET.map((letter) => {
                const hasItems = availableLettersSet.has(letter);
                const isSelected = selectedLetter === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={!hasItems}
                    onClick={() => setSelectedLetter((prev) => (prev === letter ? null : letter))}
                    className={`w-8 h-8 rounded-lg font-['Plus_Jakarta_Sans'] text-xs font-extrabold shrink-0 transition-colors flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#0B1D51] text-amber-300 cursor-pointer'
                        : hasItems
                        ? 'bg-white border border-slate-200 text-slate-800 hover:border-[#0B1D51] hover:text-[#0B1D51] cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main A–Z Directory Content Grid */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {groupedByLetter.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-md mx-auto my-8">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h2 className="font-['Plus_Jakarta_Sans'] text-base font-extrabold text-slate-900">
              {lang === 'hi' ? 'कोई फीचर नहीं मिला' : 'No matching features found'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {lang === 'hi'
                ? 'कृपया खोज शब्द बदलें या सभी A–Z फीचर्स देखने के लिए रीसेट करें।'
                : 'Try a different keyword or reset the filters to view all A–Z modules.'}
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 px-4 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'hi' ? 'सभी A–Z फीचर्स दिखाएँ' : 'Show All A–Z Features'}
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {groupedByLetter.map(({ letter, items }, groupIndex) => {
              const isCrimsonAccent = groupIndex % 2 === 1;
              return (
                <section key={letter} aria-labelledby={`az-letter-${letter}`}>
                  {/* Architectural Letter Header Row */}
                  <div className="flex items-center gap-3 mb-3.5">
                    <div
                      id={`az-letter-${letter}`}
                      className={`w-9 h-9 rounded-xl font-['Plus_Jakarta_Sans'] font-extrabold text-lg flex items-center justify-center shrink-0 ${
                        isCrimsonAccent
                          ? 'bg-[#D90429] text-white'
                          : 'bg-[#0B1D51] text-white'
                      }`}
                    >
                      {letter}
                    </div>
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-400">
                      {items.length} {items.length === 1 ? 'module' : 'modules'}
                    </span>
                  </div>

                  {/* Single-Elevation Feature Cards Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const primaryTitle = lang === 'hi' ? item.titleHi : item.titleEn;
                      const secondaryTitle = lang === 'hi' ? item.titleEn : item.titleHi;
                      const desc = lang === 'hi' ? item.descHi : item.descEn;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleFeatureClick(item)}
                          className="group text-left bg-white border border-slate-200 hover:border-[#0B1D51] rounded-xl p-4 transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 flex items-start gap-3.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0B1D51]/30"
                        >
                          <div
                            className={`w-11 h-11 rounded-xl ${item.iconBgClass} ${item.iconColorClass} flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-['Plus_Jakarta_Sans'] text-sm font-bold text-slate-900 group-hover:text-[#0B1D51] leading-snug">
                                {primaryTitle}
                              </h3>
                              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#D90429] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </div>
                            <p className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                              {secondaryTitle}
                            </p>
                            <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                              {desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
