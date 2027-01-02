import React, { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  FileText,
  Layers,
  BookMarked,
  History,
  Save,
  RotateCcw,
  Plus,
  Edit2,
  Trash2,
  Download,
  MessageCircle,
  CheckCircle2,
  Maximize2,
  Search,
  Sparkles,
  Copy,
  Send,
  Image as ImageIcon,
  LayoutTemplate,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { formatStudentOptionLabel, getStudentAddressLabel } from '../../lib/studentDisplayUtils';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  CustomDocumentTemplate,
  DocumentBorderStyle,
  DocumentColorTheme,
  DocumentFontStyle,
  DocumentHeaderLayout,
  DocumentIdCardDesign,
  DocumentLogoBannerMode,
  DocumentPaperSize,
  DocumentTableStyle,
  DocumentWatermarkMode,
  IssuedDocumentLog,
  PrintStudioConfig,
  Student,
  Teacher,
} from '../../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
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
  saveElementToJpeg,
  saveElementToPdf,
  PrintOrientation,
  PrintPerPage,
  chunkItemsForPages,
  getMultiUpGridMeta,
} from '../../lib/printUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { resolveErpMasterSettings } from '../../lib/erpMasterSettingsUtils';
import { exportObjectsToStyledExcel } from '../../lib/styledExcelUtils';
import {
  DEFAULT_PRINT_STUDIO_CONFIG,
  DocumentPaperCanvas,
  getDocumentThemePalette,
  getPageSizeCss,
} from '../DocumentPaperCanvas';
import { PrintModal } from '../PrintModal';
import { BulkDocumentSendHub } from './BulkDocumentSendHub';
import { ProDocumentStudioPanel } from '../ProDocumentStudioPanel';

type DocumentsSubTab = 'pro_designer' | 'studio' | 'bulk' | 'bulk_send' | 'templates' | 'register';

type BuiltinTemplateCategory = 'ALL' | 'CERTIFICATE' | 'LETTER' | 'STAFF' | 'CUSTOM';

interface BuiltinTemplateMeta {
  id: string;
  titleEn: string;
  titleHi: string;
  category: 'CERTIFICATE' | 'LETTER' | 'STAFF';
  recipientType: 'STUDENT' | 'TEACHER' | 'GENERAL';
  recommendedBorder: DocumentBorderStyle;
  recommendedPaper?: DocumentPaperSize;
}

