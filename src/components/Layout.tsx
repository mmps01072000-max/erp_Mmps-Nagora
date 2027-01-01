import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Building2,
  Plus,
  Trash2,
  Calendar,
  Globe,
  Sparkles,
  Bell,
  CheckCircle2,
  MessageCircle,
  Wallet,
  Landmark,
  Share2,
  LayoutGrid,
  ArrowLeft,
  ArrowRight,
  Monitor,
  Smartphone,
  SlidersHorizontal,
  Settings,
  Bus,
} from 'lucide-react';
import { StorageQuotaMode, useErp } from '../context/ErpContext';
import { SCHOOL_ID } from '../lib/firebase';
import { isBusTelemetryLive, subscribeLiveBusTracking } from '../lib/busTrackingSync';
import { ActiveTab, ErpSystemThemeId, LiveWatchStyleId } from '../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';
import { resolveBrandSizing } from '../lib/brandSizingUtils';
import { BrandSizeCustomizerModal } from './BrandSizeCustomizerModal';
import { ERP_SYSTEM_THEMES, getMergedWebsiteConfig } from '../lib/websiteThemeUtils';
import { resolveErpMasterSettings } from '../lib/erpMasterSettingsUtils';
import { t } from '../lib/i18n';
import { getBrowserRouteSegments, setBrowserRoute } from '../lib/routeUtils';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import { getAllowedTabsForRole, isSubTabAllowedForRole } from '../lib/permissionsUtils';
import {
  getTeacherAttendanceAccess,
  getTeacherExamAccess,
  resolveLoggedInTeacher,
} from '../lib/teacherAssignmentUtils';
import { dispatchModuleSubTab, SubTabSelectEventDetail } from '../lib/erpNavigation';
import {
  DisplayViewMode,
  applyDisplayViewMode,
  getInitialDisplayViewMode,
  isLikelyPhoneHardware,
  subscribeDisplayViewMode,
} from '../lib/viewModeUtils';
import { PWAInstallButton } from './PWAControls';
import { UserManualPdfModal } from './manual/UserManualPdfModal';
import { AllFeaturesFullScreen } from './AllFeaturesFullScreen';
import { LiveCalendarWatch } from './LiveCalendarWatch';
import { websiteSoundEngine } from '../lib/websiteSoundEngine';

export { dispatchModuleSubTab };
export type { SubTabSelectEventDetail };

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