const BUILTIN_TEMPLATES: BuiltinTemplateMeta[] = [
  {
    id: 'bonafide',
    titleEn: 'Bonafide / Study Certificate',
    titleHi: 'अध्ययन प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'ROYAL_DOUBLE',
  },
  {
    id: 'tc',
    titleEn: 'Transfer Certificate (TC / SLC)',
    titleHi: 'स्थानांतरण प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'ROYAL_DOUBLE',
  },
  {
    id: 'character',
    titleEn: 'Character & Conduct Certificate',
    titleHi: 'चरित्र प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'GOLD_ORNAMENTAL',
  },
  {
    id: 'dob',
    titleEn: 'Date of Birth Certificate',
    titleHi: 'जन्म तिथि प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'ROYAL_DOUBLE',
  },
  {
    id: 'fee_paid',
    titleEn: 'Fee Paid / Tax Exemption Certificate',
    titleHi: 'शुल्क भुगतान प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
  {
    id: 'merit',
    titleEn: 'Merit / Achievement Award Certificate',
    titleHi: 'प्रशस्ति / उत्कृष्टता प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'GOLD_ORNAMENTAL',
    recommendedPaper: 'A4_LANDSCAPE',
  },
  {
    id: 'nodues',
    titleEn: 'No Dues Clearance Certificate',
    titleHi: 'नो-ड्यूज़ प्रमाणपत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
  {
    id: 'admission_form',
    titleEn: 'Admission Application Form',
    titleHi: 'प्रवेश आवेदन पत्र',
    category: 'CERTIFICATE',
    recipientType: 'STUDENT',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
  {
    id: 'letterhead',
    titleEn: 'Official School Letterhead / Letter',
    titleHi: 'आधिकारिक लेटरहेड / पत्र',
    category: 'LETTER',
    recipientType: 'GENERAL',
    recommendedBorder: 'MINIMAL_LETTERHEAD',
  },
  {
    id: 'circular',
    titleEn: 'Parent Circular / Holiday / PTM Notice',
    titleHi: 'अभिभावक परिपत्र / सूचना',
    category: 'LETTER',
    recipientType: 'GENERAL',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
  {
    id: 'fee_demand',
    titleEn: 'Fee Demand / Dues Reminder Letter',
    titleHi: 'बकाया शुल्क सूचना पत्र',
    category: 'LETTER',
    recipientType: 'STUDENT',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
  {
    id: 'warning',
    titleEn: 'Attendance / Discipline Notice',
    titleHi: 'अनुपस्थिति / अनुशासन सूचना',
    category: 'LETTER',
    recipientType: 'STUDENT',
    recommendedBorder: 'MINIMAL_LETTERHEAD',
  },
  {
    id: 'invitation',
    titleEn: 'School Event Invitation Card',
    titleHi: 'कार्यक्रम आमंत्रण पत्र',
    category: 'LETTER',
    recipientType: 'GENERAL',
    recommendedBorder: 'GOLD_ORNAMENTAL',
  },
  {
    id: 'appointment',
    titleEn: 'Teacher Appointment Letter',
    titleHi: 'शिक्षक नियुक्ति पत्र',
    category: 'STAFF',
    recipientType: 'TEACHER',
    recommendedBorder: 'MINIMAL_LETTERHEAD',
  },
  {
    id: 'experience',
    titleEn: 'Staff Experience Certificate',
    titleHi: 'शिक्षक अनुभव प्रमाणपत्र',
    category: 'STAFF',
    recipientType: 'TEACHER',
    recommendedBorder: 'GOLD_ORNAMENTAL',
  },
  {
    id: 'salary_slip',
    titleEn: 'Staff Monthly Salary Slip',
    titleHi: 'मासिक वेतन पर्ची',
    category: 'STAFF',
    recipientType: 'TEACHER',
    recommendedBorder: 'MODERN_EXECUTIVE',
  },
];

type BulkFormatId =
  | 'BULK_ID_CARDS'
  | 'BULK_NOTEBOOK_SLIPS'
  | 'BULK_STAFF_ID_CARDS'
  | 'BULK_ATTENDANCE_REGISTER'
  | 'BULK_CLASS_ROSTER'
  | 'BULK_FEE_SLIPS'
  | 'BULK_GATE_PASS';

const MERGE_TAGS = [
  '{student_name}',
  '{father_name}',
  '{mother_name}',
  '{class}',
  '{section}',
  '{admission_no}',
  '{roll_no}',
  '{dob}',
  '{village}',
  '{phone}',
  '{address}',
  '{annual_fee}',
  '{paid_fee}',
  '{pending_fee}',
  '{session}',
  '{date}',
  '{school_name}',
];

function dobToWords(dobIso: string): string {
  if (!dobIso) return '________________________';
  const parts = dobIso.split('-');
  if (parts.length !== 3) return dobIso;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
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

export const DocumentsView: React.FC = () => {
  const {
    user,
    userRole,
    accessControl,
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    mediaCache,
    updateCoreDirectory,
    updateStudentsData,
    uploadMediaPhoto,
  } = useErp();

  const [docOldDuesSavedId, setDocOldDuesSavedId] = useState<string | null>(null);
  const [showBulkOldDuesPanel, setShowBulkOldDuesPanel] = useState(false);

  const handleSaveStudentOldDues = (studentId: string, rawVal: number) => {
    const cleanAmt = Math.max(0, Math.round(Number(rawVal) || 0));
    const currentAmt = Number(studentsData.studentPreviousDues?.[studentId] || 0);
    if (cleanAmt === currentAmt) return;
    updateStudentsData((prev) => {
      const nextMap = { ...(prev.studentPreviousDues || {}) };
      if (cleanAmt > 0) {
        nextMap[studentId] = cleanAmt;
      } else {
        delete nextMap[studentId];
      }
      return {
        ...prev,
        studentPreviousDues: nextMap,
      };
    });
    setDocOldDuesSavedId(studentId);
    setTimeout(() => {
      setDocOldDuesSavedId((prev) => (prev === studentId ? null : prev));
    }, 1800);
  };

  const logoSrc: string = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  const handleUploadDocLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_document_logo', file);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, documentLogoPath: uri },
      }));
    } catch {
      // handled in context
    }
  };

  const handleResetDocLogo = () => {
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, documentLogoPath: DEFAULT_DOCUMENT_CREST_LOGO },
    }));
  };

  const handleUploadPrincipalSeal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_principal_seal', file);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, principalSealPath: uri },
      }));
    } catch {
      // handled in context
    }
  };

  const handleClearPrincipalSeal = () => {
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, principalSealPath: '' },
    }));
  };

  const handleUploadPrincipalSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_principal_signature', file);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, principalSignaturePath: uri },
      }));
    } catch {
      // handled in context
    }
  };

  const handleClearPrincipalSignature = () => {
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, principalSignaturePath: '' },
    }));
  };

  const savedStudioConfig = useMemo<PrintStudioConfig>(() => {
    const raw = coreDirectory.customTemplateConfigs?.printStudioConfig as
      | Partial<PrintStudioConfig>
      | undefined;
    return {
      ...DEFAULT_PRINT_STUDIO_CONFIG,
      ...(raw || {}),
    };
  }, [coreDirectory.customTemplateConfigs]);

  const savedCustomTemplates = useMemo<CustomDocumentTemplate[]>(() => {
    const raw = coreDirectory.customTemplateConfigs?.customTemplates;
    return Array.isArray(raw) ? (raw as CustomDocumentTemplate[]) : [];
  }, [coreDirectory.customTemplateConfigs]);

  const issuedLogs = useMemo<IssuedDocumentLog[]>(() => {
    const raw = coreDirectory.customTemplateConfigs?.issuedDocumentLogs;
    return Array.isArray(raw) ? (raw as IssuedDocumentLog[]) : [];
  }, [coreDirectory.customTemplateConfigs]);

  const erpMasterSettings = useMemo(
    () => resolveErpMasterSettings(coreDirectory.customTemplateConfigs?.erpMasterSettings),
    [coreDirectory.customTemplateConfigs?.erpMasterSettings]
  );

  const allowedDocumentSubTabs = useMemo<DocumentsSubTab[]>(() => {
    const docTabs = erpMasterSettings.documents.tabs;
    const canPro =
      ((docTabs.proIdCard && isSubTabAllowedForRole(userRole, accessControl.permissions, 'documents', 'pro_id_card')) ||
        (docTabs.proReportCard && isSubTabAllowedForRole(userRole, accessControl.permissions, 'documents', 'pro_report_card')) ||
        (docTabs.proTc && isSubTabAllowedForRole(userRole, accessControl.permissions, 'documents', 'pro_tc')));
    const result: DocumentsSubTab[] = [];
    if (canPro) result.push('pro_designer');
    const tabToggleMap: Record<Exclude<DocumentsSubTab, 'pro_designer'>, boolean> = {
      studio: docTabs.certificatesStudio,
      bulk: docTabs.bulkGenerator,
      templates: docTabs.customTemplates,
      register: docTabs.issuedRegister,
      bulk_send: docTabs.bulkWhatsAppSend,
    };
    const otherTabs: Exclude<DocumentsSubTab, 'pro_designer'>[] = [
      'studio',
      'bulk',
      'templates',
      'register',
      'bulk_send',
    ];
    for (const id of otherTabs) {
      if (tabToggleMap[id] && isSubTabAllowedForRole(userRole, accessControl.permissions, 'documents', id)) {
        result.push(id);
      }
    }
    return result.length > 0 ? result : ['studio'];
  }, [userRole, accessControl.permissions, erpMasterSettings.documents.tabs]);

  // Top-level subtab
  const [activeSubTab, setActiveSubTab] = useState<DocumentsSubTab>(
    () => allowedDocumentSubTabs[0] || 'pro_designer'
  );
  const [proInitialTarget, setProInitialTarget] = useState<'id_card' | 'report_card' | 'tc'>('id_card');
  useReportActiveSubTab(
    'documents',
    activeSubTab === 'pro_designer' ? `pro_${proInitialTarget}` : activeSubTab
  );

  React.useEffect(() => {
    if (allowedDocumentSubTabs.length > 0 && !allowedDocumentSubTabs.includes(activeSubTab)) {
      setActiveSubTab(allowedDocumentSubTabs[0]);
    }
  }, [allowedDocumentSubTabs, activeSubTab]);

  React.useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'documents' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'documents', custom.detail.subTab)
      ) {
        if (custom.detail.subTab === 'pro_id_card') {
          setProInitialTarget('id_card');
          setActiveSubTab('pro_designer');
        } else if (custom.detail.subTab === 'pro_report_card') {
          setProInitialTarget('report_card');
          setActiveSubTab('pro_designer');
        } else if (custom.detail.subTab === 'pro_tc') {
          setProInitialTarget('tc');
          setActiveSubTab('pro_designer');
        } else {
          setActiveSubTab(custom.detail.subTab as DocumentsSubTab);
        }
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  // Live design configuration (initialized & synced from Cloud saved default / Master Settings)
  const [config, setConfig] = useState<PrintStudioConfig>(savedStudioConfig);
  React.useEffect(() => {
    setConfig(savedStudioConfig);
  }, [savedStudioConfig]);
  const [presetSavedBanner, setPresetSavedBanner] = useState<string | null>(null);

  // Studio Template & Recipient state
  const [categoryFilter, setCategoryFilter] = useState<BuiltinTemplateCategory>('ALL');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('bonafide');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    studentsData.students[0]?.id || ''
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    coreDirectory.teachers[0]?.id || ''
  );

  // Ref No & Date
  const nextDocNumber = String(issuedLogs.length + 1).padStart(3, '0');
  const [refNo, setRefNo] = useState<string>(`MMPS/${activeSession}/DOC-${nextDocNumber}`);
  const [issueDate, setIssueDate] = useState<string>(todayIso());

  // Editable Document Content Overrides
  const [docPurpose, setDocPurpose] = useState<string>(
    'Scholarship / Bank Account / Government Portal Verification'
  );
  const [tcLeavingDate, setTcLeavingDate] = useState<string>(todayIso());
  const [tcReason, setTcReason] = useState<string>('Parent Transfer / Higher Studies');
  const [tcConduct, setTcConduct] = useState<string>('Good & Disciplined (उत्तम)');
  const [tcLastResult, setTcLastResult] = useState<string>('Passed & Promoted to Next Class');
  const [tcAttendanceDays, setTcAttendanceDays] = useState<string>('196 / 220 Days');

  const [meritEventName, setMeritEventName] = useState<string>(
    'Annual Academic & Co-Curricular Excellence'
  );
  const [meritRank, setMeritRank] = useState<string>('FIRST POSITION (प्रथम स्थान)');
  const [meritRemarks, setMeritRemarks] = useState<string>(
    'For outstanding dedication, discipline, and exceptional performance during the academic session.'
  );

  const [admissionFormMode, setAdmissionFormMode] = useState<'FILLED' | 'BLANK'>('FILLED');
  const [letterMode, setLetterMode] = useState<'TYPED' | 'BLANK'>('TYPED');
  const [letterTo, setLetterTo] = useState<string>(
    'The Block Education Officer (BEO)\nBadnawar, District Dhar (M.P.)'
  );
  const [letterSubject, setLetterSubject] = useState<string>(
    'Regarding School Academic & Student Verification Report'
  );
  const [letterBody, setLetterBody] = useState<string>(
    'Respected Sir / Madam,\n\nWith due respect, we hereby submit the official information from Madani Memorial Public School, Nagora for your kind perusal and necessary action.\n\nWe assure you of our full cooperation at all times.\n\nThanking you.'
  );

  const [circularTitle, setCircularTitle] = useState<string>(
    'Parent-Teacher Meeting (PTM) & Progress Report Distribution'
  );
  const [circularBody, setCircularBody] = useState<string>(
    'प्रिय अभिभावकगण,\n\nआपको सूचित किया जाता है कि विद्यालय में आगामी शनिवार को प्रातः 09:00 बजे से दोपहर 01:00 बजे तक अभिभावक-शिक्षक बैठक (PTM) आयोजित की जा रही है। कृपया अपने बच्चे की शैक्षणिक प्रगति की समीक्षा हेतु समय पर अवश्य पधारें।\n\nDear Parents, You are cordially requested to attend the Parent-Teacher Meeting on Saturday between 09:00 AM and 01:00 PM to review your ward’s progress.'
  );
  const [circularCutCopies, setCircularCutCopies] = useState<1 | 2>(1);

  const [feeDueDate, setFeeDueDate] = useState<string>(todayIso());
  const [warningReason, setWarningReason] = useState<string>(
    'Continuous unapproved absence from regular classes for more than 5 school days'
  );

  const [eventTitle, setEventTitle] = useState<string>('Annual Function & Prize Distribution Ceremony');
  const [eventDate, setEventDate] = useState<string>(todayIso());
  const [eventTime, setEventTime] = useState<string>('10:00 AM onwards');
  const [eventVenue, setEventVenue] = useState<string>(
    'School Campus Ground, Madani Memorial Public School, Nagora'
  );
  const [eventGuest, setEventGuest] = useState<string>('Respected Parents & Esteemed Guests');

  const [staffSalaryMonth, setStaffSalaryMonth] = useState<string>(
    new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  );
  const [staffBasicPay, setStaffBasicPay] = useState<string>('12000');
  const [staffAllowance, setStaffAllowance] = useState<string>('1000');
  const [staffDeduction, setStaffDeduction] = useState<string>('0');
  const [staffRelievingDate, setStaffRelievingDate] = useState<string>(todayIso());

  // Fullscreen Print Modal preview
  const [showFullModal, setShowFullModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Single Studio A4 Multi-Up (1, 2, 3, or 4 copies per A4 page)
  const [studioPerPage, setStudioPerPage] = useState<PrintPerPage>(1);

  // Bulk Print Studio state
  const [bulkFormat, setBulkFormat] = useState<BulkFormatId>('BULK_ID_CARDS');
  const [bulkOrientation, setBulkOrientation] = useState<PrintOrientation>('PORTRAIT');
  const [bulkPerPage, setBulkPerPage] = useState<PrintPerPage>(4);
  const [bulkClassFilter, setBulkClassFilter] = useState<string>(
    coreDirectory.classes[0]?.name || 'ALL'
  );
  const [bulkVillageFilter, setBulkVillageFilter] = useState<string>('ALL');
  const [bulkOnlyPendingFees, setBulkOnlyPendingFees] = useState<boolean>(false);
  const [bulkMonthLabel, setBulkMonthLabel] = useState<string>(
    new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  );

  // Custom Template Editor state
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplTitleEn, setTplTitleEn] = useState('');
  const [tplTitleHi, setTplTitleHi] = useState('');
  const [tplCategory, setTplCategory] = useState<CustomDocumentTemplate['category']>('CERTIFICATE');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState(
    'This is to certify that {student_name}, Son/Daughter of Shri {father_name} & Smt. {mother_name}, bearing Admission No. {admission_no}, is a student of {class} ({section}) in {school_name} during academic session {session}.'
  );

  // Issued Register state
  const [registerSearch, setRegisterSearch] = useState('');
  const [showManualLogModal, setShowManualLogModal] = useState(false);
  const [manualLogTitle, setManualLogTitle] = useState('');
  const [manualLogRecipient, setManualLogRecipient] = useState('');
  const [manualLogMeta, setManualLogMeta] = useState('');
  const [manualLogRemarks, setManualLogRemarks] = useState('');

  // Print Refs
  const studioPreviewRef = useRef<HTMLDivElement | null>(null);
  const bulkPreviewRef = useRef<HTMLDivElement | null>(null);

  const activeStudents = useMemo(
    () => studentsData.students.filter((s) => s.status !== 'INACTIVE'),
    [studentsData.students]
  );

  const filteredStudentsForPicker = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter((s) =>
      `${s.firstName} ${s.lastName} ${s.admissionNo} ${s.className} ${s.fatherName} ${s.villageCategory || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [activeStudents, studentSearch]);

  const selectedStudent: Student | null = useMemo(() => {
    if (!activeStudents.length) return null;
    return (
      activeStudents.find((s) => s.id === selectedStudentId) || activeStudents[0] || null
    );
  }, [activeStudents, selectedStudentId]);

  const selectedTeacher: Teacher | null = useMemo(() => {
    if (!coreDirectory.teachers.length) return null;
    return (
      coreDirectory.teachers.find((tch) => tch.id === selectedTeacherId) ||
      coreDirectory.teachers[0] ||
      null
    );
  }, [coreDirectory.teachers, selectedTeacherId]);

  const getStudentVillage = (s: Student | null): string => {
    if (!s) return 'Nagora';
    if (s.villageCategory) return s.villageCategory;
    const mappedId = studentsData.studentRouteMap?.[s.id] || s.busRouteId;
    const grp = coreDirectory.routeFeeGroups.find(
      (g) => g.id === mappedId || g.name.toLowerCase() === (mappedId || '').toLowerCase()
    );
    return grp?.name || 'Nagora';
  };

  const getStudentFeeStats = (s: Student | null) => {
    if (!s) return { annualFee: 0, paidFee: 0, prevDues: 0, discount: 0, pendingFee: 0 };
    const village = getStudentVillage(s);
    const grp = coreDirectory.routeFeeGroups.find(
      (g) => g.name.toLowerCase() === village.toLowerCase()
    );
    const classCatFee = grp?.classFees?.[s.className];
    const feeStruct = financeData.feeStructures.find((fs) => fs.className === s.className);
    const customFee = studentsData.studentCustomFees?.[s.id];
    const annualFee = Number(
      customFee ?? classCatFee ?? feeStruct?.totalAnnualFee ?? 0
    );
    const prevDues = Number(studentsData.studentPreviousDues?.[s.id] ?? 0);
    const discount = Number(studentsData.studentDiscounts?.[s.id] ?? 0);
    const paidFee = financeData.feeRecords
      .filter((r) => r.studentId === s.id && (!r.academicYear || r.academicYear === activeSession))
      .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const pendingFee = Math.max(0, annualFee + prevDues - discount - paidFee);
    return { annualFee, paidFee, prevDues, discount, pendingFee };
  };

  const selectedCustomTemplate = useMemo(
    () => savedCustomTemplates.find((ct) => ct.id === selectedTemplateId) || null,
    [savedCustomTemplates, selectedTemplateId]
  );

  const activeBuiltinMeta = useMemo(
    () => BUILTIN_TEMPLATES.find((b) => b.id === selectedTemplateId) || null,
    [selectedTemplateId]
  );

  const activeTemplateTitleEn =
    activeBuiltinMeta?.titleEn || selectedCustomTemplate?.titleEn || 'Official School Document';
  const activeTemplateTitleHi =
    activeBuiltinMeta?.titleHi || selectedCustomTemplate?.titleHi || '';

  const palette = getDocumentThemePalette(config.colorTheme);

  const handleSelectTemplate = (id: string) => {
    setSelectedTemplateId(id);
    const builtin = BUILTIN_TEMPLATES.find((b) => b.id === id);
    if (builtin) {
      setConfig((prev) => ({
        ...prev,
        borderStyle: builtin.recommendedBorder,
        paperSize: builtin.recommendedPaper || 'A4_PORTRAIT',
      }));
    }
    if (id === 'salary_slip' && selectedTeacher) {
      setStaffBasicPay(String(selectedTeacher.salary || 12000));
    }
  };

  const handleSavePresetToCloud = () => {
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...(prev.customTemplateConfigs || {}),
        printStudioConfig: config,
      },
    }));
    setPresetSavedBanner(
      lang === 'hi'
        ? 'स्कूल का डिफ़ॉल्ट बॉर्डर, लोगो और वॉटरमार्क सेटिंग्स क्लाउड में सहेजी गईं!'
        : 'Default Border, School Logo & Watermark settings saved to Cloud!'
    );
    setTimeout(() => setPresetSavedBanner(null), 4000);
  };

  const logIssuedDocument = (
    overrideTitle?: string,
    overrideRecipientType?: IssuedDocumentLog['recipientType'],
    overrideRecipientName?: string,
    overrideMeta?: string,
    overridePhone?: string
  ) => {
    const rType: IssuedDocumentLog['recipientType'] =
      overrideRecipientType ||
      (activeBuiltinMeta?.recipientType === 'TEACHER'
        ? 'TEACHER'
        : activeBuiltinMeta?.recipientType === 'STUDENT' || selectedCustomTemplate
        ? 'STUDENT'
        : 'GENERAL');

    const rName =
      overrideRecipientName ||
      (rType === 'TEACHER'
        ? selectedTeacher?.name || 'Faculty Member'
        : rType === 'STUDENT'
        ? selectedStudent
          ? `${selectedStudent.firstName} ${selectedStudent.lastName}`.trim()
          : 'Blank / Walk-in'
        : letterTo.split('\n')[0] || 'General Audience');

    const rMeta =
      overrideMeta ||
      (rType === 'TEACHER'
        ? selectedTeacher?.designation || 'Staff'
        : rType === 'STUDENT' && selectedStudent
        ? `${selectedStudent.className}-${selectedStudent.section} · Adm ${selectedStudent.admissionNo}`
        : activeSession);

    const rPhone =
      overridePhone ||
      (rType === 'TEACHER'
        ? selectedTeacher?.phone
        : rType === 'STUDENT'
        ? selectedStudent?.guardianPhone
        : '');

    const entry: IssuedDocumentLog = {
      id: generateId('doclog'),
      refNo,
      templateId: selectedTemplateId,
      templateTitle: overrideTitle || activeTemplateTitleEn,
      recipientType: rType,
      recipientName: rName,
      recipientMeta: rMeta,
      phone: rPhone || '',
      issueDate,
      issuedBy: user?.displayName || user?.email || userRole,
      remarks: docPurpose || '',
    };

    updateCoreDirectory((prev) => {
      const existing = Array.isArray(prev.customTemplateConfigs?.issuedDocumentLogs)
        ? (prev.customTemplateConfigs.issuedDocumentLogs as IssuedDocumentLog[])
        : [];
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          issuedDocumentLogs: [entry, ...existing].slice(0, 500),
        },
      };
    });

    // Increment Ref No for next document
    const nextNum = String(issuedLogs.length + 2).padStart(3, '0');
    setRefNo(`MMPS/${activeSession}/DOC-${nextNum}`);
  };

  const studioOrientation: PrintOrientation =
    config.paperSize === 'A4_LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT';

  const handlePrintStudioDocument = (shouldLog: boolean) => {
    if (shouldLog) {
      logIssuedDocument();
    }
    printElementWithStyles(
      studioPreviewRef.current,
      `${activeTemplateTitleEn} - ${refNo}`,
      {
        orientation: studioOrientation,
        perPage: studioPerPage,
        duplicateSingle: false,
        pageSizeCss: getPageSizeCss(config.paperSize),
      }
    );
  };

  const handleSaveStudioPdf = async (shouldLog: boolean) => {
    if (shouldLog) {
      logIssuedDocument();
    }
    await saveElementToPdf(
      studioPreviewRef.current,
      `${activeTemplateTitleEn} - ${refNo}`,
      {
        orientation: studioOrientation,
        perPage: studioPerPage,
        duplicateSingle: false,
      }
    );
  };

  const handleSaveStudioJpeg = async (shouldLog: boolean) => {
    if (shouldLog) {
      logIssuedDocument();
    }
    await saveElementToJpeg(
      studioPreviewRef.current,
      `${activeTemplateTitleEn} - ${refNo}`,
      {
        orientation: studioOrientation,
        perPage: studioPerPage,
        duplicateSingle: false,
      }
    );
  };

  const handlePrintBulkDocument = () => {
    const bulkLabels: Record<BulkFormatId, string> = {
      BULK_ID_CARDS: 'Bulk Student QR ID Cards Sheet',
      BULK_NOTEBOOK_SLIPS: 'Bulk Student Maroon Sticker / Notebook Cards',
      BULK_STAFF_ID_CARDS: 'Bulk Staff / Faculty QR ID Cards Sheet',
      BULK_ATTENDANCE_REGISTER: `Attendance Register (${bulkMonthLabel})`,
      BULK_CLASS_ROSTER: 'Class Student Roster & Marks Sheet',
      BULK_FEE_SLIPS: 'Bulk Fee Demand Slips',
      BULK_GATE_PASS: 'Bulk Gate Pass & Leave Slips',
    };
    logIssuedDocument(
      bulkLabels[bulkFormat],
      'BULK_CLASS',
      bulkClassFilter === 'ALL' ? 'All Classes' : bulkClassFilter,
      `${bulkStudents.length} Students · ${bulkVillageFilter === 'ALL' ? 'All Villages' : bulkVillageFilter}`,
      ''
    );
    const effectiveOrientation: PrintOrientation =
      bulkFormat === 'BULK_ATTENDANCE_REGISTER' ? 'LANDSCAPE' : bulkOrientation;
    const pageCss =
      effectiveOrientation === 'LANDSCAPE' ? 'A4 landscape' : 'A4 portrait';
    // Each sheet inside bulkPreviewRef is already a pre-composed A4 DocumentPaperCanvas
    // (either a full-width table or a pre-arranged grid of bulkPerPage cards), so print at 1 sheet per A4 page.
    printElementWithStyles(
      bulkPreviewRef.current,
      `${bulkLabels[bulkFormat]} - ${bulkClassFilter}`,
      {
        orientation: effectiveOrientation,
        perPage: 1,
        duplicateSingle: false,
        pageSizeCss: pageCss,
      }
    );
  };

  const handleSaveBulkPdf = async () => {
    const bulkLabels: Record<BulkFormatId, string> = {
      BULK_ID_CARDS: 'Bulk Student QR ID Cards Sheet',
      BULK_NOTEBOOK_SLIPS: 'Bulk Student Maroon Sticker / Notebook Cards',
      BULK_STAFF_ID_CARDS: 'Bulk Staff / Faculty QR ID Cards Sheet',
      BULK_ATTENDANCE_REGISTER: `Attendance Register (${bulkMonthLabel})`,
      BULK_CLASS_ROSTER: 'Class Student Roster & Marks Sheet',
      BULK_FEE_SLIPS: 'Bulk Fee Demand Slips',
      BULK_GATE_PASS: 'Bulk Gate Pass & Leave Slips',
    };
    const effectiveOrientation: PrintOrientation =
      bulkFormat === 'BULK_ATTENDANCE_REGISTER' ? 'LANDSCAPE' : bulkOrientation;
    await saveElementToPdf(
      bulkPreviewRef.current,
      `${bulkLabels[bulkFormat]} - ${bulkClassFilter}`,
      {
        orientation: effectiveOrientation,
        perPage: 1,
        duplicateSingle: false,
      }
    );
  };

  const handleSaveBulkJpeg = async () => {
    const bulkLabels: Record<BulkFormatId, string> = {
      BULK_ID_CARDS: 'Bulk Student QR ID Cards Sheet',
      BULK_NOTEBOOK_SLIPS: 'Bulk Student Maroon Sticker / Notebook Cards',
      BULK_STAFF_ID_CARDS: 'Bulk Staff / Faculty QR ID Cards Sheet',
      BULK_ATTENDANCE_REGISTER: `Attendance Register (${bulkMonthLabel})`,
      BULK_CLASS_ROSTER: 'Class Student Roster & Marks Sheet',
      BULK_FEE_SLIPS: 'Bulk Fee Demand Slips',
      BULK_GATE_PASS: 'Bulk Gate Pass & Leave Slips',
    };
    const effectiveOrientation: PrintOrientation =
      bulkFormat === 'BULK_ATTENDANCE_REGISTER' ? 'LANDSCAPE' : bulkOrientation;
    await saveElementToJpeg(
      bulkPreviewRef.current,
      `${bulkLabels[bulkFormat]} - ${bulkClassFilter}`,
      {
        orientation: effectiveOrientation,
        perPage: 1,
        duplicateSingle: false,
      }
    );
  };

  const fillCustomMergeTags = (text: string): string => {
    const s = selectedStudent;
    const stats = getStudentFeeStats(s);
    const map: Record<string, string> = {
      student_name: s ? `${s.firstName} ${s.lastName}`.trim() : '________________',
      father_name: s?.fatherName || '________________',
      mother_name: s?.motherName || '________________',
      class: s?.className || '________',
      section: s?.section || 'A',
      admission_no: s?.admissionNo || '________',
      roll_no: s?.rollNo || '____',
      dob: s?.dob || '____-__-__',
      village: getStudentVillage(s),
      phone: s?.guardianPhone || '__________',
      address: s?.address || getStudentVillage(s),
      annual_fee: formatCurrency(stats.annualFee),
      paid_fee: formatCurrency(stats.paidFee),
      pending_fee: formatCurrency(stats.pendingFee),
      session: activeSession,
      date: issueDate,
      school_name: coreDirectory.settings.schoolName || 'Madani Memorial Public School',
    };
    return text.replace(/\{([a-z0-9_]+)\}/gi, (_, key: string) => map[key] ?? '');
  };

  // Bulk filtered students
  const bulkStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      if (bulkClassFilter !== 'ALL' && s.className !== bulkClassFilter) return false;
      if (bulkVillageFilter !== 'ALL' && getStudentVillage(s) !== bulkVillageFilter) return false;
      if (bulkFormat === 'BULK_FEE_SLIPS' && bulkOnlyPendingFees) {
        return getStudentFeeStats(s).pendingFee > 0;
      }
      return true;
    });
  }, [activeStudents, bulkClassFilter, bulkVillageFilter, bulkFormat, bulkOnlyPendingFees, financeData.feeRecords]);

  // Custom Template CRUD
  const handleSaveCustomTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitleEn.trim() || !tplBody.trim()) return;
    const nextTpl: CustomDocumentTemplate = {
      id: editingTplId || generateId('ctpl'),
      titleEn: tplTitleEn.trim(),
      titleHi: tplTitleHi.trim() || tplTitleEn.trim(),
      category: tplCategory,
      subject: tplSubject.trim(),
      body: tplBody,
      updatedAt: todayIso(),
    };
    updateCoreDirectory((prev) => {
      const list = Array.isArray(prev.customTemplateConfigs?.customTemplates)
        ? (prev.customTemplateConfigs.customTemplates as CustomDocumentTemplate[])
        : [];
      const exists = list.some((item) => item.id === nextTpl.id);
      const updated = exists
        ? list.map((item) => (item.id === nextTpl.id ? nextTpl : item))
        : [nextTpl, ...list];
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          customTemplates: updated,
        },
      };
    });
    setEditingTplId(null);
    setTplTitleEn('');
    setTplTitleHi('');
    setTplSubject('');
    setPresetSavedBanner('Custom template saved to Cloud & ready in Studio!');
    setTimeout(() => setPresetSavedBanner(null), 3500);
  };

  const handleDeleteCustomTemplate = (id: string) => {
    updateCoreDirectory((prev) => {
      const list = Array.isArray(prev.customTemplateConfigs?.customTemplates)
        ? (prev.customTemplateConfigs.customTemplates as CustomDocumentTemplate[])
        : [];
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          customTemplates: list.filter((item) => item.id !== id),
        },
      };
    });
    if (selectedTemplateId === id) {
      setSelectedTemplateId('bonafide');
    }
  };

  const handleDeleteIssuedLog = (id: string) => {
    updateCoreDirectory((prev) => {
      const list = Array.isArray(prev.customTemplateConfigs?.issuedDocumentLogs)
        ? (prev.customTemplateConfigs.issuedDocumentLogs as IssuedDocumentLog[])
        : [];
      return {
        ...prev,
        customTemplateConfigs: {
          ...(prev.customTemplateConfigs || {}),
          issuedDocumentLogs: list.filter((item) => item.id !== id),
        },
      };
    });
  };

  const handleSaveManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualLogTitle.trim() || !manualLogRecipient.trim()) return;
    logIssuedDocument(
      manualLogTitle.trim(),
      'GENERAL',
      manualLogRecipient.trim(),
      manualLogMeta.trim() || activeSession,
      ''
    );
    setManualLogTitle('');
    setManualLogRecipient('');
    setManualLogMeta('');
    setManualLogRemarks('');
    setShowManualLogModal(false);
  };

  const filteredIssuedLogs = useMemo(() => {
    const q = registerSearch.trim().toLowerCase();
    if (!q) return issuedLogs;
    return issuedLogs.filter((l) =>
      `${l.refNo} ${l.templateTitle} ${l.recipientName} ${l.recipientMeta} ${l.issueDate}`
        .toLowerCase()
        .includes(q)
    );
  }, [issuedLogs, registerSearch]);

  // Render the dynamic inner body of the chosen single document template
  const renderStudioDocumentBody = () => {
    const s = selectedStudent;
    const tch = selectedTeacher;
    const feeStats = getStudentFeeStats(s);
    const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School';
    const studentFullName = s ? `${s.firstName} ${s.lastName}`.trim() : '________________________';
    const studentPhoto = s ? resolveMediaUri(s.photoUrl, mediaCache, '') : '';
    const isHi = config.docLang === 'HI';
    const isBi = config.docLang === 'BILINGUAL';

    if (selectedCustomTemplate) {
      const mergedBody = fillCustomMergeTags(selectedCustomTemplate.body);
      const mergedSub = fillCustomMergeTags(selectedCustomTemplate.subject);
      return (
        <div className="space-y-4">
          {mergedSub && (
            <p className="font-bold text-slate-900">
              Subject / विषय: <span className="underline">{mergedSub}</span>
            </p>
          )}
          <div className="whitespace-pre-line leading-7 text-justify text-[13.5px]">
            {mergedBody}
          </div>
        </div>
      );
    }

    switch (selectedTemplateId) {
      case 'bonafide':
        return (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-3 text-[13.5px] leading-7 text-justify">
                {(!isHi || isBi) && (
                  <p>
                    This is to certify that <strong>{studentFullName}</strong>, Son/Daughter of
                    Shri <strong>{s?.fatherName || '________________'}</strong> and Smt.{' '}
                    <strong>{s?.motherName || '________________'}</strong>, resident of{' '}
                    <strong>{s?.address || getStudentVillage(s)}</strong>, is a bonafide regular
                    student of <strong>{schoolName}</strong> studying in{' '}
                    <strong>
                      {s?.className || '________'} (Section {s?.section || 'A'})
                    </strong>{' '}
                    during the academic session <strong>{activeSession}</strong>.
                  </p>
                )}
                {(isHi || isBi) && (
                  <p className={isBi ? 'text-[12.5px] text-slate-700' : ''}>
                    प्रमाणित किया जाता है कि छात्र/छात्रा <strong>{studentFullName}</strong>,
                    पिता श्री <strong>{s?.fatherName || '________________'}</strong> एवं माता
                    श्रीमती <strong>{s?.motherName || '________________'}</strong>, निवासी{' '}
                    <strong>{s?.address || getStudentVillage(s)}</strong>, इस विद्यालय के
                    शैक्षणिक सत्र <strong>{activeSession}</strong> में कक्षा{' '}
                    <strong>{s?.className || '________'}</strong> का/की नियमित विद्यार्थी है।
                  </p>
                )}
              </div>
              {config.showStudentPhoto && (
                <div className="w-24 h-28 border-2 border-slate-400 rounded flex items-center justify-center shrink-0 overflow-hidden bg-slate-50">
                  {studentPhoto ? (
                    <img
                      src={studentPhoto}
                      alt={studentFullName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[10px] text-slate-400 text-center px-1">
                      Passport Photo
                    </span>
                  )}
                </div>
              )}
            </div>

            <table className="w-full border-collapse text-xs mt-2">
              <tbody>
                {[
                  ['Admission / Scholar No. (प्रवेश क्रमांक)', s?.admissionNo || '—', 'Roll No. (रोल नं.)', s?.rollNo || '—'],
                  ['Date of Birth (जन्म तिथि)', s?.dob || '—', 'In Words (शब्दों में)', dobToWords(s?.dob || '')],
                  ['Samagra / SSSM ID (समग्र आईडी)', s?.sssmId || '—', 'Aadhar No. (आधार नं.)', s?.aadharNo || '—'],
                  ['Category / Caste (जाति)', s?.caste || '—', 'Village / Route (गाँव)', getStudentVillage(s)],
                  ['Guardian Mobile (मोबाइल)', s?.guardianPhone || '—', 'Academic Session (सत्र)', activeSession],
                ].map((row, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold w-[28%]">
                      {row[0]}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-bold w-[22%]">
                      {row[1]}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold w-[24%]">
                      {row[2]}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-bold w-[26%]">
                      {row[3]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="text-xs text-slate-700 pt-1">
              <strong>Purpose of Issue / उद्देश्य:</strong> {docPurpose}
            </p>
            <p className="text-xs text-slate-700">
              He / She bears a good moral character. We wish him / her bright success in future.
            </p>
          </div>
        );

      case 'tc':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-2">
              <span>
                <strong>Scholar / Admission No.:</strong> {s?.admissionNo || '—'}
              </span>
              <span>
                <strong>Samagra / SSSM ID:</strong> {s?.sssmId || '—'}
              </span>
              <span>
                <strong>TC Book / Serial No.:</strong> {refNo}
              </span>
            </div>

            <table className="w-full border-collapse text-xs">
              <tbody>
                {[
                  ['1. Name of Student (विद्यार्थी का नाम)', studentFullName],
                  ["2. Father's / Guardian's Name (पिता का नाम)", s?.fatherName || '—'],
                  ["3. Mother's Name (माता का नाम)", s?.motherName || '—'],
                  ['4. Nationality & Caste / Category (राष्ट्रीयता व जाति)', `Indian / ${s?.caste || 'General'}`],
                  ['5. Date of Birth (According to Scholar Register)', `${formatDateDMY(s?.dob)} (${dobToWords(s?.dob || '')})`],
                  ['6. Class in which student last studied (अंतिम अध्ययनरत कक्षा)', `${s?.className || '—'} (Section ${s?.section || 'A'})`],
                  ['7. School / Board Annual Examination last taken & Result', tcLastResult],
                  ['8. Whether qualified for promotion to higher class', 'Yes — Promoted (अगली कक्षा हेतु पात्र)'],
                  ['9. Date of Admission in School (प्रवेश दिनांक)', formatDateDMY(s?.admissionDate, 'As per Scholar Register')],
                  ['10. Total Working Days & Attendance Present', tcAttendanceDays],
                  ['11. Month up to which school fee dues have been paid', feeStats.pendingFee === 0 ? 'All Dues Cleared (पूर्ण शुल्क जमा)' : `Pending Balance: ${formatCurrency(feeStats.pendingFee)}`],
                  ['12. Date of leaving the school (विद्यालय छोड़ने की तिथि)', formatDateDMY(tcLeavingDate)],
                  ['13. Reason for leaving the school (छोड़ने का कारण)', tcReason],
                  ['14. General Conduct & Moral Character (सामान्य आचरण)', tcConduct],
                ].map(([label, val], idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold w-[52%]">
                      {label}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-bold text-slate-900">
                      {val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="text-[11px] italic text-slate-600 pt-1">
              Certified that the above information is in accordance with the official Scholar Register
              maintained by {schoolName}.
            </p>
          </div>
        );

      case 'character':
        return (
          <div className="space-y-5 py-2 text-[14px] leading-8 text-justify">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-4">
                {(!isHi || isBi) && (
                  <p>
                    This is to certify that <strong>{studentFullName}</strong>, Son/Daughter of
                    Shri <strong>{s?.fatherName || '________________'}</strong> and Smt.{' '}
                    <strong>{s?.motherName || '________________'}</strong>, Admission No.{' '}
                    <strong>{s?.admissionNo || '____'}</strong>, was a bonafide student of Class{' '}
                    <strong>{s?.className || '____'}</strong> of <strong>{schoolName}</strong>{' '}
                    during the academic session <strong>{activeSession}</strong>.
                  </p>
                )}
                {(!isHi || isBi) && (
                  <p>
                    During his/her stay in this institution, his/her conduct, discipline, and moral
                    character have been found to be <strong>{tcConduct}</strong>. To the best of
                    my knowledge, he/she has not been involved in any undesirable activity.
                  </p>
                )}
                {(isHi || isBi) && (
                  <p className={isBi ? 'text-[13px] text-slate-700 leading-7' : ''}>
                    प्रमाणित किया जाता है कि <strong>{studentFullName}</strong>, पिता श्री{' '}
                    <strong>{s?.fatherName || '________________'}</strong> (प्रवेश क्रमांक:{' '}
                    <strong>{s?.admissionNo || '____'}</strong>), कक्षा{' '}
                    <strong>{s?.className || '____'}</strong> सत्र <strong>{activeSession}</strong>{' '}
                    का/की नियमित विद्यार्थी रहा/रही है। विद्यालय अध्ययन काल में इनका चरित्र एवं
                    आचरण <strong>{tcConduct}</strong> रहा है। हम इनके उज्ज्वल भविष्य की कामना करते हैं।
                  </p>
                )}
              </div>
              {config.showStudentPhoto && (
                <div className="w-24 h-28 border-2 border-slate-400 rounded flex items-center justify-center shrink-0 overflow-hidden bg-slate-50">
                  {studentPhoto ? (
                    <img
                      src={studentPhoto}
                      alt={studentFullName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[10px] text-slate-400 text-center px-1">Student Photo</span>
                  )}
                </div>
              )}
            </div>
          </div>
        );

      case 'dob':
        return (
          <div className="space-y-4 text-[13.5px] leading-7">
            <p className="text-justify">
              This is to certify that as per the official Scholar Admission Register maintained by{' '}
              <strong>{schoolName}</strong>, the Date of Birth of the undermentioned student is
              recorded as follows:
            </p>
            <table className="w-full border-collapse text-xs">
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold w-[40%]">
                    Student Full Name (विद्यार्थी का नाम)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-bold">{studentFullName}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Father&apos;s Name (पिता का नाम)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-bold">
                    {s?.fatherName || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Mother&apos;s Name (माता का नाम)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-bold">
                    {s?.motherName || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Scholar / Admission No. & Class
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-bold">
                    {s?.admissionNo || '—'} · {s?.className || '—'} ({s?.section || 'A'})
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Date of Birth in Figures (अंकों में)
                  </td>
                  <td
                    className="border border-slate-300 px-3 py-2 font-extrabold text-sm"
                    style={{ color: palette.primary }}
                  >
                    {formatDateDMY(s?.dob)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Date of Birth in Words (शब्दों में)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-bold">
                    {dobToWords(s?.dob || '')}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Samagra ID / Aadhar No.
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-mono">
                    SSSM: {s?.sssmId || '—'} | Aadhar: {s?.aadharNo || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="text-xs text-slate-600">
              Issued on parent request for: <strong>{docPurpose}</strong>.
            </p>
          </div>
        );

      case 'fee_paid': {
        const studentReceipts = financeData.feeRecords.filter(
          (r) => r.studentId === s?.id && (!r.academicYear || r.academicYear === activeSession)
        );
        return (
          <div className="space-y-4 text-[13px] leading-relaxed">
            <p className="text-justify">
              This is to certify that <strong>{studentFullName}</strong>, S/o / D/o Shri{' '}
              <strong>{s?.fatherName || '________'}</strong>, Admission No.{' '}
              <strong>{s?.admissionNo || '____'}</strong>, studying in Class{' '}
              <strong>{s?.className || '____'}</strong> (Village Category:{' '}
              <strong>{getStudentVillage(s)}</strong>) has paid the following school fees during the
              academic session <strong>{activeSession}</strong>:
            </p>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="border border-slate-300 rounded p-2.5 bg-slate-50">
                <div className="text-[10px] font-semibold text-slate-500">Annual Category Fee</div>
                <div className="text-base font-extrabold font-mono text-slate-900">
                  {formatCurrency(feeStats.annualFee)}
                </div>
              </div>
              <div className="border border-emerald-300 rounded p-2.5 bg-emerald-50/60">
                <div className="text-[10px] font-semibold text-emerald-700">Total Fee Paid</div>
                <div className="text-base font-extrabold font-mono text-emerald-800">
                  {formatCurrency(feeStats.paidFee)}
                </div>
              </div>
              <div className="border border-rose-300 rounded p-2.5 bg-rose-50/60">
                <div className="text-[10px] font-semibold text-rose-700">Pending Balance</div>
                <div className="text-base font-extrabold font-mono text-rose-800">
                  {formatCurrency(feeStats.pendingFee)}
                </div>
              </div>
            </div>

            <table className="w-full border-collapse text-xs">
              <thead>
                <tr style={{ backgroundColor: palette.accentBg }}>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Receipt No.</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Payment Date</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Fee Type / Mode</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                {studentReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="border border-slate-300 px-3 py-3 text-center text-slate-500">
                      No fee receipts recorded for this student in {activeSession} yet.
                    </td>
                  </tr>
                ) : (
                  studentReceipts.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">{r.receiptNo}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{formatDateDMY(r.paymentDate)}</td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        {r.feeType} ({r.paymentMode})
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                        {formatCurrency(r.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <p className="text-xs text-slate-600">
              This certificate is issued for Income Tax / Tuition Fee Reimbursement / Office Record purposes.
            </p>
          </div>
        );
      }

      case 'merit':
        return (
          <div className="text-center space-y-5 py-4 px-4">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">
              PROUDLY PRESENTED TO · सादर प्रदान किया जाता है
            </p>
            <div className="py-2">
              <p
                className="text-3xl sm:text-4xl font-extrabold tracking-wide"
                style={{ color: palette.primary }}
              >
                {studentFullName}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                S/o · D/o Shri <strong>{s?.fatherName || '________________'}</strong> · Class{' '}
                <strong>
                  {s?.className || '____'} ({s?.section || 'A'})
                </strong>
              </p>
            </div>
            <div
              className="inline-block px-6 py-2 rounded-lg border-2"
              style={{
                borderColor: palette.secondary,
                backgroundColor: palette.accentBg,
              }}
            >
              <p
                className="text-base sm:text-lg font-extrabold tracking-wider uppercase"
                style={{ color: palette.secondary }}
              >
                {meritRank}
              </p>
            </div>
            <div className="max-w-2xl mx-auto space-y-2 text-[14px] leading-7 text-slate-700">
              <p>
                in <strong>{meritEventName}</strong> held at <strong>{schoolName}</strong> during
                the Academic Session <strong>{activeSession}</strong>.
              </p>
              <p className="italic text-slate-600">{meritRemarks}</p>
            </div>
          </div>
        );

      case 'nodues':
        return (
          <div className="space-y-4 text-[13px]">
            <p className="text-justify leading-6">
              This is to certify that <strong>{studentFullName}</strong>, S/o / D/o Shri{' '}
              <strong>{s?.fatherName || '________'}</strong>, Class{' '}
              <strong>{s?.className || '____'}</strong> (Adm No:{' '}
              <strong>{s?.admissionNo || '____'}</strong>, Village:{' '}
              <strong>{getStudentVillage(s)}</strong>) has cleared all departmental dues for session{' '}
              <strong>{activeSession}</strong> as verified below:
            </p>

            <table className="w-full border-collapse text-xs">
              <thead>
                <tr style={{ backgroundColor: palette.accentBg }}>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Department / विभाग</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Clearance Status</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">In-Charge Signature</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    '1. Accounts & Tuition Fee Office',
                    feeStats.pendingFee === 0
                      ? 'NO DUES (All Paid)'
                      : `Pending: ${formatCurrency(feeStats.pendingFee)}`,
                  ],
                  ['2. School Transport / Bus Dept.', `Route: ${getStudentVillage(s)} — Cleared`],
                  ['3. School Library & Text Books', 'All Issued Books Returned / Cleared'],
                  ['4. Science / Computer Lab & Sports', 'No Pending Damage / Dues'],
                  ['5. Class Teacher Clearance', `Class ${s?.className || '____'} — Verified`],
                ].map(([dept, status], idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2.5 py-2.5 font-semibold">{dept}</td>
                    <td className="border border-slate-300 px-2.5 py-2.5 font-bold">{status}</td>
                    <td className="border border-slate-300 px-2.5 py-2.5 text-slate-400">
                      ____________________
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'admission_form': {
        const blank = admissionFormMode === 'BLANK';
        return (
          <div className="space-y-3 text-xs">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 grid grid-cols-2 gap-2">
                <div className="border border-slate-300 p-2">
                  <span className="text-[10px] text-slate-500 block">Admission No. (Office Use)</span>
                  <span className="font-bold">{blank ? '________________' : s?.admissionNo || '—'}</span>
                </div>
                <div className="border border-slate-300 p-2">
                  <span className="text-[10px] text-slate-500 block">Academic Session</span>
                  <span className="font-bold">{activeSession}</span>
                </div>
                <div className="border border-slate-300 p-2">
                  <span className="text-[10px] text-slate-500 block">Class Applying For</span>
                  <span className="font-bold">{blank ? '________________' : s?.className || '—'}</span>
                </div>
                <div className="border border-slate-300 p-2">
                  <span className="text-[10px] text-slate-500 block">Village / Bus Route Category</span>
                  <span className="font-bold">{blank ? '________________' : getStudentVillage(s)}</span>
                </div>
              </div>
              <div className="w-24 h-28 border-2 border-dashed border-slate-400 flex items-center justify-center shrink-0 overflow-hidden bg-slate-50">
                {!blank && config.showStudentPhoto && studentPhoto ? (
                  <img
                    src={studentPhoto}
                    alt={studentFullName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-[10px] text-slate-400 text-center px-1">
                    Paste Student Photo
                  </span>
                )}
              </div>
            </div>

            <table className="w-full border-collapse">
              <tbody>
                {[
                  ['Student Full Name (छात्र का नाम)', blank ? '' : studentFullName, 'Gender / लिंग', blank ? '' : s?.gender || ''],
                  ['Date of Birth (जन्म तिथि)', blank ? '' : s?.dob || '', 'Blood Group', blank ? '' : s?.bloodGroup || ''],
                  ["Father's Name (पिता का नाम)", blank ? '' : s?.fatherName || '', "Mother's Name (माता का नाम)", blank ? '' : s?.motherName || ''],
                  ['Mobile / WhatsApp No.', blank ? '' : s?.guardianPhone || '', 'Caste / Category', blank ? '' : s?.caste || ''],
                  ['Samagra / SSSM ID', blank ? '' : s?.sssmId || '', 'Aadhar Number', blank ? '' : s?.aadharNo || ''],
                  ['Bank Account No.', blank ? '' : s?.bankAccountNo || '', 'IFSC Code', blank ? '' : s?.ifscCode || ''],
                  ['Previous School Name', blank ? '' : s?.previousSchool || '', 'Admission Date', blank ? '' : s?.admissionDate || issueDate],
                ].map((row, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2 py-1.5 font-semibold w-[25%]">
                      {row[0]}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold w-[25%]">
                      {row[1] || '\u00A0'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-semibold w-[23%]">
                      {row[2]}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold w-[27%]">
                      {row[3] || '\u00A0'}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                    Residential Address (पता)
                  </td>
                  <td colSpan={3} className="border border-slate-300 px-2 py-1.5 font-bold">
                    {blank ? '\u00A0' : s?.address || getStudentVillage(s)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="border border-slate-300 p-2.5 bg-transparent space-y-1">
              <p className="font-bold text-[11px]">
                Documents Attached Checklist (संलग्न दस्तावेज़):
              </p>
              <div className="grid grid-cols-4 gap-1.5 text-[10.5px]">
                {[
                  'Birth Certificate',
                  'Aadhar Card',
                  'Samagra (SSSM) ID',
                  'Previous TC',
                  'Last Marksheet',
                  '2 Passport Photos',
                  'Bank Passbook',
                  'Caste Certificate',
                ].map((d) => (
                  <span key={d}>☐ {d}</span>
                ))}
              </div>
            </div>

            <div className="pt-2 text-[11px] flex justify-between items-end">
              <p className="max-w-[65%] text-slate-600">
                <strong>Parent Declaration:</strong> I declare that all details provided above are
                true and I agree to abide by the rules, discipline, and fee schedule of {schoolName}.
              </p>
              <div className="text-center min-w-[140px]">
                <div className="border-t border-slate-600 pt-1 font-bold">
                  Parent / Guardian Signature
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'letterhead':
        if (letterMode === 'BLANK') {
          return <div className="min-h-[540px]" />;
        }
        return (
          <div className="space-y-4 text-[13.5px] leading-7">
            <div className="whitespace-pre-line font-semibold text-slate-800">
              <span className="text-xs text-slate-500 block font-normal">To / प्रति,</span>
              {letterTo}
            </div>
            <div
              className="p-2.5 rounded border text-sm font-bold"
              style={{
                backgroundColor: palette.accentBg,
                borderColor: palette.lightBorder,
                color: palette.primary,
              }}
            >
              Subject / विषय: {letterSubject}
            </div>
            <div className="whitespace-pre-line text-justify min-h-[260px]">{letterBody}</div>
          </div>
        );

      case 'circular':
        return (
          <div className="space-y-6">
            {Array.from({ length: circularCutCopies }).map((_, copyIdx) => (
              <div
                key={copyIdx}
                className={
                  copyIdx > 0 ? 'pt-5 border-t-2 border-dashed border-slate-400 space-y-3' : 'space-y-3'
                }
              >
                {copyIdx > 0 && (
                  <p className="text-center text-[10px] font-mono text-slate-400">
                    ✂ CUT HERE — SECOND PARENT COPY
                  </p>
                )}
                <div
                  className="p-2.5 text-center font-extrabold text-sm rounded border"
                  style={{
                    backgroundColor: palette.accentBg,
                    borderColor: palette.secondary,
                    color: palette.primary,
                  }}
                >
                  {circularTitle}
                </div>
                <div className="whitespace-pre-line text-[13px] leading-7 text-justify">
                  {circularBody}
                </div>
                <div className="flex justify-between text-xs pt-2 text-slate-600">
                  <span>
                    <strong>Issued By:</strong> School Administration, {schoolName}
                  </span>
                  <span>
                    <strong>Parent Acknowledgement Sign:</strong> ______________________
                  </span>
                </div>
              </div>
            ))}
          </div>
        );

      case 'fee_demand':
        return (
          <div className="space-y-4 text-[13px] leading-relaxed">
            <p>
              <strong>Dear Parent / प्रिय अभिभावक Shri {s?.fatherName || '________________'},</strong>
            </p>
            <p className="text-justify">
              This is a polite reminder regarding the pending school fees for your ward{' '}
              <strong>{studentFullName}</strong> studying in Class{' '}
              <strong>
                {s?.className || '____'} ({s?.section || 'A'})
              </strong>{' '}
              (Adm No: <strong>{s?.admissionNo || '____'}</strong>, Village Category:{' '}
              <strong>{getStudentVillage(s)}</strong>) for the academic session{' '}
              <strong>{activeSession}</strong>.
            </p>
            <table className="w-full border-collapse text-xs">
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Annual Class & Village Category Fee ({getStudentVillage(s)})
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold">
                    {formatCurrency(feeStats.annualFee)}
                  </td>
                </tr>
                <tr className="bg-amber-50/70">
                  <td className="border border-slate-300 px-3 py-2 font-semibold text-amber-950">
                    Old / Previous Session Dues (पिछला बकाया)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold text-amber-900">
                    {formatCurrency(feeStats.prevDues)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Scholarship / Sibling Discount (छूट)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono text-emerald-700">
                    - {formatCurrency(feeStats.discount)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    Amount Already Paid (जमा राशि)
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono text-emerald-700 font-bold">
                    {formatCurrency(feeStats.paidFee)}
                  </td>
                </tr>
                <tr style={{ backgroundColor: palette.accentBg }}>
                  <td
                    className="border border-slate-300 px-3 py-2 font-extrabold"
                    style={{ color: palette.secondary }}
                  >
                    NET PAYABLE BALANCE DUE (कुल शेष देय राशि)
                  </td>
                  <td
                    className="border border-slate-300 px-3 py-2 text-right font-mono font-extrabold text-sm"
                    style={{ color: palette.secondary }}
                  >
                    {formatCurrency(feeStats.pendingFee)}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="text-justify">
              Kindly deposit the balance amount at the School Fee Counter on or before{' '}
              <strong>{feeDueDate}</strong> and collect the official computerized receipt. कृपया{' '}
              <strong>{feeDueDate}</strong> तक विद्यालय कार्यालय में शेष शुल्क जमा कर रसीद प्राप्त
              करें। यदि भुगतान पहले ही कर दिया है तो कृपया इस सूचना को अनदेखा करें।
            </p>
          </div>
        );

      case 'warning':
        return (
          <div className="space-y-4 text-[13.5px] leading-7 text-justify">
            <p>
              <strong>To:</strong> Shri <strong>{s?.fatherName || '________________'}</strong>{' '}
              (Father/Guardian of <strong>{studentFullName}</strong>, Class{' '}
              <strong>{s?.className || '____'}</strong>, Adm No: {s?.admissionNo || '____'})
            </p>
            <p>
              <strong>Subject:</strong> Official Notice Regarding Student Attendance / Discipline
            </p>
            <p>
              Dear Parent, it is brought to your urgent notice that your ward{' '}
              <strong>{studentFullName}</strong> has been observed for:{' '}
              <strong>{warningReason}</strong>.
            </p>
            <p>
              Regular attendance and good discipline are essential for academic excellence and
              examination eligibility. You are kindly requested to meet the Principal / Class
              Teacher at the school office within 3 working days along with your ward.
            </p>
            <p className="text-xs text-slate-700">
              प्रिय अभिभावक, कृपया आगामी 3 कार्य दिवसों में विद्यालय कार्यालय में उपस्थित होकर
              प्राचार्य / कक्षा शिक्षक से संपर्क करें।
            </p>
          </div>
        );

      case 'invitation':
        return (
          <div className="text-center space-y-5 py-4 px-4">
            <p
              className="text-xs font-bold uppercase tracking-[0.22em]"
              style={{ color: palette.secondary }}
            >
              CORDIAL INVITATION · सादर आमंत्रण
            </p>
            <p className="text-sm text-slate-700">
              The Management, Principal, Staff & Students of <strong>{schoolName}</strong> cordially
              invite
            </p>
            <p className="text-lg font-extrabold" style={{ color: palette.primary }}>
              {eventGuest}
            </p>
            <p className="text-sm text-slate-700">to grace the auspicious occasion of</p>
            <div
              className="py-3 px-6 rounded-lg border-2 inline-block"
              style={{
                borderColor: palette.secondary,
                backgroundColor: palette.accentBg,
              }}
            >
              <h3
                className="text-xl font-extrabold tracking-wide"
                style={{ color: palette.primary }}
              >
                {eventTitle}
              </h3>
            </div>
            <div className="max-w-md mx-auto grid grid-cols-2 gap-3 text-xs text-left pt-2">
              <div className="border border-slate-300 rounded p-2.5 bg-slate-50">
                <span className="text-slate-500 block text-[10px]">Date / दिनांक</span>
                <span className="font-bold text-slate-900">{eventDate}</span>
              </div>
              <div className="border border-slate-300 rounded p-2.5 bg-slate-50">
                <span className="text-slate-500 block text-[10px]">Time / समय</span>
                <span className="font-bold text-slate-900">{eventTime}</span>
              </div>
              <div className="col-span-2 border border-slate-300 rounded p-2.5 bg-slate-50">
                <span className="text-slate-500 block text-[10px]">Venue / स्थान</span>
                <span className="font-bold text-slate-900">{eventVenue}</span>
              </div>
            </div>
            <p className="text-xs italic text-slate-600">
              Your gracious presence will encourage and motivate our students. आपकी गरिमामयी
              उपस्थिति सादर प्रार्थनीय है।
            </p>
          </div>
        );

      case 'appointment':
        return (
          <div className="space-y-4 text-[13.5px] leading-7 text-justify">
            <p>
              <strong>To,</strong>
              <br />
              <strong>{tch?.name || '________________________'}</strong>
              <br />
              Mobile: {tch?.phone || '____________'} | Qualification:{' '}
              {tch?.qualification || 'Graduate / B.Ed.'}
            </p>
            <p className="font-bold">
              Subject: Letter of Appointment as{' '}
              <span className="underline">{tch?.designation || 'Assistant Teacher'}</span>
            </p>
            <p>
              Dear <strong>{tch?.name || 'Sir/Madam'}</strong>,
            </p>
            <p>
              With reference to your application and subsequent interview, the management of{' '}
              <strong>{schoolName}</strong> is pleased to offer you an appointment as{' '}
              <strong>{tch?.designation || 'Teacher'}</strong> effective from{' '}
              <strong>{tch?.joiningDate || issueDate}</strong> on a consolidated monthly
              remuneration of{' '}
              <strong>{formatCurrency(Number(tch?.salary || staffBasicPay || 0))}</strong>.
            </p>
            <ul className="list-disc pl-6 space-y-1 text-xs">
              <li>
                Assigned Subjects:{' '}
                <strong>{(tch?.subjects || []).join(', ') || 'As allotted by Principal'}</strong>
              </li>
              <li>
                Assigned Classes:{' '}
                <strong>
                  {(tch?.assignedClasses || []).join(', ') || 'As per school timetable'}
                </strong>
              </li>
              <li>
                You shall abide by the discipline, punctuality, and academic standards of the
                institution.
              </li>
              <li>
                One month prior written notice is required from either side in case of resignation.
              </li>
            </ul>
            <p className="text-xs text-slate-600">
              Please sign and return the duplicate copy of this letter as token of your acceptance.
            </p>
          </div>
        );

      case 'experience':
        return (
          <div className="space-y-4 text-[13.5px] leading-8 text-justify py-2">
            <p className="text-center font-bold uppercase tracking-widest text-xs text-slate-500">
              TO WHOMSOEVER IT MAY CONCERN
            </p>
            <p>
              This is to certify that <strong>{tch?.name || '________________________'}</strong>{' '}
              (Employee ID: <strong>{tch?.employeeId || tch?.id || '—'}</strong>) has served in{' '}
              <strong>{schoolName}</strong> as{' '}
              <strong>{tch?.designation || 'Teacher'}</strong> from{' '}
              <strong>{tch?.joiningDate || 'Session Start'}</strong> to{' '}
              <strong>{staffRelievingDate}</strong>.
            </p>
            <p>
              During his/her tenure with our institution, he/she taught{' '}
              <strong>{(tch?.subjects || []).join(', ') || 'Assigned Academic Subjects'}</strong>{' '}
              to classes{' '}
              <strong>{(tch?.assignedClasses || []).join(', ') || 'Primary / Middle Classes'}</strong>.
            </p>
            <p>
              We found him/her sincere, hardworking, punctual, and dedicated towards student
              welfare and academic excellence. He/She bears an exemplary moral character. We wish
              him/her all the very best in future endeavors.
            </p>
          </div>
        );

      case 'salary_slip': {
        const basic = Number(staffBasicPay || tch?.salary || 0);
        const allow = Number(staffAllowance || 0);
        const ded = Number(staffDeduction || 0);
        const net = Math.max(0, basic + allow - ded);
        return (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 border border-slate-300 p-3 bg-transparent">
              <div>
                <span className="text-slate-500">Employee Name:</span>{' '}
                <strong className="text-slate-900">{tch?.name || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Salary Month:</span>{' '}
                <strong className="text-slate-900">{staffSalaryMonth}</strong>
              </div>
              <div>
                <span className="text-slate-500">Designation:</span>{' '}
                <strong>{tch?.designation || 'Teacher'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Employee ID / Phone:</span>{' '}
                <strong className="font-mono">
                  {tch?.employeeId || '—'} · {tch?.phone || '—'}
                </strong>
              </div>
            </div>

            <table className="w-full border-collapse">
              <thead>
                <tr style={{ backgroundColor: palette.accentBg }}>
                  <th className="border border-slate-300 px-3 py-2 text-left">Earnings (आय)</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Amount (₹)</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Deductions (कटौती)</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-3 py-2">Basic Monthly Salary</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {formatCurrency(basic)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">Leave / Advance Deduction</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {formatCurrency(ded)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-2">Extra Duty / Allowance / Bonus</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {formatCurrency(allow)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">Other Deductions</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">₹0</td>
                </tr>
                <tr className="font-bold">
                  <td className="border border-slate-300 px-3 py-2">Gross Earnings</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {formatCurrency(basic + allow)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">Total Deductions</td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {formatCurrency(ded)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div
              className="p-3 rounded border flex items-center justify-between"
              style={{
                backgroundColor: palette.accentBg,
                borderColor: palette.primary,
              }}
            >
              <span className="font-bold text-sm" style={{ color: palette.primary }}>
                NET SALARY PAID (शुद्ध देय वेतन)
              </span>
              <span
                className="font-mono font-extrabold text-lg"
                style={{ color: palette.primary }}
              >
                {formatCurrency(net)}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Receiver&apos;s Signature (कर्मचारी के हस्ताक्षर): ________________________
            </p>
          </div>
        );
      }

      default:
        return null;
    }
  };

  // Render Bulk Print Sheets
  const renderBulkPreviewContent = () => {
    const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School';

    if (bulkStudents.length === 0) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No students match the selected Class / Village filter.
        </div>
      );
    }

    const bulkGridMeta = getMultiUpGridMeta(bulkOrientation, bulkPerPage);
    const bulkPaperSize: DocumentPaperSize =
      bulkOrientation === 'LANDSCAPE' ? 'A4_LANDSCAPE' : 'A4_PORTRAIT';

    const idCardDesign: DocumentIdCardDesign = config.idCardDesign || 'ROYAL_CREST';
    const cardLogoScale = Math.min(1.5, Math.max(0.6, (config.logoZoomPct ?? 100) / 100));
    const cardBannerScale = Math.min(1.4, Math.max(0.65, (config.bannerZoomPct ?? 100) / 100));
    const cardLogoOpacity = Math.min(1, Math.max(0.2, config.headerLogoOpacity ?? 1));
    const cardTransparent = config.logoTransparentBlend !== false;
    const cardLogoMode: DocumentLogoBannerMode = config.logoBannerMode || 'CREST_AND_BANNER';

    const renderCompactCardHeaderBrand = (rightBadgeNode: React.ReactNode, darkHeader = false) => {
      const crestPx = Math.round(34 * cardLogoScale);
      const bannerH = Math.round(42 * cardBannerScale);
      return (
        <div
          className={`relative z-10 px-2.5 py-1.5 flex items-center justify-between gap-2 ${
            darkHeader
              ? 'bg-gradient-to-r from-[#0B1D51] via-[#1E3A8A] to-[#D90429] text-white border-b border-amber-400'
              : 'bg-white/95 border-b border-amber-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1" style={{ opacity: cardLogoOpacity }}>
            {config.showLogo && cardLogoMode !== 'BANNER_ONLY' && (
              <img
                src={logoSrc}
                alt="School Crest"
                style={{ width: `${crestPx}px`, height: `${crestPx}px` }}
                className={`rounded-full object-contain bg-white border border-amber-400 p-0.5 shrink-0 ${
                  cardTransparent && !darkHeader ? 'mix-blend-multiply' : ''
                }`}
                referrerPolicy="no-referrer"
              />
            )}
            {cardLogoMode === 'CREST_AND_TEXT' || cardLogoMode === 'DUAL_CREST_TEXT' || darkHeader ? (
              <div className="min-w-0 flex-1 leading-tight">
                <div
                  className={`font-black text-[11px] sm:text-xs uppercase truncate ${
                    darkHeader ? 'text-amber-300' : 'text-[#0B1D51]'
                  }`}
                >
                  {schoolName}
                </div>
                <div
                  className={`text-[8.5px] font-bold truncate ${
                    darkHeader ? 'text-white/90' : 'text-[#D90429]'
                  }`}
                >
                  मदनी मेमोरियल पब्लिक स्कूल, नागोरा (बदनावर, धार)
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1 flex items-center">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={schoolName}
                  style={{ height: `${bannerH}px` }}
                  className={`w-full max-w-full object-contain object-left ${
                    cardTransparent ? 'mix-blend-multiply' : ''
                  }`}
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
          {rightBadgeNode}
        </div>
      );
    };

    if (bulkFormat === 'BULK_ID_CARDS') {
      const studentPages = chunkItemsForPages(bulkStudents, bulkPerPage);
      return (
        <div className="space-y-6">
          {studentPages.map((pageStudents, pageIdx) => (
            <div
              key={pageIdx}
              data-precomposed-sheet="true"
              className={`mmps-a4-page-sheet ${
                pageIdx < studentPages.length - 1 ? 'mmps-page-break' : ''
              }`}
            >
              <DocumentPaperCanvas
                config={{ ...config, headerLayout: 'COMPACT', paperSize: bulkPaperSize }}
                settings={coreDirectory.settings}
                logoSrc={logoSrc}
                refNo={`ID-BATCH-${bulkClassFilter}-P${pageIdx + 1}`}
                issueDate={issueDate}
                docTitleEn={`Royal Student Identity Cards Sheet — ${bulkClassFilter} (Page ${pageIdx + 1}/${studentPages.length} · ${bulkPerPage}/A4)`}
                docTitleHi="शाही छात्र पहचान पत्र शीट"
                compactMode
                hideFooter
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${bulkGridMeta.columns}, minmax(0, 1fr))`,
                    gap: '12px',
                  }}
                >
                  {pageStudents.map((s) => {
                    const photo = resolveMediaUri(s.photoUrl, mediaCache, '');
                    const isModern = idCardDesign === 'MODERN_GRADIENT';
                    const isTricolor = idCardDesign === 'TRICOLOR_RIBBON';
                    const isMinimal = idCardDesign === 'CLASSIC_MINIMAL';
                    return (
                      <div
                        key={s.id}
                        className={`mmps-multi-up-cell relative border-2 rounded-xl overflow-hidden break-inside-avoid shadow-xs ${
                          isMinimal ? 'bg-white' : 'doc-guilloche-blue'
                        }`}
                        style={{
                          borderColor: isTricolor ? '#FF9933' : palette.primary,
                          boxShadow: isMinimal
                            ? 'none'
                            : isTricolor
                            ? 'inset 0 0 0 2px #FFFFFF, inset 0 0 0 3.5px #138808'
                            : 'inset 0 0 0 2px #FFFDF7, inset 0 0 0 3.5px #F59E0B',
                        }}
                      >
                        {config.watermarkMode !== 'NONE' && (
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                            <img
                              src={logoSrc}
                              alt=""
                              style={{ opacity: config.watermarkOpacity }}
                              className="w-28 h-28 object-contain rounded-full mix-blend-multiply"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        <div
                          className="h-1.5 relative z-10"
                          style={{
                            background: isTricolor
                              ? 'linear-gradient(90deg, #FF9933 0%, #FFFFFF 50%, #138808 100%)'
                              : `linear-gradient(90deg, ${palette.secondary}, #F59E0B, ${palette.primary})`,
                          }}
                        />
                        {renderCompactCardHeaderBrand(
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase shrink-0 ${
                              isModern
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-[#0B1D51] text-amber-200'
                            }`}
                          >
                            ID · {activeSession}
                          </span>,
                          isModern
                        )}
                        <div className="relative z-10 p-2.5 flex items-center gap-2.5">
                          <div
                            className={`w-16 h-20 border-2 overflow-hidden bg-white flex items-center justify-center shrink-0 ${
                              isModern ? 'rounded-full w-17 h-17' : 'rounded-lg'
                            }`}
                            style={{ borderColor: palette.secondary }}
                          >
                            {photo ? (
                              <img
                                src={photo}
                                alt={s.firstName}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="text-xs font-black text-[#0018A8]">
                                {s.firstName[0]}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-[10px] leading-4 space-y-0.5">
                            <div
                              className="font-black text-xs truncate uppercase"
                              style={{ color: palette.primary }}
                            >
                              {s.firstName} {s.lastName}
                            </div>
                            <div>
                              <span
                                className="inline-block px-1.5 py-0.2 rounded text-white font-black text-[9.5px]"
                                style={{ backgroundColor: palette.secondary }}
                              >
                                {s.className}-{s.section}
                              </span>{' '}
                              · Adm: <strong className="font-mono">{s.admissionNo}</strong>
                            </div>
                            <div className="truncate font-semibold text-slate-800">
                              Father: {s.fatherName || '—'}
                            </div>
                            <div className="truncate font-semibold text-[#0018A8]">
                              Village: {getStudentVillage(s)}
                            </div>
                            <div className="font-mono font-bold text-slate-800">
                              Mob: {s.guardianPhone || '—'}
                            </div>
                          </div>
                          <div className="shrink-0 p-1 bg-white border border-slate-300 rounded-lg">
                            <QRCodeSVG value={s.qrCodeToken || s.admissionNo || s.id} size={46} />
                          </div>
                        </div>
                        <div
                          className="relative z-10 text-center py-0.5 px-2 text-[8.5px] font-bold text-amber-200"
                          style={{
                            backgroundColor: isTricolor ? '#138808' : palette.primary,
                          }}
                        >
                          Official Student Identity Card · Principal Sign &amp; Seal Verified
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DocumentPaperCanvas>
            </div>
          ))}
        </div>
      );
    }

    if (bulkFormat === 'BULK_ATTENDANCE_REGISTER') {
      const days = Array.from({ length: 31 }, (_, i) => i + 1);
      return (
        <div className="mmps-a4-page-sheet" data-precomposed-sheet="true">
          <DocumentPaperCanvas
            config={{ ...config, paperSize: 'A4_LANDSCAPE' }}
            settings={coreDirectory.settings}
            logoSrc={logoSrc}
            refNo={`ATT-${bulkClassFilter}`}
            issueDate={issueDate}
            docTitleEn={`Monthly Attendance Register — ${bulkClassFilter} (${bulkMonthLabel})`}
            docTitleHi="मासिक उपस्थिति रजिस्टर"
            compactMode
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[9px] bg-transparent">
                <thead>
                  <tr>
                    <th className="border border-slate-400 px-1 py-1">Roll</th>
                    <th className="border border-slate-400 px-1.5 py-1 text-left min-w-[115px]">
                      Student Name
                    </th>
                    <th className="border border-slate-400 px-1 py-1 text-left">Village</th>
                    {days.map((d) => (
                      <th key={d} className="border border-slate-400 px-0.5 py-1 text-center w-4">
                        {d}
                      </th>
                    ))}
                    <th className="border border-slate-400 px-1 py-1 text-center">P</th>
                    <th className="border border-slate-400 px-1 py-1 text-center">A</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="border border-slate-300 px-1 py-1 text-center font-mono">
                        {s.rollNo || idx + 1}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 font-semibold truncate">
                        {s.firstName} {s.lastName}
                      </td>
                      <td className="border border-slate-300 px-1 py-1 truncate max-w-[60px]">
                        {getStudentVillage(s)}
                      </td>
                      {days.map((d) => (
                        <td key={d} className="border border-slate-300 px-0.5 py-1" />
                      ))}
                      <td className="border border-slate-300 px-1 py-1" />
                      <td className="border border-slate-300 px-1 py-1" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DocumentPaperCanvas>
        </div>
      );
    }

    if (bulkFormat === 'BULK_CLASS_ROSTER') {
      return (
        <div className="mmps-a4-page-sheet" data-precomposed-sheet="true">
          <DocumentPaperCanvas
            config={{ ...config, paperSize: bulkPaperSize }}
            settings={coreDirectory.settings}
            logoSrc={logoSrc}
            refNo={`ROSTER-${bulkClassFilter}`}
            issueDate={issueDate}
            docTitleEn={`Class Student Directory & Marks Sheet — ${bulkClassFilter}`}
            docTitleHi="कक्षावार छात्र सूची एवं अंक पत्रक"
            compactMode
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[10.5px] bg-transparent">
                <thead>
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5">#</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Adm No.</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Student Name</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Father Name</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Village</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Phone</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">SSSM ID</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center w-20">
                      Marks / Sign
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bulkStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                        {s.rollNo || idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">
                        {s.admissionNo}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold">
                        {s.firstName} {s.lastName}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">{s.fatherName}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{getStudentVillage(s)}</td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">
                        {s.guardianPhone}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">
                        {s.sssmId || '—'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DocumentPaperCanvas>
        </div>
      );
    }

    if (bulkFormat === 'BULK_FEE_SLIPS') {
      const studentPages = chunkItemsForPages(bulkStudents, bulkPerPage);
      return (
        <div className="space-y-6">
          {studentPages.map((pageStudents, pageIdx) => (
            <div
              key={pageIdx}
              data-precomposed-sheet="true"
              className={`mmps-a4-page-sheet ${
                pageIdx < studentPages.length - 1 ? 'mmps-page-break' : ''
              }`}
            >
              <DocumentPaperCanvas
                config={{ ...config, headerLayout: 'COMPACT', paperSize: bulkPaperSize }}
                settings={coreDirectory.settings}
                logoSrc={logoSrc}
                refNo={`FEESLIP-${bulkClassFilter}-P${pageIdx + 1}`}
                issueDate={issueDate}
                docTitleEn={`Fee Demand Reminder Slips — ${bulkClassFilter} (Page ${pageIdx + 1}/${studentPages.length} · ${bulkPerPage}/A4)`}
                docTitleHi="बकाया शुल्क सूचना पर्ची"
                compactMode
                hideFooter
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${bulkGridMeta.columns}, minmax(0, 1fr))`,
                    gap: '12px',
                  }}
                >
                  {pageStudents.map((s) => {
                    const st = getStudentFeeStats(s);
                    return (
                      <div
                        key={s.id}
                        className="mmps-multi-up-cell relative border-2 rounded-xl p-3 space-y-1.5 text-[10.5px] break-inside-avoid doc-guilloche-gold shadow-xs overflow-hidden"
                        style={{ borderColor: palette.primary }}
                      >
                        {config.watermarkMode !== 'NONE' && (
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                            <img
                              src={logoSrc}
                              alt=""
                              style={{ opacity: config.watermarkOpacity }}
                              className="w-24 h-24 object-contain rounded-full mix-blend-multiply"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        <div className="rounded-lg overflow-hidden border border-amber-300">
                          {renderCompactCardHeaderBrand(
                            <span className="font-mono text-[9px] text-[#D90429] font-bold shrink-0">
                              {formatDateDMY(issueDate)}
                            </span>
                          )}
                        </div>
                        <div className="font-black text-xs text-[#0B1D51] pt-0.5">
                          {s.firstName} {s.lastName}{' '}
                          <span className="text-[#D90429]">
                            ({s.className}-{s.section})
                          </span>
                        </div>
                        <div className="text-slate-700 font-medium">
                          Father: <strong>{s.fatherName || '—'}</strong> · Village:{' '}
                          <strong className="text-[#0018A8]">{getStudentVillage(s)}</strong>
                        </div>
                        <div className="grid grid-cols-4 gap-1 pt-1 text-center font-mono text-[9.5px]">
                          <div className="bg-blue-50 border border-blue-200 p-1 rounded-lg">
                            <span className="block text-[8px] text-blue-700 font-bold">
                              Annual
                            </span>
                            <strong className="text-[#0B1D51]">
                              {formatCurrency(st.annualFee)}
                            </strong>
                          </div>
                          <div className="bg-amber-50 border border-amber-300 p-1 rounded-lg">
                            <span className="block text-[8px] text-amber-800 font-bold">
                              Old Dues
                            </span>
                            <strong className="text-amber-900">
                              {formatCurrency(st.prevDues)}
                            </strong>
                          </div>
                          <div className="bg-emerald-50 border border-emerald-200 p-1 rounded-lg">
                            <span className="block text-[8px] text-emerald-700 font-bold">
                              Paid
                            </span>
                            <strong className="text-emerald-800">
                              {formatCurrency(st.paidFee)}
                            </strong>
                          </div>
                          <div className="bg-rose-50 border border-rose-300 p-1 rounded-lg">
                            <span className="block text-[8px] text-rose-700 font-bold">Due</span>
                            <strong className="text-[#D90429]">
                              {formatCurrency(st.pendingFee)}
                            </strong>
                          </div>
                        </div>
                        <p className="text-[9.5px] text-slate-700 pt-1 font-semibold">
                          कृपया बकाया शुल्क <strong className="text-[#D90429]">{feeDueDate}</strong>{' '}
                          तक विद्यालय कार्यालय में जमा करें।
                        </p>
                      </div>
                    );
                  })}
                </div>
              </DocumentPaperCanvas>
            </div>
          ))}
        </div>
      );
    }

    if (bulkFormat === 'BULK_NOTEBOOK_SLIPS') {
      const slipPages = chunkItemsForPages(bulkStudents, bulkPerPage);
      return (
        <div className="space-y-6">
          {slipPages.map((pageStudents, pageIdx) => (
            <div
              key={pageIdx}
              data-precomposed-sheet="true"
              className={`mmps-a4-page-sheet bg-white rounded-xl border border-slate-300 p-4 shadow-sm ${
                pageIdx < slipPages.length - 1 ? 'mmps-page-break' : ''
              }`}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${bulkGridMeta.columns}, minmax(0, 1fr))`,
                  gap: '14px',
                }}
              >
                {pageStudents.map((s) => {
                  const photo = resolveMediaUri(s.photoUrl, mediaCache, '');
                  return (
                    <div
                      key={s.id}
                      className="relative p-1.5 rounded-xl border-[1.5px] border-dashed border-slate-400 bg-white break-inside-avoid"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -top-2.5 left-3 px-1 bg-white text-slate-600 text-xs font-bold leading-none"
                      >
                        ✂
                      </span>
                      <div className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8]">
                        <div className="bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                          <img src={logoSrc} alt="Crest" className="w-9 h-9 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0" referrerPolicy="no-referrer" />
                          <div className="min-w-0 flex-1 text-center">
                            <div className="text-[11.5px] font-black text-amber-300 leading-tight truncate uppercase">
                              {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                            </div>
                            <div className="text-[8px] font-bold text-amber-100/95 truncate">
                              {coreDirectory.settings.affiliationNo ? `Affiliated: ${coreDirectory.settings.affiliationNo} | ` : ''}UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                            </div>
                            <div className="text-[7.5px] font-semibold text-white/90 truncate">
                              {coreDirectory.settings.address || 'Nagora, Badnawar, Dhar (M.P.)'} · Ph: {coreDirectory.settings.phone || ''}
                            </div>
                          </div>
                        </div>
                        <div className="px-2.5 py-2 flex items-center gap-2.5">
                          <div className="w-15 h-19 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                            {photo ? (
                              <img src={photo} alt={s.firstName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-base font-black text-[#8b1116]">{s.firstName[0]}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-[10px] space-y-0.5">
                            <div className="border-b border-dashed border-slate-300 pb-0.5 truncate">
                              <strong className="text-[#8b1116]">Name:</strong>{' '}
                              <strong className="text-slate-900 uppercase">{s.firstName} {s.lastName}</strong>
                            </div>
                            <div className="flex justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                              <span><strong className="text-[#8b1116]">Class:</strong> {s.className}</span>
                              <span><strong className="text-[#8b1116]">Sec:</strong> {s.section || 'A'}</span>
                            </div>
                            <div className="border-b border-dashed border-slate-300 pb-0.5 truncate">
                              <strong className="text-[#8b1116]">Father:</strong> {s.fatherName || '—'}
                            </div>
                            <div className="flex justify-between gap-1 border-b border-dashed border-slate-300 pb-0.5">
                              <span><strong className="text-[#8b1116]">Roll:</strong> <span className="font-mono">{s.rollNo || s.admissionNo}</span></span>
                              <span><strong className="text-[#8b1116]">DOB:</strong> <span className="font-mono">{formatDateDMY(s.dob)}</span></span>
                            </div>
                            <div className="flex items-baseline gap-1">
                              <strong className="text-[#8b1116]">Subject:</strong>
                              <span className="flex-1 border-b border-slate-500 h-2.5" />
                            </div>
                          </div>
                          <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                            <QRCodeSVG value={s.qrCodeToken || s.admissionNo || s.id} size={42} />
                          </div>
                        </div>
                        <div className="bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8px] font-black uppercase">
                          {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'} · {activeSession}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (bulkFormat === 'BULK_STAFF_ID_CARDS') {
      const staffPages = chunkItemsForPages(coreDirectory.teachers, bulkPerPage);
      return (
        <div className="space-y-6">
          {staffPages.map((pageTeachers, pageIdx) => (
            <div
              key={pageIdx}
              data-precomposed-sheet="true"
              className={`mmps-a4-page-sheet bg-white rounded-xl border border-slate-300 p-4 shadow-sm ${
                pageIdx < staffPages.length - 1 ? 'mmps-page-break' : ''
              }`}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${bulkGridMeta.columns}, minmax(0, 1fr))`,
                  gap: '14px',
                }}
              >
                {pageTeachers.map((tch) => {
                  const photo = resolveMediaUri(tch.photoUrl, mediaCache, '');
                  return (
                    <div
                      key={tch.id}
                      className="relative p-1.5 rounded-xl border-[1.5px] border-dashed border-slate-400 bg-white break-inside-avoid"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -top-2.5 left-3 px-1 bg-white text-slate-600 text-xs font-bold leading-none"
                      >
                        ✂
                      </span>
                      <div className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8]">
                        <div className="bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                          <img src={logoSrc} alt="Crest" className="w-9 h-9 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0" referrerPolicy="no-referrer" />
                          <div className="min-w-0 flex-1 text-center">
                            <div className="text-[11.5px] font-black text-amber-300 leading-tight truncate uppercase">
                              {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                            </div>
                            <div className="text-[8px] font-bold text-amber-100/95 truncate">
                              STAFF IDENTITY CARD ({activeSession}) · UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                            </div>
                          </div>
                        </div>
                        <div className="px-2.5 py-2 flex items-center gap-2.5">
                          <div className="w-15 h-19 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                            {photo ? (
                              <img src={photo} alt={tch.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-base font-black text-[#8b1116]">{tch.name[0]}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-[10px] space-y-0.5">
                            <div className="font-black text-slate-900 uppercase truncate border-b border-dashed border-slate-300 pb-0.5">
                              {tch.name}
                            </div>
                            <div className="font-bold text-[#8b1116] truncate">Post: <strong className="text-slate-900">{tch.designation || 'Faculty'}</strong></div>
                            <div className="font-bold text-slate-700 truncate">Subject: {tch.subjects?.length ? tch.subjects.join(', ') : 'General'}</div>
                            <div className="font-mono font-bold text-slate-800">
                              ID: {tch.employeeId || tch.id.slice(-5).toUpperCase()} · Mob: {tch.phone || '—'}
                            </div>
                          </div>
                          <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                            <QRCodeSVG value={`MMPS-STAFF:${tch.employeeId || tch.id}:${tch.name}`} size={42} />
                          </div>
                        </div>
                        <div className="bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8px] font-black uppercase">
                          OFFICIAL STAFF ID · {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // BULK_GATE_PASS
    const gatePages = chunkItemsForPages(bulkStudents, bulkPerPage);
    return (
      <div className="space-y-6">
        {gatePages.map((pageStudents, pageIdx) => (
          <div
            key={pageIdx}
            data-precomposed-sheet="true"
            className={`mmps-a4-page-sheet ${
              pageIdx < gatePages.length - 1 ? 'mmps-page-break' : ''
            }`}
          >
            <DocumentPaperCanvas
              config={{ ...config, headerLayout: 'COMPACT', paperSize: bulkPaperSize }}
              settings={coreDirectory.settings}
              logoSrc={logoSrc}
              refNo={`GATEPASS-${bulkClassFilter}-P${pageIdx + 1}`}
              issueDate={issueDate}
              docTitleEn={`Student Gate Pass / Hall Pass Slips — ${bulkClassFilter} (Page ${pageIdx + 1}/${gatePages.length} · ${bulkPerPage}/A4)`}
              docTitleHi="छात्र गेट पास / अनुमति पर्ची"
              compactMode
              hideFooter
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${bulkGridMeta.columns}, minmax(0, 1fr))`,
                  gap: '12px',
                }}
              >
                {pageStudents.map((s) => (
                  <div
                    key={s.id}
                    className="mmps-multi-up-cell relative overflow-hidden border-2 rounded-xl p-3 space-y-1.5 text-[10.5px] break-inside-avoid doc-guilloche-blue shadow-xs"
                    style={{ borderColor: palette.primary }}
                  >
                    {config.watermarkMode !== 'NONE' && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                        <img
                          src={logoSrc}
                          alt=""
                          style={{ opacity: config.watermarkOpacity }}
                          className="w-24 h-24 object-contain rounded-full mix-blend-multiply"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                    <div className="rounded-lg overflow-hidden border border-amber-300">
                      {renderCompactCardHeaderBrand(
                        <span className="font-mono text-[9px] text-[#D90429] font-bold shrink-0">
                          GATE PASS · {formatDateDMY(issueDate)}
                        </span>
                      )}
                    </div>
                    <div>
                      Student:{' '}
                      <strong className="text-[#0B1D51]">
                        {s.firstName} {s.lastName}
                      </strong>{' '}
                      · Class:{' '}
                      <strong className="text-[#D90429]">
                        {s.className}-{s.section}
                      </strong>
                    </div>
                    <div>
                      Adm No: <strong className="font-mono text-[#0018A8]">{s.admissionNo}</strong>{' '}
                      · Village: <strong>{getStudentVillage(s)}</strong>
                    </div>
                    <div>Parent / Escort Name: ____________________________</div>
                    <div>Reason &amp; Exit Time: ______________________________</div>
                    <div className="flex justify-between pt-4 text-[9.5px] font-bold text-[#0B1D51]">
                      <span>Class Teacher Sign</span>
                      <span>Principal / Gate Security</span>
                    </div>
                  </div>
                ))}
              </div>
            </DocumentPaperCanvas>
          </div>
        ))}
      </div>
    );
  };

  // Templates filtered for left rail
  const visibleBuiltinTemplates = useMemo(() => {
    if (categoryFilter === 'CUSTOM') return [];
    if (categoryFilter === 'ALL') return BUILTIN_TEMPLATES;
    return BUILTIN_TEMPLATES.filter((b) => b.category === categoryFilter);
  }, [categoryFilter]);

  const activeRecipientPhone =
    activeBuiltinMeta?.recipientType === 'TEACHER'
      ? selectedTeacher?.phone || ''
      : selectedStudent?.guardianPhone || '';

  const activeRecipientWhatsAppUrl = activeRecipientPhone
    ? buildWhatsAppUrl(
        activeRecipientPhone,
        `📄 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
          `सूचना / Document Ready Notice:\n` +
          `• Document: *${activeTemplateTitleEn}*\n` +
          `• Ref No.: *${refNo}*\n` +
          `• Date: *${issueDate}*\n\n` +
          `आपका आधिकारिक दस्तावेज़ विद्यालय कार्यालय में तैयार है। कृपया कार्यालय समय में प्राप्त करें। धन्यवाद! 🙏`
      )
    : '';

  return (
    <div className="space-y-5">
      {/* Colorful Top Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#0B1D51] via-[#312E81] to-[#D90429] text-white rounded-2xl p-5 shadow-md border border-indigo-900/20">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-1">
            Royal Stationary Designer · 16+ Certificates &amp; Bulk Sheets
          </span>
          <h1 className="text-xl font-extrabold text-white tracking-tight">
            {lang === 'hi'
              ? 'प्रिंट एवं डॉक्यूमेंट्स स्टूडियो (Royal Print & Documents Center)'
              : 'Royal Print & Documents Studio'}
          </h1>
          <p className="text-xs text-indigo-100 mt-0.5">
            {lang === 'hi'
              ? 'शाही बॉर्डर, स्कूल लोगो, वॉटरमार्क, रंगीन बैकग्राउंड, QR वेरिफिकेशन और कस्टम टेम्पलेट्स के साथ सभी आधिकारिक प्रमाणपत्र व बल्क शीट्स प्रिंट करें'
              : 'Generate & print official certificates, letterheads, staff letters, and bulk class sheets with royal borders, tinted paper, watermark & QR verification'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('mmps_open_brand_sizer', {
                  detail: { section: 'documents' },
                })
              )
            }
            className="mmps-btn-3d-sm inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-xs font-black cursor-pointer shadow-sm whitespace-nowrap"
          >
            <span>
              {lang === 'hi' ? '↔ नाम साइज़ / स्ट्रेच (Size & Stretch)' : '↔ Name Size & Stretch'}
            </span>
          </button>
          <div className="flex items-center gap-2 bg-white/15 border border-white/25 rounded-xl px-2.5 py-1.5">
            <img
              src={logoSrc}
              alt="Document Crest Logo"
              className="w-8 h-8 rounded-full object-contain bg-white p-0.5 border border-amber-300 shrink-0"
              referrerPolicy="no-referrer"
            />
            <label className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer transition-colors">
              {lang === 'hi' ? '🏛️ डॉक्यूमेंट लोगो बदलें' : '🏛️ Change Document Logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadDocLogo}
              />
            </label>
            {coreDirectory.settings.documentLogoPath &&
              coreDirectory.settings.documentLogoPath !== DEFAULT_DOCUMENT_CREST_LOGO && (
                <button
                  type="button"
                  onClick={handleResetDocLogo}
                  className="px-2 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold cursor-pointer"
                >
                  {lang === 'hi' ? 'डिफ़ॉल्ट क्रेस्ट' : 'Default Crest'}
                </button>
              )}
          </div>
          <button
            type="button"
            onClick={handleSavePresetToCloud}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'डिफ़ॉल्ट स्टाइल सहेजें' : 'Save School Preset'}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfig(DEFAULT_PRINT_STUDIO_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {presetSavedBanner && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{presetSavedBanner}</span>
        </div>
      )}

      {/* 4 Colorful Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 border-2 border-indigo-200 rounded-xl p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-800">
            {lang === 'hi' ? 'रेडीमेड फॉर्मेट्स' : 'Built-in Document Formats'}
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-[#0B1D51] mt-1">
            {BUILTIN_TEMPLATES.length + 5}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-0.5">
            16 Single Formats · 5 Bulk Class Sheets
          </p>
        </div>
        <div className="bg-gradient-to-br from-rose-50 via-white to-red-100/70 border-2 border-rose-200 rounded-xl p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#D90429]">
            {lang === 'hi' ? 'कस्टम सेव्ड टेम्पलेट्स' : 'Saved Custom Templates'}
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-[#D90429] mt-1">
            {savedCustomTemplates.length}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-0.5">Synced via Firebase Cloud</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-100/70 border-2 border-emerald-200 rounded-xl p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            {lang === 'hi' ? 'निर्गत दस्तावेज़ रजिस्टर' : 'Issued Dispatch Register'}
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-emerald-700 mt-1">
            {issuedLogs.length}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-0.5">Tracked with Ref No. &amp; Date</p>
        </div>
        <div className="bg-gradient-to-br from-amber-50 via-white to-yellow-100/70 border-2 border-amber-200 rounded-xl p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
            {lang === 'hi' ? 'सक्रिय स्टाइल प्रीसेट' : 'Active Branding Style'}
          </p>
          <p className="text-sm font-black text-[#0B1D51] mt-1.5 truncate">
            {config.borderStyle.replace('_', ' ')} · {config.colorTheme.replace('_', ' ')}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-0.5 truncate">
            Logo: {config.showLogo ? 'ON' : 'OFF'} · Watermark: {config.watermarkMode}
          </p>
        </div>
      </div>

      {/* Colorful Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 bg-white/95 border-2 border-indigo-200/80 rounded-2xl shadow-sm">
        {[
          {
            id: 'pro_designer' as DocumentsSubTab,
            labelEn: '1. Pro Design Studio (ID Card / Report Card / TC)',
            labelHi: '1. प्रो डिज़ाइन स्टूडियो (ID / Report Card / TC)',
            icon: LayoutTemplate,
            tone: 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100',
          },
          {
            id: 'studio' as DocumentsSubTab,
            labelEn: '2. All 16 Official Certificates & Letters',
            labelHi: '2. सभी 16 प्रमाणपत्र व पत्र स्टूडियो',
            icon: FileText,
            tone: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
          },
          {
            id: 'bulk' as DocumentsSubTab,
            labelEn: '2. Bulk Class Print (ID / Register / Slips)',
            labelHi: '2. बल्क क्लास प्रिंट (ID / रजिस्टर / स्लिप)',
            icon: Layers,
            tone: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100',
          },
          {
            id: 'templates' as DocumentsSubTab,
            labelEn: `3. Custom Templates (${savedCustomTemplates.length})`,
            labelHi: `3. कस्टम टेम्पलेट्स (${savedCustomTemplates.length})`,
            icon: BookMarked,
            tone: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
          },
          {
            id: 'register' as DocumentsSubTab,
            labelEn: `4. Issued Document Register (${issuedLogs.length})`,
            labelHi: `4. निर्गत रजिस्टर (${issuedLogs.length})`,
            icon: History,
            tone: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
          },
          {
            id: 'bulk_send' as DocumentsSubTab,
            labelEn: '5. Bulk Send PDF / JPEG (WhatsApp)',
            labelHi: '5. बल्क PDF / JPEG भेजें (WhatsApp)',
            icon: Send,
            tone: 'bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100',
          },
        ]
          .filter((tab) => allowedDocumentSubTabs.includes(tab.id))
          .map((tab, idx) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playRoyalTabSound();
                setActiveSubTab(tab.id);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, active)}`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 0: PRO DESIGN STUDIO (ID CARD / REPORT CARD / TC CUSTOMIZER)  */}
      {/* ================================================================= */}
      {activeSubTab === 'pro_designer' && (
        <ProDocumentStudioPanel key={proInitialTarget} initialTarget={proInitialTarget} />
      )}

      {/* ================================================================= */}
      {/* TAB 1: SINGLE DOCUMENT DESIGNER & LIVE STUDIO                     */}
      {/* ================================================================= */}
      {activeSubTab === 'studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (3 cols): Template Picker & Data Inputs */}
          <div className="xl:col-span-3 space-y-4">
            {/* Template Selector Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  1. Choose Format / टेम्पलेट
                </h2>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['ALL', 'All'],
                    ['CERTIFICATE', 'Certificates'],
                    ['LETTER', 'Letters'],
                    ['STAFF', 'Staff'],
                    ['CUSTOM', 'Custom'],
                  ] as const
                ).map(([cat, lbl]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-[#D90429] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                {visibleBuiltinTemplates.map((tpl) => {
                  const selected = selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer border ${
                        selected
                          ? 'bg-blue-50 border-[#0018A8] text-[#0B1D51] font-bold'
                          : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="truncate">{tpl.titleEn}</div>
                      <div className="text-[10.5px] text-slate-500 truncate">{tpl.titleHi}</div>
                    </button>
                  );
                })}

                {(categoryFilter === 'ALL' || categoryFilter === 'CUSTOM') &&
                  savedCustomTemplates.map((ct) => {
                    const selected = selectedTemplateId === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(ct.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer border ${
                          selected
                            ? 'bg-rose-50 border-[#D90429] text-[#D90429] font-bold'
                            : 'bg-slate-50 border-slate-100 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="truncate flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>{ct.titleEn}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 truncate">
                          Custom · {ct.titleHi}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Recipient & Content Fields Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                2. Details & Editable Fields
              </h2>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Ref / Serial No.
                  </label>
                  <input
                    type="text"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                    className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Student Picker for student documents & custom templates */}
              {(activeBuiltinMeta?.recipientType === 'STUDENT' || selectedCustomTemplate) && (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Select Student (छात्र चुनें)
                  </label>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Filter by name / adm no / class..."
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <select
                    value={selectedStudent?.id || ''}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
                  >
                    {filteredStudentsForPicker.length === 0 ? (
                      <option value="">No students found</option>
                    ) : (
                      filteredStudentsForPicker.map((s) => (
                        <option key={s.id} value={s.id}>
                          {formatStudentOptionLabel(s, { includeRoll: true })}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* Teacher Picker for staff documents */}
              {activeBuiltinMeta?.recipientType === 'TEACHER' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Select Teacher / Staff
                  </label>
                  <select
                    value={selectedTeacher?.id || ''}
                    onChange={(e) => {
                      setSelectedTeacherId(e.target.value);
                      const found = coreDirectory.teachers.find((t) => t.id === e.target.value);
                      if (found?.salary) setStaffBasicPay(String(found.salary));
                    }}
                    className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
                  >
                    {coreDirectory.teachers.length === 0 ? (
                      <option value="">No teachers added yet</option>
                    ) : (
                      coreDirectory.teachers.map((tch) => (
                        <option key={tch.id} value={tch.id}>
                          {tch.name} ({tch.designation || 'Teacher'})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* Context-Specific Inputs */}
              {(selectedTemplateId === 'bonafide' || selectedTemplateId === 'dob') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Purpose of Certificate
                  </label>
                  <input
                    type="text"
                    value={docPurpose}
                    onChange={(e) => setDocPurpose(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              )}

              {(selectedTemplateId === 'tc' || selectedTemplateId === 'character') && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Character / Conduct
                    </label>
                    <input
                      type="text"
                      value={tcConduct}
                      onChange={(e) => setTcConduct(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  {selectedTemplateId === 'tc' && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Date of Leaving
                        </label>
                        <input
                          type="date"
                          value={tcLeavingDate}
                          onChange={(e) => setTcLeavingDate(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Reason for Leaving
                        </label>
                        <input
                          type="text"
                          value={tcReason}
                          onChange={(e) => setTcReason(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Last Exam Result
                        </label>
                        <input
                          type="text"
                          value={tcLastResult}
                          onChange={(e) => setTcLastResult(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Attendance Record
                        </label>
                        <input
                          type="text"
                          value={tcAttendanceDays}
                          onChange={(e) => setTcAttendanceDays(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {selectedTemplateId === 'merit' && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Award / Rank Title
                    </label>
                    <input
                      type="text"
                      value={meritRank}
                      onChange={(e) => setMeritRank(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Competition / Event Name
                    </label>
                    <input
                      type="text"
                      value={meritEventName}
                      onChange={(e) => setMeritEventName(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Appreciation Citation
                    </label>
                    <textarea
                      rows={3}
                      value={meritRemarks}
                      onChange={(e) => setMeritRemarks(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {selectedTemplateId === 'admission_form' && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAdmissionFormMode('FILLED')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      admissionFormMode === 'FILLED'
                        ? 'bg-[#0B1D51] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Auto-Filled
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmissionFormMode('BLANK')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      admissionFormMode === 'BLANK'
                        ? 'bg-[#0B1D51] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Blank Form
                  </button>
                </div>
              )}

              {selectedTemplateId === 'letterhead' && (
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLetterMode('TYPED')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        letterMode === 'TYPED'
                          ? 'bg-[#0B1D51] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Typed Letter
                    </button>
                    <button
                      type="button"
                      onClick={() => setLetterMode('BLANK')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        letterMode === 'BLANK'
                          ? 'bg-[#0B1D51] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Blank Letterhead
                    </button>
                  </div>
                  {letterMode === 'TYPED' && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          To / Addressee
                        </label>
                        <textarea
                          rows={2}
                          value={letterTo}
                          onChange={(e) => setLetterTo(e.target.value)}
                          className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Subject / विषय
                        </label>
                        <input
                          type="text"
                          value={letterSubject}
                          onChange={(e) => setLetterSubject(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Letter Body
                        </label>
                        <textarea
                          rows={5}
                          value={letterBody}
                          onChange={(e) => setLetterBody(e.target.value)}
                          className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {selectedTemplateId === 'circular' && (
                <div className="space-y-2">
                  {coreDirectory.notices.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Import from School Notices
                      </label>
                      <select
                        onChange={(e) => {
                          const found = coreDirectory.notices.find((n) => n.id === e.target.value);
                          if (found) {
                            setCircularTitle(`${found.titleEn} / ${found.titleHi}`);
                            setCircularBody(`${found.contentHi}\n\n${found.contentEn}`);
                          }
                        }}
                        defaultValue=""
                        className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="">-- Pick Existing Notice --</option>
                        {coreDirectory.notices.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.titleEn} ({n.date})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Circular Heading
                    </label>
                    <input
                      type="text"
                      value={circularTitle}
                      onChange={(e) => setCircularTitle(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Notice Content
                    </label>
                    <textarea
                      rows={5}
                      value={circularBody}
                      onChange={(e) => setCircularBody(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCircularCutCopies(1)}
                      className={`flex-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        circularCutCopies === 1
                          ? 'bg-[#0B1D51] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      1 Full Page
                    </button>
                    <button
                      type="button"
                      onClick={() => setCircularCutCopies(2)}
                      className={`flex-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        circularCutCopies === 2
                          ? 'bg-[#0B1D51] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      2 Cut-Slips / Page
                    </button>
                  </div>
                </div>
              )}

              {selectedTemplateId === 'fee_demand' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Last Due Date
                    </label>
                    <input
                      type="date"
                      value={feeDueDate}
                      onChange={(e) => setFeeDueDate(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  {selectedStudent && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <label className="text-[11px] font-extrabold text-amber-950">
                          💰 Old Dues / पिछला बकाया (₹)
                        </label>
                        {docOldDuesSavedId === selectedStudent.id && (
                          <span className="text-[10px] font-black text-emerald-700">✓ Saved</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          id={`studio-old-dues-${selectedStudent.id}`}
                          key={`studio_old_dues_${selectedStudent.id}_${Number(studentsData.studentPreviousDues?.[selectedStudent.id] || 0)}`}
                          defaultValue={Number(
                            studentsData.studentPreviousDues?.[selectedStudent.id] || 0
                          )}
                          onBlur={(e) =>
                            handleSaveStudentOldDues(
                              selectedStudent.id,
                              Number(e.target.value || 0)
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          placeholder="0"
                          className="flex-1 h-8 px-2.5 text-xs font-extrabold border border-amber-400 rounded-lg bg-white text-amber-950"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const el = document.getElementById(
                              `studio-old-dues-${selectedStudent.id}`
                            ) as HTMLInputElement | null;
                            if (el) {
                              handleSaveStudentOldDues(
                                selectedStudent.id,
                                Number(el.value || 0)
                              );
                            }
                          }}
                          className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                      <p className="text-[10px] text-amber-800">
                        {lang === 'hi'
                          ? 'यहाँ राशि सेव करते ही Demand Receipt और Finance रिकॉर्ड में अपने-आप जुड़ जाएगी।'
                          : 'Saved directly to student ledger & updated live on this Demand Receipt.'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {selectedTemplateId === 'warning' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Notice / Warning Reason
                  </label>
                  <textarea
                    rows={3}
                    value={warningReason}
                    onChange={(e) => setWarningReason(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              )}

              {selectedTemplateId === 'invitation' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="Event Title"
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={eventGuest}
                    onChange={(e) => setEventGuest(e.target.value)}
                    placeholder="Invitee Name"
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="h-8 px-2 text-xs border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      placeholder="10:00 AM"
                      className="h-8 px-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={eventVenue}
                    onChange={(e) => setEventVenue(e.target.value)}
                    placeholder="Venue"
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              )}

              {selectedTemplateId === 'experience' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Working Till / Relieving Date
                  </label>
                  <input
                    type="date"
                    value={staffRelievingDate}
                    onChange={(e) => setStaffRelievingDate(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              )}

              {selectedTemplateId === 'salary_slip' && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Salary Month
                    </label>
                    <input
                      type="text"
                      value={staffSalaryMonth}
                      onChange={(e) => setStaffSalaryMonth(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">Basic</label>
                      <input
                        type="number"
                        value={staffBasicPay}
                        onChange={(e) => setStaffBasicPay(e.target.value)}
                        className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">Bonus</label>
                      <input
                        type="number"
                        value={staffAllowance}
                        onChange={(e) => setStaffAllowance(e.target.value)}
                        className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">Deduct</label>
                      <input
                        type="number"
                        value={staffDeduction}
                        onChange={(e) => setStaffDeduction(e.target.value)}
                        className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CENTER COLUMN (6 cols): Live A4/A5 WYSIWYG Preview */}
          <div className="xl:col-span-6 space-y-3">
            {/* Preview Action Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {erpMasterSettings.documents.buttons.showPrintButton && (
                    <button
                      type="button"
                      onClick={() => handlePrintStudioDocument(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>
                        {(lang === 'hi'
                          ? erpMasterSettings.documents.buttons.printLabelHi
                          : erpMasterSettings.documents.buttons.printLabelEn
                        )?.trim() ||
                          (lang === 'hi' ? 'Direct Print & Log (सीधा प्रिंट)' : 'Direct Print & Log')}
                      </span>
                    </button>
                  )}
                  {erpMasterSettings.documents.buttons.showPdfDownloadButton && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveStudioPdf(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {(lang === 'hi'
                            ? erpMasterSettings.documents.buttons.pdfLabelHi
                            : erpMasterSettings.documents.buttons.pdfLabelEn
                          )?.trim() || (lang === 'hi' ? 'Save to PDF (PDF डाउनलोड)' : 'Save to PDF')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveStudioJpeg(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'HD JPEG डाउनलोड' : 'Save HD JPEG'}</span>
                      </button>
                    </>
                  )}
                  {erpMasterSettings.documents.buttons.showPrintButton && (
                    <button
                      type="button"
                      onClick={() => handlePrintStudioDocument(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Quick Print</span>
                    </button>
                  )}
                  {erpMasterSettings.documents.buttons.showBulkPrintButton && (
                    <button
                      type="button"
                      onClick={() => setShowFullModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {lang === 'hi'
                          ? 'A4 Print Preview Modal (1/2/3/4 प्रति पेज)'
                          : 'A4 Print Preview Modal (1/2/3/4 per A4)'}
                      </span>
                    </button>
                  )}
                </div>

                {erpMasterSettings.documents.buttons.showWhatsAppSendButton &&
                  activeRecipientWhatsAppUrl && (
                  <a
                    href={activeRecipientWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>
                      {(lang === 'hi'
                        ? erpMasterSettings.documents.buttons.whatsappLabelHi
                        : erpMasterSettings.documents.buttons.whatsappLabelEn
                      )?.trim() || 'WhatsApp Alert'}
                    </span>
                  </a>
                )}
              </div>

              {/* Orientation (Portrait / Landscape) & 1, 2, 3, 4 Copies per A4 Page Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[#0B1D51]">
                    Orientation (दिशा):
                  </span>
                  <div className="inline-flex rounded-lg border border-blue-200 bg-blue-50/50 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, paperSize: 'A4_PORTRAIT' }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                        config.paperSize !== 'A4_LANDSCAPE'
                          ? 'bg-[#0B1D51] text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      Portrait (खड़ा A4)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, paperSize: 'A4_LANDSCAPE' }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                        config.paperSize === 'A4_LANDSCAPE'
                          ? 'bg-[#0B1D51] text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      Landscape (आड़ा A4)
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[#D90429]">
                    Multi-Print / A4:
                  </span>
                  <div className="inline-flex flex-wrap rounded-lg border border-rose-200 bg-rose-50/50 p-0.5 gap-0.5">
                    {([1, 2, 3, 4, 6, 8, 9, 10] as PrintPerPage[]).map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setStudioPerPage(num)}
                        className={`px-2 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                          studioPerPage === num
                            ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white shadow-2xs'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        {num}/A4
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Paper Stage */}
            <div className="bg-slate-200/80 border border-slate-300 rounded-xl p-4 sm:p-6 overflow-x-auto">
              <div ref={studioPreviewRef}>
                {(() => {
                  const gridMeta = getMultiUpGridMeta(studioOrientation, studioPerPage);
                  const copies = Array.from({ length: studioPerPage }, (_, idx) => idx);
                  return (
                    <div
                      className="mmps-a4-page-sheet"
                      data-per-page={studioPerPage}
                      data-orientation={studioOrientation}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${gridMeta.columns}, minmax(0, 1fr))`,
                        gap: studioPerPage === 1 ? '0px' : `${gridMeta.gapPx}px`,
                        alignItems: 'stretch',
                      }}
                    >
                      {copies.map((copyIdx) => {
                        const isThirdInLandscape3Up =
                          studioPerPage === 3 &&
                          studioOrientation === 'LANDSCAPE' &&
                          copyIdx === 2;
                        return (
                          <div
                            key={copyIdx}
                            className="mmps-multi-up-cell"
                            style={{
                              width: '100%',
                              ...(isThirdInLandscape3Up
                                ? {
                                    gridColumn: 'span 2',
                                    maxWidth: '54%',
                                    margin: '0 auto',
                                  }
                                : {}),
                            }}
                          >
                            <DocumentPaperCanvas
                              config={config}
                              settings={coreDirectory.settings}
                              logoSrc={logoSrc}
                              refNo={refNo}
                              issueDate={issueDate}
                              compactMode={studioPerPage > 1}
                              suppressDigitalSealAndSign={selectedTemplateId === 'tc'}
                              docTitleEn={
                                selectedTemplateId === 'letterhead' && letterMode === 'BLANK'
                                  ? ''
                                  : activeTemplateTitleEn
                              }
                              docTitleHi={
                                selectedTemplateId === 'letterhead' && letterMode === 'BLANK'
                                  ? ''
                                  : activeTemplateTitleHi
                              }
                              qrPayload={`MMPS|REF:${refNo}|DOC:${activeTemplateTitleEn}|NAME:${
                                selectedStudent
                                  ? `${selectedStudent.firstName} ${selectedStudent.lastName}`
                                  : selectedTeacher?.name || 'MMPS'
                              }|DATE:${issueDate}`}
                            >
                              {renderStudioDocumentBody()}
                            </DocumentPaperCanvas>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (3 cols): Pro Document, Logo, Font & Layout Customizer */}
          <div className="xl:col-span-3 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D51]">
                  3. Pro Document Customizer Studio
                </h2>
                <button
                  type="button"
                  onClick={() => setConfig(DEFAULT_PRINT_STUDIO_CONFIG)}
                  className="text-[10.5px] font-bold text-[#D90429] hover:underline cursor-pointer"
                >
                  Reset Default
                </button>
              </div>

              {/* 1. Border Frame Style (8 Designs) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  Border Frame Design (8 बॉर्डर डिज़ाइन)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['ROYAL_DOUBLE', 'Royal Double'],
                      ['GOLD_ORNAMENTAL', 'Gold Corners'],
                      ['VINTAGE_SCROLL', 'Vintage Scroll'],
                      ['HERITAGE_FILIGREE', 'Heritage Filigree'],
                      ['MODERN_EXECUTIVE', 'Executive Bar'],
                      ['TRICOLOR_ACADEMIC', 'Tri-Color'],
                      ['MINIMAL_LETTERHEAD', 'Letterhead'],
                      ['NONE', 'No Border'],
                    ] as Array<[DocumentBorderStyle, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, borderStyle: val }))}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        config.borderStyle === val
                          ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. School Logo, Banner Mode, Zoom & Transparency Controls */}
              <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700">
                    School Logo &amp; Header (लोगो व हेडर सेटिंग)
                  </label>
                  <button
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, showLogo: !p.showLogo }))}
                    className={`px-2.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                      config.showLogo
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {config.showLogo ? 'Logo ON' : 'Logo OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Header Layout
                    </label>
                    <select
                      value={config.headerLayout}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          headerLayout: e.target.value as DocumentHeaderLayout,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="CENTERED">Centered Crest &amp; Banner</option>
                      <option value="ROYAL_BANNER_TEXT">Royal Vector Text Header</option>
                      <option value="LEFT_LOGO">Left Logo + Right Info</option>
                      <option value="DUAL_EMBLEM">Dual Emblem (Logo + QR)</option>
                      <option value="COMPACT">Compact Strip Header</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Logo &amp; Title Mode
                    </label>
                    <select
                      value={config.logoBannerMode || 'CREST_AND_BANNER'}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          logoBannerMode: e.target.value as DocumentLogoBannerMode,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="CREST_AND_BANNER">Crest + Banner Image</option>
                      <option value="BANNER_ONLY">Banner Image Only (Wide)</option>
                      <option value="CREST_AND_TEXT">Crest + Crisp Vector Text</option>
                      <option value="DUAL_CREST_TEXT">Dual Crest + Vector Text</option>
                    </select>
                  </div>
                </div>

                {/* Preset Logo Size + Transparent Background Toggle */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[10.5px] text-slate-600 font-semibold">Size:</span>
                    {(['SM', 'MD', 'LG'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, logoSize: sz }))}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                          config.logoSize === sz
                            ? 'bg-[#0018A8] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        logoTransparentBlend: !(p.logoTransparentBlend !== false),
                      }))
                    }
                    className={`px-2 py-0.5 rounded text-[10.5px] font-bold cursor-pointer border ${
                      config.logoTransparentBlend !== false
                        ? 'bg-indigo-50 text-[#0018A8] border-indigo-300'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                    title="Blend white logo background seamlessly into colored paper"
                  >
                    {config.logoTransparentBlend !== false
                      ? '✨ Transparent Blend ON'
                      : 'Transparent Blend OFF'}
                  </button>
                </div>

                {/* Fine-Grained Logo Zoom, Banner Zoom & Logo Opacity Sliders */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>🏛️ Round Logo Zoom (लोगो ज़ूम इन/आउट)</span>
                      <span className="font-mono font-bold text-[#0018A8]">
                        {config.logoZoomPct ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={160}
                      step={5}
                      value={config.logoZoomPct ?? 100}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, logoZoomPct: Number(e.target.value) }))
                      }
                      className="w-full accent-[#0018A8] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>🎌 School Banner Zoom (बैनर साइज ज़ूम)</span>
                      <span className="font-mono font-bold text-[#D90429]">
                        {config.bannerZoomPct ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      step={5}
                      value={config.bannerZoomPct ?? 100}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, bannerZoomPct: Number(e.target.value) }))
                      }
                      className="w-full accent-[#D90429] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>💧 Header Logo Transparency (पारदर्शिता)</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {Math.round((config.headerLogoOpacity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      step={5}
                      value={Math.round((config.headerLogoOpacity ?? 1) * 100)}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          headerLogoOpacity: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Watermark Engine (Mode, Size & Transparency) */}
              <div className="space-y-2 pt-2.5 border-t border-slate-100">
                <label className="block text-[11px] font-bold text-slate-700">
                  Watermark Size &amp; Transparency (वॉटरमार्क सेटिंग)
                </label>
                <select
                  value={config.watermarkMode}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      watermarkMode: e.target.value as DocumentWatermarkMode,
                    }))
                  }
                  className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
                >
                  <option value="LOGO">School Logo Watermark (Center)</option>
                  <option value="TEXT">Diagonal Text Watermark</option>
                  <option value="BOTH">Both (Logo + Diagonal Text)</option>
                  <option value="TILED_TEXT">Tiled Security Pattern (Full Page)</option>
                  <option value="NONE">No Watermark (Off)</option>
                </select>

                {(config.watermarkMode === 'TEXT' ||
                  config.watermarkMode === 'BOTH' ||
                  config.watermarkMode === 'TILED_TEXT') && (
                  <input
                    type="text"
                    value={config.watermarkText}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, watermarkText: e.target.value }))
                    }
                    placeholder="Watermark text (e.g. MMPS NAGORA / ORIGINAL)"
                    className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg"
                  />
                )}

                {config.watermarkMode !== 'NONE' && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                        <span>Watermark Opacity (हल्का/गहरा)</span>
                        <span className="font-mono font-bold text-[#0B1D51]">
                          {Math.round(config.watermarkOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={45}
                        value={Math.round(config.watermarkOpacity * 100)}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            watermarkOpacity: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-full accent-[#0B1D51] cursor-pointer"
                      />
                    </div>

                    {(config.watermarkMode === 'LOGO' || config.watermarkMode === 'BOTH') && (
                      <div>
                        <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                          <span>Watermark Logo Size (कम/ज्यादा)</span>
                          <span className="font-mono font-bold text-[#0018A8]">
                            {config.watermarkSizePx ?? 320}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={560}
                          step={5}
                          value={config.watermarkSizePx ?? 320}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              watermarkSizePx: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#0018A8] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4. Color Theme (8 Themes), Font Style (6 Fonts), Content Zoom & Line Spacing */}
              <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
                <label className="block text-[11px] font-bold text-slate-700">
                  Color Theme, Font Style &amp; Zoom (फ़ॉन्ट व ज़ूम सेटिंग)
                </label>

                <select
                  value={config.colorTheme}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      colorTheme: e.target.value as DocumentColorTheme,
                    }))
                  }
                  className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
                >
                  <option value="MMPS_ROYAL">1. MMPS Crimson &amp; Royal Blue</option>
                  <option value="GOLD_NAVY">2. Royal Gold &amp; Navy (Award)</option>
                  <option value="EMERALD_GOLD">3. Emerald &amp; Antique Gold</option>
                  <option value="MAROON_HERITAGE">4. Maroon Heritage &amp; Warm Gold</option>
                  <option value="VIOLET_IMPERIAL">5. Violet Imperial &amp; Rose Gold</option>
                  <option value="TEAL_ACADEMIC">6. Deep Ocean Teal Academic</option>
                  <option value="SAFFRON_PATRIOTIC">7. Patriotic Saffron &amp; Green</option>
                  <option value="CLASSIC_BW">8. Classic Black &amp; White (Laser Saver)</option>
                </select>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Font Style (फ़ॉन्ट स्टाइल)
                    </label>
                    <select
                      value={config.fontStyle}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          fontStyle: e.target.value as DocumentFontStyle,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="SERIF_FORMAL">Classic Formal Serif</option>
                      <option value="SANS_MODERN">Modern Clean Sans</option>
                      <option value="ROYAL_CALLIGRAPHY">Royal Calligraphy</option>
                      <option value="EXECUTIVE_BOOK">Garamond Book</option>
                      <option value="MONO_LEDGER">Tabular Typewriter</option>
                      <option value="HINDI_DEVANAGARI_BOLD">Bold Devanagari Hindi</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Paper Format
                    </label>
                    <select
                      value={config.paperSize}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          paperSize: e.target.value as DocumentPaperSize,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="A4_PORTRAIT">A4 Portrait</option>
                      <option value="A4_LANDSCAPE">A4 Landscape</option>
                      <option value="A5_PORTRAIT">A5 Slip</option>
                      <option value="LEGAL_PORTRAIT">Legal Size</option>
                    </select>
                  </div>
                </div>

                {/* Fine-Grained Content Zoom, Font Scale, Line Height & Page Padding */}
                <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80 space-y-2">
                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>🔍 Document Zoom In / Out (कंटेंट ज़ूम)</span>
                      <span className="font-mono font-bold text-[#0018A8]">
                        {config.contentZoomPct ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={130}
                      step={5}
                      value={config.contentZoomPct ?? 100}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, contentZoomPct: Number(e.target.value) }))
                      }
                      className="w-full accent-[#0018A8] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>🔤 Font Size Scale (अक्षरों का आकार)</span>
                      <span className="font-mono font-bold text-[#D90429]">
                        {config.fontSizePct ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={140}
                      step={5}
                      value={config.fontSizePct ?? 100}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, fontSizePct: Number(e.target.value) }))
                      }
                      className="w-full accent-[#D90429] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>↕️ Line Spacing (लाइनों के बीच गैप)</span>
                      <span className="font-mono font-bold text-[#0B1D51]">
                        {(config.lineHeightScale ?? 1.6).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={125}
                      max={220}
                      step={5}
                      value={Math.round((config.lineHeightScale ?? 1.6) * 100)}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          lineHeightScale: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full accent-[#0B1D51] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] text-slate-700 font-semibold">
                      <span>📐 Page Inner Margin / Padding (मार्जिन)</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {config.pagePaddingPx ?? 28}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={48}
                      step={2}
                      value={config.pagePaddingPx ?? 28}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, pagePaddingPx: Number(e.target.value) }))
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Table Style & ID Card Design Selectors */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Table Design (टेबल स्टाइल)
                    </label>
                    <select
                      value={config.tableStyle || 'ROYAL_GRID'}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          tableStyle: e.target.value as DocumentTableStyle,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="ROYAL_GRID">Royal Grid Border</option>
                      <option value="STRIPED_LEDGER">Striped Ledger Rows</option>
                      <option value="BOLD_BOX">Bold Heavy Box</option>
                      <option value="MINIMAL_CLEAN">Minimal Horizontal</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      ID Card Design (ID डिज़ाइन)
                    </label>
                    <select
                      value={config.idCardDesign || 'ROYAL_CREST'}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          idCardDesign: e.target.value as DocumentIdCardDesign,
                        }))
                      }
                      className="w-full h-8 px-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="ROYAL_CREST">Royal Crest Gold</option>
                      <option value="MODERN_GRADIENT">Modern Navy Gradient</option>
                      <option value="TRICOLOR_RIBBON">Tri-Color Ribbon</option>
                      <option value="CLASSIC_MINIMAL">Classic Clean White</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-1 pt-1">
                  {(['BILINGUAL', 'EN', 'HI'] as const).map((dl) => (
                    <button
                      key={dl}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, docLang: dl }))}
                      className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        config.docLang === dl
                          ? 'bg-[#0018A8] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {dl === 'BILINGUAL' ? 'EN + HI' : dl === 'HI' ? 'हिन्दी' : 'English'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Official Stamp, QR Verification & Signatures */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="block text-[11px] font-bold text-slate-700">
                  Seal, Signature &amp; QR Controls (सील एवं हस्ताक्षर)
                </label>
                <div className="space-y-1.5 text-xs">
                  {[
                    ['showQrVerify', 'QR Verification Code'],
                    ['showSchoolStamp', 'Show Uploaded School Seal (अपलोड की गई सील दिखाएँ)'],
                    ['showStudentPhoto', 'Student Photo Box'],
                    ['showSignatures', 'Signature Lines (हस्ताक्षर लाइन)'],
                  ].map(([field, lbl]) => (
                    <label
                      key={field}
                      className="flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-slate-700">{lbl}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(config[field as keyof PrintStudioConfig])}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            [field]: e.target.checked,
                          }))
                        }
                        className="accent-[#0B1D51] w-4 h-4"
                      />
                    </label>
                  ))}
                </div>

                {/* Manual Seal & Signature Image Uploaders (or keep blank to stamp/sign by hand) */}
                <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2 text-[11px]">
                  <p className="font-extrabold text-[#0B1D51]">
                    ✒️ Manual Seal &amp; Signature (अपनी सील व साइन जोड़ें या खाली रखें):
                  </p>

                  {/* 1. School / Principal Seal Upload */}
                  <div className="flex items-center justify-between gap-2 bg-white p-1.5 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      {coreDirectory.settings.principalSealPath ? (
                        <img
                          src={coreDirectory.settings.principalSealPath}
                          alt="Seal"
                          className="h-8 w-auto max-w-[60px] object-contain border border-slate-200 rounded p-0.5 bg-white"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-500 font-semibold">
                          No Seal (हाथ से सील लगाने हेतु खाली)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <label className="px-2 py-1 rounded bg-[#0B1D51] text-white text-[10px] font-bold cursor-pointer hover:bg-[#0018A8]">
                        {coreDirectory.settings.principalSealPath ? 'Change Seal' : '+ Add Seal'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleUploadPrincipalSeal}
                        />
                      </label>
                      {coreDirectory.settings.principalSealPath && (
                        <button
                          type="button"
                          onClick={handleClearPrincipalSeal}
                          className="px-1.5 py-1 rounded bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer hover:bg-rose-200"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 2. Principal Signature Upload */}
                  <div className="flex items-center justify-between gap-2 bg-white p-1.5 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      {coreDirectory.settings.principalSignaturePath ? (
                        <img
                          src={coreDirectory.settings.principalSignaturePath}
                          alt="Sign"
                          className="h-8 w-auto max-w-[70px] object-contain border border-slate-200 rounded p-0.5 bg-white"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-500 font-semibold">
                          No Sign (हाथ से साइन करने हेतु खाली)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <label className="px-2 py-1 rounded bg-[#D90429] text-white text-[10px] font-bold cursor-pointer hover:bg-rose-700">
                        {coreDirectory.settings.principalSignaturePath ? 'Change Sign' : '+ Add Sign'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleUploadPrincipalSignature}
                        />
                      </label>
                      {coreDirectory.settings.principalSignaturePath && (
                        <button
                          type="button"
                          onClick={handleClearPrincipalSignature}
                          className="px-1.5 py-1 rounded bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer hover:bg-rose-200"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {config.showSignatures && (
                  <div className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={config.leftSignLabel}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, leftSignLabel: e.target.value }))
                      }
                      placeholder="Left Signature Label"
                      className="w-full h-7 px-2 text-[11px] border border-slate-200 rounded"
                    />
                    <input
                      type="text"
                      value={config.rightSignLabel}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, rightSignLabel: e.target.value }))
                      }
                      placeholder="Right Signature Label"
                      className="w-full h-7 px-2 text-[11px] border border-slate-200 rounded"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: BULK CLASS PRINT STUDIO                                    */}
      {/* ================================================================= */}
      {activeSubTab === 'bulk' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[210px] flex-1">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Bulk Sheet Format (बल्क फॉर्मेट चुनें)
              </label>
              <select
                value={bulkFormat}
                onChange={(e) => setBulkFormat(e.target.value as BulkFormatId)}
                className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
              >
                <option value="BULK_ID_CARDS">Bulk Student QR ID Cards Sheet (Multi-Print)</option>
                <option value="BULK_NOTEBOOK_SLIPS">Bulk Student Maroon Sticker / Notebook Labels (6/A4)</option>
                <option value="BULK_STAFF_ID_CARDS">Bulk Staff / Faculty QR ID Cards Sheet (6/A4)</option>
                <option value="BULK_ATTENDANCE_REGISTER">
                  Monthly Attendance Register (1–31 Days · Landscape)
                </option>
                <option value="BULK_CLASS_ROSTER">
                  Class Directory & Marks Entry Sheet
                </option>
                <option value="BULK_FEE_SLIPS">
                  Bulk Fee Demand Reminder Slips (Multi-Print 2/4/6/8 per A4)
                </option>
                <option value="BULK_GATE_PASS">
                  Bulk Student Gate Pass / Leave Slips (Multi-Print)
                </option>
              </select>
            </div>

            <div className="w-40">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Class</label>
              <select
                value={bulkClassFilter}
                onChange={(e) => setBulkClassFilter(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">All Classes</option>
                {coreDirectory.classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-40">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Village Category
              </label>
              <select
                value={bulkVillageFilter}
                onChange={(e) => setBulkVillageFilter(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">All Villages</option>
                {coreDirectory.routeFeeGroups.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            {bulkFormat === 'BULK_ATTENDANCE_REGISTER' && (
              <div className="w-40">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Month</label>
                <input
                  type="text"
                  value={bulkMonthLabel}
                  onChange={(e) => setBulkMonthLabel(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            )}

            {bulkFormat === 'BULK_FEE_SLIPS' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 h-9 px-2">
                  <input
                    type="checkbox"
                    checked={bulkOnlyPendingFees}
                    onChange={(e) => setBulkOnlyPendingFees(e.target.checked)}
                    className="accent-[#D90429]"
                  />
                  <span>Pending Dues Only</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowBulkOldDuesPanel((prev) => !prev)}
                  className={`h-9 px-3 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors ${
                    showBulkOldDuesPanel
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  💰 {lang === 'hi' ? 'Old Dues (पिछला बकाया) जोड़ें' : 'Add / Edit Old Dues'}
                </button>
              </div>
            )}

            {bulkFormat !== 'BULK_ATTENDANCE_REGISTER' && (
              <div>
                <label className="block text-[11px] font-bold text-[#0B1D51] mb-1">
                  Orientation (दिशा)
                </label>
                <div className="inline-flex h-9 items-center rounded-lg border border-blue-200 bg-blue-50/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setBulkOrientation('PORTRAIT')}
                    className={`px-2.5 h-7 rounded-md text-xs font-extrabold cursor-pointer ${
                      bulkOrientation === 'PORTRAIT'
                        ? 'bg-[#0B1D51] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    Portrait (खड़ा)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkOrientation('LANDSCAPE')}
                    className={`px-2.5 h-7 rounded-md text-xs font-extrabold cursor-pointer ${
                      bulkOrientation === 'LANDSCAPE'
                        ? 'bg-[#0B1D51] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    Landscape (आड़ा)
                  </button>
                </div>
              </div>
            )}

            {(bulkFormat === 'BULK_ID_CARDS' ||
              bulkFormat === 'BULK_NOTEBOOK_SLIPS' ||
              bulkFormat === 'BULK_STAFF_ID_CARDS' ||
              bulkFormat === 'BULK_FEE_SLIPS' ||
              bulkFormat === 'BULK_GATE_PASS') && (
              <div>
                <label className="block text-[11px] font-bold text-[#D90429] mb-1">
                  Multi-Print / A4 (1 A4 पर कार्ड)
                </label>
                <div className="inline-flex flex-wrap min-h-9 items-center rounded-lg border border-rose-200 bg-rose-50/40 p-0.5 gap-0.5">
                  {([1, 2, 3, 4, 6, 8, 9, 10] as PrintPerPage[]).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setBulkPerPage(num)}
                      className={`px-2 h-7 rounded-md text-xs font-extrabold cursor-pointer ${
                        bulkPerPage === num
                          ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {num}/A4
                    </button>
                  ))}
                </div>
              </div>
            )}

            {erpMasterSettings.documents.buttons.showBulkPrintButton && (
              <button
                type="button"
                onClick={() => setShowBulkModal(true)}
                disabled={bulkFormat === 'BULK_STAFF_ID_CARDS' ? coreDirectory.teachers.length === 0 : bulkStudents.length === 0}
                className="h-9 px-3.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
                <span>Multi-Print A4 Modal (1–10 / A4 + ✂)</span>
              </button>
            )}
            {erpMasterSettings.documents.buttons.showPrintButton && (
              <button
                type="button"
                onClick={handlePrintBulkDocument}
                disabled={bulkStudents.length === 0}
                className="h-9 px-3.5 rounded-lg bg-[#D90429] hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Direct Print ({bulkStudents.length})</span>
              </button>
            )}
            {erpMasterSettings.documents.buttons.showPdfDownloadButton && (
              <>
                <button
                  type="button"
                  onClick={handleSaveBulkPdf}
                  disabled={bulkStudents.length === 0}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save to PDF ({bulkStudents.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveBulkJpeg}
                  disabled={bulkStudents.length === 0}
                  className="h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>HD JPEG ({bulkStudents.length})</span>
                </button>
              </>
            )}
          </div>

          {/* Quick Class-Wise Old Dues Editor for Bulk Fee Demand Slips */}
          {bulkFormat === 'BULK_FEE_SLIPS' && showBulkOldDuesPanel && (
            <div className="bg-amber-50/80 border-2 border-amber-300 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-amber-950">
                    💰 {lang === 'hi' ? 'छात्रवार पिछला बकाया जोड़ें / एडिट करें (Old Dues ₹)' : 'Quick Class-Wise Old Dues Editor (₹)'}
                  </h4>
                  <p className="text-[11px] text-amber-800">
                    {lang === 'hi'
                      ? 'राशि दर्ज कर Enter दबाएँ या बाहर क्लिक करें — तुरंत Demand Slips में जुड़ जाएगी।'
                      : 'Enter Old Dues amount and press Enter or click outside — updates all Demand Slips live.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBulkOldDuesPanel(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {activeStudents
                  .filter(
                    (s) =>
                      (bulkClassFilter === 'ALL' || s.className === bulkClassFilter) &&
                      (bulkVillageFilter === 'ALL' || getStudentVillage(s) === bulkVillageFilter)
                  )
                  .map((s) => {
                    const prevAmt = Number(studentsData.studentPreviousDues?.[s.id] || 0);
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-slate-900 truncate">
                            {s.firstName} {s.lastName}
                          </p>
                          <p className="text-[10px] text-slate-600 truncate">
                            {s.className}-{s.section} · पिता: {s.fatherName || '—'}
                            {getStudentAddressLabel(s) ? ` · 📍 ${getStudentAddressLabel(s)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            min={0}
                            key={`bulk_slip_dues_${s.id}_${prevAmt}`}
                            defaultValue={prevAmt}
                            onBlur={(e) =>
                              handleSaveStudentOldDues(s.id, Number(e.target.value || 0))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="0"
                            className="w-20 h-7 px-2 rounded border border-amber-300 bg-amber-50/50 text-xs font-black text-amber-950"
                          />
                          {docOldDuesSavedId === s.id && (
                            <span className="text-[10px] font-black text-emerald-700">✓</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Live Pro Customizer Bar inside Tab 2 (Bulk Print Studio) */}
          <div className="bg-gradient-to-r from-indigo-50 via-white to-amber-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-extrabold text-[#0B1D51] uppercase tracking-wider text-[11px]">
              🎨 Live Sheet &amp; ID Customizer:
            </span>

            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[11px] font-bold text-slate-600">Header Logo Mode:</span>
              <select
                value={config.logoBannerMode || 'CREST_AND_BANNER'}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    logoBannerMode: e.target.value as DocumentLogoBannerMode,
                  }))
                }
                className="text-[11px] font-bold text-[#0B1D51] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="CREST_AND_BANNER">Crest + Banner</option>
                <option value="BANNER_ONLY">Banner Only (Wide)</option>
                <option value="CREST_AND_TEXT">Crest + Vector Title (No Clip)</option>
                <option value="DUAL_CREST_TEXT">Dual Crest + Vector Title</option>
              </select>
            </div>

            {bulkFormat === 'BULK_ID_CARDS' && (
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
                <span className="text-[11px] font-bold text-slate-600">ID Card Template:</span>
                <select
                  value={config.idCardDesign || 'ROYAL_CREST'}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      idCardDesign: e.target.value as DocumentIdCardDesign,
                    }))
                  }
                  className="text-[11px] font-bold text-[#D90429] bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="ROYAL_CREST">Royal Crest Gold</option>
                  <option value="MODERN_GRADIENT">Modern Navy Gradient</option>
                  <option value="TRICOLOR_RIBBON">Tri-Color Ribbon</option>
                  <option value="CLASSIC_MINIMAL">Classic Clean White</option>
                </select>
              </div>
            )}

            {(bulkFormat === 'BULK_ATTENDANCE_REGISTER' ||
              bulkFormat === 'BULK_CLASS_ROSTER') && (
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
                <span className="text-[11px] font-bold text-slate-600">Table Style:</span>
                <select
                  value={config.tableStyle || 'ROYAL_GRID'}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      tableStyle: e.target.value as DocumentTableStyle,
                    }))
                  }
                  className="text-[11px] font-bold text-[#0018A8] bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="ROYAL_GRID">Royal Grid</option>
                  <option value="STRIPED_LEDGER">Striped Ledger</option>
                  <option value="BOLD_BOX">Bold Box</option>
                  <option value="MINIMAL_CLEAN">Minimal Clean</option>
                </select>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[11px] font-bold text-slate-600">Font:</span>
              <select
                value={config.fontStyle}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    fontStyle: e.target.value as DocumentFontStyle,
                  }))
                }
                className="text-[11px] font-bold text-[#0B1D51] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="SERIF_FORMAL">Formal Serif</option>
                <option value="SANS_MODERN">Modern Sans</option>
                <option value="ROYAL_CALLIGRAPHY">Calligraphy</option>
                <option value="EXECUTIVE_BOOK">Garamond Book</option>
                <option value="MONO_LEDGER">Tabular Mono</option>
                <option value="HINDI_DEVANAGARI_BOLD">Bold Hindi</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[11px] font-bold text-slate-600">Logo Zoom:</span>
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={config.logoZoomPct ?? 100}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    logoZoomPct: Number(e.target.value),
                    bannerZoomPct: Number(e.target.value),
                  }))
                }
                className="w-18 accent-[#0018A8] cursor-pointer"
              />
              <span className="font-mono font-bold text-[11px] text-[#0018A8]">
                {config.logoZoomPct ?? 100}%
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[11px] font-bold text-slate-600">Content Zoom:</span>
              <input
                type="range"
                min={75}
                max={125}
                step={5}
                value={config.contentZoomPct ?? 100}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, contentZoomPct: Number(e.target.value) }))
                }
                className="w-18 accent-[#D90429] cursor-pointer"
              />
              <span className="font-mono font-bold text-[11px] text-[#D90429]">
                {config.contentZoomPct ?? 100}%
              </span>
            </div>
          </div>

          {/* Live Bulk Sheet Stage */}
          <div className="bg-slate-200/80 border border-slate-300 rounded-xl p-5 overflow-x-auto">
            <div ref={bulkPreviewRef}>{renderBulkPreviewContent()}</div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CUSTOM SAVED TEMPLATES BUILDER                             */}
      {/* ================================================================= */}
      {activeSubTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Builder Form */}
          <form
            onSubmit={handleSaveCustomTemplate}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0B1D51]">
                {editingTplId ? 'Edit Custom Template' : 'Create Reusable Custom Template'}
              </h2>
              {editingTplId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTplId(null);
                    setTplTitleEn('');
                    setTplTitleHi('');
                    setTplSubject('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Template Title (English) *
                </label>
                <input
                  type="text"
                  required
                  value={tplTitleEn}
                  onChange={(e) => setTplTitleEn(e.target.value)}
                  placeholder="e.g. Scholarship Verification Letter"
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Template Title (हिन्दी)
                </label>
                <input
                  type="text"
                  value={tplTitleHi}
                  onChange={(e) => setTplTitleHi(e.target.value)}
                  placeholder="जैसे: छात्रवृत्ति सत्यापन पत्र"
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={tplCategory}
                  onChange={(e) =>
                    setTplCategory(e.target.value as CustomDocumentTemplate['category'])
                  }
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="CERTIFICATE">Certificate</option>
                  <option value="LETTER">Official Letter</option>
                  <option value="NOTICE">Circular / Notice</option>
                  <option value="STAFF">Staff / HR</option>
                  <option value="CUSTOM">Custom Format</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subject Line (Optional)
                </label>
                <input
                  type="text"
                  value={tplSubject}
                  onChange={(e) => setTplSubject(e.target.value)}
                  placeholder="Optional subject with {student_name}"
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Document Body (Click dynamic merge tags below to insert) *
              </label>
              <textarea
                rows={7}
                required
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                className="w-full p-3 text-xs border border-slate-300 rounded-xl leading-relaxed"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {MERGE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTplBody((prev) => `${prev} ${tag}`)}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10.5px] font-mono text-[#0018A8] border border-slate-200 cursor-pointer"
                  >
                    +{tag}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#0B1D51] hover:bg-[#112769] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{editingTplId ? 'Update Template in Cloud' : 'Save Template to Cloud'}</span>
            </button>
          </form>

          {/* Right: Saved Templates List */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#0B1D51]">
              Saved School Custom Templates ({savedCustomTemplates.length})
            </h2>

            {savedCustomTemplates.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-300 rounded-xl text-xs text-slate-500">
                No custom templates saved yet. Create your first reusable certificate or letter on
                the left — it will automatically appear in the Document Studio with your school
                border, logo, and watermark!
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedCustomTemplates.map((ct) => (
                  <div
                    key={ct.id}
                    className="p-3.5 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{ct.titleEn}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {ct.titleHi} · {ct.category} · Updated {ct.updatedAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTemplateId(ct.id);
                          setActiveSubTab('studio');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0018A8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Open & Print
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTplId(ct.id);
                          setTplTitleEn(ct.titleEn);
                          setTplTitleHi(ct.titleHi);
                          setTplCategory(ct.category);
                          setTplSubject(ct.subject);
                          setTplBody(ct.body);
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTemplate(ct.id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: ISSUED DOCUMENT DISPATCH REGISTER                          */}
      {/* ================================================================= */}
      {activeSubTab === 'register' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={registerSearch}
                onChange={(e) => setRegisterSearch(e.target.value)}
                placeholder="Search by Ref No., document title, student/staff name..."
                className="w-full h-9 pl-8 pr-3 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualLogModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1D51] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Document Entry</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const rows = filteredIssuedLogs.map((l) => ({
                    'Ref No': l.refNo,
                    Date: l.issueDate,
                    'Document Title': l.templateTitle,
                    Type: l.recipientType,
                    Recipient: l.recipientName,
                    Details: l.recipientMeta,
                    'Issued By': l.issuedBy,
                  }));
                  exportObjectsToStyledExcel({
                    fileName: `MMPS_Issued_Documents_Register_${todayIso()}`,
                    sheetName: 'Issued_Documents',
                    reportTitle: 'ISSUED OFFICIAL DOCUMENTS & CERTIFICATES REGISTER (निर्गत प्रमाणपत्र रजिस्टर)',
                    reportSubtitle: `${filteredIssuedLogs.length} Records · Session ${activeSession}`,
                    schoolName: coreDirectory.settings.schoolName,
                    schoolAddress: coreDirectory.settings.address,
                    sessionLabel: activeSession,
                    theme: 'INDIGO_DOCUMENTS',
                    orientation: 'landscape',
                    rows,
                  });
                }}
                disabled={filteredIssuedLogs.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Register Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-bold">Ref / Serial No.</th>
                  <th className="px-4 py-2.5 font-bold">Date</th>
                  <th className="px-4 py-2.5 font-bold">Document Format</th>
                  <th className="px-4 py-2.5 font-bold">Recipient</th>
                  <th className="px-4 py-2.5 font-bold">Issued By</th>
                  <th className="px-4 py-2.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIssuedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No documents logged yet. Click &ldquo;Print &amp; Log in Register&rdquo; in
                      the Document Studio to automatically track every issued certificate &amp;
                      letter.
                    </td>
                  </tr>
                ) : (
                  filteredIssuedLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0018A8]">
                        {log.refNo}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{log.issueDate}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {log.templateTitle}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{log.recipientName}</div>
                        <div className="text-[11px] text-slate-500">{log.recipientMeta}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{log.issuedBy}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {log.phone && (
                            <a
                              href={buildWhatsAppUrl(
                                log.phone,
                                `📄 *${coreDirectory.settings.schoolName || 'MMPS Nagora'}*\nYour document *${log.templateTitle}* (Ref: ${log.refNo}, Date: ${log.issueDate}) has been issued. Thank you!`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              title="Send WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(log.refNo);
                            }}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Copy Ref No."
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {(userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteIssuedLog(log.id)}
                              className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete Entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Preview Modal for Single Document Designer */}
      {showFullModal && (
        <PrintModal
          title={`${activeTemplateTitleEn} — ${refNo}`}
          onClose={() => setShowFullModal(false)}
          defaultOrientation={studioOrientation}
          defaultPerPage={studioPerPage}
          whatsappPhone={activeRecipientPhone}
          studentName={
            selectedStudent
              ? `${selectedStudent.firstName} ${selectedStudent.lastName}`
              : selectedTeacher?.name || ''
          }
        >
          <DocumentPaperCanvas
            config={config}
            settings={coreDirectory.settings}
            logoSrc={logoSrc}
            refNo={refNo}
            issueDate={issueDate}
            suppressDigitalSealAndSign={selectedTemplateId === 'tc'}
            docTitleEn={
              selectedTemplateId === 'letterhead' && letterMode === 'BLANK'
                ? ''
                : activeTemplateTitleEn
            }
            docTitleHi={
              selectedTemplateId === 'letterhead' && letterMode === 'BLANK'
                ? ''
                : activeTemplateTitleHi
            }
          >
            {renderStudioDocumentBody()}
          </DocumentPaperCanvas>
        </PrintModal>
      )}

      {/* Full Preview Modal for Bulk Class Print Studio */}
      {showBulkModal && (
        <PrintModal
          title={`Bulk Class Print — ${bulkFormat.replace(/_/g, ' ')} (${bulkClassFilter})`}
          onClose={() => setShowBulkModal(false)}
          defaultOrientation={
            bulkFormat === 'BULK_ATTENDANCE_REGISTER' ? 'LANDSCAPE' : bulkOrientation
          }
          defaultPerPage={
            bulkFormat === 'BULK_ATTENDANCE_REGISTER' || bulkFormat === 'BULK_CLASS_ROSTER'
              ? 1
              : bulkPerPage
          }
          items={
            bulkFormat === 'BULK_ID_CARDS'
              ? bulkStudents.map((s) => {
                  const photo = resolveMediaUri(s.photoUrl, mediaCache, '');
                  return (
                    <div
                      key={s.id}
                      className="relative border-2 rounded-xl overflow-hidden doc-guilloche-blue break-inside-avoid shadow-xs"
                      style={{
                        borderColor: palette.primary,
                        boxShadow: 'inset 0 0 0 2px #FFFDF7, inset 0 0 0 3.5px #F59E0B',
                      }}
                    >
                      <div
                        className="h-1.5 relative z-10"
                        style={{
                          background: `linear-gradient(90deg, ${palette.secondary}, #F59E0B, ${palette.primary})`,
                        }}
                      />
                      <div className="relative z-10 px-3 py-2 bg-white border-b border-amber-300 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <img
                            src={logoSrc}
                            alt="School Crest"
                            className="h-10 w-10 rounded-full object-contain bg-white border border-amber-400 p-0.5 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <img
                            src={DEFAULT_SCHOOL_CREST}
                            alt={coreDirectory.settings.schoolName || 'Madani Memorial Public School'}
                            className="h-12 w-full max-w-[260px] object-contain object-left mix-blend-multiply"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase shrink-0">
                          ID · {activeSession}
                        </span>
                      </div>
                      <div className="relative z-10 p-3 flex items-center gap-3">
                        <div className="w-18 h-22 border-2 border-[#D90429] ring-1 ring-amber-400 rounded-lg overflow-hidden bg-white flex items-center justify-center shrink-0">
                          {photo ? (
                            <img
                              src={photo}
                              alt={s.firstName}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-sm font-black text-[#0018A8]">{s.firstName[0]}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 text-xs space-y-1">
                          <div
                            className="font-black text-sm truncate uppercase"
                            style={{ color: palette.primary }}
                          >
                            {s.firstName} {s.lastName}
                          </div>
                          <div>
                            <span
                              className="inline-block px-2 py-0.5 rounded text-white font-black text-xs"
                              style={{ backgroundColor: palette.secondary }}
                            >
                              {s.className}-{s.section}
                            </span>{' '}
                            · Adm: <strong className="font-mono">{s.admissionNo}</strong>
                          </div>
                          <div className="truncate font-bold text-slate-800">
                            Father: {s.fatherName || '—'}
                          </div>
                          <div className="truncate font-bold text-[#0018A8]">
                            Village: {getStudentVillage(s)}
                          </div>
                          <div className="font-mono font-bold text-slate-800">
                            Mob: {s.guardianPhone || '—'}
                          </div>
                        </div>
                        <div className="shrink-0 p-1.5 bg-white border border-slate-300 rounded-lg">
                          <QRCodeSVG value={s.qrCodeToken || s.admissionNo || s.id} size={54} />
                        </div>
                      </div>
                      <div
                        className="relative z-10 text-center py-1 px-2 text-[10px] font-bold text-amber-200"
                        style={{ backgroundColor: palette.primary }}
                      >
                        Official Student Identity Card · Principal Sign &amp; Seal Verified
                      </div>
                    </div>
                  );
                })
              : bulkFormat === 'BULK_FEE_SLIPS'
              ? bulkStudents.map((s) => {
                  const st = getStudentFeeStats(s);
                  return (
                    <div
                      key={s.id}
                      className="relative border-2 rounded-xl p-3.5 space-y-2 text-xs break-inside-avoid doc-guilloche-gold shadow-xs overflow-hidden"
                      style={{ borderColor: palette.primary }}
                    >
                      <div className="relative z-10 flex items-center justify-between rounded-lg px-2.5 py-1.5 bg-white border border-amber-300">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <img
                            src={logoSrc}
                            alt="School Crest"
                            className="h-9 w-9 rounded-full bg-white border border-amber-400 p-0.5 object-contain shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <img
                            src={DEFAULT_SCHOOL_CREST}
                            alt={coreDirectory.settings.schoolName || 'Madani Memorial Public School'}
                            className="h-11 w-full max-w-[250px] object-contain object-left mix-blend-multiply"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#D90429] font-bold shrink-0">
                          {formatDateDMY(issueDate)}
                        </span>
                      </div>
                      <div className="font-black text-sm text-[#0B1D51]">
                        {s.firstName} {s.lastName}{' '}
                        <span className="text-[#D90429]">({s.className}-{s.section})</span>
                      </div>
                      <div className="text-slate-800 font-bold">
                        Father: <strong>{s.fatherName || '—'}</strong> · Village:{' '}
                        <strong className="text-[#0018A8]">{getStudentVillage(s)}</strong>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono text-xs">
                        <div className="bg-blue-50 border border-blue-200 p-1.5 rounded-lg">
                          <span className="block text-[10px] text-blue-700 font-bold">Annual</span>
                          <strong className="text-[#0B1D51]">{formatCurrency(st.annualFee)}</strong>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 p-1.5 rounded-lg">
                          <span className="block text-[10px] text-emerald-700 font-bold">Paid</span>
                          <strong className="text-emerald-800">{formatCurrency(st.paidFee)}</strong>
                        </div>
                        <div className="bg-rose-50 border border-rose-300 p-1.5 rounded-lg">
                          <span className="block text-[10px] text-rose-700 font-bold">Due</span>
                          <strong className="text-[#D90429]">{formatCurrency(st.pendingFee)}</strong>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-800 pt-1 font-bold">
                        कृपया बकाया शुल्क <strong className="text-[#D90429]">{feeDueDate}</strong> तक विद्यालय कार्यालय में जमा करें।
                      </p>
                    </div>
                  );
                })
              : bulkFormat === 'BULK_GATE_PASS'
              ? bulkStudents.map((s) => (
                  <div
                    key={s.id}
                    className="relative overflow-hidden border-2 rounded-xl p-3.5 space-y-2 text-xs break-inside-avoid doc-guilloche-blue shadow-xs"
                    style={{ borderColor: palette.primary }}
                  >
                    <div className="relative z-10 flex items-center justify-between rounded-lg px-2.5 py-1.5 bg-white border border-amber-300">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <img
                          src={logoSrc}
                          alt="School Crest"
                          className="h-9 w-9 rounded-full bg-white border border-amber-400 p-0.5 object-contain shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <img
                          src={DEFAULT_SCHOOL_CREST}
                          alt={coreDirectory.settings.schoolName || 'Madani Memorial Public School'}
                          className="h-11 w-full max-w-[250px] object-contain object-left mix-blend-multiply"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#D90429] font-bold shrink-0">
                        GATE PASS · {formatDateDMY(issueDate)}
                      </span>
                    </div>
                    <div>
                      Student: <strong className="text-[#0B1D51]">{s.firstName} {s.lastName}</strong> · Class:{' '}
                      <strong className="text-[#D90429]">{s.className}-{s.section}</strong>
                    </div>
                    <div>
                      Adm No: <strong className="font-mono text-[#0018A8]">{s.admissionNo}</strong> · Village:{' '}
                      <strong>{getStudentVillage(s)}</strong>
                    </div>
                    <div>Parent / Escort Name: ____________________________</div>
                    <div>Reason &amp; Exit Time: ______________________________</div>
                    <div className="flex justify-between pt-4 text-[11px] font-bold text-[#0B1D51]">
                      <span>Class Teacher Sign</span>
                      <span>Principal / Gate Security</span>
                    </div>
                  </div>
                ))
              : bulkFormat === 'BULK_NOTEBOOK_SLIPS'
              ? bulkStudents.map((s) => {
                  const photo = resolveMediaUri(s.photoUrl, mediaCache, '');
                  return (
                    <div
                      key={s.id}
                      className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8] shadow-xs break-inside-avoid"
                    >
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                        <img src={logoSrc} alt="" className="w-24 h-24 rounded-full object-contain opacity-[0.07]" referrerPolicy="no-referrer" />
                      </div>
                      <div className="relative z-10 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                        <img src={logoSrc} alt="Crest" className="w-9 h-9 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0" referrerPolicy="no-referrer" />
                        <div className="min-w-0 flex-1 text-center">
                          <div className="text-[11.5px] font-black text-amber-300 leading-tight truncate uppercase">
                            {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                          </div>
                          <div className="text-[8px] font-bold text-amber-100/95 truncate">
                            {coreDirectory.settings.affiliationNo ? `Affiliated: ${coreDirectory.settings.affiliationNo} | ` : ''}UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                          </div>
                          <div className="text-[7.5px] font-semibold text-white/90 truncate">
                            {coreDirectory.settings.address || 'Nagora, Badnawar, Dhar (M.P.)'} · Ph: {coreDirectory.settings.phone || ''}
                          </div>
                        </div>
                      </div>
                      <div className="relative z-10 px-2.5 py-2 flex items-center gap-2.5">
                        <div className="w-15 h-19 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                          {photo ? (
                            <img src={photo} alt={s.firstName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="text-base font-black text-[#8b1116]">{s.firstName[0]}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 text-[10px] space-y-0.5">
                          <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                            <span className="font-bold text-[#8b1116] shrink-0">Name:</span>
                            <span className="font-black text-slate-900 uppercase truncate">{s.firstName} {s.lastName}</span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                            <span><strong className="text-[#8b1116]">Class:</strong> <strong className="text-slate-900">{s.className}</strong></span>
                            <span><strong className="text-[#8b1116]">Sec:</strong> <strong className="text-slate-900">{s.section || 'A'}</strong></span>
                          </div>
                          <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                            <span className="font-bold text-[#8b1116] shrink-0">Father:</span>
                            <span className="font-bold text-slate-900 truncate">{s.fatherName || '—'}</span>
                          </div>
                          <div className="flex items-baseline justify-between gap-1 border-b border-dashed border-slate-300 pb-0.5">
                            <span><strong className="text-[#8b1116]">Roll No:</strong> <strong className="font-mono text-slate-900">{s.rollNo || s.admissionNo}</strong></span>
                            <span><strong className="text-[#8b1116]">DOB:</strong> <strong className="font-mono text-slate-900">{formatDateDMY(s.dob)}</strong></span>
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="font-bold text-[#8b1116] shrink-0">Subject:</span>
                            <span className="flex-1 border-b border-slate-500 h-2.5" />
                          </div>
                        </div>
                        <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                          <QRCodeSVG value={s.qrCodeToken || s.admissionNo || s.id} size={44} />
                        </div>
                      </div>
                      <div className="relative z-10 bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8px] font-black tracking-wide uppercase">
                        {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'} · {activeSession}
                      </div>
                    </div>
                  );
                })
              : bulkFormat === 'BULK_STAFF_ID_CARDS'
              ? coreDirectory.teachers.map((tch) => {
                  const photo = resolveMediaUri(tch.photoUrl, mediaCache, '');
                  return (
                    <div
                      key={tch.id}
                      className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8] shadow-xs break-inside-avoid"
                    >
                      <div className="relative z-10 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                        <img src={logoSrc} alt="Crest" className="w-9 h-9 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0" referrerPolicy="no-referrer" />
                        <div className="min-w-0 flex-1 text-center">
                          <div className="text-[11.5px] font-black text-amber-300 leading-tight truncate uppercase">
                            {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                          </div>
                          <div className="text-[8px] font-bold text-amber-100/95 truncate">
                            STAFF IDENTITY CARD ({activeSession}) · UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                          </div>
                        </div>
                      </div>
                      <div className="relative z-10 px-2.5 py-2 flex items-center gap-2.5">
                        <div className="w-15 h-19 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                          {photo ? (
                            <img src={photo} alt={tch.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="text-base font-black text-[#8b1116]">{tch.name[0]}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 text-[10px] space-y-0.5">
                          <div className="font-black text-slate-900 uppercase truncate border-b border-dashed border-slate-300 pb-0.5">
                            {tch.name}
                          </div>
                          <div className="font-bold text-[#8b1116] truncate">
                            Post: <strong className="text-slate-900">{tch.designation || 'Faculty'}</strong>
                          </div>
                          <div className="font-bold text-slate-700 truncate">Subject: {tch.subjects?.length ? tch.subjects.join(', ') : 'General'}</div>
                          <div className="font-mono font-bold text-slate-800">
                            ID: {tch.employeeId || tch.id.slice(-5).toUpperCase()} · Mob: {tch.phone || '—'}
                          </div>
                        </div>
                        <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                          <QRCodeSVG value={`MMPS-STAFF:${tch.employeeId || tch.id}:${tch.name}`} size={44} />
                        </div>
                      </div>
                      <div className="relative z-10 bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8px] font-black tracking-wide uppercase">
                        OFFICIAL STAFF ID · {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                      </div>
                    </div>
                  );
                })
              : undefined
          }
        >
          {(bulkFormat === 'BULK_ATTENDANCE_REGISTER' ||
            bulkFormat === 'BULK_CLASS_ROSTER') &&
            renderBulkPreviewContent()}
        </PrintModal>
      )}

      {/* Manual Register Log Modal */}
      {showManualLogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManualLog}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-[#0B1D51]">
              Log Issued Document Manually
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Document Title *
              </label>
              <input
                type="text"
                required
                value={manualLogTitle}
                onChange={(e) => setManualLogTitle(e.target.value)}
                placeholder="e.g. Bonafide Certificate / Transfer Certificate"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Recipient Name *
              </label>
              <input
                type="text"
                required
                value={manualLogRecipient}
                onChange={(e) => setManualLogRecipient(e.target.value)}
                placeholder="Student / Staff / Office Name"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Class / Reference Details
              </label>
              <input
                type="text"
                value={manualLogMeta}
                onChange={(e) => setManualLogMeta(e.target.value)}
                placeholder="Class 8 · Adm No 204"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={manualLogRemarks}
                onChange={(e) => setManualLogRemarks(e.target.value)}
                placeholder="Optional remarks"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManualLogModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
              >
                Save to Register
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: CLASS-WISE BULK PDF/JPEG EXPORT & WHATSAPP SEND HUB        */}
      {/* ================================================================= */}
      {activeSubTab === 'bulk_send' && <BulkDocumentSendHub />}
    </div>
  );
};