export const MODULE_SUB_MENUS: Partial<Record<ActiveTab, SubMenuItem[]>> = {
  dashboard: [
    { id: 'overview', labelHi: '1. प्रोफ़ाइल व स्कूल नोटिस (Profile & Notices)', labelEn: '1. Profile & School Notices' },
    { id: 'summary', labelHi: '2. उपस्थिति, फीस व परीक्षा डैशबोर्ड', labelEn: '2. Attendance, Fees & Exam Summary' },
    { id: 'modules_menu', labelHi: '3. अधिकृत मॉड्यूल्स व सब-मेनू', labelEn: '3. Allowed Modules & Sub-Menus' },
    { id: 'schedule', labelHi: '4. समय-सारणी एवं वेतन रिकॉर्ड', labelEn: '4. Timetable & Salary Record' },
    { id: 'leave', labelHi: '5. अवकाश आवेदन (Apply Leave)', labelEn: '5. Apply for Leave' },
    { id: 'bank_upi', labelHi: '6. बैंक, UPI व QR भुगतान विवरण', labelEn: '6. Bank, UPI & QR Payout' },
  ],
  smart_hub: [
    { id: 'family_fee', labelHi: '1. परिवार व भाई-बहन संयुक्त फीस', labelEn: '1. Family & Sibling Combined Fee' },
    { id: 'certificates', labelHi: '2. 1-Click सर्टिफिकेट स्टूडियो (6 Types)', labelEn: '2. 1-Click Certificate Studio' },
    { id: 'question_paper', labelHi: '3. स्मार्ट द्विभाषी प्रश्न-पत्र निर्माता', labelEn: '3. Smart Question Paper Maker' },
    { id: 'qr_gatepass', labelHi: '4. QR सत्यापन व डिजिटल गेट-पास', labelEn: '4. QR Verify & Digital Gate Pass' },
    { id: 'whatsapp_hub', labelHi: '5. 1-Click WhatsApp स्मार्ट केंद्र', labelEn: '5. 1-Click WhatsApp Smart Center' },
  ],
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
    { id: 'holidays', labelHi: '5. अवकाश कैलेंडर (School Holidays)', labelEn: '5. School Holiday Calendar' },
    { id: 'auto_generator', labelHi: '6. ऑटो उपस्थिति (75%–90% Auto)', labelEn: '6. Auto Attendance (75%–90%)' },
  ],
  finance: [
    { id: 'collect', labelHi: '1. स्मार्ट फीस काउंटर', labelEn: '1. Smart Fee Counter' },
    { id: 'siblings', labelHi: '2. भाई-बहन संयुक्त रसीद (Siblings)', labelEn: '2. Siblings Combined Receipt' },
    { id: 'dues', labelHi: '3. गाँव कैटेगरी, बकाया एवं ड्यूज', labelEn: '3. Village Category & Dues' },
    { id: 'structures', labelHi: '4. गाँव × कक्षा फीस मास्टर', labelEn: '4. Village × Class Fee Matrix' },
    { id: 'expenses', labelHi: '5. विद्यालय खर्च (Expenses)', labelEn: '5. School Expenses' },
    { id: 'salaries', labelHi: '6. स्टाफ वेतन (Payroll)', labelEn: '6. Staff Payroll' },
  ],
  accounts: [
    { id: 'passbook', labelHi: '1. संपूर्ण A-Z पासबुक (All Entries)', labelEn: '1. A-to-Z Combined Passbook' },
    { id: 'income', labelHi: '2. कुल आय रजिस्टर (All Income)', labelEn: '2. All Income Register' },
    { id: 'expense', labelHi: '3. कुल खर्च रजिस्टर (All Expenses)', labelEn: '3. All Expense Register' },
    { id: 'monthly', labelHi: '4. मासिक लाभ-हानि व मद विश्लेषण', labelEn: '4. Monthly P&L & Category Breakdown' },
  ],
  exams: [
    { id: 'exams', labelHi: '1. परीक्षा मास्टर (Exam Master)', labelEn: '1. Exam Master' },
    { id: 'datesheet', labelHi: '2. टाइम टेबल व प्रवेश पत्र (Admit Cards)', labelEn: '2. Date Sheet & Admit Cards' },
    { id: 'attendance', labelHi: '3. परीक्षा कक्ष उपस्थिति', labelEn: '3. Exam Room Attendance' },
    { id: 'seating', labelHi: '4. सीटिंग प्लान व डेस्क स्लिप', labelEn: '4. Seating Plan & Desk Slips' },
    { id: 'marks', labelHi: '5. अंक प्रविष्टि (Marks Entry)', labelEn: '5. Marks Entry Sheet' },
    { id: 'results', labelHi: '6. प्रगति पत्रक (Report Cards & Merit)', labelEn: '6. Report Cards & Merit' },
    { id: 'tc', labelHi: '7. TC एवं चरित्र प्रमाणपत्र', labelEn: '7. TC & Certificates' },
    { id: 'online_portal', labelHi: '8. ऑनलाइन रिजल्ट लिंक व फीस गेट', labelEn: '8. Online Result Link & Fee Gate' },
  ],
  academics: [
    { id: 'sessions', labelHi: '1. शैक्षणिक सत्र मास्टर (Academic Sessions)', labelEn: '1. Academic Sessions & Roll-Over' },
    { id: 'classes', labelHi: '2. कक्षाएं, वर्ग एवं विषय', labelEn: '2. Classes, Sections & Subjects' },
    { id: 'timetable', labelHi: '3. साप्ताहिक समय-सारणी (Timetable)', labelEn: '3. Weekly Class Timetable' },
    { id: 'homework', labelHi: '4. गृहकार्य (PDF / Word / JPG)', labelEn: '4. Homework (PDF / Word / JPG)' },
    { id: 'syllabus', labelHi: '5. पाठ्यक्रम ट्रैकर (Syllabus Tracker)', labelEn: '5. Syllabus & Lesson Planner' },
    { id: 'ptm', labelHi: '6. PTM एवं शैक्षणिक कैलेंडर', labelEn: '6. PTM & Academic Events' },
    { id: 'bell', labelHi: '7. 🔔 स्कूल घंटी सिस्टम (Period & Chutti Bell)', labelEn: '7. 🔔 Auto School Bell (Period & Chutti)' },
  ],
  operations: [
    { id: 'notices', labelHi: '1. द्विभाषी सूचना पटल (Notices)', labelEn: '1. Bilingual Notice Board' },
    { id: 'transport', labelHi: '2. 🚌 लाइव बस GPS एवं रूट (Live Bus Tracking)', labelEn: '2. 🚌 Live Bus GPS & Routes' },
    { id: 'library', labelHi: '3. पुस्तकालय प्रबंधन (Library)', labelEn: '3. Library Books & Issue' },
    { id: 'leaves', labelHi: '4. अवकाश आवेदन (Leave Requests)', labelEn: '4. Leave Applications' },
    { id: 'visitors', labelHi: '5. आगंतुक एवं गेट पास (Visitor & Gate Pass)', labelEn: '5. Visitor & Student Gate Pass' },
    { id: 'inventory', labelHi: '6. स्टॉक एवं फर्नीचर रजिस्टर (Inventory)', labelEn: '6. School Inventory & Assets' },
  ],
  documents: [
    { id: 'pro_id_card', labelHi: '1. प्रो ID Card डिज़ाइनर (Custom)', labelEn: '1. Pro ID Card Designer' },
    { id: 'pro_report_card', labelHi: '2. प्रो Report Card डिज़ाइनर', labelEn: '2. Pro Report Card Designer' },
    { id: 'pro_tc', labelHi: '3. प्रो TC डिज़ाइनर (Custom)', labelEn: '3. Pro TC Designer' },
    { id: 'studio', labelHi: '4. सभी 16 प्रमाणपत्र व पत्र स्टूडियो', labelEn: '4. All 16 Certificates Studio' },
    { id: 'bulk', labelHi: '5. कक्षावार बल्क जनरेटर', labelEn: '5. Bulk Class Generator' },
    { id: 'templates', labelHi: '6. कस्टम टेम्पलेट बिल्डर', labelEn: '6. Custom Template Builder' },
    { id: 'register', labelHi: '7. जारी प्रमाणपत्र रजिस्टर', labelEn: '7. Issued Document Register' },
    { id: 'bulk_send', labelHi: '8. बल्क PDF/JPEG भेजें (WhatsApp)', labelEn: '8. Bulk Send PDF / JPEG Hub' },
  ],
  mp_registers: [
    { id: 'udise_auto_hub', labelHi: '★ UDISE+ ऑटो-फिल, ऑडिट व बल्क Excel हब', labelEn: '★ UDISE+ Auto-Fill, Audit & Bulk Excel' },
    { id: 'scholar_register', labelHi: '1. दाखिल-खारिज पंजी (Scholar Reg.)', labelEn: '1. Scholar Register (Panjika-01)' },
    { id: 'tc_register', labelHi: '2. TC निर्गमन पंजी (TC Issue Reg.)', labelEn: '2. TC Issue Register (Panjika-02)' },
    { id: 'samagra_scholarship', labelHi: '3. समग्र व छात्रवृत्ति पंजी (Shiksha Portal)', labelEn: '3. Samagra & Scholarship Reg.' },
    { id: 'udise_enrollment_prapatra', labelHi: '4. U-DISE+ नामांकन प्रपत्र (जाति/लिंग)', labelEn: '4. U-DISE+ Enrollment Matrix' },
    { id: 'rte_reimbursement_prapatra', labelHi: '5. RTE 25% प्रवेश व प्रतिपूर्ति प्रपत्र', labelEn: '5. RTE 25% Reimbursement Form' },
    { id: 'result_goswara_prapatra', labelHi: '6. वार्षिक परीक्षाफल RSKMP गोश्वारा', labelEn: '6. RSKMP Annual Result Goswara' },
    { id: 'school_inspection_prapatra', labelHi: '7. BEO/DEO शाला निरीक्षण प्रपत्र', labelEn: '7. BEO/DEO Inspection Proforma' },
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
  website: [
    { id: 'hero_admission', labelHi: '1. एडमिशन, हेडर व हीरो बैनर', labelEn: '1. Admission, Header & Hero' },
    { id: 'showcase_buttons', labelHi: '2. रॉयल बटन, स्लाइडर व साउंड', labelEn: '2. Royal Buttons, Carousel & Sound' },
    { id: 'themes', labelHi: '3. वेबसाइट व ERP थीम्स व सेक्शन', labelEn: '3. Themes & Section Toggles' },
    { id: 'about_principal', labelHi: '4. सूचना पटल, परिचय व सेवाएं', labelEn: '4. Notices, About & Services' },
    { id: 'academics_achievements', labelHi: '5. कक्षाएं, बस व उपलब्धियां', labelEn: '5. Academics, Bus & Achievements' },
    { id: 'contact_preview', labelHi: '6. फॉर्म, संपर्क व लाइव प्रीव्यू', labelEn: '6. Form, Contact & Preview' },
  ],
  promotion: [
    { id: 'poster_studio', labelHi: '1. HD विज्ञापन पोस्टर स्टूडियो', labelEn: '1. HD Ad Poster Studio' },
    { id: 'ad_copy_links', labelHi: '2. विज्ञापन टेक्स्ट, हैशटैग व लिंक', labelEn: '2. Ad Copy, Hashtags & Links' },
    { id: 'meta_leads', labelHi: '3. Meta Pixel, कैंपेन व लीड्स', labelEn: '3. Meta Pixel, Campaigns & Leads' },
    { id: 'meta_guide', labelHi: '4. FB/Insta Ad चलाने की गाइड', labelEn: '4. Step-by-Step Meta Ads Guide' },
  ],
  settings: [
    { id: 'documents_master', labelHi: '1. डॉक्यूमेंट्स व प्रिंट स्टूडियो', labelEn: '1. Documents & Print Studio' },
    { id: 'school_identity', labelHi: '2. विद्यालय प्रोफ़ाइल व सत्र', labelEn: '2. School Identity & Session' },
    { id: 'erp_interface', labelHi: '3. ERP थीम, टैब व बटन', labelEn: '3. ERP Theme, Tabs & Buttons' },
    { id: 'students_udise', labelHi: '4. छात्र, प्रवेश व UDISE+', labelEn: '4. Students, Admission & UDISE+' },
    { id: 'finance_fees', labelHi: '5. फीस, रसीद व खाता बही', labelEn: '5. Fees, Receipts & Accounts' },
    { id: 'attendance_bell', labelHi: '6. उपस्थिति, QR व स्कूल घंटी', labelEn: '6. Attendance, QR & School Bell' },
    { id: 'exams_results', labelHi: '7. परीक्षा, ग्रेड व ऑनलाइन रिजल्ट', labelEn: '7. Exams, Grading & Result Portal' },
    { id: 'portals_security', labelHi: '8. पोर्टल्स, रोल व सुरक्षा', labelEn: '8. Portals, Roles & Security' },
    { id: 'website_cloud', labelHi: '9. वेबसाइट, WhatsApp व क्लाउड', labelEn: '9. Website, WhatsApp & Cloud' },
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
  smart_hub: {
    bgCanvas: 'bg-gradient-to-br from-amber-100/80 via-indigo-50/75 to-emerald-100/75',
    activeNavGradient: 'bg-gradient-to-r from-[#D90429] via-[#0018A8] to-[#059669]',
    iconBadgeBg: 'bg-amber-400/25 text-amber-200',
    topBannerGradient: 'from-[#0B1D51] via-[#0018A8] to-[#D90429]',
    accentBorder: 'border-amber-200/90',
    badgeLabelEn: '5-in-1 Smart Advanced Tools & Automation Hub',
    badgeLabelHi: '5-in-1 स्मार्ट एडवांस टूल्स (परिवार फीस, सर्टिफिकेट, पेपर मेकर, QR व WhatsApp)',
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
  accounts: {
    bgCanvas: 'bg-gradient-to-br from-emerald-100/75 via-slate-50/80 to-amber-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#047857] via-[#0B1D51] to-[#B45309]',
    iconBadgeBg: 'bg-emerald-500/20 text-emerald-200',
    topBannerGradient: 'from-[#064E3B] via-[#0B1D51] to-[#B45309]',
    accentBorder: 'border-emerald-200/90',
    badgeLabelEn: 'A-to-Z School Income, Expense & P&L Ledger',
    badgeLabelHi: 'विद्यालय आय-व्यय खाता बही (A to Z पासबुक एवं लाभ-हानि)',
  },
  udise_plus: {
    bgCanvas: 'bg-gradient-to-br from-indigo-100/75 via-slate-50/85 to-sky-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#1D4ED8] via-[#1E3A8A] to-[#EA580C]',
    iconBadgeBg: 'bg-indigo-500/20 text-indigo-200',
    topBannerGradient: 'from-[#131F4E] via-[#1E3A8A] to-[#EA580C]',
    accentBorder: 'border-indigo-200/90',
    badgeLabelEn: 'UDISE+ Auto-Fill, Chrome Extension & Bulk SDMS Hub',
    badgeLabelHi: 'UDISE+ ऑटो-फिल, Chrome एक्सटेंशन व SDMS बल्क हब',
  },
  mp_registers: {
    bgCanvas: 'bg-gradient-to-br from-amber-100/70 via-slate-50/85 to-blue-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#B45309] via-[#0B1D51] to-[#1E3A8A]',
    iconBadgeBg: 'bg-amber-500/20 text-amber-200',
    topBannerGradient: 'from-[#0F2744] via-[#B45309] to-[#0B1D51]',
    accentBorder: 'border-amber-200/90',
    badgeLabelEn: 'M.P. Govt. Official School Registers & Inspection Prapatra (13-in-1)',
    badgeLabelHi: 'म.प्र. शासन आधिकारिक स्कूल रजिस्टर एवं प्रपत्र केंद्र (13-in-1)',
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
  website: {
    bgCanvas: 'bg-gradient-to-br from-rose-100/80 via-indigo-50/75 to-amber-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#D90429] via-[#7C3AED] to-[#0018A8]',
    iconBadgeBg: 'bg-amber-400/25 text-amber-200',
    topBannerGradient: 'from-[#0B1D51] via-[#D90429] to-[#0018A8]',
    accentBorder: 'border-rose-200/90',
    badgeLabelEn: 'Public Website Settings & Theme Studio',
    badgeLabelHi: 'पब्लिक वेबसाइट सेटिंग्स, एडमिशन बैनर एवं थीम स्टूडियो',
  },
  promotion: {
    bgCanvas: 'bg-gradient-to-br from-slate-100 via-blue-50/60 to-indigo-50/70',
    activeNavGradient: 'bg-gradient-to-r from-[#1D4ED8] via-[#0B1D51] to-[#D90429]',
    iconBadgeBg: 'bg-sky-400/25 text-sky-200',
    topBannerGradient: 'from-[#0B1D51] via-[#1D4ED8] to-[#D90429]',
    accentBorder: 'border-blue-200/90',
    badgeLabelEn: 'Facebook & Instagram Ads, HD Posters & Lead Tracker',
    badgeLabelHi: 'Facebook / Instagram विज्ञापन, HD पोस्टर स्टूडियो एवं लीड ट्रैकर',
  },
  schools: {
    bgCanvas: 'bg-gradient-to-br from-amber-100/80 via-blue-50/75 to-indigo-100/75',
    activeNavGradient: 'bg-gradient-to-r from-[#D90429] via-[#B45309] to-[#0018A8]',
    iconBadgeBg: 'bg-amber-400/25 text-amber-200',
    topBannerGradient: 'from-[#0B1D51] via-[#D90429] to-[#0018A8]',
    accentBorder: 'border-amber-200/90',
    badgeLabelEn: 'Multi-School SaaS Hub (Isolated School Databases)',
    badgeLabelHi: 'मल्टी-स्कूल प्रबंधन एवं अलग-अलग स्कूल डेटाबेस केंद्र',
  },
  settings: {
    bgCanvas: 'bg-gradient-to-br from-indigo-100/80 via-fuchsia-50/70 to-amber-100/70',
    activeNavGradient: 'bg-gradient-to-r from-[#4F46E5] via-[#9333EA] to-[#D90429]',
    iconBadgeBg: 'bg-fuchsia-500/25 text-fuchsia-200',
    topBannerGradient: 'from-[#312E81] via-[#7C3AED] to-[#E11D48]',
    accentBorder: 'border-indigo-200/90',
    badgeLabelEn: 'Unified Master Settings & Document Customizer',
    badgeLabelHi: 'संपूर्ण ERP मास्टर सेटिंग्स एवं डॉक्यूमेंट कस्टमाइज़र',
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
    member,
    userRole,
    lang,
    setLang,
    activeSession,
    setActiveSession,
    activeSchoolId,
    schoolsRegistry,
    currentSchoolTenant,
    isMasterOwner,
    switchActiveSchool,
    syncStatus,
    lastSyncedAt,
    syncError,
    pendingSyncCount,
    storageMode,
    setStorageMode,
    downloadFullPcBackup,
    restoreFullPcBackup,
    coreDirectory,
    updateCoreDirectory,
    academicOps,
    updateAcademicOps,
    mediaCache,
    accessControl,
    reconnectAndPullSync,
    retryPendingCloudSync,
    forceFullSync,
    signOut,
  } = useErp();

  const [erpTheme, setErpTheme] = useState<ErpSystemThemeId>(() => {
    const saved =
      coreDirectory.websiteConfig?.erpSystemTheme ||
      (typeof window !== 'undefined'
        ? (localStorage.getItem('mmps_erp_system_theme') as ErpSystemThemeId | null)
        : null);
    return saved && ERP_SYSTEM_THEMES[saved] ? saved : 'AUTO_MODULE';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopNavOpen, setDesktopNavOpen] = useState(true);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newSessionStart, setNewSessionStart] = useState('2027-04-01');
  const [newSessionEnd, setNewSessionEnd] = useState('2028-03-31');
  const [displayViewMode, setDisplayViewMode] = useState<DisplayViewMode>(() =>
    getInitialDisplayViewMode()
  );
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  const handleChangeDisplayViewMode = useCallback((nextMode: DisplayViewMode) => {
    setDisplayViewMode(nextMode);
    applyDisplayViewMode(nextMode, true);
    if (!isLikelyPhoneHardware()) {
      setDesktopNavOpen(nextMode === 'desktop');
    } else if (nextMode === 'mobile') {
      setMobileNavOpen(false);
    }
  }, []);

  useEffect(() => {
    applyDisplayViewMode(displayViewMode, false);
    if (!isLikelyPhoneHardware() && displayViewMode === 'mobile') {
      setDesktopNavOpen(false);
    }
    return subscribeDisplayViewMode((mode) => {
      setDisplayViewMode(mode);
    });
  }, []);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [leaveAlertMinimized, setLeaveAlertMinimized] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [defaultAzHome, setDefaultAzHome] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mmps_launch_az_home_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [brandSizerOpen, setBrandSizerOpen] = useState(false);
  const [brandSizerSection, setBrandSizerSection] = useState<
    'website' | 'dashboard' | 'login' | 'documents'
  >('website');
  const [allFeaturesOpen, setAllFeaturesOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mmps_launch_az_home_v1') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleDefaultAzHome = () => {
    setDefaultAzHome((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mmps_launch_az_home_v1', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const isAdminOrSuperAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
  const pendingStaffLeaves = (academicOps.leaveRequests || []).filter(
    (lv) => lv.status === 'PENDING' && lv.applicantType === 'TEACHER'
  );
  const pendingAllLeaves = (academicOps.leaveRequests || []).filter(
    (lv) => lv.status === 'PENDING'
  );
  const managementOfficialPhone =
    (coreDirectory.settings.phone || '').trim() ||
    (coreDirectory.websiteConfig?.whatsappInquiryPhone || '').trim() ||
    '';

  useEffect(() => {
    if (!isAdminOrSuperAdmin) return;
    if (pendingStaffLeaves.length > 0) {
      setLeaveAlertMinimized(false);
    }
  }, [isAdminOrSuperAdmin, pendingStaffLeaves.length]);

  const handleQuickLeaveDecision = (leaveId: string, decision: 'APPROVED' | 'REJECTED') => {
    updateAcademicOps((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status: decision,
              reviewedBy: user?.displayName || user?.email || userRole,
            }
          : l
      ),
    }));
  };
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    [activeTab]: true,
  });
  const [activeSubTabs, setActiveSubTabs] = useState<Record<string, string>>({
    dashboard: 'overview',
    smart_hub: 'family_fee',
    students: 'directory',
    attendance: 'register',
    finance: 'collect',
    exams: 'exams',
    academics: 'classes',
    operations: 'notices',
    documents: 'studio',
    reports: 'ENROLLMENT_CATEGORY',
    website: 'hero_admission',
    settings: 'documents_master',
  });

  useEffect(() => {
    if (
      coreDirectory.websiteConfig?.erpSystemTheme &&
      ERP_SYSTEM_THEMES[coreDirectory.websiteConfig.erpSystemTheme]
    ) {
      setErpTheme(coreDirectory.websiteConfig.erpSystemTheme);
    }
  }, [coreDirectory.websiteConfig?.erpSystemTheme]);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const custom = e as CustomEvent<ErpSystemThemeId>;
      if (custom.detail && ERP_SYSTEM_THEMES[custom.detail]) {
        setErpTheme(custom.detail);
      }
    };
    window.addEventListener('erp:theme-changed', onThemeChange);
    return () => window.removeEventListener('erp:theme-changed', onThemeChange);
  }, []);

  useEffect(() => {
    setExpandedModules((prev) => ({ ...prev, [activeTab]: true }));
  }, [activeTab]);

  // Sync current Role + Module + Sub-Menu with browser address bar URL (e.g. /admin/finance/siblings, /teacher/attendance/register)
  const roleUrlSlug =
    userRole === 'TEACHER'
      ? 'teacher'
      : userRole === 'ACCOUNTANT'
      ? 'accountant'
      : 'admin';

  const isReplayingNavRef = useRef(false);
  const replayResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const sub = activeSubTabs[activeTab];
    const nextPath = sub
      ? `/${roleUrlSlug}/${activeTab}/${sub}`
      : `/${roleUrlSlug}/${activeTab}`;
    setBrowserRoute(nextPath, isReplayingNavRef.current);
  }, [roleUrlSlug, activeTab, activeSubTabs]);

  // Unified Back / Next Screen Navigation History Stack across every ERP module, sub-tab & A–Z Hub
  interface ErpNavStep {
    tab: ActiveTab;
    subTab?: string;
    allFeaturesOpen: boolean;
  }

  const [navHistory, setNavHistory] = useState<{ entries: ErpNavStep[]; index: number }>(() => ({
    entries: [
      {
        tab: activeTab,
        subTab: activeSubTabs[activeTab],
        allFeaturesOpen,
      },
    ],
    index: 0,
  }));

  const recordNavStep = useCallback((step: ErpNavStep) => {
    if (isReplayingNavRef.current) return;
    setNavHistory((prev) => {
      const curr = prev.entries[prev.index];
      if (curr && curr.tab === step.tab && curr.allFeaturesOpen === step.allFeaturesOpen) {
        if (curr.subTab === step.subTab) return prev;
        if (!curr.subTab && step.subTab) {
          const updated = [...prev.entries];
          updated[prev.index] = { ...curr, subTab: step.subTab };
          return { entries: updated, index: prev.index };
        }
        if (curr.subTab && !step.subTab) return prev;
      }
      const nextEntries = [...prev.entries.slice(0, prev.index + 1), step].slice(-80);
      return {
        entries: nextEntries,
        index: nextEntries.length - 1,
      };
    });
  }, []);

  // Track every module switch, sub-tab change, and A–Z Full Screen open/close
  useEffect(() => {
    recordNavStep({
      tab: activeTab,
      subTab: activeSubTabs[activeTab],
      allFeaturesOpen,
    });
  }, [activeTab, activeSubTabs, allFeaturesOpen, recordNavStep]);

  // Sync sub-tabs dispatched programmatically OR clicked inside any module view
  useEffect(() => {
    const onSelectSubTab = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (custom.detail?.tab && custom.detail?.subTab) {
        setActiveSubTabs((prev) =>
          prev[custom.detail.tab] === custom.detail.subTab
            ? prev
            : { ...prev, [custom.detail.tab]: custom.detail.subTab }
        );
      }
    };
    const onModuleSubTabChanged = (e: Event) => {
      if (isReplayingNavRef.current) return;
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (custom.detail?.tab && custom.detail?.subTab) {
        setActiveSubTabs((prev) =>
          prev[custom.detail.tab] === custom.detail.subTab
            ? prev
            : { ...prev, [custom.detail.tab]: custom.detail.subTab }
        );
      }
    };
    window.addEventListener('erp:select-subtab', onSelectSubTab);
    window.addEventListener('erp:subtab-changed', onModuleSubTabChanged);
    return () => {
      window.removeEventListener('erp:select-subtab', onSelectSubTab);
      window.removeEventListener('erp:subtab-changed', onModuleSubTabChanged);
    };
  }, []);

  const canGoBack = navHistory.index > 0;
  const canGoForward = navHistory.index < navHistory.entries.length - 1;

  const formatNavStepLabel = useCallback(
    (step?: ErpNavStep): string => {
      if (!step) return '';
      if (step.allFeaturesOpen) {
        return lang === 'hi' ? 'A–Z सभी फीचर्स' : 'A–Z All Features';
      }
      const theme = MODULE_VISUAL_THEMES[step.tab];
      const modLabel = theme
        ? lang === 'hi'
          ? theme.badgeLabelHi
          : theme.badgeLabelEn
        : step.tab;
      if (step.subTab && MODULE_SUB_MENUS[step.tab]) {
        const subMeta = MODULE_SUB_MENUS[step.tab]?.find((s) => s.id === step.subTab);
        if (subMeta) {
          return lang === 'hi' ? subMeta.labelHi : subMeta.labelEn;
        }
      }
      return modLabel;
    },
    [lang]
  );

  const prevStepLabel = canGoBack ? formatNavStepLabel(navHistory.entries[navHistory.index - 1]) : '';
  const nextStepLabel = canGoForward
    ? formatNavStepLabel(navHistory.entries[navHistory.index + 1])
    : '';

  const replayNavToIndex = useCallback(
    (targetIdx: number) => {
      const target = navHistory.entries[targetIdx];
      if (!target) return;
      if (replayResetTimerRef.current !== null) {
        window.clearTimeout(replayResetTimerRef.current);
      }
      isReplayingNavRef.current = true;
      setNavHistory((prev) => ({ ...prev, index: targetIdx }));
      setMobileNavOpen(false);
      setAllFeaturesOpen(target.allFeaturesOpen);
      setActiveTab(target.tab);
      if (target.subTab) {
        setActiveSubTabs((prev) => ({ ...prev, [target.tab]: target.subTab! }));
        dispatchModuleSubTab(target.tab, target.subTab);
        window.setTimeout(() => dispatchModuleSubTab(target.tab, target.subTab!), 45);
      }
      replayResetTimerRef.current = window.setTimeout(() => {
        isReplayingNavRef.current = false;
        replayResetTimerRef.current = null;
      }, 160);
    },
    [navHistory.entries, setActiveTab]
  );

  const handleNavBack = useCallback(() => {
    if (navHistory.index > 0) {
      replayNavToIndex(navHistory.index - 1);
    }
  }, [navHistory.index, replayNavToIndex]);

  const handleNavForward = useCallback(() => {
    if (navHistory.index < navHistory.entries.length - 1) {
      replayNavToIndex(navHistory.index + 1);
    }
  }, [navHistory.index, navHistory.entries.length, replayNavToIndex]);

  // Global keyboard shortcuts: Alt + Left Arrow (Back) & Alt + Right Arrow (Next)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && canGoBack) {
        e.preventDefault();
        handleNavBack();
      } else if (e.key === 'ArrowRight' && canGoForward) {
        e.preventDefault();
        handleNavForward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canGoBack, canGoForward, handleNavBack, handleNavForward]);

  useEffect(() => {
    const onPopState = () => {
      const segs = getBrowserRouteSegments();
      if (
        (segs[0] === 'admin' || segs[0] === 'teacher' || segs[0] === 'accountant') &&
        segs[1]
      ) {
        const mod = segs[1] as ActiveTab;
        setActiveTab(mod);
        if (segs[2]) {
          setActiveSubTabs((prev) => ({ ...prev, [mod]: segs[2] }));
          dispatchModuleSubTab(mod, segs[2]);
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setActiveTab]);

  useEffect(() => {
    const onOpenBrandSizer = (ev: Event) => {
      const detail = (ev as CustomEvent<{ section?: 'website' | 'dashboard' | 'login' | 'documents' }>)
        .detail;
      if (detail?.section) {
        setBrandSizerSection(detail.section);
      } else {
        setBrandSizerSection(
          activeTab === 'documents'
            ? 'documents'
            : activeTab === 'website'
            ? 'website'
            : 'dashboard'
        );
      }
      setBrandSizerOpen(true);
    };
    window.addEventListener('mmps_open_brand_sizer', onOpenBrandSizer);
    return () => window.removeEventListener('mmps_open_brand_sizer', onOpenBrandSizer);
  }, [activeTab]);

  const logoSrc = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );
  const roundLogoSrc =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  // Resolve logged-in User's photo & Login ID for the Top Header Bar
  const matchedTeacherForPhoto = coreDirectory.teachers.find(
    (tItem) =>
      (member?.entityId && tItem.id === member.entityId) ||
      (member?.loginId &&
        (tItem.loginUsername || '').trim().toLowerCase() === member.loginId.trim().toLowerCase())
  );

  const userPhotoSrc = resolveMediaUri(
    member?.photoUrl || matchedTeacherForPhoto?.photoUrl || user?.photoURL,
    mediaCache,
    userRole === 'SUPER_ADMIN' ? roundLogoSrc : undefined,
    matchedTeacherForPhoto?.id ||
      matchedTeacherForPhoto?.loginUsername ||
      matchedTeacherForPhoto?.employeeId ||
      matchedTeacherForPhoto?.name ||
      member?.entityId ||
      member?.loginId
  );

  const displayLoginId =
    member?.loginId ||
    matchedTeacherForPhoto?.loginUsername ||
    matchedTeacherForPhoto?.employeeId ||
    member?.authEmailKey ||
    user?.email ||
    'ID';

  const displayUserName =
    matchedTeacherForPhoto?.name ||
    member?.displayName ||
    user?.displayName ||
    user?.email ||
    'User';

  const erpMasterSettings = resolveErpMasterSettings(
    coreDirectory.customTemplateConfigs?.erpMasterSettings
  );

  const allowedTabs = getAllowedTabsForRole(userRole, accessControl.permissions);
  const canAccessLiveBusGps =
    allowedTabs.includes('operations') &&
    isSubTabAllowedForRole(userRole, accessControl.permissions, 'operations', 'transport');
  const [liveActiveBusCount, setLiveActiveBusCount] = useState<number>(0);

  useEffect(() => {
    if (!canAccessLiveBusGps) return;
    return subscribeLiveBusTracking(activeSchoolId || SCHOOL_ID, (doc) => {
      const count = Object.values(doc.buses || {}).filter((b) => isBusTelemetryLive(b)).length;
      setLiveActiveBusCount(count);
    });
  }, [activeSchoolId, canAccessLiveBusGps]);

  const navItems: Array<{ id: ActiveTab; labelKey: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
    { id: 'smart_hub', labelKey: 'navSmartHub', icon: Sparkles },
    { id: 'website', labelKey: 'navWebsite', icon: Globe },
    { id: 'promotion', labelKey: 'navPromotion', icon: Share2 },
    { id: 'students', labelKey: 'navStudents', icon: Users },
    { id: 'attendance', labelKey: 'navAttendance', icon: CalendarCheck },
    { id: 'finance', labelKey: 'navFinance', icon: IndianRupee },
    { id: 'accounts', labelKey: 'navAccounts', icon: Wallet },
    { id: 'exams', labelKey: 'navExams', icon: Award },
    { id: 'faculty', labelKey: 'navFaculty', icon: Briefcase },
    { id: 'academics', labelKey: 'navAcademics', icon: BookOpen },
    { id: 'operations', labelKey: 'navOperations', icon: Megaphone },
    { id: 'documents', labelKey: 'navDocuments', icon: Printer },
    { id: 'udise_plus', labelKey: 'navUdisePlus', icon: Sparkles },
    { id: 'mp_registers', labelKey: 'navMpRegisters', icon: Landmark },
    { id: 'reports', labelKey: 'navReports', icon: FileSpreadsheet },
    { id: 'settings', labelKey: 'navSettings', icon: Settings },
    ...(userRole === 'SUPER_ADMIN'
      ? [
          { id: 'schools' as ActiveTab, labelKey: 'navSchools', icon: Building2 },
          { id: 'admin' as ActiveTab, labelKey: 'navAdmin', icon: ShieldCheck },
        ]
      : []),
  ];

  const teacherCanTakeAttendance = (() => {
    if (userRole !== 'TEACHER') return true;
    const resolved = resolveLoggedInTeacher(coreDirectory.teachers, member);
    if (!resolved) return false;
    const access = getTeacherAttendanceAccess(
      resolved,
      coreDirectory.classes.map((c) => c.name),
      coreDirectory.sections.map((s) => s.name)
    );
    return access.hasAnyAssignment;
  })();

  const teacherCanEnterMarks = (() => {
    if (userRole !== 'TEACHER') return true;
    const resolved = resolveLoggedInTeacher(coreDirectory.teachers, member);
    if (!resolved) return false;
    const access = getTeacherExamAccess(
      resolved,
      coreDirectory.classes.map((c) => c.name),
      coreDirectory.subjects.map((s) => s.name)
    );
    return access.hasAnyAssignment;
  })();

  const hiddenSidebarSet = new Set<string>(erpMasterSettings.ui.hiddenSidebarModules || []);

  const visibleNav = navItems.filter((item) => {
    if (!allowedTabs.includes(item.id)) return false;
    // Never allow hiding core safety modules (dashboard, settings, admin)
    if (
      item.id !== 'dashboard' &&
      item.id !== 'settings' &&
      item.id !== 'admin' &&
      hiddenSidebarSet.has(item.id)
    ) {
      return false;
    }
    if (item.id === 'attendance' && userRole === 'TEACHER' && !teacherCanTakeAttendance) {
      return false;
    }
    if (item.id === 'exams' && userRole === 'TEACHER' && !teacherCanEnterMarks) {
      return false;
    }
    return true;
  });
  const sessions = coreDirectory.sessions?.length
    ? coreDirectory.sessions
    : [
        { id: 's1', name: '2025-26', isActive: false },
        { id: 's2', name: '2026-27', isActive: true },
      ];

  const currentModuleTheme = MODULE_VISUAL_THEMES[activeTab] || MODULE_VISUAL_THEMES.dashboard;
  const activeSystemTheme = ERP_SYSTEM_THEMES[erpTheme] || ERP_SYSTEM_THEMES.AUTO_MODULE;

  const resolvedCanvasBg = activeSystemTheme.canvasBg || currentModuleTheme.bgCanvas;
  const resolvedSidebarBg =
    activeSystemTheme.sidebarBg || 'bg-gradient-to-b from-[#061236] via-[#0B1D51] to-[#132C7A]';
  const resolvedTopBarGradient =
    activeSystemTheme.topBarBg || currentModuleTheme.topBannerGradient;

  // Sync custom click sound & volume preferences across the ERP shell
  useEffect(() => {
    const mergedWeb = getMergedWebsiteConfig(
      coreDirectory.websiteConfig,
      coreDirectory.settings.activeAcademicYear || activeSession
    );
    websiteSoundEngine.applyConfig(mergedWeb);
  }, [
    coreDirectory.websiteConfig,
    coreDirectory.settings.activeAcademicYear,
    activeSession,
  ]);

  return (
    <div
      className={`mmps-royal-erp-shell w-full max-w-[100vw] h-dvh overflow-hidden flex ${resolvedCanvasBg} ${activeSystemTheme.fontClass} text-slate-900 transition-colors duration-300`}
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
        className={`fixed inset-y-0 left-0 z-50 lg:static lg:z-auto w-72 h-screen shrink-0 ${resolvedSidebarBg} text-white flex flex-col border-r border-blue-950 shadow-xl transition-all duration-200 overflow-hidden no-print ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopNavOpen ? 'lg:translate-x-0 lg:w-72' : 'lg:-translate-x-full lg:w-0 lg:border-r-0'}`}
      >
        {/* Top Rainbow / Royal Accent Strip */}
        <div className="h-2 shrink-0 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />

        {/* Official Round Crest Logo + Two-Color School Name Branding Card */}
        <div className="p-3 border-b border-white/15 bg-white/5 flex items-center gap-2 shrink-0">
          <div className="flex-1 bg-white rounded-xl p-1.5 shadow-md border-2 border-amber-400/80 flex items-center gap-1.5 min-w-0">
            <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-b from-amber-300 to-amber-500 shrink-0 shadow-xs">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
                <img
                  src={roundLogoSrc}
                  alt="School Logo"
                  className="w-full h-full rounded-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <img
              src={logoSrc}
              alt="Madani Memorial Public School — Nagora, Badnawar, Dhar (MP)"
              style={{
                objectFit: brandSizing.headerBarFitMode === 'STRETCH' ? 'fill' : 'contain',
              }}
              className="flex-1 min-w-0 h-12"
              referrerPolicy="no-referrer"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setDesktopNavOpen(false);
            }}
            className="p-1.5 rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Independent Sidebar Scroll Area with Sub-Menus */}
        <nav className="flex-1 min-h-0 px-2.5 py-3 space-y-1.5 overflow-y-auto overscroll-contain">
          {/* 1-Click Live School Name Size & Stretch Button for Admin */}
          {(userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setBrandSizerSection(
                  activeTab === 'documents'
                    ? 'documents'
                    : activeTab === 'website'
                    ? 'website'
                    : 'website'
                );
                setBrandSizerOpen(true);
              }}
              className="mmps-btn-3d-sm w-full flex items-center justify-between gap-2 px-3 py-2 mb-1.5 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] text-xs font-black border border-[#fff2bf] transition-all cursor-pointer shadow-sm"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#7a1e14] shrink-0" />
                <span className="truncate">
                  {lang === 'hi' ? '↔ नाम साइज़ / स्ट्रेच' : '↔ Size & Stretch'}
                </span>
              </span>
              <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-[#7a1e14] text-amber-200 shrink-0">
                LIVE
              </span>
            </button>
          )}

          {/* 1-Click Full-Screen A–Z All Features Launchpad Button */}
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setAllFeaturesOpen(true);
            }}
            className="mmps-btn-3d-sm w-full flex items-center justify-between gap-2 px-3 py-2.5 mb-2 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-[#9b031d] text-white text-xs font-extrabold border border-amber-300/70 transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <LayoutGrid className="w-4 h-4 text-amber-200 shrink-0" />
              <span className="truncate">
                {lang === 'hi' ? 'A–Z सभी फीचर्स (फुल स्क्रीन)' : 'A–Z All Features Hub'}
              </span>
            </span>
            <span className="text-[10px] font-mono font-bold text-amber-200 shrink-0">A–Z</span>
          </button>

          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const itemTheme = MODULE_VISUAL_THEMES[item.id];
            const rawSubItems = MODULE_SUB_MENUS[item.id];
            const subItems = rawSubItems
              ? rawSubItems.filter((sub) =>
                  isSubTabAllowedForRole(userRole, accessControl.permissions, item.id, sub.id)
                )
              : undefined;
            const isExpanded = Boolean(expandedModules[item.id]);
            const currentSub = activeSubTabs[item.id];

            return (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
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
                    className={`mmps-no-3d flex-1 flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                      isActive
                        ? `mmps-btn-3d-sm ${activeSystemTheme.activeNavBg || itemTheme.activeNavGradient} text-white font-extrabold ring-1 ring-amber-300/75`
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
                      <span className="truncate">
                        {(lang === 'hi'
                          ? erpMasterSettings.ui.customModuleLabelsHi?.[item.id]
                          : erpMasterSettings.ui.customModuleLabelsEn?.[item.id]
                        )?.trim() || t(lang, item.labelKey)}
                      </span>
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

                {/* Collapsible Multi-Color Website-Style 3D Glossy Sub-Menu Pills for Each Module */}
                {subItems && subItems.length > 0 && isExpanded && (
                  <div className="ml-3 pl-2.5 border-l-2 border-amber-400/60 space-y-1.5 py-1.5">
                    {subItems.map((sub, subIdx) => {
                      const isSubActive = isActive && currentSub === sub.id;
                      const sidebarSubPalettes = [
                        'from-[#10b981] via-[#059669] to-[#065f46] text-white border-[#6ee7b7]/65',
                        'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#93c5fd]/65',
                        'from-[#f59e0b] via-[#d97706] to-[#92400e] text-white border-[#fde68a]/70',
                        'from-[#fb7185] via-[#e11d48] to-[#881337] text-white border-[#fda4af]/65',
                        'from-[#a855f7] via-[#7e22ce] to-[#581c87] text-white border-[#d8b4fe]/65',
                        'from-[#14b8a6] via-[#0f766e] to-[#134e4a] text-white border-[#5eead4]/65',
                        'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fdba74]/65',
                        'from-[#6366f1] via-[#4338ca] to-[#312e81] text-white border-[#a5b4fc]/65',
                      ];
                      const subPalette = sidebarSubPalettes[subIdx % sidebarSubPalettes.length];
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            websiteSoundEngine.playClick('primary');
                            setActiveTab(item.id);
                            setActiveSubTabs((prev) => ({ ...prev, [item.id]: sub.id }));
                            // Dispatch right away and also on next tick in case module is mounting for the first time
                            dispatchModuleSubTab(item.id, sub.id);
                            setTimeout(() => dispatchModuleSubTab(item.id, sub.id), 35);
                            setMobileNavOpen(false);
                          }}
                          className={`mmps-btn-3d-sm mmps-no-3d w-full text-left px-3 py-1.5 rounded-full text-[11px] transition-all cursor-pointer flex items-center justify-between gap-1.5 bg-gradient-to-b border ${
                            isSubActive
                              ? 'from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] font-black ring-2 ring-amber-300 shadow-md scale-[1.02]'
                              : `${subPalette} font-bold opacity-88 hover:opacity-100`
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

                {/* Dedicated 1-Click Homework (PDF / Word / JPG) Direct Menu Item right below Classes & Timetable */}
                {item.id === 'academics' &&
                  isSubTabAllowedForRole(userRole, accessControl.permissions, 'academics', 'homework') && (
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('primary');
                      setActiveTab('academics');
                      setActiveSubTabs((prev) => ({ ...prev, academics: 'homework' }));
                      dispatchModuleSubTab('academics', 'homework');
                      setTimeout(() => dispatchModuleSubTab('academics', 'homework'), 40);
                      setMobileNavOpen(false);
                    }}
                    className={`mmps-btn-3d-sm mmps-no-3d w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-full text-xs transition-all text-left cursor-pointer border ${
                      activeTab === 'academics' && activeSubTabs.academics === 'homework'
                        ? 'bg-gradient-to-b from-[#ffe28a] via-[#f59e0b] to-[#c2410c] text-[#3b1506] border-[#fef08a] font-black ring-2 ring-amber-300'
                        : 'bg-gradient-to-b from-[#f59e0b] via-[#d97706] to-[#9a3412] text-white border-[#fde68a]/70 font-extrabold opacity-92 hover:opacity-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      </span>
                      <span className="truncate">
                        {lang === 'hi'
                          ? 'गृहकार्य (PDF / Word / JPG)'
                          : 'Homework (PDF / Word / JPG)'}
                      </span>
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 text-xs text-blue-200 space-y-2 bg-black/25 shrink-0">
          <button
            type="button"
            onClick={() => setManualModalOpen(true)}
            className="mmps-btn-3d-sm w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-xs font-black transition-all cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'hi' ? 'यूज़र मैनुअल (PDF गाइड)' : 'User Manuals (PDF)'}</span>
          </button>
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
            className="mmps-btn-3d-sm w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-red-800 text-white border border-rose-200/70 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(lang, 'signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell Locked to Screen Width so Header Never Overflows Off-Screen */}
      <div className="flex-1 min-w-0 max-w-full h-screen flex flex-col overflow-hidden">
        {/* Top Colorful Accent Ribbon */}
        <div
          className={`h-1.5 shrink-0 bg-gradient-to-r ${resolvedTopBarGradient} no-print`}
        />

        {/* Top Header Bar — Strictly Fitted Inside Visible Screen (No Horizontal Scroll Required) */}
        <header className="w-full max-w-full bg-[#fffdf8]/95 backdrop-blur-md border-b-2 border-[#e3c380] px-2.5 sm:px-4 py-1.5 flex flex-col gap-1.5 shrink-0 shadow-xs no-print overflow-x-hidden">
          {/* ROW 1 (Primary Always-Visible Bar): Menu/School Title + Session + Language + User Photo/Role/ID/Logout */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            {/* Left: 3-Line Hamburger Menu Button (All Screens) + School Name + Current Module Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                    setDesktopNavOpen((prev) => !prev);
                  } else {
                    setMobileNavOpen((prev) => !prev);
                  }
                }}
                title={lang === 'hi' ? 'मेनू और सब-मेनू खोलें / बंद करें' : 'Toggle Menu & Sub-Menus'}
                className="mmps-btn-3d-sm inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#0B1D51] via-[#132C7A] to-slate-950 text-amber-200 border border-amber-300/80 cursor-pointer shrink-0"
                aria-label="Toggle navigation menu"
              >
                <Menu className="w-4 h-4 text-amber-300" />
                <span className="text-[11px] font-black">{lang === 'hi' ? 'मेनू' : 'Menu'}</span>
              </button>

              {/* Always-Visible ERP Back / Next Screen Navigation Buttons */}
              <div
                className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50/80 p-0.5 shrink-0 shadow-2xs"
                role="group"
                aria-label={lang === 'hi' ? 'पिछली व अगली स्क्रीन' : 'Back and Next Screen'}
              >
                <button
                  type="button"
                  disabled={!canGoBack}
                  onClick={handleNavBack}
                  title={
                    prevStepLabel
                      ? `${lang === 'hi' ? 'पिछली स्क्रीन' : 'Back'}: ${prevStepLabel} (Alt + ←)`
                      : lang === 'hi'
                      ? 'पिछली स्क्रीन (Alt + ←)'
                      : 'Previous Screen (Alt + ←)'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    canGoBack
                      ? 'text-[#0B1D51] hover:bg-[#0B1D51] hover:text-white cursor-pointer'
                      : 'text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{lang === 'hi' ? 'पीछे' : 'Back'}</span>
                </button>
                <span className="w-px h-4 bg-blue-200/80" />
                <button
                  type="button"
                  disabled={!canGoForward}
                  onClick={handleNavForward}
                  title={
                    nextStepLabel
                      ? `${lang === 'hi' ? 'अगली स्क्रीन' : 'Next'}: ${nextStepLabel} (Alt + →)`
                      : lang === 'hi'
                      ? 'अगली स्क्रीन (Alt + →)'
                      : 'Next Screen (Alt + →)'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    canGoForward
                      ? 'text-[#0B1D51] hover:bg-[#0B1D51] hover:text-white cursor-pointer'
                      : 'text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span className="hidden sm:inline">{lang === 'hi' ? 'आगे' : 'Next'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAllFeaturesOpen(true)}
                title={
                  lang === 'hi'
                    ? 'A से Z सभी फीचर्स की फुल-स्क्रीन डायरेक्टरी खोलें'
                    : 'Open Full-Screen A–Z All Features Directory'
                }
                className="mmps-btn-3d-sm inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-red-800 text-white border border-rose-200/80 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span className="text-[11px] font-black">
                  {lang === 'hi' ? 'A–Z फीचर्स' : 'A–Z Features'}
                </span>
              </button>

              <div className="flex items-center gap-1.5 min-w-0 shrink">
                <div className="w-9 h-9 rounded-full bg-white border-2 border-amber-400 p-0.5 shadow-xs shrink-0 overflow-hidden">
                  <img
                    src={roundLogoSrc}
                    alt="School Logo"
                    className="w-full h-full rounded-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="bg-white rounded-lg px-2 py-0.5 border border-amber-300/90 shadow-2xs shrink-0">
                  <img
                    src={logoSrc}
                    alt={
                      currentSchoolTenant?.schoolName ||
                      coreDirectory.settings.schoolName ||
                      'MADANI MEMORIAL PUBLIC SCHOOL'
                    }
                    style={{
                      width: `${brandSizing.headerBarWidthPx}px`,
                      height: `${brandSizing.headerBarHeightPx}px`,
                      objectFit: brandSizing.headerBarFitMode === 'STRETCH' ? 'fill' : 'contain',
                    }}
                    className="block max-w-[165px] sm:max-w-[340px]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                {(userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
                  <button
                    type="button"
                    onClick={() => {
                      setBrandSizerSection(
                        activeTab === 'documents'
                          ? 'documents'
                          : activeTab === 'website'
                          ? 'website'
                          : 'dashboard'
                      );
                      setBrandSizerOpen(true);
                    }}
                    title={
                      lang === 'hi'
                        ? 'स्कूल नाम और लोगो की साइज़ / स्ट्रेच बदलें (वेबसाइट, डैशबोर्ड व डॉक्यूमेंट्स)'
                        : 'Resize & Stretch School Name Branding (Website, Dashboard & Documents)'
                    }
                    className="mmps-btn-3d-sm inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-[10.5px] font-black shadow-xs hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3 h-3 text-[#7a1e14] shrink-0" />
                    <span>{lang === 'hi' ? 'साइज़ / स्ट्रेच' : 'Size / Stretch'}</span>
                  </button>
                )}
              </div>

              {isMasterOwner && (
                <div className="hidden sm:inline-flex items-center gap-1 bg-amber-50 border border-amber-300 rounded-lg px-2 py-0.5 shrink-0">
                  <Building2 className="w-3.5 h-3.5 text-[#D90429]" />
                  <select
                    value={activeSchoolId}
                    onChange={(e) => switchActiveSchool(e.target.value)}
                    title={lang === 'hi' ? 'सक्रिय विद्यालय बदलें' : 'Switch Active School'}
                    className="text-[11px] font-extrabold text-[#0B1D51] bg-transparent focus:outline-none cursor-pointer max-w-[160px] truncate"
                  >
                    {schoolsRegistry.map((sch, idx) => (
                      <option key={sch.id} value={sch.id}>
                        #{idx + 1} {sch.schoolName} ({sch.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <span
                className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white bg-gradient-to-r ${resolvedTopBarGradient} whitespace-nowrap shrink-0`}
              >
                {lang === 'hi' ? currentModuleTheme.badgeLabelHi : currentModuleTheme.badgeLabelEn}
              </span>
            </div>

            {/* Right (Always Visible on Main Screen): Academic Session + Language + User Profile & Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end ml-auto">
              {/* Academic Session Switcher + Quick Add Session Button */}
              <div className="flex items-center gap-1 bg-blue-50/90 border border-blue-200 rounded-lg px-2 py-1 shrink-0">
                <label
                  htmlFor="session-select"
                  className="text-[11px] font-extrabold text-slate-700 whitespace-nowrap"
                >
                  {lang === 'hi' ? 'सत्र:' : 'Session:'}
                </label>
                <select
                  id="session-select"
                  value={activeSession}
                  onChange={(e) => setActiveSession(e.target.value)}
                  className="text-xs font-mono font-extrabold bg-transparent text-[#0018A8] focus:outline-none cursor-pointer"
                >
                  {sessions.map((s, idx) => (
                    <option key={s.id || `sess_${idx}`} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {(userRole === 'SUPER_ADMIN' ||
                  (allowedTabs.includes('academics') &&
                    isSubTabAllowedForRole(
                      userRole,
                      accessControl.permissions,
                      'academics',
                      'sessions'
                    ))) && (
                  <button
                    type="button"
                    onClick={() => setSessionModalOpen(true)}
                    title={lang === 'hi' ? 'नया शैक्षणिक सत्र जोड़ें या प्रबंधित करें' : 'Add or Manage Academic Sessions'}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0018A8] hover:bg-[#D90429] text-white text-[10px] font-extrabold cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{lang === 'hi' ? 'नया सत्र' : 'Add'}</span>
                  </button>
                )}
              </div>

              {/* Bilingual Language Toggle */}
              {erpMasterSettings.ui.showHeaderLanguageToggle && (
                <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2 py-1 text-[11px] sm:text-xs font-extrabold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
                    className={`px-2 py-1 text-[11px] sm:text-xs font-extrabold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      lang === 'hi'
                        ? 'bg-[#D90429] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    हिन्दी
                  </button>
                </div>
              )}

              {/* Top Main Screen User Profile Badge: Photo + Name + Role + Login ID + Logout Button */}
              <div className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-blue-50 via-white to-rose-50 border-2 border-blue-200 rounded-xl px-2 py-1 shadow-2xs shrink-0 max-w-full">
                {userPhotoSrc ? (
                  <img
                    src={userPhotoSrc}
                    alt={displayUserName}
                    className="w-8 h-8 rounded-full object-cover border-2 border-[#0018A8] bg-white shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#D90429] to-[#0018A8] text-white text-xs font-black flex items-center justify-center shadow-2xs shrink-0">
                    {(displayUserName || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="text-left leading-tight min-w-0">
                  <p className="text-[11px] sm:text-xs font-extrabold text-slate-900 max-w-[110px] sm:max-w-[140px] truncate">
                    {displayUserName}
                  </p>
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="px-1.5 py-0.2 rounded bg-[#0B1D51] text-amber-300 text-[9px] sm:text-[10px] font-extrabold uppercase">
                      {userRole.replace('_', ' ')}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-[#D90429] font-mono font-bold truncate max-w-[100px] sm:max-w-[130px]">
                      ID: {displayLoginId}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  title={lang === 'hi' ? 'सॉफ्टवेयर से लॉगआउट करें' : 'Sign Out / Logout'}
                  className="mmps-btn-3d-sm inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-b from-rose-500 via-[#D90429] to-red-800 text-white border border-rose-200/80 text-[11px] sm:text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'hi' ? 'लॉगआउट' : 'Logout'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* ROW 2 (Compact Utility Toolbar): Mobile/Desktop View Switch, Sync Status & Collapsible Tools on Mobile */}
          <div className="w-full flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-100 text-[11px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Persistent 1-Tap Mobile View / Desktop View Switcher */}
              {erpMasterSettings.ui.showHeaderViewModeToggle && (
                <div
                  className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50/90 p-0.5 shrink-0"
                  role="group"
                  aria-label={lang === 'hi' ? 'मोबाइल या डेस्कटॉप व्यू' : 'Mobile or Desktop View'}
                >
                  <button
                    type="button"
                    onClick={() => handleChangeDisplayViewMode('mobile')}
                    title={
                      lang === 'hi'
                        ? 'मोबाइल व्यू: बिना ज़ूम और बिना साइड स्क्रॉल के साफ मोबाइल स्क्रीन'
                        : 'Mobile View: Clean touch layout with no pinch-zoom needed'
                    }
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      displayViewMode === 'mobile'
                        ? 'bg-[#0B1D51] text-amber-300 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Smartphone className="w-3 h-3 shrink-0" />
                    <span>{lang === 'hi' ? 'मोबाइल व्यू' : 'Mobile'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeDisplayViewMode('desktop')}
                    title={
                      lang === 'hi'
                        ? 'डेस्कटॉप व्यू: बड़ी टेबल व रजिस्टर के लिए पूरा डेस्कटॉप लेआउट'
                        : 'Desktop View: Full wide desktop layout for registers & tables'
                    }
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      displayViewMode === 'desktop'
                        ? 'bg-[#0018A8] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Monitor className="w-3 h-3 shrink-0" />
                    <span>{lang === 'hi' ? 'डेस्कटॉप व्यू' : 'Desktop'}</span>
                  </button>
                </div>
              )}

              {/* Honest Live Cloud Sync Status & Sync Now Button */}
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                {storageMode === 'LOCAL_UNLIMITED' ? (
                  <span className="text-amber-700 font-bold">
                    💻 {lang === 'hi' ? 'केवल लोकल DB (Cloud बंद)' : 'Local DB Only (Cloud Off)'}
                  </span>
                ) : syncStatus === 'error' || (pendingSyncCount > 0 && syncStatus !== 'syncing') ? (
                  <span className="text-red-600 font-extrabold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {pendingSyncCount > 0
                      ? lang === 'hi'
                        ? `⚠️ Cloud सेव बाकी (${pendingSyncCount})`
                        : `⚠️ Cloud Save Pending (${pendingSyncCount})`
                      : t(lang, 'offlineLabel')}
                  </span>
                ) : syncStatus === 'syncing' ? (
                  <span className="text-amber-700 font-bold">
                    🟡 {lang === 'hi' ? 'Cloud पर सेव हो रहा है...' : 'Saving to Cloud...'}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-bold" title={lastSyncedAt || ''}>
                    🟢 {lastSyncedAt || (lang === 'hi' ? 'Cloud पर सेव ✓' : 'Cloud Saved ✓')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void reconnectAndPullSync()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#0018A8] text-[10px] font-bold cursor-pointer"
                >
                  <RefreshCw
                    className={`w-2.5 h-2.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {pendingSyncCount > 0
                      ? lang === 'hi'
                        ? 'Cloud सेव करें'
                        : 'Save Pending'
                      : lang === 'hi'
                      ? 'सिंक करें'
                      : 'Sync'}
                  </span>
                </button>
              </div>

              {/* Live Continuous Calendar & Watch inside ERP Header (Switchable Multi-Style) */}
              {(() => {
                const clockCfg = getMergedWebsiteConfig(
                  coreDirectory.websiteConfig,
                  coreDirectory.settings.activeAcademicYear || activeSession
                );
                if (clockCfg.showErpClock === false) return null;
                return (
                  <div className="shrink-0">
                    <LiveCalendarWatch
                      styleId={clockCfg.erpClockStyle || 'LED_DIGITAL'}
                      lang={lang}
                      use24Hour={Boolean(clockCfg.clockUse24Hour)}
                      showSeconds={clockCfg.clockShowSeconds !== false}
                      compact
                      allowQuickCycle
                      onCycleStyle={(nextStyle: LiveWatchStyleId) => {
                        if (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') {
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            websiteConfig: {
                              ...getMergedWebsiteConfig(
                                prev.websiteConfig,
                                prev.settings.activeAcademicYear || activeSession
                              ),
                              erpClockStyle: nextStyle,
                              updatedAt: new Date().toISOString(),
                            },
                          }));
                        }
                      }}
                    />
                  </div>
                );
              })()}

              {/* Compact 1-Tap Tools Expand Button in Mobile View so Header Never Eats Screen Space */}
              {displayViewMode === 'mobile' && (
                <button
                  type="button"
                  onClick={() => setMobileToolsOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold cursor-pointer whitespace-nowrap ml-auto ${
                    mobileToolsOpen
                      ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                      : 'bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3 shrink-0" />
                  <span>{mobileToolsOpen ? (lang === 'hi' ? 'बंद करें' : 'Hide') : (lang === 'hi' ? 'टूल्स' : 'Tools')}</span>
                </button>
              )}
            </div>

            <div
              className={`${
                displayViewMode === 'mobile' && !mobileToolsOpen ? 'hidden' : 'flex'
              } items-center gap-1.5 flex-wrap`}
            >
              {/* Storage Mode + 1-Click PC Backup / Restore (Super Admin & Admin) */}
              {erpMasterSettings.ui.showHeaderBackupButton &&
                (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
                <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded-md">
                  <HardDrive className="w-3 h-3 text-emerald-700 shrink-0" />
                  <select
                    value={storageMode}
                    onChange={(e) => setStorageMode(e.target.value as StorageQuotaMode)}
                    aria-label="Storage Quota Mode"
                    className="text-[10px] font-extrabold text-emerald-950 bg-transparent focus:outline-none cursor-pointer max-w-[130px] sm:max-w-[185px]"
                  >
                    <option value="HYBRID_SAVER">⚡ Smart Quota-Saver (क्लाउड + लोकल)</option>
                    <option value="LOCAL_UNLIMITED">💻 100% Local Unlimited DB</option>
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
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                  >
                    <Download className="w-2.5 h-2.5" />
                    <span>{lang === 'hi' ? 'PC बैकअप' : 'Backup'}</span>
                  </button>
                  <label className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[10px] font-bold cursor-pointer">
                    <Upload className="w-2.5 h-2.5" />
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
              )}

              <PWAInstallButton lang={lang} compact />

              <button
                type="button"
                onClick={() => setManualModalOpen(true)}
                className="mmps-btn-3d-sm inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-[10px] font-black cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3 h-3 shrink-0" />
                <span>
                  {lang === 'hi' ? 'यूज़र मैनुअल (PDF)' : 'User Manuals (PDF)'}
                </span>
              </button>

              {canAccessLiveBusGps && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('operations');
                    dispatchModuleSubTab('operations', 'transport');
                    setTimeout(() => dispatchModuleSubTab('operations', 'transport'), 50);
                  }}
                  title={
                    lang === 'hi'
                      ? 'सभी स्कूल बसों की लाइव Google Maps GPS लोकेशन और ड्राइवर लिंक खोलें'
                      : 'Open Live School Bus GPS Map & Driver Tracking Center'
                  }
                  className="mmps-btn-3d-sm inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-600 to-teal-800 text-white border border-emerald-200/80 text-[10px] font-black cursor-pointer whitespace-nowrap"
                >
                  <Bus className="w-3 h-3 text-amber-200 shrink-0" />
                  <span>{lang === 'hi' ? '🚌 लाइव बस GPS' : '🚌 Live Bus GPS'}</span>
                  {liveActiveBusCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-300 text-slate-950 text-[9px] font-black">
                      LIVE {liveActiveBusCount}
                    </span>
                  )}
                </button>
              )}

              {allowedTabs.includes('academics') &&
                isSubTabAllowedForRole(userRole, accessControl.permissions, 'academics', 'bell') && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('academics');
                      dispatchModuleSubTab('academics', 'bell');
                      setTimeout(() => dispatchModuleSubTab('academics', 'bell'), 50);
                    }}
                    title="स्वचालित स्कूल घंटी सिस्टम खोलें (Period & Chutti Bell)"
                    className="mmps-btn-3d-sm inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-violet-500 via-purple-600 to-indigo-900 text-white border border-violet-200/80 text-[10px] font-black cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="w-3 h-3 text-amber-200 shrink-0" />
                    <span>{lang === 'hi' ? '🔔 स्कूल घंटी' : '🔔 School Bell'}</span>
                  </button>
                )}

              {/* Quick 1-Click Open Website Settings & Theme Studio Button (Only if permitted) */}
              {allowedTabs.includes('website') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('website')}
                  className="mmps-btn-3d-sm inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-fuchsia-500 via-pink-600 to-purple-900 text-white border border-fuchsia-200/80 text-[10px] font-black cursor-pointer whitespace-nowrap"
                >
                  <Globe className="w-3 h-3 text-amber-200 shrink-0" />
                  <span>
                    {lang === 'hi' ? '🌐 वेबसाइट सेटिंग व थीम्स' : '🌐 Website Settings & Themes'}
                  </span>
                </button>
              )}

              {/* Quick 1-Click Unified Master Settings Shortcut */}
              {allowedTabs.includes('settings') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  title={lang === 'hi' ? 'संपूर्ण ERP मास्टर सेटिंग्स खोलें' : 'Open Unified Master Settings'}
                  className="mmps-btn-3d-sm inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-800 text-white border border-sky-200/80 text-[10px] font-black cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3 h-3 text-amber-200 shrink-0" />
                  <span>{lang === 'hi' ? '⚙️ सेटिंग्स' : '⚙️ Settings'}</span>
                </button>
              )}

              {/* ERP System Theme Switcher */}
              {erpMasterSettings.ui.showHeaderThemePicker && (
                <div className="flex items-center gap-1 bg-gradient-to-r from-blue-50 via-rose-50 to-amber-50 border border-blue-200 px-2 py-0.5 rounded-md">
                  <Palette className="w-3 h-3 text-[#D90429] shrink-0" />
                  <select
                    value={erpTheme}
                    onChange={(e) => {
                      const nextTheme = e.target.value as ErpSystemThemeId;
                      setErpTheme(nextTheme);
                      localStorage.setItem('mmps_erp_system_theme', nextTheme);
                      if (userRole === 'SUPER_ADMIN' || allowedTabs.includes('website')) {
                        updateCoreDirectory((prev) => ({
                          ...prev,
                          websiteConfig: {
                            ...getMergedWebsiteConfig(
                              prev.websiteConfig,
                              prev.settings.activeAcademicYear || activeSession
                            ),
                            erpSystemTheme: nextTheme,
                          },
                        }));
                      }
                    }}
                    aria-label="ERP System Appearance Theme"
                    className="text-[10px] font-bold text-[#0B1D51] bg-transparent focus:outline-none cursor-pointer max-w-[155px]"
                  >
                    <option value="AUTO_MODULE">🎨 Auto Smart Theme</option>
                    <option value="CLASSIC_OLD_LEDGER">📜 Classic Old Heritage</option>
                    <option value="MODERN_ROYAL_BLUE">💎 Modern Royal Blue</option>
                    <option value="EMERALD_FRESH">🌿 Emerald Green Academy</option>
                    <option value="TRENDING_VIOLET_ROSE">✨ Trending Indigo Rose</option>
                    <option value="EXECUTIVE_SLATE">🏛️ Executive Dark Gold</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* SUPER ADMIN & ADMIN REAL-TIME STAFF LEAVE REQUEST ALERT NOTIFICATION BANNER */}
        {isAdminOrSuperAdmin && pendingAllLeaves.length > 0 && (
          <div className="mx-3 sm:mx-4 mt-2 rounded-xl border-2 border-[#D90429] bg-gradient-to-r from-rose-50 via-amber-50 to-white p-3 shadow-md shrink-0 no-print space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#D90429] text-white flex items-center justify-center animate-pulse shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs sm:text-sm font-black text-[#0B1D51] flex items-center gap-1.5 flex-wrap">
                    <span>
                      {lang === 'hi'
                        ? `🚨 नया अवकाश आवेदन अलर्ट (${pendingStaffLeaves.length} स्टाफ / शिक्षक${
                            pendingAllLeaves.length > pendingStaffLeaves.length
                              ? `, ${pendingAllLeaves.length - pendingStaffLeaves.length} छात्र`
                              : ''
                          })`
                        : `🚨 Pending Leave Request Alert (${pendingStaffLeaves.length} Staff / Teacher)`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#D90429] text-white text-[10px] font-extrabold">
                      ACTION REQUIRED
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-600 font-semibold">
                    {lang === 'hi'
                      ? 'यहीं से 1-क्लिक में अवकाश स्वीकृत/अस्वीकृत करें या मैनेजमेंट/स्टाफ के WhatsApp पर संदेश भेजें:'
                      : 'Approve or Reject leave requests in 1 click or send WhatsApp alert to Management / Staff:'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-white border border-amber-300 rounded-lg px-2 py-1 text-[11px]">
                  <span className="font-bold text-slate-700 whitespace-nowrap">
                    {lang === 'hi' ? '📞 मैनेजमेंट WhatsApp:' : '📞 Mgmt WhatsApp:'}
                  </span>
                  <input
                    type="text"
                    maxLength={10}
                    value={coreDirectory.settings.phone || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                      updateCoreDirectory((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, phone: clean },
                      }));
                    }}
                    placeholder="10-Digit Official No."
                    className="w-28 font-mono font-extrabold text-[#0018A8] bg-transparent focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('operations');
                    setActiveSubTabs((prev) => ({ ...prev, operations: 'leaves' }));
                    dispatchModuleSubTab('operations', 'leaves');
                    setTimeout(() => dispatchModuleSubTab('operations', 'leaves'), 35);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[11px] font-extrabold cursor-pointer"
                >
                  {lang === 'hi' ? 'अवकाश रजिस्टर खोलें' : 'Open Leave Desk'}
                </button>

                <button
                  type="button"
                  onClick={() => setLeaveAlertMinimized((prev) => !prev)}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  {leaveAlertMinimized
                    ? lang === 'hi'
                      ? 'विवरण दिखाएँ ▼'
                      : 'Expand ▼'
                    : lang === 'hi'
                    ? 'छोटा करें ▲'
                    : 'Minimize ▲'}
                </button>
              </div>
            </div>

            {!leaveAlertMinimized && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-44 overflow-y-auto pt-1">
                {pendingAllLeaves.map((lv) => {
                  const matchedTch = coreDirectory.teachers.find(
                    (tItem) =>
                      tItem.id === lv.applicantId ||
                      tItem.name.trim().toLowerCase() === lv.applicantName.trim().toLowerCase()
                  );
                  const staffPhone = lv.applicantPhone || matchedTch?.phone || '';
                  const schoolTitle =
                    coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';
                  const mgmtWaMsg =
                    `🚨 *स्टाफ अवकाश आवेदन अलर्ट — ${schoolTitle}*\n\n` +
                    `👤 *आवेदक:* ${lv.applicantName} (${lv.classOrRole || lv.applicantType})\n` +
                    (staffPhone ? `📞 *संपर्क नं.:* ${staffPhone}\n` : '') +
                    `📅 *अवकाश दिनांक:* ${lv.fromDate} से ${lv.toDate}\n` +
                    `📝 *कारण:* ${lv.reason}\n` +
                    `⏳ *स्थिति:* स्वीकृति हेतु लंबित (Pending Approval)`;
                  const approveStaffWaMsg =
                    `✅ *अवकाश स्वीकृत सूचना — ${schoolTitle}*\n\n` +
                    `नमस्ते *${lv.applicantName}* जी,\n` +
                    `आपका दिनांक *${lv.fromDate} से ${lv.toDate}* तक का अवकाश आवेदन (${lv.reason}) प्रबंधन द्वारा *स्वीकृत (APPROVED)* कर दिया गया है।`;

                  return (
                    <div
                      key={lv.id}
                      className="bg-white border border-rose-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-[#D90429] text-[10px] font-black">
                            {lv.applicantType === 'TEACHER' ? 'STAFF / TEACHER' : 'STUDENT'}
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {lv.applicantName}
                          </span>
                          {lv.classOrRole && (
                            <span className="text-[11px] text-slate-500 font-semibold">
                              ({lv.classOrRole})
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-700 font-medium">
                          📅 <strong className="font-mono">{lv.fromDate}</strong> से{' '}
                          <strong className="font-mono">{lv.toDate}</strong> · 📝 {lv.reason}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickLeaveDecision(lv.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'स्वीकृत (Approve)' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickLeaveDecision(lv.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'अस्वीकृत (Reject)' : 'Reject'}</span>
                        </button>
                        <a
                          href={buildWhatsAppUrl(managementOfficialPhone, mgmtWaMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-emerald-800 text-white text-[11px] font-extrabold"
                          title="Send on Management Official WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'मैनेजमेंट WhatsApp' : 'Mgmt WA'}</span>
                        </a>
                        {staffPhone && (
                          <a
                            href={buildWhatsAppUrl(staffPhone, approveStaffWaMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold"
                            title="Send Approval on Staff WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'स्टाफ WhatsApp' : 'Staff WA'}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {backupNotice && (
          <div className="mx-4 mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 flex items-center justify-between gap-3 shrink-0 no-print">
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

        {storageMode === 'LOCAL_UNLIMITED' && (
          <div className="mx-4 mt-2 p-2.5 rounded-lg bg-amber-50 border-2 border-amber-400 text-xs text-amber-950 font-semibold flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {lang === 'hi'
                  ? '⚠️ यह डिवाइस अभी "Local DB Only (Cloud Off)" मोड में है — इसलिए दूसरे मोबाइल/लैपटॉप का ताज़ा डेटा यहाँ नहीं दिख रहा है।'
                  : '⚠️ This device is currently in "Local DB Only (Cloud Off)" mode — live data from other devices is paused.'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void reconnectAndPullSync()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0018A8] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {lang === 'hi'
                  ? '☁️ Cloud Live Sync चालू करें'
                  : '☁️ Turn On Cloud Live Sync'}
              </span>
            </button>
          </div>
        )}

        {(syncError || (pendingSyncCount > 0 && syncStatus !== 'syncing')) && (
          <div className="mx-4 mt-2 p-2.5 rounded-lg bg-red-50 border-2 border-red-300 text-xs text-red-800 font-semibold flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                {syncError ||
                  (lang === 'hi'
                    ? `⚠️ ${pendingSyncCount} मॉड्यूल के बदलाव अभी केवल इस डिवाइस में सेव हैं — Cloud पर सेव होना बाकी है। कृपया ब्राउज़र बंद करने से पहले नीचे वाला बटन दबाएँ।`
                    : `⚠️ ${pendingSyncCount} module change(s) are saved locally and waiting to upload to Cloud.`)}
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void reconnectAndPullSync()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {pendingSyncCount > 0
                    ? lang === 'hi'
                      ? 'अभी Cloud पर सेव व सिंक करें'
                      : 'Sync & Merge with Cloud Now'
                    : lang === 'hi'
                    ? 'अभी दोबारा सिंक करें (Reconnect Sync)'
                    : 'Reconnect & Pull Data'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => downloadFullPcBackup()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'PC बैकअप' : 'PC Backup'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content Scroll Container (Clean 100% width in Mobile View, full wide layout in Desktop View) */}
        <main
          className={`mmps-scroll-2d flex-1 min-h-0 w-full ${
            displayViewMode === 'mobile'
              ? 'p-2 sm:p-4 overflow-x-hidden overflow-y-auto'
              : 'p-2.5 sm:p-5 overflow-x-auto overflow-y-auto'
          }`}
        >
          <div className="min-w-0 w-full">{children}</div>
        </main>
      </div>

      {/* Quick Academic Session Manager Modal (Accessible from Top Bar on Any Screen) */}
      {sessionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white border-2 border-blue-300 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="text-sm font-black">
                    {lang === 'hi'
                      ? 'शैक्षणिक सत्र प्रबंधन (Academic Session Manager)'
                      : 'Academic Session Manager'}
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    {lang === 'hi'
                      ? 'नया सत्र जोड़ें, सक्रिय सत्र बदलें या सत्र सूची अपडेट करें'
                      : 'Add new academic sessions, switch active session or manage years'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSessionModalOpen(false)}
                className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* 1-Click Preset Academic Years */}
              <div>
                <p className="text-[11px] font-extrabold text-slate-600 mb-1.5">
                  {lang === 'hi'
                    ? '⚡ 1-क्लिक में सत्र चुनें या जोड़ें (Quick Session Presets):'
                    : '⚡ 1-Click Quick Session Presets:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['2023-24', '2024-25', '2025-26', '2026-27', '2027-28', '2028-29', '2029-30'].map(
                    (preset) => {
                      const isCurrent = activeSession === preset;
                      const exists = sessions.some((s) => s.name === preset);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            const startYear = Number(preset.split('-')[0]) || 2026;
                            if (!exists) {
                              updateCoreDirectory((prev) => ({
                                ...prev,
                                settings: { ...prev.settings, activeAcademicYear: preset },
                                sessions: [
                                  ...(prev.sessions || []).map((s) => ({ ...s, isActive: false })),
                                  {
                                    id: `sess_${preset.replace('-', '_')}`,
                                    name: preset,
                                    startDate: `${startYear}-04-01`,
                                    endDate: `${startYear + 1}-03-31`,
                                    isActive: true,
                                  },
                                ],
                              }));
                            }
                            setActiveSession(preset);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-extrabold border cursor-pointer transition-all ${
                            isCurrent
                              ? 'bg-[#D90429] text-white border-[#D90429] shadow-xs'
                              : exists
                              ? 'bg-blue-50 text-[#0018A8] border-blue-200 hover:bg-blue-100'
                              : 'bg-slate-50 text-slate-700 border-dashed border-slate-300 hover:border-blue-400 hover:text-[#0018A8]'
                          }`}
                        >
                          {preset} {isCurrent ? '✓' : exists ? '' : '+'}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Custom Session Add Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newSessionName.trim();
                  if (!clean) return;
                  updateCoreDirectory((prev) => {
                    const exists = (prev.sessions || []).some(
                      (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
                    );
                    const updatedList = exists
                      ? (prev.sessions || []).map((s) =>
                          s.name.trim().toLowerCase() === clean.toLowerCase()
                            ? {
                                ...s,
                                name: clean,
                                startDate: newSessionStart,
                                endDate: newSessionEnd,
                                isActive: true,
                              }
                            : { ...s, isActive: false }
                        )
                      : [
                          ...(prev.sessions || []).map((s) => ({ ...s, isActive: false })),
                          {
                            id: `sess_${clean.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now().toString().slice(-3)}`,
                            name: clean,
                            startDate: newSessionStart,
                            endDate: newSessionEnd,
                            isActive: true,
                          },
                        ];
                    return {
                      ...prev,
                      settings: { ...prev.settings, activeAcademicYear: clean },
                      sessions: updatedList,
                    };
                  });
                  setActiveSession(clean);
                  setNewSessionName('');
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5"
              >
                <p className="text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? '➕ नया कस्टम सत्र जोड़ें (Add New Academic Session)'
                    : '➕ Add Custom Academic Session'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {lang === 'hi' ? 'सत्र का नाम (e.g. 2027-28)' : 'Session Name'}
                    </label>
                    <input
                      required
                      value={newSessionName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSessionName(val);
                        const match = val.match(/^(\d{4})/);
                        if (match) {
                          const y = Number(match[1]);
                          setNewSessionStart(`${y}-04-01`);
                          setNewSessionEnd(`${y + 1}-03-31`);
                        }
                      }}
                      placeholder="e.g. 2027-28"
                      className="w-full h-9 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {lang === 'hi' ? 'प्रारंभ तिथि (Start)' : 'Start Date'}
                    </label>
                    <input
                      type="date"
                      value={newSessionStart}
                      onChange={(e) => setNewSessionStart(e.target.value)}
                      className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {lang === 'hi' ? 'समाप्ति तिथि (End)' : 'End Date'}
                    </label>
                    <input
                      type="date"
                      value={newSessionEnd}
                      onChange={(e) => setNewSessionEnd(e.target.value)}
                      className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? 'सत्र जोड़ें और सक्रिय (Active) करें'
                      : 'Add & Set as Active Session'}
                  </span>
                </button>
              </form>

              {/* Existing Sessions List */}
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                <p className="text-[11px] font-extrabold text-slate-600">
                  {lang === 'hi' ? 'पंजीकृत शैक्षणिक सत्र:' : 'Configured Academic Sessions:'}
                </p>
                {sessions.map((s) => {
                  const isCurrent = s.name === activeSession;
                  return (
                    <div
                      key={s.id || s.name}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                        isCurrent
                          ? 'bg-blue-50/90 border-blue-400 font-extrabold text-[#0B1D51]'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <div>
                        <span className="font-mono font-black text-sm text-[#0018A8]">{s.name}</span>
                        {s.startDate && s.endDate && (
                          <span className="ml-2 text-[11px] font-mono text-slate-500">
                            ({s.startDate} → {s.endDate})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isCurrent ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold">
                            {lang === 'hi' ? 'सक्रिय सत्र ✓' : 'Active ✓'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveSession(s.name)}
                            className="px-2.5 py-1 rounded-lg bg-[#0018A8] hover:bg-blue-900 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {lang === 'hi' ? 'सक्रिय करें' : 'Set Active'}
                          </button>
                        )}
                        {sessions.length > 1 && !isCurrent && (
                          <button
                            type="button"
                            title="Delete Session"
                            onClick={() =>
                              updateCoreDirectory((prev) => ({
                                ...prev,
                                sessions: (prev.sessions || []).filter((x) => x.name !== s.name),
                              }))
                            }
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSessionModalOpen(false);
                    setActiveTab('academics');
                    setActiveSubTabs((prev) => ({ ...prev, academics: 'sessions' }));
                    dispatchModuleSubTab('academics', 'sessions');
                    setTimeout(() => dispatchModuleSubTab('academics', 'sessions'), 40);
                  }}
                  className="text-xs font-extrabold text-[#0018A8] hover:underline cursor-pointer"
                >
                  {lang === 'hi'
                    ? '🎓 पूर्ण सत्र एवं नया सत्र रोल-ओवर स्टूडियो खोलें →'
                    : '🎓 Open Full Academic Session & Roll-Over Studio →'}
                </button>
                <button
                  type="button"
                  onClick={() => setSessionModalOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <UserManualPdfModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        initialRole={userRole === 'TEACHER' ? 'TEACHER' : 'ADMIN'}
        restrictToRole={userRole === 'TEACHER' ? 'TEACHER' : undefined}
      />

      <AllFeaturesFullScreen
        isOpen={allFeaturesOpen}
        onClose={() => setAllFeaturesOpen(false)}
        onSelectFeature={(tab, subTab) => {
          setActiveTab(tab);
          if (subTab) {
            setActiveSubTabs((prev) => ({ ...prev, [tab]: subTab }));
            dispatchModuleSubTab(tab, subTab);
            setTimeout(() => dispatchModuleSubTab(tab, subTab), 40);
          }
          setMobileNavOpen(false);
        }}
        onOpenManual={() => setManualModalOpen(true)}
        allowedTabs={allowedTabs}
        teacherCanTakeAttendance={teacherCanTakeAttendance}
        defaultLaunchEnabled={defaultAzHome}
        onToggleDefaultLaunch={handleToggleDefaultAzHome}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onGoBack={handleNavBack}
        onGoForward={handleNavForward}
        backLabel={prevStepLabel}
        forwardLabel={nextStepLabel}
        displayViewMode={displayViewMode}
        onChangeDisplayViewMode={handleChangeDisplayViewMode}
      />

      <BrandSizeCustomizerModal
        isOpen={brandSizerOpen}
        onClose={() => setBrandSizerOpen(false)}
        initialSection={brandSizerSection}
      />
    </div>
  );
};
