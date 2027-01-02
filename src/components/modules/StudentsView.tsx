import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { QRCodeSVG } from 'qrcode.react';
import { formatStudentOptionLabel, getStudentAddressLabel } from '../../lib/studentDisplayUtils';
import {
  UserPlus,
  Search,
  Upload,
  Download,
  Printer,
  CreditCard,
  Edit2,
  Trash2,
  Camera,
  X,
  MessageCircle,
  ClipboardList,
  Award,
  ArrowUpCircle,
  FileCheck2,
  Copy,
  Check,
  CheckCircle2,
  ExternalLink,
  QrCode,
  Sparkles,
  Users,
  Save,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  AdmissionRequest,
  AdmissionRequestStatus,
  Student,
  StudentDocumentChecklist,
} from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { SHARED_APP_URL } from '../../lib/firebase';
import { t } from '../../lib/i18n';
import { PrintModal } from '../PrintModal';
import { CornerOrnament, SchoolStampSvg } from '../DocumentPaperCanvas';
import {
  WHATSAPP_TEMPLATES,
  buildWhatsAppUrl,
  fillWhatsAppTemplate,
} from '../../lib/whatsappUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { exportObjectsToStyledExcel } from '../../lib/styledExcelUtils';
import {
  sanitizeMobile10,
  sanitizeAadhaar12,
  sanitizeSssm9,
  sanitizeFamilyId8,
  sanitizeBankAccount,
  sanitizeIfsc11,
  isValidMobile10,
  isValidAadhaar12,
  isValidSssm9,
  validateStudentAccuracyFields,
} from '../../lib/validationUtils';

type StudentSortField =
  | 'NAME'
  | 'CLASS'
  | 'VILLAGE'
  | 'ADMISSION_NO'
  | 'ROLL_NO'
  | 'FATHER_NAME'
  | 'PHONE'
  | 'DOCS';

type DataAccuracyFilter =
  | 'ALL'
  | 'INCOMPLETE_MOBILE'
  | 'INCOMPLETE_AADHAAR'
  | 'INCOMPLETE_ANY';

type StudentsSubTab =
  | 'directory'
  | 'bulk_edit'
  | 'siblings_linker'
  | 'requests'
  | 'whatsapp'
  | 'certificates'
  | 'promotion'
  | 'documents';

const DOCUMENT_FIELDS: Array<{
  key: keyof StudentDocumentChecklist;
  labelEn: string;
  labelHi: string;
}> = [
  { key: 'birthCertificate', labelEn: 'Birth Cert', labelHi: 'जन्म प्रमाण-पत्र' },
  { key: 'aadharCard', labelEn: 'Aadhar', labelHi: 'आधार कार्ड' },
  { key: 'samagraId', labelEn: 'Samagra (SSSM)', labelHi: 'समग्र आईडी' },
  { key: 'transferCertificate', labelEn: 'Prev. TC', labelHi: 'पूर्व टी.सी.' },
  { key: 'marksheet', labelEn: 'Marksheet', labelHi: 'अंकसूची' },
  { key: 'passportPhoto', labelEn: 'Photo', labelHi: 'पासपोर्ट फोटो' },
  { key: 'bankPassbook', labelEn: 'Bank Passbook', labelHi: 'बैंक पासबुक' },
  { key: 'casteCertificate', labelEn: 'Caste Cert', labelHi: 'जाति प्रमाण-पत्र' },
];

const emptyStudentForm = (
  defaultClass = 'Class 1',
  activeSession = '2026-27'
): Omit<Student, 'id'> => ({
  admissionNo: '',
  rollNo: '',
  firstName: '',
  lastName: '',
  className: defaultClass,
  section: 'A',
  fatherName: '',
  motherName: '',
  guardianPhone: '',
  address: '',
  dob: '',
  gender: 'Male',
  bloodGroup: '',
  qrCodeToken: `MMPS_${Date.now().toString(36).toUpperCase()}`,
  isFeeConcession: false,
  concessionPercent: 0,
  photoUrl: '',
  sssmId: '',
  familyId: '',
  aadharNo: '',
  penNumber: '',
  apaarId: '',
  caste: '',
  busRouteId: 'Nagora',
  villageCategory: 'Nagora',
  bankAccountNo: '',
  ifscCode: '',
  admissionDate: todayIso(),
  academicYear: activeSession,
  status: 'ACTIVE',
  previousSchool: '',
  documentsSubmitted: {},
});

const emptyRequestForm = (defaultClass = 'Class 1'): Omit<AdmissionRequest, 'id' | 'requestNo' | 'submittedAt'> => ({
  studentName: '',
  fatherName: '',
  motherName: '',
  guardianPhone: '',
  whatsappPhone: '',
  dob: '',
  gender: 'Male',
  applyingClass: defaultClass,
  villageCategory: 'Nagora',
  address: '',
  previousSchool: '',
  previousPercentage: '',
  aadharNo: '',
  sssmId: '',
  caste: '',
  source: 'WALK_IN',
  status: 'NEW',
  followUpDate: todayIso(),
  notes: '',
});

export const StudentsView: React.FC = () => {
  const {
    lang,
    userRole,
    accessControl,
    activeSession,
    coreDirectory,
    studentsData,
    academicOps,
    financeData,
    mediaCache,
    updateStudentsData,
    updateFinanceData,
    uploadMediaPhoto,
  } = useErp();

  const allowedStudentSubTabs = useMemo<StudentsSubTab[]>(() => {
    const all: StudentsSubTab[] = [
      'directory',
      'bulk_edit',
      'siblings_linker',
      'requests',
      'whatsapp',
      'certificates',
      'promotion',
      'documents',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'students', id)
    );
  }, [userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<StudentsSubTab>(
    () => allowedStudentSubTabs[0] || 'directory'
  );
  useReportActiveSubTab('students', subTab);

  React.useEffect(() => {
    if (allowedStudentSubTabs.length > 0 && !allowedStudentSubTabs.includes(subTab)) {
      setSubTab(allowedStudentSubTabs[0]);
    }
  }, [allowedStudentSubTabs, subTab]);

  React.useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'students' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'students', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as StudentsSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  // Manual & Mobile-Only Sibling Linker State
  const [sibClassFilter, setSibClassFilter] = useState<string>('ALL');
  const [sibSelectedStudentId, setSibSelectedStudentId] = useState<string>('');
  const [sibBasketIds, setSibBasketIds] = useState<string[]>([]);
  const [sibSharedMobile, setSibSharedMobile] = useState<string>('');
  const [sibCustomGroupId, setSibCustomGroupId] = useState<string>('');

  const [showImportWizardModal, setShowImportWizardModal] = useState(false);
  const [importReplaceExisting, setImportReplaceExisting] = useState(false);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE'>('ALL');
  const [sortField, setSortField] = useState<StudentSortField>('CLASS');
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC'>('ASC');
  const [accuracyFilter, setAccuracyFilter] = useState<DataAccuracyFilter>('ALL');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Student, 'id'>>(() =>
    emptyStudentForm(coreDirectory.classes[0]?.name || 'Class 1', activeSession)
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Online Admission Request / Enquiry Modal state
  const [reqFilterStatus, setReqFilterStatus] = useState<'ALL' | AdmissionRequestStatus>('ALL');
  const [showReqModal, setShowReqModal] = useState(false);
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [reqForm, setReqForm] = useState(() => emptyRequestForm(coreDirectory.classes[0]?.name || 'Class 1'));
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);

  // WhatsApp Hub & Bulk All-Parents Broadcast Queue state
  const [waTemplateId, setWaTemplateId] = useState<string>(WHATSAPP_TEMPLATES[0].id);
  const [waCustomBody, setWaCustomBody] = useState<string>(WHATSAPP_TEMPLATES[0].body);
  const [waClassFilter, setWaClassFilter] = useState('ALL');
  const [waVillageFilter, setWaVillageFilter] = useState('ALL');
  const [waOnlyDefaulters, setWaOnlyDefaulters] = useState(false);
  const [waSearch, setWaSearch] = useState('');
  const [copiedWaStudentId, setCopiedWaStudentId] = useState<string | null>(null);
  const [waSelectedIds, setWaSelectedIds] = useState<string[]>([]);
  const [waSentIds, setWaSentIds] = useState<Record<string, boolean>>({});
  const [waBulkQueueOpen, setWaBulkQueueOpen] = useState<boolean>(false);
  const [waCopiedAllSummary, setWaCopiedAllSummary] = useState<boolean>(false);

  // Certificates & TC state
  const [certStudentId, setCertStudentId] = useState<string>('');
  const [certType, setCertType] = useState<'TC' | 'BONAFIDE' | 'CHARACTER'>('TC');
  const [tcNumber, setTcNumber] = useState(`TC-${new Date().getFullYear()}-001`);
  const [tcLeaveDate, setTcLeaveDate] = useState(todayIso());
  const [tcReason, setTcReason] = useState('Parents Request / Higher Studies');
  const [tcConduct, setTcConduct] = useState('Good & Obedient');
  const [certRemarks, setCertRemarks] = useState('All school dues cleared.');

  // Promotion & Bulk Tools state
  const [promoFromClass, setPromoFromClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [promoToClass, setPromoToClass] = useState(coreDirectory.classes[1]?.name || 'Class 2');
  const [promoTargetSession, setPromoTargetSession] = useState('2027-28');
  const [selectedPromoIds, setSelectedPromoIds] = useState<string[]>([]);
  const [rollClass, setRollClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [rollSection, setRollSection] = useState('A');
  const [bulkCatTarget, setBulkCatTarget] = useState('Nagora');

  // Documents Checklist Filter
  const [docClassFilter, setDocClassFilter] = useState('ALL');
  const [docOnlyPending, setDocOnlyPending] = useState(false);

  // Directory Multi-Select & Bulk Action Bar State
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [bulkActionClass, setBulkActionClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [bulkActionSection, setBulkActionSection] = useState('A');
  const [bulkActionVillage, setBulkActionVillage] = useState('Nagora');
  const [bulkActionStatus, setBulkActionStatus] = useState<'ACTIVE' | 'TC_ISSUED' | 'INACTIVE'>('ACTIVE');
  const [bulkAdmPrefix, setBulkAdmPrefix] = useState(`MMPS/${new Date().getFullYear().toString().slice(-2)}/`);
  const [bulkAdmStartNo, setBulkAdmStartNo] = useState('101');

  // Tab: Bulk Spreadsheet Editor State
  const [bulkGridClassFilter, setBulkGridClassFilter] = useState('ALL');
  const [bulkGridSectionFilter, setBulkGridSectionFilter] = useState('ALL');
  const [bulkGridVillageFilter, setBulkGridVillageFilter] = useState('ALL');
  const [bulkGridSearch, setBulkGridSearch] = useState('');
  const [bulkDrafts, setBulkDrafts] = useState<Record<string, Partial<Student>>>({});
  const [bulkFeeDrafts, setBulkFeeDrafts] = useState<
    Record<string, { lastDues?: number; customFee?: number; discount?: number }>
  >({});
  const [bulkPhotoUploading, setBulkPhotoUploading] = useState(false);
  const [bulkPhotoMatchMode, setBulkPhotoMatchMode] = useState<'AUTO_OR_SEQUENTIAL' | 'AUTO_ONLY'>(
    'AUTO_OR_SEQUENTIAL'
  );
  const [rowPhotoUploadingId, setRowPhotoUploadingId] = useState<string | null>(null);
  const bulkPhotosInputRef = useRef<HTMLInputElement>(null);

  // Print Modal Modes
  const [printMode, setPrintMode] = useState<
    | { type: 'ADMISSION'; student: Student }
    | { type: 'ID_CARD'; student: Student }
    | { type: 'BULK_ID_CARDS'; students: Student[] }
    | { type: 'PORTAL_QR_POSTER' }
    | { type: 'CERTIFICATE'; certType: 'TC' | 'BONAFIDE' | 'CHARACTER'; student: Student }
    | null
  >(null);

  const excelInputRef = useRef<HTMLInputElement>(null);

  const portalUrl = useMemo(() => {
    try {
      const origin =
        window.location.origin && !window.location.origin.includes('localhost')
          ? window.location.origin
          : SHARED_APP_URL;
      return `${origin}/?portal=admission`;
    } catch {
      return `${SHARED_APP_URL}/?portal=admission`;
    }
  }, []);

  const villageCategories = useMemo(() => {
    const groups = coreDirectory.routeFeeGroups || [];
    if (groups.length > 0) return groups;
    return [
      { id: 'cat_nagora', name: 'Nagora', monthlyFee: 0, classFees: { 'Class 1': 6500 } },
      { id: 'cat_palwada', name: 'Palwada', monthlyFee: 200, classFees: { 'Class 1': 8500 } },
      { id: 'cat_badagara', name: 'Badagara', monthlyFee: 250, classFees: { 'Class 1': 9000 } },
      { id: 'cat_nogawa', name: 'Nogawa', monthlyFee: 300, classFees: { 'Class 1': 9500 } },
      { id: 'cat_babarda', name: 'Babarda', monthlyFee: 350, classFees: { 'Class 1': 10000 } },
    ];
  }, [coreDirectory.routeFeeGroups]);

  const getAutoCategoryClassFee = (catName: string, clsName: string): number => {
    const clean = (catName || 'Nagora').trim().toLowerCase();
    const matched =
      villageCategories.find(
        (c) => c.name.toLowerCase() === clean || c.id.toLowerCase() === clean
      ) || villageCategories[0];
    return Number(matched?.classFees?.[clsName] ?? 6500);
  };

  const getStudentVillage = (s: Student) =>
    s.villageCategory || studentsData.studentRouteMap?.[s.id] || s.busRouteId || 'Nagora';

  const getDocsCount = (s: Student) => {
    const d = s.documentsSubmitted || {};
    return DOCUMENT_FIELDS.filter((f) => Boolean(d[f.key])).length;
  };

  const getMissingDocLabels = (s: Student) => {
    const d = s.documentsSubmitted || {};
    return DOCUMENT_FIELDS.filter((f) => !d[f.key]).map((f) => `${f.labelHi} (${f.labelEn})`);
  };

  const admissionRequests = studentsData.admissionRequests || [];
  const pendingRequestsCount = admissionRequests.filter(
    (r) => r.status === 'NEW' || r.status === 'FOLLOW_UP' || r.status === 'TEST_SCHEDULED'
  ).length;
  const activeStudentsCount = studentsData.students.filter((s) => (s.status || 'ACTIVE') === 'ACTIVE').length;
  const tcStudentsCount = studentsData.students.filter((s) => s.status === 'TC_ISSUED').length;
  const incompleteDocsCount = studentsData.students.filter((s) => getDocsCount(s) < DOCUMENT_FIELDS.length).length;

  const incompleteMobileCount = useMemo(
    () =>
      studentsData.students.filter((s) => {
        const d = (s.guardianPhone || '').replace(/\D/g, '');
        return d.length !== 10 || (s.guardianPhone || '').includes('*');
      }).length,
    [studentsData.students]
  );

  const incompleteAadhaarCount = useMemo(
    () =>
      studentsData.students.filter((s) => {
        const raw = (s.aadharNo || '').trim();
        if (!raw) return true;
        const d = raw.replace(/\D/g, '');
        return d.length !== 12 || raw.includes('*');
      }).length,
    [studentsData.students]
  );

  const getClassOrderRank = (className: string): number => {
    const idx = coreDirectory.classes.findIndex(
      (c) => c.name.toLowerCase() === (className || '').toLowerCase()
    );
    if (idx >= 0) return idx;
    const numMatch = (className || '').match(/\d+/);
    if (numMatch) return 10 + parseInt(numMatch[0], 10);
    return 999;
  };

  const toggleColumnSort = (field: StudentSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortField(field);
      setSortDirection('ASC');
    }
  };

  const sortStudentArray = (list: Student[]): Student[] => {
    const dir = sortDirection === 'ASC' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'NAME') {
        const nameA = `${a.firstName || ''} ${a.lastName || ''}`.trim().toLowerCase();
        const nameB = `${b.firstName || ''} ${b.lastName || ''}`.trim().toLowerCase();
        return nameA.localeCompare(nameB, undefined, { numeric: true }) * dir;
      }
      if (sortField === 'CLASS') {
        const rankDiff = getClassOrderRank(a.className) - getClassOrderRank(b.className);
        if (rankDiff !== 0) return rankDiff * dir;
        const secDiff = (a.section || 'A').localeCompare(b.section || 'A');
        if (secDiff !== 0) return secDiff * dir;
        const nameA = `${a.firstName || ''} ${a.lastName || ''}`.trim().toLowerCase();
        const nameB = `${b.firstName || ''} ${b.lastName || ''}`.trim().toLowerCase();
        return nameA.localeCompare(nameB, undefined, { numeric: true });
      }
      if (sortField === 'VILLAGE') {
        const vilA = getStudentVillage(a).toLowerCase();
        const vilB = getStudentVillage(b).toLowerCase();
        const vDiff = vilA.localeCompare(vilB);
        if (vDiff !== 0) return vDiff * dir;
        return getClassOrderRank(a.className) - getClassOrderRank(b.className);
      }
      if (sortField === 'ADMISSION_NO') {
        return (
          (a.admissionNo || '').localeCompare(b.admissionNo || '', undefined, {
            numeric: true,
          }) * dir
        );
      }
      if (sortField === 'ROLL_NO') {
        const rA = parseInt((a.rollNo || '').replace(/\D/g, ''), 10) || 99999;
        const rB = parseInt((b.rollNo || '').replace(/\D/g, ''), 10) || 99999;
        if (rA !== rB) return (rA - rB) * dir;
        return (a.rollNo || '').localeCompare(b.rollNo || '') * dir;
      }
      if (sortField === 'FATHER_NAME') {
        return (a.fatherName || '').localeCompare(b.fatherName || '') * dir;
      }
      if (sortField === 'PHONE') {
        return (a.guardianPhone || '').localeCompare(b.guardianPhone || '') * dir;
      }
      if (sortField === 'DOCS') {
        return (getDocsCount(a) - getDocsCount(b)) * dir;
      }
      return 0;
    });
  };

  const matchesAccuracyFilter = (s: Student): boolean => {
    if (accuracyFilter === 'ALL') return true;
    const mobDigits = (s.guardianPhone || '').replace(/\D/g, '');
    const mobInvalid = mobDigits.length !== 10 || (s.guardianPhone || '').includes('*');
    const aadhRaw = (s.aadharNo || '').trim();
    const aadhDigits = aadhRaw.replace(/\D/g, '');
    const aadhInvalid = !aadhRaw || aadhDigits.length !== 12 || aadhRaw.includes('*');
    if (accuracyFilter === 'INCOMPLETE_MOBILE') return mobInvalid;
    if (accuracyFilter === 'INCOMPLETE_AADHAAR') return aadhInvalid;
    return mobInvalid || aadhInvalid;
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = studentsData.students.filter((s) => {
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (sectionFilter !== 'ALL' && s.section !== sectionFilter) return false;
      const stStatus = s.status || 'ACTIVE';
      if (statusFilter !== 'ALL' && stStatus !== statusFilter) return false;
      const stCat = getStudentVillage(s);
      if (villageFilter !== 'ALL' && stCat.toLowerCase() !== villageFilter.toLowerCase()) return false;
      if (!matchesAccuracyFilter(s)) return false;
      if (!q) return true;
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q) ||
        (s.guardianPhone || '').toLowerCase().includes(q) ||
        (s.aadharNo || '').toLowerCase().includes(q) ||
        (s.sssmId || '').toLowerCase().includes(q) ||
        stCat.toLowerCase().includes(q)
      );
    });
    return sortStudentArray(base);
  }, [
    studentsData.students,
    studentsData.studentRouteMap,
    search,
    classFilter,
    sectionFilter,
    villageFilter,
    statusFilter,
    accuracyFilter,
    sortField,
    sortDirection,
  ]);

  const filteredRequests = useMemo(() => {
    return admissionRequests.filter((r) => {
      if (reqFilterStatus !== 'ALL' && r.status !== reqFilterStatus) return false;
      return true;
    });
  }, [admissionRequests, reqFilterStatus]);

  const getStudentLiveFeeStats = (s: Student) => {
    const village = getStudentVillage(s);
    const customFee = studentsData.studentCustomFees?.[s.id];
    const annualFee =
      customFee !== undefined && customFee > 0
        ? Number(customFee)
        : getAutoCategoryClassFee(village, s.className);
    const lastDues = Number(studentsData.studentPreviousDues?.[s.id] || 0);
    const fixedDisc = Number(studentsData.studentDiscounts?.[s.id] || 0);
    const concDisc = s.isFeeConcession
      ? Math.round((annualFee * Number(s.concessionPercent || 0)) / 100)
      : 0;
    const myReceipts = financeData.feeRecords.filter((r) => r.studentId === s.id);
    const receiptDisc = myReceipts.reduce(
      (acc, r) => acc + Number(r.discountAmount || 0),
      0
    );
    const totalDisc = fixedDisc + concDisc + receiptDisc;
    const netPayable = Math.max(0, annualFee + lastDues - totalDisc);
    const totalPaid = myReceipts.reduce((acc, r) => acc + Number(r.amount || 0), 0);
    const pendingFee = Math.max(0, netPayable - totalPaid);
    const latestReceipt = myReceipts[0] || null;
    return {
      village,
      annualFee,
      lastDues,
      totalDisc,
      netPayable,
      totalPaid,
      pendingFee,
      latestReceipt,
    };
  };

  const waRecipients = useMemo(() => {
    const q = waSearch.trim().toLowerCase();
    return studentsData.students.filter((s) => {
      if ((s.status || 'ACTIVE') === 'TC_ISSUED') return false;
      if (waClassFilter !== 'ALL' && s.className !== waClassFilter) return false;
      const v = getStudentVillage(s);
      if (waVillageFilter !== 'ALL' && v.toLowerCase() !== waVillageFilter.toLowerCase()) return false;
      if (waOnlyDefaulters) {
        const feeStats = getStudentLiveFeeStats(s);
        if (feeStats.pendingFee <= 0) return false;
      }
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q) ||
        (s.guardianPhone || '').toLowerCase().includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q)
      );
    });
  }, [
    studentsData.students,
    studentsData.studentRouteMap,
    studentsData.studentCustomFees,
    studentsData.studentPreviousDues,
    studentsData.studentDiscounts,
    financeData.feeRecords,
    waClassFilter,
    waVillageFilter,
    waOnlyDefaulters,
    waSearch,
  ]);

  const promoSourceStudents = useMemo(
    () =>
      studentsData.students.filter(
        (s) => s.className === promoFromClass && (s.status || 'ACTIVE') === 'ACTIVE'
      ),
    [studentsData.students, promoFromClass]
  );

  const selectedCertStudent = useMemo(
    () => studentsData.students.find((s) => s.id === certStudentId) || studentsData.students[0] || null,
    [studentsData.students, certStudentId]
  );

  const openNewAdmission = () => {
    const nextAdm = `MMPS-${String(studentsData.students.length + 101).padStart(4, '0')}`;
    setEditingId(null);
    setForm({
      ...emptyStudentForm(coreDirectory.classes[0]?.name || 'Class 1', activeSession),
      admissionNo: nextAdm,
    });
    setShowFormModal(true);
  };

  const openEdit = (s: Student) => {
    setEditingId(s.id);
    const { id: _id, ...rest } = s;
    const cat = getStudentVillage(s);
    setForm({
      ...rest,
      villageCategory: cat,
      busRouteId: cat,
      documentsSubmitted: s.documentsSubmitted || {},
    });
    setShowFormModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const entityKey = editingId || form.admissionNo || `stu_${Date.now()}`;
      const cloudUri = await uploadMediaPhoto('STUDENT', entityKey, file);
      setForm((prev) => ({ ...prev, photoUrl: cloudUri }));
    } catch (err) {
      console.error('Photo upload error', err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  // 1-Click Direct Row Photo Upload (No modal required)
  const handleQuickRowPhotoUpload = async (student: Student, file?: File) => {
    if (!file) return;
    setRowPhotoUploadingId(student.id);
    try {
      const cloudUri = await uploadMediaPhoto('STUDENT', student.id, file);
      updateStudentsData((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === student.id ? { ...st, photoUrl: cloudUri } : st
        ),
      }));
      setFeedbackBanner(
        `✅ ${student.firstName} ${student.lastName} (${student.admissionNo}) का फोटो सफलतापूर्वक अपलोड और सेव हो गया!`
      );
    } catch (err) {
      console.error('Quick row photo upload error', err);
    } finally {
      setRowPhotoUploadingId(null);
    }
  };

  // Bulk Multiple Photos Upload (Auto-Match by Admission No / Roll No / Name + Optional Sequential Fill)
  const handleBulkMultiPhotosUpload = async (
    files: FileList | null,
    targetPool: Student[]
  ) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    setBulkPhotoUploading(true);
    try {
      const pool = targetPool.length > 0 ? targetPool : studentsData.students;
      const usedStudentIds = new Set<string>();
      const assignments: Array<{ student: Student; file: File; matchType: string }> = [];
      const unmatchedFiles: File[] = [];

      const normalizeKey = (raw: string) =>
        raw
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9\u0900-\u097F]/g, '');

      for (const file of fileArray) {
        const baseName = file.name.replace(/\.[^/.]+$/, '').trim();
        const normBase = normalizeKey(baseName);
        const digitsOnly = baseName.replace(/\D/g, '');

        // 1. Try exact Admission No match or trailing digits of Admission No
        let matched =
          pool.find(
            (s) =>
              !usedStudentIds.has(s.id) &&
              (normalizeKey(s.admissionNo) === normBase ||
                (digitsOnly.length >= 2 &&
                  s.admissionNo.replace(/\D/g, '') === digitsOnly))
          ) ||
          // 2. Try Roll No match inside filtered pool
          pool.find(
            (s) =>
              !usedStudentIds.has(s.id) &&
              s.rollNo &&
              (normalizeKey(s.rollNo) === normBase ||
                (digitsOnly.length > 0 && s.rollNo.trim() === digitsOnly))
          ) ||
          // 3. Try Full Name or First Name match
          pool.find((s) => {
            if (usedStudentIds.has(s.id)) return false;
            const fullNameNorm = normalizeKey(`${s.firstName}${s.lastName}`);
            const firstNorm = normalizeKey(s.firstName);
            return (
              (fullNameNorm && (normBase === fullNameNorm || normBase.includes(fullNameNorm))) ||
              (firstNorm.length >= 3 && normBase === firstNorm)
            );
          });

        if (matched) {
          usedStudentIds.add(matched.id);
          assignments.push({ student: matched, file, matchType: 'Auto-Matched' });
        } else {
          unmatchedFiles.push(file);
        }
      }

      // If sequential fallback is enabled, assign unmatched files to remaining visible students (prioritizing those without photos)
      if (bulkPhotoMatchMode === 'AUTO_OR_SEQUENTIAL' && unmatchedFiles.length > 0) {
        const remainingWithoutPhoto = pool.filter(
          (s) => !usedStudentIds.has(s.id) && !s.photoUrl
        );
        const remainingWithPhoto = pool.filter(
          (s) => !usedStudentIds.has(s.id) && Boolean(s.photoUrl)
        );
        const sequentialCandidates = [...remainingWithoutPhoto, ...remainingWithPhoto];

        unmatchedFiles.forEach((file, idx) => {
          const candidate = sequentialCandidates[idx];
          if (candidate) {
            usedStudentIds.add(candidate.id);
            assignments.push({ student: candidate, file, matchType: 'Sequential' });
          }
        });
      }

      if (assignments.length === 0) {
        setFeedbackBanner(
          '⚠️ किसी भी फोटो का नाम छात्र के Admission No, Roll No या नाम से मैच नहीं हुआ। कृपया "Auto-Match + क्रम से लगाएं" विकल्प चुनें या फोटो का नाम Admission No/नाम पर रखें।'
        );
        return;
      }

      const uploadedUrlByStudentId: Record<string, string> = {};
      for (const item of assignments) {
        const uri = await uploadMediaPhoto('STUDENT', item.student.id, item.file);
        uploadedUrlByStudentId[item.student.id] = uri;
      }

      updateStudentsData((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          uploadedUrlByStudentId[st.id]
            ? { ...st, photoUrl: uploadedUrlByStudentId[st.id] }
            : st
        ),
      }));

      setFeedbackBanner(
        `🎉 बल्क फोटो अपलोड सफल! एक साथ ${assignments.length} छात्रों के फोटो अपलोड होकर आईडी कार्ड और छात्र पोर्टल पर सेव हो गए हैं।`
      );
    } catch (err) {
      console.error('Bulk photo upload error', err);
      setFeedbackBanner('बल्क फोटो अपलोड में त्रुटि आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBulkPhotoUploading(false);
      if (bulkPhotosInputRef.current) {
        bulkPhotosInputRef.current.value = '';
      }
    }
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim()) return;

    const accuracyError = validateStudentAccuracyFields(
      {
        guardianPhone: form.guardianPhone,
        aadharNo: form.aadharNo,
        sssmId: form.sssmId,
        familyId: form.familyId,
        bankAccountNo: form.bankAccountNo,
        ifscCode: form.ifscCode,
        requireMobile: false,
      },
      lang
    );
    if (accuracyError) {
      setFeedbackBanner(`⚠️ ${accuracyError}`);
      return;
    }

    const studentId = editingId || generateId('stu');
    const chosenCat = form.villageCategory || form.busRouteId || 'Nagora';
    const savedStudent: Student = {
      ...form,
      id: studentId,
      villageCategory: chosenCat,
      busRouteId: chosenCat,
      qrCodeToken: form.qrCodeToken || `MMPS_${studentId.toUpperCase()}`,
    };

    updateStudentsData((prev) => {
      const exists = prev.students.some((s) => s.id === studentId);
      const nextStudents = exists
        ? prev.students.map((s) => (s.id === studentId ? savedStudent : s))
        : [savedStudent, ...prev.students];

      return {
        ...prev,
        students: nextStudents,
        studentRouteMap: { ...prev.studentRouteMap, [studentId]: chosenCat },
      };
    });

    setShowFormModal(false);
    setFeedbackBanner(
      editingId
        ? `Student record updated for ${savedStudent.firstName} ${savedStudent.lastName}.`
        : `New student ${savedStudent.firstName} ${savedStudent.lastName} admitted (${savedStudent.admissionNo}).`
    );
  };

  const handleQuickChangeStudentCategory = (studentId: string, newCat: string) => {
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, villageCategory: newCat, busRouteId: newCat } : s
      ),
      studentRouteMap: {
        ...prev.studentRouteMap,
        [studentId]: newCat,
      },
    }));
  };

  const handleDeleteStudent = (id: string) => {
    updateStudentsData((prev) => {
      const nextRouteMap = { ...prev.studentRouteMap };
      delete nextRouteMap[id];
      return {
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        studentRouteMap: nextRouteMap,
      };
    });
  };

  // Admission Request handlers
  const handleSaveRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqForm.studentName.trim() || !reqForm.guardianPhone.trim()) return;
    if (!isValidMobile10(reqForm.guardianPhone)) {
      setFeedbackBanner(
        `⚠️ मोबाइल नंबर पूरे 10 अंकों का होना अनिवार्य है (अभी ${reqForm.guardianPhone.length} अंक हैं — न 9 अंक, न 11 अंक)।`
      );
      return;
    }
    const reqId = editingReqId || generateId('req');
    const existing = admissionRequests.find((x) => x.id === reqId);
    const reqObj: AdmissionRequest = {
      ...reqForm,
      id: reqId,
      requestNo:
        existing?.requestNo ||
        `REQ-${new Date().getFullYear()}-${String(admissionRequests.length + 101).padStart(3, '0')}`,
      submittedAt: existing?.submittedAt || new Date().toISOString(),
      admittedStudentId: existing?.admittedStudentId,
    };

    updateStudentsData((prev) => {
      const list = prev.admissionRequests || [];
      const exists = list.some((x) => x.id === reqId);
      return {
        ...prev,
        admissionRequests: exists
          ? list.map((x) => (x.id === reqId ? reqObj : x))
          : [reqObj, ...list],
      };
    });
    setShowReqModal(false);
    setEditingReqId(null);
    setFeedbackBanner(`Admission request ${reqObj.requestNo} saved & synced to cloud.`);
  };

  const handleApproveAndAdmitRequest = (req: AdmissionRequest) => {
    const parts = req.studentName.trim().split(/\s+/);
    const firstName = parts[0] || req.studentName;
    const lastName = parts.slice(1).join(' ');
    const newStudentId = generateId('stu');
    const nextAdmNo = `MMPS-${String(studentsData.students.length + 101).padStart(4, '0')}`;
    const classRollCount =
      studentsData.students.filter((s) => s.className === req.applyingClass).length + 1;

    const newStudent: Student = {
      id: newStudentId,
      admissionNo: nextAdmNo,
      rollNo: String(classRollCount),
      firstName,
      lastName,
      className: req.applyingClass || 'Class 1',
      section: 'A',
      fatherName: req.fatherName,
      motherName: req.motherName,
      guardianPhone: req.guardianPhone,
      address: req.address || req.villageCategory,
      dob: req.dob,
      gender: req.gender || 'Male',
      bloodGroup: '',
      qrCodeToken: `MMPS_${newStudentId.toUpperCase()}`,
      isFeeConcession: false,
      concessionPercent: 0,
      photoUrl: '',
      sssmId: req.sssmId || '',
      familyId: '',
      aadharNo: req.aadharNo || '',
      caste: req.caste || '',
      busRouteId: req.villageCategory || 'Nagora',
      villageCategory: req.villageCategory || 'Nagora',
      bankAccountNo: '',
      ifscCode: '',
      admissionDate: todayIso(),
      academicYear: activeSession,
      status: 'ACTIVE',
      previousSchool: req.previousSchool || '',
      documentsSubmitted: {},
    };

    updateStudentsData((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students],
      studentRouteMap: {
        ...prev.studentRouteMap,
        [newStudentId]: req.villageCategory || 'Nagora',
      },
      admissionRequests: (prev.admissionRequests || []).map((r) =>
        r.id === req.id ? { ...r, status: 'ADMITTED', admittedStudentId: newStudentId } : r
      ),
    }));

    setFeedbackBanner(
      `${req.studentName} officially admitted! Adm No: ${nextAdmNo} · Class: ${req.applyingClass} · Village: ${req.villageCategory}.`
    );
  };

  const handleUpdateRequestStatus = (reqId: string, status: AdmissionRequestStatus) => {
    updateStudentsData((prev) => ({
      ...prev,
      admissionRequests: (prev.admissionRequests || []).map((r) =>
        r.id === reqId ? { ...r, status } : r
      ),
    }));
  };

  const handleDeleteRequest = (reqId: string) => {
    updateStudentsData((prev) => ({
      ...prev,
      admissionRequests: (prev.admissionRequests || []).filter((r) => r.id !== reqId),
    }));
  };

  // Draft state for Document Verification Checklist so ticking checkboxes does NOT auto-save until "Save Changes" is clicked
  const [docChecklistDrafts, setDocChecklistDrafts] = useState<
    Record<string, StudentDocumentChecklist>
  >({});

  const pendingDocChecklistCount = Object.keys(docChecklistDrafts).length;

  const handleToggleDocument = (studentId: string, docKey: keyof StudentDocumentChecklist) => {
    const stu = studentsData.students.find((s) => s.id === studentId);
    const currentDocs = docChecklistDrafts[studentId] || stu?.documentsSubmitted || {};
    setDocChecklistDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...currentDocs,
        [docKey]: !currentDocs[docKey],
      },
    }));
  };

  const handleSaveDocChecklistChanges = () => {
    if (pendingDocChecklistCount === 0) {
      setFeedbackBanner('कोई नया बदलाव नहीं है (No unsaved document checklist changes).');
      return;
    }
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        const draft = docChecklistDrafts[s.id];
        if (!draft) return s;
        return {
          ...s,
          documentsSubmitted: draft,
        };
      }),
    }));
    setDocChecklistDrafts({});
    setFeedbackBanner(
      `✓ ${pendingDocChecklistCount} छात्रों की दस्तावेज़ चेकलिस्ट (Document Checklist) सफलतापूर्वक सहेज ली गई है!`
    );
  };

  // Issue TC and optionally update student status
  const handleIssueCertificateAndSaveTc = (markAsTcIssued: boolean) => {
    if (!selectedCertStudent) return;
    if (certType === 'TC' && markAsTcIssued) {
      updateStudentsData((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === selectedCertStudent.id
            ? {
                ...s,
                status: 'TC_ISSUED',
                tcNo: tcNumber,
                tcIssueDate: tcLeaveDate,
                tcReason,
              }
            : s
        ),
      }));
      setFeedbackBanner(
        `Transfer Certificate (${tcNumber}) saved & ${selectedCertStudent.firstName} marked as TC_ISSUED.`
      );
    }
    setPrintMode({ type: 'CERTIFICATE', certType, student: selectedCertStudent });
  };

  // Bulk Class Promotion
  const handleRunBulkPromotion = () => {
    const idsToPromote =
      selectedPromoIds.length > 0 ? selectedPromoIds : promoSourceStudents.map((s) => s.id);
    if (idsToPromote.length === 0) return;
    const idSet = new Set(idsToPromote);
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id)
          ? {
              ...s,
              className: promoToClass,
              academicYear: promoTargetSession,
            }
          : s
      ),
    }));
    setSelectedPromoIds([]);
    setFeedbackBanner(
      `Promoted ${idsToPromote.length} students from ${promoFromClass} to ${promoToClass} (Session ${promoTargetSession}).`
    );
  };

  // Auto Alphabetical Roll Number Generator
  const handleAutoGenerateRollNumbers = (sortBy: 'NAME' | 'ADMISSION_NO') => {
    const targetList = studentsData.students
      .filter((s) => s.className === rollClass && s.section === rollSection && (s.status || 'ACTIVE') === 'ACTIVE')
      .sort((a, b) => {
        if (sortBy === 'ADMISSION_NO') {
          return (a.admissionNo || '').localeCompare(b.admissionNo || '');
        }
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });
    if (targetList.length === 0) {
      setFeedbackBanner(`No active students found in ${rollClass} - Section ${rollSection}.`);
      return;
    }
    const rollMap = new Map<string, string>();
    targetList.forEach((st, idx) => {
      rollMap.set(st.id, String(idx + 1));
    });
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        rollMap.has(s.id) ? { ...s, rollNo: rollMap.get(s.id)! } : s
      ),
    }));
    setFeedbackBanner(
      `Assigned sequential Roll Numbers (1 to ${targetList.length}) for ${rollClass} - Section ${rollSection}.`
    );
  };

  // Bulk Village Category Assignment
  const handleBulkAssignVillage = () => {
    const ids =
      selectedPromoIds.length > 0 ? selectedPromoIds : promoSourceStudents.map((s) => s.id);
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    updateStudentsData((prev) => {
      const nextRouteMap = { ...prev.studentRouteMap };
      ids.forEach((id) => {
        nextRouteMap[id] = bulkCatTarget;
      });
      return {
        ...prev,
        students: prev.students.map((s) =>
          idSet.has(s.id) ? { ...s, villageCategory: bulkCatTarget, busRouteId: bulkCatTarget } : s
        ),
        studentRouteMap: nextRouteMap,
      };
    });
    setFeedbackBanner(`Updated Village Category to "${bulkCatTarget}" for ${ids.length} students.`);
  };

  // ---------------- DIRECTORY MULTI-SELECT BULK UPDATE HANDLERS ----------------
  const toggleSelectStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredStudents.map((s) => s.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedStudentIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleBulkChangeClassForSelected = (targetIds: string[], newClassName: string) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id) ? { ...s, className: newClassName } : s
      ),
    }));
    setFeedbackBanner(
      `${targetIds.length} छात्रों की कक्षा बदलकर "${newClassName}" कर दी गई है और फीस अपने-आप अपडेट हो गई है!`
    );
  };

  const handleBulkChangeSectionForSelected = (targetIds: string[], newSection: string) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id) ? { ...s, section: newSection } : s
      ),
    }));
    setFeedbackBanner(`${targetIds.length} छात्रों का सेक्शन बदलकर "Section ${newSection}" कर दिया गया है!`);
  };

  const handleBulkChangeVillageForSelected = (targetIds: string[], newVillage: string) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    updateStudentsData((prev) => {
      const nextRouteMap = { ...prev.studentRouteMap };
      targetIds.forEach((id) => {
        nextRouteMap[id] = newVillage;
      });
      return {
        ...prev,
        students: prev.students.map((s) =>
          idSet.has(s.id)
            ? { ...s, villageCategory: newVillage, busRouteId: newVillage }
            : s
        ),
        studentRouteMap: nextRouteMap,
      };
    });
    setFeedbackBanner(
      `${targetIds.length} छात्रों की गाँव कैटेगरी "${newVillage}" सेट कर दी गई है!`
    );
  };

  const handleBulkChangeStatusForSelected = (
    targetIds: string[],
    newStatus: 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE'
  ) => {
    if (targetIds.length === 0) return;
    const idSet = new Set(targetIds);
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id) ? { ...s, status: newStatus } : s
      ),
    }));
    setFeedbackBanner(`${targetIds.length} छात्रों का स्टेटस "${newStatus}" अपडेट कर दिया गया है!`);
  };

  const handleBulkGenerateAdmissionNos = (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    const startNum = parseInt(bulkAdmStartNo, 10) || 101;
    const prefix = bulkAdmPrefix.trim();
    const idOrderMap = new Map<string, string>();
    targetIds.forEach((id, idx) => {
      idOrderMap.set(id, `${prefix}${startNum + idx}`);
    });
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idOrderMap.has(s.id) ? { ...s, admissionNo: idOrderMap.get(s.id)! } : s
      ),
    }));
    setFeedbackBanner(
      `${targetIds.length} छात्रों के Admission No. (${prefix}${startNum} से ${prefix}${
        startNum + targetIds.length - 1
      }) एक साथ अपडेट कर दिए गए हैं!`
    );
  };

  const handleBulkGenerateRollNosForSelected = (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    const idOrderMap = new Map<string, string>();
    targetIds.forEach((id, idx) => {
      idOrderMap.set(id, String(idx + 1));
    });
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idOrderMap.has(s.id) ? { ...s, rollNo: idOrderMap.get(s.id)! } : s
      ),
    }));
    setFeedbackBanner(
      `${targetIds.length} चयनित छात्रों को क्रमवार रोल नंबर (1 से ${targetIds.length}) दे दिए गए हैं!`
    );
  };

  // ---------------- BULK SPREADSHEET EDITOR HELPERS ----------------
  const bulkGridStudents = useMemo(() => {
    const q = bulkGridSearch.trim().toLowerCase();
    const base = studentsData.students.filter((s) => {
      if (bulkGridClassFilter !== 'ALL' && s.className !== bulkGridClassFilter) return false;
      if (bulkGridSectionFilter !== 'ALL' && s.section !== bulkGridSectionFilter) return false;
      const v = getStudentVillage(s);
      if (
        bulkGridVillageFilter !== 'ALL' &&
        v.toLowerCase() !== bulkGridVillageFilter.toLowerCase()
      )
        return false;
      if (!matchesAccuracyFilter(s)) return false;
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q) ||
        (s.guardianPhone || '').toLowerCase().includes(q) ||
        (s.aadharNo || '').toLowerCase().includes(q)
      );
    });
    return sortStudentArray(base);
  }, [
    studentsData.students,
    bulkGridClassFilter,
    bulkGridSectionFilter,
    bulkGridVillageFilter,
    bulkGridSearch,
    accuracyFilter,
    sortField,
    sortDirection,
  ]);

  const updateBulkDraftField = <K extends keyof Student>(
    studentId: string,
    field: K,
    value: Student[K]
  ) => {
    setBulkDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [field]: value,
      },
    }));
  };

  const updateBulkFeeDraftField = (
    studentId: string,
    field: 'lastDues' | 'customFee' | 'discount',
    value: number
  ) => {
    setBulkFeeDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [field]: Math.max(0, value),
      },
    }));
  };

  const totalPendingBulkChanges =
    Object.keys(bulkDrafts).length + Object.keys(bulkFeeDrafts).length;

  const handleSaveAllBulkSpreadsheetChanges = () => {
    if (totalPendingBulkChanges === 0) {
      setFeedbackBanner('कोई नया बदलाव नहीं किया गया है (No unsaved changes).');
      return;
    }

    // Strict accuracy check on modified mobile, aadhaar, and samagra IDs in bulkDrafts
    for (const [stuId, draft] of Object.entries(bulkDrafts)) {
      const stu = studentsData.students.find((s) => s.id === stuId);
      const stuLabel = stu ? `${stu.firstName} (${stu.admissionNo})` : stuId;
      if (draft.guardianPhone !== undefined && draft.guardianPhone.trim().length > 0) {
        if (!isValidMobile10(draft.guardianPhone)) {
          setFeedbackBanner(
            `⚠️ ${stuLabel}: मोबाइल नंबर पूरे 10 अंकों का होना चाहिए (अभी ${draft.guardianPhone.length} अंक हैं — न 9, न 11)।`
          );
          return;
        }
      }
      if (draft.aadharNo !== undefined && draft.aadharNo.trim().length > 0) {
        if (!isValidAadhaar12(draft.aadharNo)) {
          setFeedbackBanner(
            `⚠️ ${stuLabel}: आधार नंबर पूरे 12 अंकों का होना चाहिए (अभी ${draft.aadharNo.length} अंक हैं — न 11, न 13)।`
          );
          return;
        }
      }
      if (draft.sssmId !== undefined && draft.sssmId.trim().length > 0) {
        if (!isValidSssm9(draft.sssmId)) {
          setFeedbackBanner(
            `⚠️ ${stuLabel}: समग्र आईडी (SSSM ID) पूरे 9 अंकों की होनी चाहिए (अभी ${draft.sssmId.length} अंक हैं)।`
          );
          return;
        }
      }
    }

    updateStudentsData((prev) => {
      const nextRouteMap = { ...prev.studentRouteMap };
      const nextPrevDues = { ...(prev.studentPreviousDues || {}) };
      const nextCustomFees = { ...(prev.studentCustomFees || {}) };
      const nextDiscounts = { ...(prev.studentDiscounts || {}) };

      const nextStudents = prev.students.map((s) => {
        const draft = bulkDrafts[s.id];
        if (!draft) return s;
        const merged: Student = { ...s, ...draft };
        if (draft.villageCategory) {
          merged.busRouteId = draft.villageCategory;
          nextRouteMap[s.id] = draft.villageCategory;
        }
        return merged;
      });

      Object.entries(bulkFeeDrafts).forEach(([stuId, feeDraft]) => {
        if (feeDraft.lastDues !== undefined) {
          nextPrevDues[stuId] = feeDraft.lastDues;
        }
        if (feeDraft.customFee !== undefined) {
          if (feeDraft.customFee > 0) {
            nextCustomFees[stuId] = feeDraft.customFee;
          } else {
            delete nextCustomFees[stuId];
          }
        }
        if (feeDraft.discount !== undefined) {
          nextDiscounts[stuId] = feeDraft.discount;
        }
      });

      return {
        ...prev,
        students: nextStudents,
        studentRouteMap: nextRouteMap,
        studentPreviousDues: nextPrevDues,
        studentCustomFees: nextCustomFees,
        studentDiscounts: nextDiscounts,
      };
    });

    const changedCount = new Set([
      ...Object.keys(bulkDrafts),
      ...Object.keys(bulkFeeDrafts),
    ]).size;
    setBulkDrafts({});
    setBulkFeeDrafts({});
    setFeedbackBanner(
      `सफलतापूर्वक ${changedCount} छात्रों का बल्क डेटा (Admission No, Class, Village, Father Name, Mobile, Dues आदि) एक साथ सेव और मोबाइल/लैपटॉप पर सिंक हो गया है!`
    );
  };

  const buildStudentWhatsAppMessage = (s: Student, rawTemplate: string) => {
    const feeStats = getStudentLiveFeeStats(s);
    const missing = getMissingDocLabels(s);

    // Live Exam Result & Schedule for this student
    const studentExams = academicOps.exams.filter(
      (ex) => ex.className === s.className || ex.className === 'ALL'
    );
    const latestExam = studentExams[0] || academicOps.exams[0] || null;
    const studentMarks = academicOps.examMarks.filter(
      (m) => m.studentId === s.id && (!latestExam || m.examId === latestExam.id)
    );
    const totalObt = studentMarks.reduce(
      (acc, m) => acc + (m.isAbsent ? 0 : Number(m.obtainedMarks || 0)),
      0
    );
    const totalMax = studentMarks.reduce((acc, m) => acc + Number(m.maxMarks || 100), 0);
    const pct = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(1) : '0.0';
    const grade =
      Number(pct) >= 85
        ? 'A+ (प्रथम श्रेणी / Distinction)'
        : Number(pct) >= 60
        ? 'A (First Division)'
        : Number(pct) >= 45
        ? 'B (Second Division)'
        : Number(pct) >= 33
        ? 'C (Pass)'
        : 'D (Needs Improvement)';
    const resultStatus =
      studentMarks.length === 0
        ? 'परिणाम प्रक्रियाधीन (Pending)'
        : Number(pct) >= 33
        ? 'उत्तीर्ण (PASS)'
        : 'पूरक / अनुत्तीर्ण (FAIL/SUPP)';

    const resultSummary =
      studentMarks.length > 0
        ? studentMarks
            .map(
              (m) =>
                `• ${m.subject}: *${
                  m.isAbsent ? 'AB' : `${m.obtainedMarks}/${m.maxMarks}`
                }*`
            )
            .join('\n')
        : '• विषयवार अंक विद्यालय पोर्टल पर उपलब्ध हैं।';

    const examSchedules = (academicOps.examSchedules || []).filter(
      (sch) => !latestExam || sch.examId === latestExam.id
    );
    const scheduleSummary =
      examSchedules.length > 0
        ? examSchedules
            .map(
              (sch) =>
                `• ${sch.examDate} (${sch.dayName || ''}): *${sch.subject}* (${sch.startTime} - ${sch.endTime})`
            )
            .join('\n')
        : `• परीक्षा प्रारंभ तिथि: *${latestExam?.startDate || todayIso()}* (कक्ष: ${
            latestExam?.roomNo || 'Hall-1'
          })`;

    // Latest School Notice
    const latestNoticeObj = coreDirectory.notices[0];
    const latestNoticeText = latestNoticeObj
      ? `*${latestNoticeObj.titleHi || latestNoticeObj.titleEn}*\n${latestNoticeObj.contentHi || latestNoticeObj.contentEn}`
      : 'विद्यालय की आगामी गतिविधियों एवं सूचनाओं के लिए समय पर संपर्क करें।';

    // Today's Attendance
    const todayRec = academicOps.studentAttendance.find(
      (a) => a.studentId === s.id && a.date === todayIso()
    );
    const todayAttLabel =
      todayRec?.status === 'ABSENT'
        ? 'अनुपस्थित (ABSENT ❌)'
        : todayRec?.status === 'LATE'
        ? 'विलंब से उपस्थित (LATE ⏰)'
        : 'उपस्थित (PRESENT ✅)';

    return fillWhatsAppTemplate(rawTemplate, {
      student_name: `${s.firstName} ${s.lastName}`.trim(),
      father_name: s.fatherName || 'अभिभावक',
      mother_name: s.motherName || '',
      class: `${s.className}-${s.section}`,
      admission_no: s.admissionNo || '—',
      roll_no: s.rollNo || '—',
      village: feeStats.village,
      annual_fee: feeStats.annualFee.toLocaleString('en-IN'),
      last_dues: feeStats.lastDues.toLocaleString('en-IN'),
      discount: feeStats.totalDisc.toLocaleString('en-IN'),
      net_payable: feeStats.netPayable.toLocaleString('en-IN'),
      paid_fee: feeStats.totalPaid.toLocaleString('en-IN'),
      pending_fee: feeStats.pendingFee.toLocaleString('en-IN'),
      latest_receipt_no: feeStats.latestReceipt?.receiptNo || 'N/A',
      latest_receipt_date: feeStats.latestReceipt?.paymentDate || todayIso(),
      latest_receipt_amount: Number(
        feeStats.latestReceipt?.amount || 0
      ).toLocaleString('en-IN'),
      exam_name: latestExam?.name || 'वार्षिक परीक्षा (Annual Exam)',
      result_summary: resultSummary,
      total_marks: totalMax > 0 ? `${totalObt}/${totalMax}` : 'N/A',
      percentage: `${pct}%`,
      grade,
      result_status: resultStatus,
      exam_schedule: scheduleSummary,
      latest_notice: latestNoticeText,
      today_attendance: todayAttLabel,
      session: s.academicYear || activeSession,
      missing_docs:
        missing.length > 0
          ? missing.map((m) => `• ${m}`).join('\n')
          : 'सभी दस्तावेज़ जमा हैं ✓',
      portal_link: portalUrl,
      school_phone: coreDirectory.settings.phone || 'School Office',
    });
  };

  const handleExportExcel = () => {
    const rows = filteredStudents.map((s) => {
      const cat = getStudentVillage(s);
      return {
        'Admission No': s.admissionNo,
        'Roll No': s.rollNo,
        'First Name': s.firstName,
        'Last Name': s.lastName,
        Class: s.className,
        Section: s.section,
        'Village Category': cat,
        'Class Category Fee': getAutoCategoryClassFee(cat, s.className),
        Status: s.status || 'ACTIVE',
        'Father Name': s.fatherName,
        'Mother Name': s.motherName,
        'Guardian Phone': s.guardianPhone,
        Gender: s.gender,
        DOB: s.dob,
        'Blood Group': s.bloodGroup,
        'SSSM ID': s.sssmId,
        'Family ID': s.familyId,
        'Aadhar No': s.aadharNo,
        'UDISE PEN (11 Digit)': s.penNumber || '',
        'APAAR ID (12 Digit)': s.apaarId || '',
        Caste: s.caste,
        'Bank Account': s.bankAccountNo,
        'IFSC Code': s.ifscCode,
        'Previous School': s.previousSchool || '',
        Address: s.address,
        'Concession %': s.concessionPercent,
        'Docs Submitted': `${getDocsCount(s)}/${DOCUMENT_FIELDS.length}`,
        'QR Token': s.qrCodeToken,
      };
    });
    exportObjectsToStyledExcel({
      fileName: `MMPS_Students_${activeSession}`,
      sheetName: 'Students',
      reportTitle: 'STUDENT DIRECTORY MASTER REGISTER (छात्र नामांकन सूची)',
      reportSubtitle: `${filteredStudents.length} Students · Session ${activeSession}`,
      schoolName: coreDirectory.settings.schoolName,
      schoolAddress: coreDirectory.settings.address,
      sessionLabel: activeSession,
      theme: 'ROYAL_NAVY',
      orientation: 'landscape',
      rows,
    });
  };

  const handleDownloadSampleTemplate = () => {
    const sampleRows = [
      {
        'Admission No': 'MMPS/26/101',
        'Roll No': '1',
        'Student Name': 'Aarav Patel',
        Class: 'Class 1',
        Section: 'A',
        'Village Category': 'Nagora',
        'Father Name': 'Rajesh Patel',
        'Mother Name': 'Sunita Patel',
        'Guardian Phone': '9876543210',
        'Last Year Dues': 0,
        'Custom Annual Fee': '',
        'Fixed Discount': 0,
        Gender: 'Male',
        DOB: '2019-05-14',
        'SSSM ID': '123456789',
        'Family ID': '12345678',
        'Aadhar No': '123456789012',
        'UDISE PEN (11 Digit)': '22012345678',
        'APAAR ID (12 Digit)': '123456789012',
        Caste: 'OBC',
        Address: 'Nagora, Badnawar',
      },
      {
        'Admission No': 'MMPS/26/102',
        'Roll No': '2',
        'Student Name': 'Zoya Khan',
        Class: 'Class 4',
        Section: 'A',
        'Village Category': 'Palwada',
        'Father Name': 'Imran Khan',
        'Mother Name': 'Shabnam Khan',
        'Guardian Phone': '9876543211',
        'Last Year Dues': 1500,
        'Custom Annual Fee': '',
        'Fixed Discount': 500,
        Gender: 'Female',
        DOB: '2016-08-20',
        'SSSM ID': '987654321',
        'Family ID': '87654321',
        'Aadhar No': '987654321012',
        'UDISE PEN (11 Digit)': '22087654321',
        'APAAR ID (12 Digit)': '987654321098',
        Caste: 'General',
        Address: 'Palwada, Badnawar',
      },
    ];
    exportObjectsToStyledExcel({
      fileName: 'MMPS_Original_Student_Import_Template',
      sheetName: 'MMPS_Students_Template',
      reportTitle: 'STUDENT BULK IMPORT TEMPLATE (छात्र एक्सेल अपलोड टेम्पलेट)',
      reportSubtitle: 'Fill student details below the header row and upload in Import Wizard',
      schoolName: coreDirectory.settings.schoolName,
      schoolAddress: coreDirectory.settings.address,
      sessionLabel: activeSession,
      theme: 'INDIGO_DOCUMENTS',
      orientation: 'landscape',
      rows: sampleRows,
    });
  };

  const normalizeClassString = (rawVal: string): string => {
    const clean = rawVal.trim();
    if (!clean) return 'Class 1';
    const upper = clean.toUpperCase();
    if (upper === 'NURSERY' || upper === 'NUR') return 'Nursery';
    if (upper === 'LKG' || upper === 'KG1' || upper === 'KG-1') return 'LKG';
    if (upper === 'UKG' || upper === 'KG2' || upper === 'KG-2') return 'UKG';
    const numMatch = clean.match(/\d+/);
    if (numMatch) {
      return `Class ${numMatch[0]}`;
    }
    return clean;
  };

  const normalizeVillageString = (rawVal: string): string => {
    const clean = rawVal.trim().toLowerCase();
    if (!clean) return 'Nagora';
    if (clean.includes('palwada') || clean.includes('पलवाड़ा')) return 'Palwada';
    if (clean.includes('badagara') || clean.includes('बड़ागरा')) return 'Badagara';
    if (clean.includes('nogawa') || clean.includes('नौगांवा') || clean.includes('नौगावा')) return 'Nogawa';
    if (clean.includes('babarda') || clean.includes('बबरदा')) return 'Babarda';
    if (clean.includes('nagora') || clean.includes('नागोरा')) return 'Nagora';
    const matched = villageCategories.find(
      (c) => c.name.toLowerCase() === clean
    );
    return matched ? matched.name : 'Nagora';
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];

      // Auto-detect real header row (handles official UDISE+ SDMS Excel files & styled templates with title banner rows!)
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      let headerRowIdx = 0;
      let bestScore = -1;
      const headerHints = ['student name', 'first name', 'name', 'admission', 'father', 'mother', 'pen', 'national code', 'student code', 'aadhar', 'aadhaar', 'class'];
      for (let ri = 0; ri < Math.min(matrix.length, 15); ri += 1) {
        const arr = Array.isArray(matrix[ri]) ? matrix[ri] : [];
        let score = 0;
        for (const c of arr) {
          const normC = String(c ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
          if (!normC) continue;
          if (headerHints.some((h) => normC === h || (h.length > 3 && normC.includes(h)))) score += 1;
        }
        if (score > bestScore && score >= 2) {
          bestScore = score;
          headerRowIdx = ri;
        }
      }

      const rawHeaders = (Array.isArray(matrix[headerRowIdx]) ? matrix[headerRowIdx] : []).map(
        (h, i) => String(h ?? '').replace(/\s+/g, ' ').trim() || `col_${i}`
      );
      const rows: Array<Record<string, unknown>> = [];
      for (let ri = headerRowIdx + 1; ri < matrix.length; ri += 1) {
        const arr = Array.isArray(matrix[ri]) ? matrix[ri] : [];
        const obj: Record<string, unknown> = {};
        let hasAny = false;
        for (let ci = 0; ci < rawHeaders.length; ci += 1) {
          const val = arr[ci];
          if (val !== undefined && val !== null && String(val).trim() !== '') hasAny = true;
          obj[rawHeaders[ci]] = val ?? '';
        }
        if (hasAny) rows.push(obj);
      }

      const cleanCellVal = (v: unknown): string => {
        if (v === undefined || v === null) return '';
        if (typeof v === 'number') {
          if (!Number.isFinite(v)) return '';
          return Number.isInteger(v) ? Math.trunc(v).toString() : String(v);
        }
        const s = String(v).trim();
        if (!s) return '';
        if (/^\d+(?:\.\d+)?e\+\d+$/i.test(s)) {
          const n = Number(s);
          if (Number.isFinite(n)) return Math.round(n).toString();
        }
        return s.replace(/\.0+$/, '');
      };

      const schoolUdiseDigits = String(coreDirectory.settings.uDiseCode || '').replace(/\D/g, '').slice(0, 11);

      const extractDigitId = (raw: string, exactLen: number, excludeCode = ''): string => {
        if (!raw || /[*xX]{3,}/.test(raw)) return '';
        const collapsed = raw.replace(/(\d)[\s-]+(?=\d)/g, '$1');
        const re = new RegExp(`(?:^|[^\\d])(\\d{${exactLen}})(?=[^\\d]|$)`, 'g');
        let m: RegExpExecArray | null = re.exec(collapsed);
        while (m) {
          if (!excludeCode || m[1] !== excludeCode) return m[1];
          m = re.exec(collapsed);
        }
        return '';
      };

      const importedStudents: Student[] = [];
      const importedPrevDues: Record<string, number> = {};
      const importedCustomFees: Record<string, number> = {};
      const importedDiscounts: Record<string, number> = {};

      rows.forEach((rawRow, idx) => {
        // Build case-insensitive trimmed key lookup
        const r: Record<string, unknown> = {};
        Object.keys(rawRow).forEach((k) => {
          const cleanKey = k.trim().toLowerCase().replace(/\s+/g, ' ');
          r[cleanKey] = rawRow[k];
        });

        const getVal = (...keys: string[]): string => {
          for (const k of keys) {
            const v = r[k.toLowerCase()];
            const cleaned = cleanCellVal(v);
            if (cleaned) return cleaned;
          }
          return '';
        };

        const getValFuzzy = (candidates: string[], excludes: string[] = []): string => {
          for (const cand of candidates) {
            const exact = r[cand.toLowerCase()];
            const exactClean = cleanCellVal(exact);
            if (exactClean) return exactClean;
          }
          for (const cand of candidates) {
            const c = cand.toLowerCase();
            for (const [k, v] of Object.entries(r)) {
              if (excludes.some((ex) => k.includes(ex))) continue;
              const matches =
                c.length <= 4 && !c.includes(' ')
                  ? new RegExp(`(?:^|[^a-z0-9])${c}(?:[^a-z0-9]|$)`).test(k)
                  : k.includes(c);
              if (matches) {
                const cleaned = cleanCellVal(v);
                if (cleaned && cleaned !== '-' && cleaned.toLowerCase() !== 'na') return cleaned;
              }
            }
          }
          return '';
        };

        const fullNameRaw = getVal(
          'student name',
          'student',
          'name',
          'full name',
          'student full name',
          'candidate name',
          'छात्र का नाम',
          'विद्यार्थी का नाम',
          'नाम'
        );
        let firstName = getVal('first name', 'firstname');
        let lastName = getVal('last name', 'lastname', 'surname');

        if (!firstName && fullNameRaw) {
          const parts = fullNameRaw.split(/\s+/);
          firstName = parts[0] || '';
          lastName = parts.slice(1).join(' ');
        }
        if (!firstName) return;

        const id = generateId('stu_imp');
        const rawVillage = getVal(
          'village category',
          'villagecategory',
          'village',
          'route',
          'category',
          'गाँव',
          'गांव'
        );
        const cat = normalizeVillageString(rawVillage || 'Nagora');
        const clsName = normalizeClassString(
          getVal('class', 'classname', ' कक्षा', 'कक्षा', 'std', 'grade', 'current class') || 'Class 1'
        );

        const lastDuesVal = Number(
          getVal(
            'last year dues',
            'previous dues',
            'old dues',
            'last dues',
            'arrears',
            'बकाया',
            'पिछला बकाया'
          ) || 0
        );
        const customFeeVal = Number(
          getVal('custom annual fee', 'annual fee', 'custom fee', 'निर्धारित फीस') || 0
        );
        const fixedDiscVal = Number(
          getVal('fixed discount', 'discount', 'छूट') || 0
        );

        if (lastDuesVal > 0) importedPrevDues[id] = lastDuesVal;
        if (customFeeVal > 0) importedCustomFees[id] = customFeeVal;
        if (fixedDiscVal > 0) importedDiscounts[id] = fixedDiscVal;

        const rawAdmNo = getVal(
          'admission no',
          'admissionno',
          'admission number',
          'scholar no',
          'scholar no.',
          'scholar number',
          'scholar',
          'registration no',
          'registration no.',
          'registration number',
          'reg no',
          'reg. no.',
          'reg no.',
          'sr no',
          's.r. no.',
          'adm no',
          'adm. no.',
          'प्रवेश क्रमांक',
          'स्कॉलर नंबर',
          'रजिस्ट्रेशन नंबर'
        );

        const rawPhone = getVal(
          'guardian phone',
          'phone',
          'phone no',
          'mobile',
          'mobile no',
          'mobile no.',
          'mobile number',
          'contact',
          'contact no',
          'contact number',
          'father mobile',
          'parent mobile',
          'whatsapp no',
          'मोबाइल',
          'मोबाइल नंबर'
        ).replace(/\.0$/, '');

        const rawAadhar = getVal(
          'aadhar no',
          'aadhar no.',
          'aadhar',
          'aadhar number',
          'aadhaar',
          'aadhaar no',
          'aadhaar no.',
          'aadhaar number',
          'uid',
          'uid no',
          'आधार',
          'आधार नंबर',
          'आधार क्र.'
        ).replace(/\.0$/, '');

        const rawSssm = getVal(
          'sssm id',
          'sssmid',
          'samagra id',
          'samagra',
          'samagra member id',
          'member id',
          'child id',
          'student sssm id',
          'समग्र आईडी',
          'समग्र सदस्य आईडी'
        ).replace(/\.0$/, '');

        const rawPenField = getValFuzzy(
          [
            'udise pen (11 digit)',
            'student pen',
            'student pen no',
            'pen number',
            'pen no',
            'pen no.',
            'udise pen',
            'permanent education number',
            'permanent education no',
            'student national code',
            'national code',
            'nat code',
            'student code',
            'पेन नंबर',
            'pen',
          ],
          ['pending', 'open', 'stipend', 'expenditure', 'school udise', 'udise code', 'block code', 'district code', 'pin code']
        );
        let rawPen = extractDigitId(rawPenField, 11, schoolUdiseDigits);
        if (!rawPen) {
          for (const [k, v] of Object.entries(r)) {
            if (/school|udise|aadhar|aadhaar|apaar|mobile|phone|account|bank|samagra|sssm|dob|date|admission|roll/i.test(k)) {
              continue;
            }
            const found = extractDigitId(cleanCellVal(v), 11, schoolUdiseDigits);
            if (found) {
              rawPen = found;
              break;
            }
          }
        }

        const rawApaarField = getValFuzzy([
          'apaar id (12 digit)',
          'apaar id',
          'apaar no',
          'apaar no.',
          'apaar number',
          'apaar',
          'abc id',
          'अपार आईडी',
        ]);
        const rawApaar = extractDigitId(rawApaarField, 12);

        importedStudents.push({
          id,
          admissionNo:
            rawAdmNo ||
            `MMPS/${new Date().getFullYear().toString().slice(-2)}/${101 + idx}`,
          rollNo: getVal('roll no', 'rollno', 'roll', 'roll number', 'रोल नंबर') || String(idx + 1),
          firstName,
          lastName,
          className: clsName,
          section: getVal('section', 'sec', 'सेक्शन') || 'A',
          fatherName: getVal('father name', 'fathername', 'father', "father's name", 'पिता का नाम'),
          motherName: getVal('mother name', 'mothername', 'mother', "mother's name", 'माता का नाम'),
          guardianPhone: rawPhone,
          address: getVal('address', 'पता') || cat,
          dob: getVal('dob', 'date of birth', 'birth date', 'जन्म तिथि'),
          gender: getVal('gender', 'sex', 'लिंग') || 'Male',
          bloodGroup: getVal('blood group', 'bloodgroup'),
          qrCodeToken: `MMPS_${id.toUpperCase()}`,
          isFeeConcession: Number(getVal('concession %', 'concession') || 0) > 0,
          concessionPercent: Number(getVal('concession %', 'concession') || 0),
          photoUrl: '',
          sssmId: rawSssm,
          familyId: getVal('family id', 'familyid', 'samagra family id', 'परिवार आईडी').replace(/\.0$/, ''),
          aadharNo: rawAadhar,
          penNumber: rawPen || undefined,
          apaarId: rawApaar || undefined,
          udiseVerified: Boolean(rawPen),
          caste: getVal('caste', 'category caste', 'social category', 'जाति', 'वर्ग'),
          busRouteId: cat,
          villageCategory: cat,
          bankAccountNo: getVal('bank account', 'account no', 'bank account no').replace(/\.0$/, ''),
          ifscCode: getVal('ifsc code', 'ifsc'),
          admissionDate: todayIso(),
          academicYear: activeSession,
          status: 'ACTIVE',
          previousSchool: getVal('previous school', 'prev school'),
          documentsSubmitted: {},
        });
      });

      if (importedStudents.length > 0) {
        let updatedCount = 0;
        let newAddedCount = 0;

        updateStudentsData((prev) => {
          if (importReplaceExisting) {
            const nextMap: Record<string, string> = {};
            importedStudents.forEach((st) => {
              nextMap[st.id] = st.villageCategory || 'Nagora';
            });
            return {
              ...prev,
              students: importedStudents,
              studentRouteMap: nextMap,
              studentPreviousDues: importedPrevDues,
              studentCustomFees: importedCustomFees,
              studentDiscounts: importedDiscounts,
            };
          }

          // Smart Merge Mode: Match existing students by SSSM ID, Scholar/Admission No, or Full Name + Father Name/Class
          // and overwrite masked (***) mobile/Aadhaar numbers and dummy MMPS/26/... admission numbers while keeping photos & IDs!
          const nextStudents = [...prev.students];
          const nextMap = { ...prev.studentRouteMap };
          const nextPrevDues = { ...(prev.studentPreviousDues || {}) };
          const nextCustomFees = { ...(prev.studentCustomFees || {}) };
          const nextDiscounts = { ...(prev.studentDiscounts || {}) };
          const matchedExistingIds = new Set<string>();

          const normStr = (s?: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
          const isMaskedOrEmpty = (v?: string) => !v || v.includes('*') || v.trim() === '' || v.trim() === '-';
          const isDummyAdmNo = (v?: string) => !v || /^mmps\/\d{2}\/\d+$/i.test(v.trim());

          importedStudents.forEach((imp) => {
            const impFullName = normStr(`${imp.firstName} ${imp.lastName}`);
            const impFather = normStr(imp.fatherName);

            let matchIdx = nextStudents.findIndex(
              (ex) =>
                !matchedExistingIds.has(ex.id) &&
                imp.sssmId &&
                ex.sssmId &&
                normStr(imp.sssmId) === normStr(ex.sssmId)
            );

            if (matchIdx === -1 && imp.admissionNo && !isDummyAdmNo(imp.admissionNo)) {
              matchIdx = nextStudents.findIndex(
                (ex) =>
                  !matchedExistingIds.has(ex.id) &&
                  ex.admissionNo &&
                  normStr(imp.admissionNo) === normStr(ex.admissionNo)
              );
            }

            if (matchIdx === -1) {
              matchIdx = nextStudents.findIndex((ex) => {
                if (matchedExistingIds.has(ex.id)) return false;
                const exFullName = normStr(`${ex.firstName} ${ex.lastName}`);
                if (exFullName !== impFullName) return false;
                if (impFather && normStr(ex.fatherName) && impFather === normStr(ex.fatherName)) {
                  return true;
                }
                return ex.className === imp.className;
              });
            }

            if (matchIdx !== -1) {
              const ex = nextStudents[matchIdx];
              matchedExistingIds.add(ex.id);
              updatedCount++;

              const updatedStu: Student = {
                ...ex,
                admissionNo:
                  imp.admissionNo && (!isDummyAdmNo(imp.admissionNo) || isDummyAdmNo(ex.admissionNo))
                    ? imp.admissionNo
                    : ex.admissionNo,
                guardianPhone:
                  imp.guardianPhone && !imp.guardianPhone.includes('*')
                    ? imp.guardianPhone
                    : isMaskedOrEmpty(ex.guardianPhone) && imp.guardianPhone
                    ? imp.guardianPhone
                    : ex.guardianPhone,
                aadharNo:
                  imp.aadharNo && !imp.aadharNo.includes('*')
                    ? imp.aadharNo
                    : isMaskedOrEmpty(ex.aadharNo) && imp.aadharNo
                    ? imp.aadharNo
                    : ex.aadharNo,
                sssmId: imp.sssmId || ex.sssmId,
                familyId: imp.familyId || ex.familyId,
                penNumber:
                  imp.penNumber && !imp.penNumber.includes('*')
                    ? imp.penNumber
                    : ex.penNumber,
                apaarId:
                  imp.apaarId && !imp.apaarId.includes('*')
                    ? imp.apaarId
                    : ex.apaarId,
                udiseVerified: ex.udiseVerified || Boolean(imp.penNumber),
                fatherName: imp.fatherName || ex.fatherName,
                motherName: imp.motherName || ex.motherName,
                dob: imp.dob || ex.dob,
                gender: imp.gender || ex.gender,
                caste: imp.caste || ex.caste,
                bankAccountNo: imp.bankAccountNo || ex.bankAccountNo,
                ifscCode: imp.ifscCode || ex.ifscCode,
                address: imp.address || ex.address,
              };

              nextStudents[matchIdx] = updatedStu;
              if (importedPrevDues[imp.id] !== undefined) nextPrevDues[ex.id] = importedPrevDues[imp.id];
              if (importedCustomFees[imp.id] !== undefined) nextCustomFees[ex.id] = importedCustomFees[imp.id];
              if (importedDiscounts[imp.id] !== undefined) nextDiscounts[ex.id] = importedDiscounts[imp.id];
            } else {
              newAddedCount++;
              nextStudents.push(imp);
              nextMap[imp.id] = imp.villageCategory || 'Nagora';
              if (importedPrevDues[imp.id] !== undefined) nextPrevDues[imp.id] = importedPrevDues[imp.id];
              if (importedCustomFees[imp.id] !== undefined) nextCustomFees[imp.id] = importedCustomFees[imp.id];
              if (importedDiscounts[imp.id] !== undefined) nextDiscounts[imp.id] = importedDiscounts[imp.id];
            }
          });

          return {
            ...prev,
            students: nextStudents,
            studentRouteMap: nextMap,
            studentPreviousDues: nextPrevDues,
            studentCustomFees: nextCustomFees,
            studentDiscounts: nextDiscounts,
          };
        });
        const importedPenCount = importedStudents.filter((st) => Boolean(st.penNumber)).length;
        const importedApaarCount = importedStudents.filter((st) => Boolean(st.apaarId)).length;
        setShowImportWizardModal(false);
        setFeedbackBanner(
          `सफलतापूर्वक ${updatedCount} मौजूदा छात्र अपडेट और ${newAddedCount} नए छात्र जोड़े गए (${importedPenCount} PEN नंबर, ${importedApaarCount} APAAR ID प्राप्त हुए — बिना फोटो या फीस रिकॉर्ड खोए)!`
        );
      } else {
        setFeedbackBanner(
          'कोई छात्र डेटा नहीं मिला। कृपया सुनिश्चित करें कि आपकी Excel शीट में "Student Name" या "First Name" कॉलम मौजूद है।'
        );
      }
    } catch {
      setFeedbackBanner('Excel फ़ाइल पढ़ने में त्रुटि। कृपया वैध .xlsx या .csv फ़ाइल अपलोड करें।');
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleClearAllTestStudentsAndReceipts = () => {
    updateStudentsData((prev) => ({
      ...prev,
      students: [],
      studentRouteMap: {},
      studentPreviousDues: {},
      studentCustomFees: {},
      studentDiscounts: {},
    }));
    updateFinanceData((prev) => ({
      ...prev,
      feeRecords: [],
    }));
    setShowImportWizardModal(false);
    setFeedbackBanner(
      'सभी डेमो/टेस्ट छात्र और पुरानी टेस्ट फीस रसीदें हटा दी गई हैं। अब आप अपना असली स्कूल डेटा इम्पोर्ट या नया प्रवेश शुरू कर सकते हैं!'
    );
  };

  const handleClearOnlyTestFeeReceipts = () => {
    updateFinanceData((prev) => ({
      ...prev,
      feeRecords: [],
    }));
    setShowImportWizardModal(false);
    setFeedbackBanner(
      'सभी टेस्ट फीस रसीदें (₹0 Collected) रीसेट कर दी गई हैं। छात्रों की सूची सुरक्षित है!'
    );
  };

  const [idCardColorTheme, setIdCardColorTheme] = useState<
    'ROYAL_BLUE' | 'EMERALD_GOLD' | 'PURPLE_GOLD' | 'CLASSIC_MAROON'
  >('ROYAL_BLUE');

  const schoolLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Colorful Header Banner */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0284C7] text-white rounded-2xl p-5 shadow-md border border-blue-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>Royal Student Records · Designer ID Cards &amp; Certificates</span>
          </span>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-300" />
            <span>
              {lang === 'hi'
                ? 'एडवांस छात्र एवं प्रवेश प्रबंधन (Students & Admissions Suite)'
                : 'Advanced Students & Admissions Suite'}
            </span>
          </h1>
          <p className="text-xs text-blue-100 mt-0.5">
            Online Admission Portal · Bulk Excel Grid Edit · Designer PVC ID Cards · TC/Bonafide Certificates · Bulk Promotion
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportExcel}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowImportWizardModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? 'असली स्कूल डेटा इम्पोर्ट / रीसेट (Start Real Work)'
                : 'Original Data Import & Reset Wizard'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSampleTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sample Excel</span>
          </button>
          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t(lang, 'importExcel')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(lang, 'exportExcel')}</span>
          </button>
          <button
            type="button"
            onClick={openNewAdmission}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white text-xs font-bold cursor-pointer shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'नया प्रवेश (New Admission)' : 'New Admission'}</span>
          </button>
        </div>
      </div>

      {/* Original School Data Import & Fresh Start Wizard Modal */}
      {showImportWizardModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-black flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                  असली स्कूल डेटा इम्पोर्ट एवं फ्रेश स्टार्ट गाइड (Original Data Onboarding)
                </h2>
                <p className="text-xs text-blue-100 mt-0.5">
                  Madani Memorial Public School — मात्र 3 आसान स्टेप्स में अपना असली डेटा अपलोड करें
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportWizardModal(false)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 max-h-[80vh] overflow-y-auto">
              {/* Step 1 */}
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-[#0018A8]">
                    स्टेप 1: एक्सेल टेम्पलेट डाउनलोड करें (या अपनी मौजूदा Excel तैयार रखें)
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadSampleTemplate}
                    className="px-3 py-1.5 rounded-lg bg-[#0018A8] hover:bg-blue-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Excel Template
                  </button>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  आप हमारे सैंपल एक्सेल में छात्रों के नाम भर सकते हैं या अपनी खुद की एक्सेल शीट अपलोड कर सकते हैं। सिस्टम अपने-आप <b>Student Name, Father Name, Class (Nursery से Class 8), Village Category (Nagora, Palwada, Badagara, Nogawa, Babarda), Mobile, SSSM ID, Aadhar, Last Year Dues</b> पहचान लेगा और गाँव के अनुसार फीस अपने-आप सेट कर देगा।
                </p>
              </div>

              {/* Step 2 */}
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="font-black text-sm text-emerald-900">
                  स्टेप 2: अपनी Excel (.xlsx / .csv) फ़ाइल यहाँ अपलोड करें
                </div>
                <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800 bg-white p-2.5 rounded-lg border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={importReplaceExisting}
                    onChange={(e) => setImportReplaceExisting(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>
                    पुराने टेस्ट छात्रों को हटाकर केवल नई Excel के छात्र रखें (Replace test students with my original Excel list)
                  </span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Upload className="w-4 h-4" />
                    अपनी Excel फ़ाइल चुनें और अपलोड करें (Select &amp; Upload Excel)
                  </button>
                  <span className="text-[11px] text-slate-500">
                    अपलोड होते ही मोबाइल ऐप और लैपटॉप दोनों पर तुरंत दिखेगा।
                  </span>
                </div>
              </div>

              {/* Step 3 */}
              <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5">
                <div className="font-black text-sm text-[#D90429]">
                  स्टेप 3 (वैकल्पिक): टेस्टिंग के दौरान बनी रसीदें या डेमो डेटा साफ़ करें
                </div>
                <p className="text-slate-600">
                  वर्तमान में सिस्टम में <b>{studentsData.students.length} छात्र</b> और <b>{financeData.feeRecords.length} फीस रसीदें</b> हैं। यदि आप टेस्टिंग की रसीदें हटाकर ₹0 से असली हिसाब शुरू करना चाहते हैं:
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleClearOnlyTestFeeReceipts}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                  >
                    केवल टेस्ट फीस रसीदें हटाएं (Reset Fee Receipts to ₹0)
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllTestStudentsAndReceipts}
                    className="px-3.5 py-2 rounded-xl bg-[#D90429] hover:bg-rose-700 text-white font-bold cursor-pointer"
                  >
                    सभी टेस्ट छात्र + रसीदें साफ़ करें (Clear All Test Data)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => {
            if (allowedStudentSubTabs.includes('directory')) setSubTab('directory');
          }}
          className="bg-gradient-to-br from-blue-50 via-white to-sky-100/70 border-2 border-blue-200 rounded-xl p-4 cursor-pointer hover:shadow-md transition-all"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0018A8]">
            Active Students (सक्रिय छात्र)
          </p>
          <p className="text-2xl font-black text-[#0B1D51] font-mono mt-1">{activeStudentsCount}</p>
          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">Total Registered: {studentsData.students.length}</p>
        </div>
        <div
          onClick={() => {
            if (allowedStudentSubTabs.includes('requests')) setSubTab('requests');
          }}
          className="bg-gradient-to-br from-rose-50 via-white to-red-100/70 border-2 border-rose-200 rounded-xl p-4 cursor-pointer hover:shadow-md transition-all"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D90429]">
            Online Admission Requests
          </p>
          <p className="text-2xl font-black text-[#D90429] font-mono mt-1">{pendingRequestsCount}</p>
          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
            Pending Review · Total: {admissionRequests.length}
          </p>
        </div>
        <div
          onClick={() => {
            if (allowedStudentSubTabs.includes('documents')) setSubTab('documents');
          }}
          className="bg-gradient-to-br from-amber-50 via-white to-orange-100/70 border-2 border-amber-200 rounded-xl p-4 cursor-pointer hover:shadow-md transition-all"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
            Pending Documents (अपूर्ण दस्तावेज़)
          </p>
          <p className="text-2xl font-black text-amber-800 font-mono mt-1">{incompleteDocsCount}</p>
          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">Click to send WhatsApp reminders</p>
        </div>
        <div
          onClick={() => {
            if (allowedStudentSubTabs.includes('certificates')) setSubTab('certificates');
          }}
          className="bg-gradient-to-br from-emerald-50 via-white to-teal-100/70 border-2 border-emerald-200 rounded-xl p-4 cursor-pointer hover:shadow-md transition-all"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
            TC Issued / Alumni &amp; Certs
          </p>
          <p className="text-2xl font-black text-emerald-800 font-mono mt-1">{tcStudentsCount}</p>
          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">Royal TC, Bonafide &amp; Character Certs</p>
        </div>
      </div>

      {/* Royal Multi-Color Glossy 3D Navigation Sub-Tabs */}
      <div className="bg-[#fffdf8] border-2 border-[#dfc79c] rounded-2xl p-2.5 flex flex-wrap items-center gap-2 shadow-sm">
        {(
          [
            ['directory', '1. Student Directory (छात्र सूची)', Users],
            ['bulk_edit', '2. Bulk Edit All Details (बल्क एडिट टेबल)', Edit2],
            ['siblings_linker', '3. भाई-बहन जोड़ें (Siblings Linker)', Users],
            ['requests', `4. Online Admissions (${pendingRequestsCount})`, ClipboardList],
            ['whatsapp', '5. WhatsApp Msg Hub', MessageCircle],
            ['certificates', '6. TC & Certificates', Award],
            ['promotion', '7. Promotion & Roll No', ArrowUpCircle],
            ['documents', '8. Document Checklist', FileCheck2],
          ] as const
        )
          .filter(([id]) => allowedStudentSubTabs.includes(id))
          .map(([id, label, Icon], idx) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              playRoyalTabSound();
              setSubTab(id);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, subTab === id)}`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {feedbackBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-700 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: STUDENT DIRECTORY (WITH MULTI-SELECT & BULK ACTION TOOLBAR)    */}
      {/* ===================================================================== */}
      {subTab === 'directory' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'searchPlaceholder')}
                className="w-full h-9 pl-9 pr-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0018A8]"
              />
            </div>

            <select
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="h-9 px-3 text-xs font-bold border border-blue-200 rounded-lg bg-blue-50/40 text-[#0018A8]"
            >
              <option value="ALL">All Villages (Nagora, Palwada...)</option>
              {villageCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 px-3 text-xs font-bold border border-slate-200 rounded-lg bg-white text-slate-800"
            >
              <option value="ALL">All Classes (कक्षा अनुसार चुनें)</option>
              {coreDirectory.classes.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Sections</option>
              {coreDirectory.sections.map((sec) => (
                <option key={sec.id} value={sec.name}>
                  Section {sec.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE')
              }
              className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="TC_ISSUED">TC ISSUED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setBulkGridClassFilter(classFilter);
                setBulkGridSectionFilter(sectionFilter);
                setBulkGridVillageFilter(villageFilter);
                setSubTab('bulk_edit');
              }}
              className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-[#0018A8] to-[#0B1D51] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Open Bulk Edit &amp; Bulk Photo Sheet (बल्क एडिट व फोटो अपलोड)</span>
            </button>

            <label className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-[#D90429] to-amber-600 hover:from-red-700 hover:to-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm">
              <Camera className="w-3.5 h-3.5" />
              <span>
                {bulkPhotoUploading
                  ? 'Uploading Photos...'
                  : `📸 Bulk Upload Photos (${filteredStudents.length})`}
              </span>
              <input
                type="file"
                multiple
                accept="image/*"
                disabled={bulkPhotoUploading}
                onChange={(e) => handleBulkMultiPhotosUpload(e.target.files, filteredStudents)}
                className="hidden"
              />
            </label>

            {filteredStudents.length > 0 && (
              <button
                type="button"
                onClick={() => setPrintMode({ type: 'BULK_ID_CARDS', students: filteredStudents })}
                className="h-9 px-3 rounded-lg bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Bulk ID Cards ({filteredStudents.length})</span>
              </button>
            )}
          </div>

          {/* Quick Multi-Column Sorting & Data Accuracy Audit Bar */}
          <div className="bg-white border-2 border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black text-[#0B1D51] uppercase tracking-wider mr-1">
                ⇅ लिस्ट सॉर्ट करें (Sort By):
              </span>
              {(
                [
                  ['NAME', 'Name-Wise (नाम A-Z)'],
                  ['CLASS', 'Class-Wise (कक्षा अनुसार)'],
                  ['VILLAGE', 'Village-Wise (गाँव अनुसार)'],
                  ['ADMISSION_NO', 'Adm No. (प्रवेश क्र.)'],
                  ['ROLL_NO', 'Roll No. (रोल नं.)'],
                  ['FATHER_NAME', 'Father Name (पिता का नाम)'],
                  ['PHONE', 'Mobile No. (मोबाइल नं.)'],
                ] as const
              ).map(([field, label]) => {
                const isActive = sortField === field;
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => toggleColumnSort(field)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer border transition-all inline-flex items-center gap-1 ${
                      isActive
                        ? 'bg-[#0018A8] text-white border-[#0018A8] shadow-xs'
                        : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-[10px]">
                      {isActive ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black text-rose-700 uppercase">
                🛡️ डेटा सटीकता फ़िल्टर:
              </span>
              <select
                value={accuracyFilter}
                onChange={(e) => setAccuracyFilter(e.target.value as DataAccuracyFilter)}
                className={`h-8 px-2.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                  accuracyFilter === 'ALL'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-600 border-rose-700 text-white'
                }`}
              >
                <option value="ALL">✅ सभी छात्र ({studentsData.students.length})</option>
                <option value="INCOMPLETE_MOBILE">
                  ⚠️ अधूरे मोबाइल नं. (&ne;10 अंक) ({incompleteMobileCount})
                </option>
                <option value="INCOMPLETE_AADHAAR">
                  ⚠️ अधूरे आधार नं. (&ne;12 अंक) ({incompleteAadhaarCount})
                </option>
                <option value="INCOMPLETE_ANY">
                  ⚠️ अधूरे मोबाइल या आधार वाले सभी छात्र
                </option>
              </select>
            </div>
          </div>

          {/* Multi-Select Bulk Action Toolbar (Appears when 1 or more students are ticked, or can select entire filtered class) */}
          <div className="bg-gradient-to-r from-slate-900 via-[#0B1D51] to-[#0018A8] text-white rounded-2xl p-4 shadow-md space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#0B1D51] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D90429]" />
                  <span>
                    {filteredStudents.length > 0 &&
                    filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                      ? `Unselect All (${filteredStudents.length})`
                      : `Select All Filtered (${filteredStudents.length} Students)`}
                  </span>
                </button>
                <span className="text-xs font-bold text-amber-300">
                  {selectedStudentIds.length} छात्र चयनित (Selected for Bulk Action)
                </span>
                {selectedStudentIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds([])}
                    className="text-[11px] text-blue-200 underline hover:text-white cursor-pointer"
                  >
                    Clear Selection
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setBulkGridClassFilter(classFilter);
                  setSubTab('bulk_edit');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>एक्सेल जैसी टेबल में नाम / एडमिशन नं. / पिता का नाम / मोबाइल एडिट करें →</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              {/* 1. Bulk Change Class */}
              <div className="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-amber-300">
                  1. एक साथ कक्षा बदलें (Change Class)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={bulkActionClass}
                    onChange={(e) => setBulkActionClass(e.target.value)}
                    className="flex-1 px-2 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold"
                  >
                    {coreDirectory.classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() =>
                      handleBulkChangeClassForSelected(selectedStudentIds, bulkActionClass)
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-rose-700 disabled:opacity-40 text-white font-black cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </div>

              {/* 2. Bulk Change Section */}
              <div className="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-blue-200">
                  2. सेक्शन बदलें (Change Section)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={bulkActionSection}
                    onChange={(e) => setBulkActionSection(e.target.value)}
                    className="flex-1 px-2 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold"
                  >
                    {coreDirectory.sections.map((sec) => (
                      <option key={sec.id} value={sec.name}>
                        Sec {sec.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() =>
                      handleBulkChangeSectionForSelected(selectedStudentIds, bulkActionSection)
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-black cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </div>

              {/* 3. Bulk Change Village Category */}
              <div className="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-emerald-300">
                  3. गाँव कैटेगरी बदलें (Change Village)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={bulkActionVillage}
                    onChange={(e) => setBulkActionVillage(e.target.value)}
                    className="flex-1 px-2 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold"
                  >
                    {villageCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() =>
                      handleBulkChangeVillageForSelected(selectedStudentIds, bulkActionVillage)
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </div>

              {/* 4. Bulk Auto Admission No Series */}
              <div className="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-amber-300">
                  4. बल्क Admission No. सीरीज़
                </label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={bulkAdmPrefix}
                    onChange={(e) => setBulkAdmPrefix(e.target.value)}
                    placeholder="MMPS/26/"
                    className="w-20 px-2 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-mono font-bold"
                  />
                  <input
                    type="number"
                    value={bulkAdmStartNo}
                    onChange={(e) => setBulkAdmStartNo(e.target.value)}
                    placeholder="101"
                    className="w-16 px-2 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-mono font-bold"
                  />
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() => handleBulkGenerateAdmissionNos(selectedStudentIds)}
                    className="px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black cursor-pointer shrink-0"
                  >
                    Set
                  </button>
                </div>
              </div>

              {/* 5. Bulk Status & Sequential Roll No */}
              <div className="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-blue-200">
                  5. स्टेटस या क्रमवार रोल नं. (1, 2, 3...)
                </label>
                <div className="flex gap-1">
                  <select
                    value={bulkActionStatus}
                    onChange={(e) =>
                      setBulkActionStatus(
                        e.target.value as 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE'
                      )
                    }
                    className="flex-1 px-1.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TC_ISSUED">TC_ISSUED</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() =>
                      handleBulkChangeStatusForSelected(selectedStudentIds, bulkActionStatus)
                    }
                    className="px-2 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 disabled:opacity-40 text-white font-bold cursor-pointer"
                  >
                    Status
                  </button>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() => handleBulkGenerateRollNosForSelected(selectedStudentIds)}
                    title="Assign Roll No 1, 2, 3... to selected students"
                    className="px-2 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold cursor-pointer"
                  >
                    Roll#
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredStudents.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-slate-500">{t(lang, 'noData')}</p>
                <button
                  type="button"
                  onClick={openNewAdmission}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#0018A8] text-white text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'addStudent')}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={
                            filteredStudents.length > 0 &&
                            filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                          }
                          onChange={toggleSelectAllFiltered}
                          className="w-4 h-4 accent-[#0018A8] cursor-pointer"
                        />
                      </th>
                      <th
                        onClick={() => toggleColumnSort('NAME')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Student Name{' '}
                        {sortField === 'NAME' ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                      </th>
                      <th
                        onClick={() => toggleColumnSort('ADMISSION_NO')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Adm No. / Roll{' '}
                        {sortField === 'ADMISSION_NO' || sortField === 'ROLL_NO'
                          ? sortDirection === 'ASC'
                            ? '↑'
                            : '↓'
                          : '⇅'}
                      </th>
                      <th
                        onClick={() => toggleColumnSort('CLASS')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Class &amp; Section{' '}
                        {sortField === 'CLASS' ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                      </th>
                      <th
                        onClick={() => toggleColumnSort('VILLAGE')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Village Category &amp; Fee{' '}
                        {sortField === 'VILLAGE' ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                      </th>
                      <th
                        onClick={() => toggleColumnSort('FATHER_NAME')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Parents &amp; Mobile (10-Digit){' '}
                        {sortField === 'FATHER_NAME' || sortField === 'PHONE'
                          ? sortDirection === 'ASC'
                            ? '↑'
                            : '↓'
                          : '⇅'}
                      </th>
                      <th
                        onClick={() => toggleColumnSort('DOCS')}
                        className="py-3 px-3 cursor-pointer hover:bg-blue-50/70 hover:text-[#0018A8] select-none"
                      >
                        Docs {sortField === 'DOCS' ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                      </th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((s) => {
                      const photoSrc = resolveMediaUri(s.photoUrl, mediaCache);
                      const initials =
                        `${s.firstName?.[0] || ''}${s.lastName?.[0] || ''}`.toUpperCase() || 'S';
                      const currentCat = getStudentVillage(s);
                      const autoFee = getAutoCategoryClassFee(currentCat, s.className);
                      const docsCount = getDocsCount(s);
                      const quickWaMsg = buildStudentWhatsAppMessage(s, WHATSAPP_TEMPLATES[0].body);
                      const isSelected = selectedStudentIds.includes(s.id);

                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-slate-50/70 ${
                            isSelected ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectStudent(s.id)}
                              className="w-4 h-4 accent-[#0018A8] cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-3">
                              {photoSrc ? (
                                <img
                                  src={photoSrc}
                                  alt={`${s.firstName} ${s.lastName}`}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F2744] flex items-center justify-center shrink-0">
                                  {initials}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                  <span>
                                    {s.firstName} {s.lastName}
                                  </span>
                                  {s.status === 'TC_ISSUED' && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                                      TC
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  {s.gender || '—'} · DOB {s.dob || '—'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-xs">
                            <div className="font-semibold text-slate-800">{s.admissionNo || '—'}</div>
                            <div className="text-slate-500">Roll: {s.rollNo || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            <div className="flex items-center gap-1">
                              <select
                                value={s.className}
                                onChange={(e) =>
                                  handleBulkChangeClassForSelected([s.id], e.target.value)
                                }
                                className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                              >
                                {coreDirectory.classes.map((c) => (
                                  <option key={c.id} value={c.name}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={s.section || 'A'}
                                onChange={(e) =>
                                  handleBulkChangeSectionForSelected([s.id], e.target.value)
                                }
                                className="px-1.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                              >
                                {coreDirectory.sections.map((sec) => (
                                  <option key={sec.id} value={sec.name}>
                                    {sec.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            <select
                              value={currentCat}
                              onChange={(e) => handleQuickChangeStudentCategory(s.id, e.target.value)}
                              className="px-2 py-1 rounded-lg border border-blue-200 bg-blue-50/50 text-xs font-bold text-[#0018A8]"
                            >
                              {villageCategories.map((cat) => (
                                <option key={cat.id} value={cat.name}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                            <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                              Fee: ₹{autoFee.toLocaleString('en-IN')}/yr
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            <div className="text-slate-800 font-medium">{s.fatherName || '—'}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span
                                className={`font-mono ${
                                  s.guardianPhone && isValidMobile10(s.guardianPhone)
                                    ? 'text-slate-600 font-semibold'
                                    : 'text-rose-600 font-bold'
                                }`}
                              >
                                {s.guardianPhone || '—'}
                              </span>
                              {(!s.guardianPhone || !isValidMobile10(s.guardianPhone)) && (
                                <span
                                  title="मोबाइल नंबर पूरे 10 अंकों का नहीं है"
                                  className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black"
                                >
                                  ⚠️ {s.guardianPhone ? `${s.guardianPhone.replace(/\D/g, '').length}/10` : 'No Mob'}
                                </span>
                              )}
                              {s.guardianPhone && isValidMobile10(s.guardianPhone) && (
                                <a
                                  href={buildWhatsAppUrl(s.guardianPhone, quickWaMsg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send WhatsApp Message to Parent"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>WA</span>
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs">
                            <button
                              type="button"
                              onClick={() => setSubTab('documents')}
                              className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                                docsCount === DOCUMENT_FIELDS.length
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {docsCount}/{DOCUMENT_FIELDS.length}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPrintMode({ type: 'ID_CARD', student: s })}
                                title="Print Student ID Card"
                                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-[#0018A8] hover:bg-slate-50 cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPrintMode({ type: 'ADMISSION', student: s })}
                                title="Print Admission Form"
                                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-[#0018A8] hover:bg-slate-50 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCertStudentId(s.id);
                                  setSubTab('certificates');
                                }}
                                title="Generate TC / Bonafide Certificate"
                                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-[#D90429] hover:bg-red-50 cursor-pointer"
                              >
                                <Award className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                title="Edit Student"
                                className="p-1.5 rounded-md border border-slate-200 text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(s.id)}
                                title="Delete Student"
                                className="p-1.5 rounded-md border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: BULK SPREADSHEET EDITOR (EXCEL-LIKE INLINE EDIT FOR ALL FIELDS) */}
      {/* ===================================================================== */}
      {subTab === 'bulk_edit' && (
        <div className="space-y-4">
          {/* Top Filter & Save All Toolbar */}
          <div className="bg-white border-2 border-[#0018A8] rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-[#D90429]" />
                  <span>
                    बल्क छात्र मास्टर एडिटर (Class-Wise Bulk Edit Admission No, Class, Name, Parents, Village, Samagra, Aadhar &amp; Dues)
                  </span>
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  नीचे किसी भी कक्षा (Class) या गाँव के छात्रों को चुनें और एक्सेल की तरह सीधे किसी भी बॉक्स में Admission No., Roll No., नाम, कक्षा, पिता/माता का नाम, मोबाइल, समग्र आईडी, आधार या पिछला बकाया बदलकर <b>&ldquo;Save All Changes&rdquo;</b> दबाएं।
                </p>
              </div>

              <div className="flex items-center gap-2">
                {totalPendingBulkChanges > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBulkDrafts({});
                      setBulkFeeDrafts({});
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Discard Changes
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAllBulkSpreadsheetChanges}
                  className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-md inline-flex items-center gap-2 cursor-pointer transition ${
                    totalPendingBulkChanges > 0
                      ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white animate-pulse'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Save All Changes ({totalPendingBulkChanges} Modified)
                  </span>
                </button>
              </div>
            </div>

            {/* Filters + Quick Class-wide Fill Tools */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  1. कक्षा चुनें (Filter Class)
                </label>
                <select
                  value={bulkGridClassFilter}
                  onChange={(e) => setBulkGridClassFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="ALL">All Classes ({studentsData.students.length})</option>
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  2. सेक्शन फ़िल्टर (Section)
                </label>
                <select
                  value={bulkGridSectionFilter}
                  onChange={(e) => setBulkGridSectionFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="ALL">All Sections</option>
                  {coreDirectory.sections.map((sec) => (
                    <option key={sec.id} value={sec.name}>
                      Section {sec.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  3. गाँव फ़िल्टर (Village Category)
                </label>
                <select
                  value={bulkGridVillageFilter}
                  onChange={(e) => setBulkGridVillageFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-blue-200 rounded-lg bg-blue-50/40 text-[#0018A8]"
                >
                  <option value="ALL">All Villages</option>
                  {villageCategories.map((v) => (
                    <option key={v.id} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  4. छात्र खोजें (Search Name / Adm No)
                </label>
                <input
                  type="text"
                  value={bulkGridSearch}
                  onChange={(e) => setBulkGridSearch(e.target.value)}
                  placeholder="Type name, adm no, father..."
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#D90429] mb-1">
                  5. दिख रहे सभी ({bulkGridStudents.length}) छात्रों की कक्षा बदलें
                </label>
                <div className="flex gap-1">
                  <select
                    value={bulkActionClass}
                    onChange={(e) => setBulkActionClass(e.target.value)}
                    className="flex-1 h-9 px-2 text-xs font-bold border border-rose-300 rounded-lg bg-rose-50/40 text-slate-900"
                  >
                    {coreDirectory.classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkGridStudents.length === 0}
                    onClick={() =>
                      handleBulkChangeClassForSelected(
                        bulkGridStudents.map((s) => s.id),
                        bulkActionClass
                      )
                    }
                    className="px-3 h-9 rounded-lg bg-[#D90429] hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
                  >
                    Move All
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Multi-Column Sorting & Data Accuracy Audit Bar inside Bulk Edit */}
            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black text-[#0B1D51] uppercase">
                  ⇅ सॉर्ट करें (Sort):
                </span>
                {(
                  [
                    ['NAME', 'Name-Wise (नाम A-Z)'],
                    ['CLASS', 'Class-Wise (कक्षा)'],
                    ['VILLAGE', 'Village-Wise (गाँव)'],
                    ['ADMISSION_NO', 'Adm No.'],
                    ['ROLL_NO', 'Roll No.'],
                    ['FATHER_NAME', 'Father Name'],
                  ] as const
                ).map(([field, label]) => {
                  const isActive = sortField === field;
                  return (
                    <button
                      key={field}
                      type="button"
                      onClick={() => toggleColumnSort(field)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer border inline-flex items-center gap-1 ${
                        isActive
                          ? 'bg-[#0018A8] text-white border-[#0018A8]'
                          : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <span>{label}</span>
                      <span className="text-[10px]">
                        {isActive ? (sortDirection === 'ASC' ? '↑' : '↓') : '⇅'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-rose-700 uppercase">
                  🛡️ डेटा सटीकता:
                </span>
                <select
                  value={accuracyFilter}
                  onChange={(e) => setAccuracyFilter(e.target.value as DataAccuracyFilter)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                    accuracyFilter === 'ALL'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-600 border-rose-700 text-white'
                  }`}
                >
                  <option value="ALL">✅ सभी छात्र ({studentsData.students.length})</option>
                  <option value="INCOMPLETE_MOBILE">
                    ⚠️ अधूरे मोबाइल (&ne;10 अंक) ({incompleteMobileCount})
                  </option>
                  <option value="INCOMPLETE_AADHAAR">
                    ⚠️ अधूरे आधार (&ne;12 अंक) ({incompleteAadhaarCount})
                  </option>
                  <option value="INCOMPLETE_ANY">
                    ⚠️ अधूरे मोबाइल या आधार वाले सभी छात्र
                  </option>
                </select>
              </div>
            </div>

            {/* Bulk Multi-Photo Upload Banner inside Bulk Edit Tab */}
            <div className="mt-3 pt-3 border-t-2 border-dashed border-amber-300 bg-gradient-to-r from-amber-50/90 via-rose-50/60 to-blue-50/80 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#D90429] text-white text-[10px] font-black uppercase">
                    NEW · BULK PHOTO UPLOAD
                  </span>
                  <h3 className="text-xs sm:text-sm font-black text-[#0B1D51]">
                    📸 एक साथ कई छात्रों के फोटो बल्क में अपलोड करें (Bulk Student Photo Upload)
                  </h3>
                </div>
                <p className="text-[11px] text-slate-700">
                  <b>तरीका 1 (एक साथ 10-100 फोटो चुनें):</b> फोटो फाइल का नाम छात्र के{' '}
                  <b>Admission No</b> (जैसे <code>101.jpg</code>), <b>Roll No</b> या{' '}
                  <b>छात्र के नाम</b> (जैसे <code>rahul.jpg</code>) पर रखें, या सीधे क्रम से लगाने के लिए{' '}
                  <b>&ldquo;Auto-Match + क्रम से लगाएं&rdquo;</b> चुनें।{' '}
                  <b>तरीका 2:</b> नीचे टेबल में हर छात्र के सामने सीधे <b>&ldquo;📷 फोटो&rdquo;</b> बटन दबाकर तुरंत फोटो लगाएं।
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkPhotoMatchMode}
                  onChange={(e) =>
                    setBulkPhotoMatchMode(
                      e.target.value as 'AUTO_OR_SEQUENTIAL' | 'AUTO_ONLY'
                    )
                  }
                  className="h-9 px-2.5 text-xs font-extrabold border-2 border-blue-300 rounded-xl bg-white text-[#0B1D51]"
                >
                  <option value="AUTO_OR_SEQUENTIAL">
                    1. नाम/Adm No मैच + बाकी क्रम से लगाएं (Recommended)
                  </option>
                  <option value="AUTO_ONLY">
                    2. केवल Admission No / Roll No / नाम मैच होने पर लगाएं
                  </option>
                </select>

                <label className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] hover:opacity-95 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-md">
                  <Camera className="w-4 h-4 text-amber-300" />
                  <span>
                    {bulkPhotoUploading
                      ? 'फोटो अपलोड हो रहे हैं...'
                      : `📸 एक साथ कई फोटो चुनें (${bulkGridStudents.length} छात्र)`}
                  </span>
                  <input
                    ref={bulkPhotosInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    disabled={bulkPhotoUploading}
                    onChange={(e) =>
                      handleBulkMultiPhotosUpload(e.target.files, bulkGridStudents)
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Excel-Style Editable Grid */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {bulkGridStudents.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                इस फ़िल्टर में कोई छात्र नहीं मिला। ऊपर से दूसरी Class या All Classes चुनें।
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#0B1D51] text-white text-[11px] uppercase">
                    <tr>
                      <th className="py-2.5 px-2 border-r border-white/15 w-10 text-center">#</th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[115px] bg-rose-900/70 text-amber-200">
                        📷 Photo (फोटो)
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[130px]">
                        Admission No. *
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 w-20">Roll No</th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[135px]">
                        First Name *
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[120px]">
                        Last Name
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[125px]">
                        Class (कक्षा)
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 w-20">Sec</th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[130px]">
                        Village Category
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[145px]">
                        Father Name
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[145px]">
                        Mother Name
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[130px]">
                        Mobile / WhatsApp
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[130px]">
                        DOB (YYYY-MM-DD)
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 w-24">Gender</th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[130px]">
                        Samagra (SSSM ID)
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[140px]">
                        Aadhar No
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[110px]">
                        Caste / Category
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[115px] bg-amber-900/60">
                        Last Year Dues (₹)
                      </th>
                      <th className="py-2.5 px-2 border-r border-white/15 min-w-[115px] bg-emerald-900/60">
                        Custom Annual Fee
                      </th>
                      <th className="py-2.5 px-2 min-w-[105px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {bulkGridStudents.map((s, idx) => {
                      const d = bulkDrafts[s.id] || {};
                      const fd = bulkFeeDrafts[s.id] || {};
                      const isRowModified =
                        bulkDrafts[s.id] !== undefined || bulkFeeDrafts[s.id] !== undefined;

                      const valAdmissionNo = d.admissionNo !== undefined ? d.admissionNo : s.admissionNo;
                      const valRollNo = d.rollNo !== undefined ? d.rollNo : s.rollNo;
                      const valFirstName = d.firstName !== undefined ? d.firstName : s.firstName;
                      const valLastName = d.lastName !== undefined ? d.lastName : s.lastName;
                      const valClassName = d.className !== undefined ? d.className : s.className;
                      const valSection = d.section !== undefined ? d.section : s.section || 'A';
                      const valVillage =
                        d.villageCategory !== undefined ? d.villageCategory : getStudentVillage(s);
                      const valFather = d.fatherName !== undefined ? d.fatherName : s.fatherName;
                      const valMother = d.motherName !== undefined ? d.motherName : s.motherName;
                      const valPhone =
                        d.guardianPhone !== undefined ? d.guardianPhone : s.guardianPhone;
                      const valDob = d.dob !== undefined ? d.dob : s.dob;
                      const valGender = d.gender !== undefined ? d.gender : s.gender || 'Male';
                      const valSssm = d.sssmId !== undefined ? d.sssmId : s.sssmId;
                      const valAadhar = d.aadharNo !== undefined ? d.aadharNo : s.aadharNo;
                      const valCaste = d.caste !== undefined ? d.caste : s.caste;
                      const valStatus = d.status !== undefined ? d.status : s.status || 'ACTIVE';

                      const valLastDues =
                        fd.lastDues !== undefined
                          ? fd.lastDues
                          : Number(studentsData.studentPreviousDues?.[s.id] ?? 0);
                      const valCustomFee =
                        fd.customFee !== undefined
                          ? fd.customFee
                          : Number(studentsData.studentCustomFees?.[s.id] ?? 0);

                      return (
                        <tr
                          key={s.id}
                          className={
                            isRowModified
                              ? 'bg-amber-50/70 hover:bg-amber-50'
                              : 'hover:bg-slate-50/80'
                          }
                        >
                          <td className="py-1.5 px-2 text-center font-mono text-slate-400 border-r border-slate-200">
                            {idx + 1}
                          </td>
                          <td className="p-1.5 border-r border-slate-200">
                            <div className="flex items-center gap-1.5">
                              {resolveMediaUri(s.photoUrl, mediaCache) ? (
                                <img
                                  src={resolveMediaUri(s.photoUrl, mediaCache)}
                                  alt={s.firstName}
                                  className="w-8 h-9 rounded-lg object-cover border border-emerald-400 shrink-0 bg-white"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-8 h-9 rounded-lg bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[10px] font-extrabold text-slate-400 shrink-0">
                                  NO
                                </div>
                              )}
                              <label className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-[#0018A8] text-[#0018A8] hover:text-white border border-blue-200 text-[10px] font-extrabold cursor-pointer whitespace-nowrap transition-all">
                                {rowPhotoUploadingId === s.id
                                  ? '...'
                                  : s.photoUrl
                                  ? '📷 बदलें'
                                  : '📷 अपलोड'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={rowPhotoUploadingId === s.id}
                                  onChange={(e) =>
                                    handleQuickRowPhotoUpload(s, e.target.files?.[0])
                                  }
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valAdmissionNo}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'admissionNo', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 focus:border-[#0018A8] font-mono font-bold text-slate-900 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valRollNo}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'rollNo', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 focus:border-[#0018A8] font-mono text-center bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valFirstName}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'firstName', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 focus:border-[#0018A8] font-bold text-slate-900 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valLastName}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'lastName', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 focus:border-[#0018A8] text-slate-800 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <select
                              value={valClassName}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'className', e.target.value)
                              }
                              className="w-full px-1.5 py-1 rounded border border-slate-200 focus:border-[#0018A8] font-bold text-[#0B1D51] bg-white"
                            >
                              {coreDirectory.classes.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <select
                              value={valSection}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'section', e.target.value)
                              }
                              className="w-full px-1 py-1 rounded border border-slate-200 bg-white font-semibold"
                            >
                              {coreDirectory.sections.map((sec) => (
                                <option key={sec.id} value={sec.name}>
                                  {sec.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <select
                              value={valVillage}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'villageCategory', e.target.value)
                              }
                              className="w-full px-1.5 py-1 rounded border border-blue-200 bg-blue-50/40 font-bold text-[#0018A8]"
                            >
                              {villageCategories.map((v) => (
                                <option key={v.id} value={v.name}>
                                  {v.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valFather}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'fatherName', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valMother}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'motherName', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              placeholder="10 digits"
                              value={valPhone}
                              onChange={(e) =>
                                updateBulkDraftField(
                                  s.id,
                                  'guardianPhone',
                                  sanitizeMobile10(e.target.value)
                                )
                              }
                              className={`w-full px-2 py-1 rounded border font-mono bg-white ${
                                valPhone && !isValidMobile10(valPhone)
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 font-bold'
                                  : 'border-slate-200'
                              }`}
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="date"
                              value={valDob}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'dob', e.target.value)
                              }
                              className="w-full px-1.5 py-1 rounded border border-slate-200 font-mono bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <select
                              value={valGender}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'gender', e.target.value)
                              }
                              className="w-full px-1 py-1 rounded border border-slate-200 bg-white"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                            </select>
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={9}
                              placeholder="9 digits"
                              value={valSssm}
                              onChange={(e) =>
                                updateBulkDraftField(
                                  s.id,
                                  'sssmId',
                                  sanitizeSssm9(e.target.value)
                                )
                              }
                              className={`w-full px-2 py-1 rounded border font-mono bg-white ${
                                valSssm && !isValidSssm9(valSssm)
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 font-bold'
                                  : 'border-slate-200'
                              }`}
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={12}
                              placeholder="12 digits"
                              value={valAadhar}
                              onChange={(e) =>
                                updateBulkDraftField(
                                  s.id,
                                  'aadharNo',
                                  sanitizeAadhaar12(e.target.value)
                                )
                              }
                              className={`w-full px-2 py-1 rounded border font-mono bg-white ${
                                valAadhar && !isValidAadhaar12(valAadhar)
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 font-bold'
                                  : 'border-slate-200'
                              }`}
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={valCaste}
                              onChange={(e) =>
                                updateBulkDraftField(s.id, 'caste', e.target.value)
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200 bg-amber-50/40">
                            <input
                              type="number"
                              min={0}
                              value={valLastDues}
                              onChange={(e) =>
                                updateBulkFeeDraftField(
                                  s.id,
                                  'lastDues',
                                  Number(e.target.value || 0)
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-amber-300 font-mono font-bold text-amber-900 bg-white"
                            />
                          </td>
                          <td className="p-1 border-r border-slate-200 bg-emerald-50/40">
                            <input
                              type="number"
                              min={0}
                              placeholder={`Auto: ₹${getAutoCategoryClassFee(
                                valVillage,
                                valClassName
                              )}`}
                              value={valCustomFee || ''}
                              onChange={(e) =>
                                updateBulkFeeDraftField(
                                  s.id,
                                  'customFee',
                                  Number(e.target.value || 0)
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-emerald-300 font-mono font-bold text-emerald-900 bg-white"
                            />
                          </td>
                          <td className="p-1">
                            <select
                              value={valStatus}
                              onChange={(e) =>
                                updateBulkDraftField(
                                  s.id,
                                  'status',
                                  e.target.value as 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE'
                                )
                              }
                              className="w-full px-1 py-1 rounded border border-slate-200 font-bold bg-white"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="TC_ISSUED">TC_ISSUED</option>
                              <option value="INACTIVE">INACTIVE</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MANUAL & MOBILE-ONLY SIBLING LINKER (भाई-बहन जोड़ें)             */}
      {/* ===================================================================== */}
      {subTab === 'siblings_linker' && (() => {
        // Compute all sibling groups strictly by Mobile No. (10 digits) or Manual Family Group ID — NEVER by Father/Mother name
        const mobileOrManualGroups = new Map<
          string,
          {
            key: string;
            phone: string;
            familyId: string;
            students: Student[];
          }
        >();

        studentsData.students.forEach((s) => {
          if (s.status === 'TC_ISSUED' || s.status === 'INACTIVE') return;
          const rawFam = (s.familyId || '').trim();
          const famId =
            rawFam.length >= 2 &&
            !['0', '-1', '-', 'na', 'n/a', 'none', 'null', 'undefined', 'no'].includes(
              rawFam.toLowerCase()
            )
              ? rawFam
              : '';
          const rawPhone = (s.guardianPhone || '').replace(/\D/g, '').slice(-10);
          const cleanPhone =
            rawPhone.length === 10 && /^[6-9]\d{9}$/.test(rawPhone) && !/^(\d)\1{9}$/.test(rawPhone)
              ? rawPhone
              : '';

          let key = '';
          if (famId) {
            key = `FAM_${famId.toUpperCase()}`;
          } else if (cleanPhone) {
            key = `PH_${cleanPhone}`;
          }
          if (!key) return;

          if (!mobileOrManualGroups.has(key)) {
            mobileOrManualGroups.set(key, {
              key,
              phone: cleanPhone || s.guardianPhone || '',
              familyId: famId,
              students: [],
            });
          }
          const g = mobileOrManualGroups.get(key)!;
          g.students.push(s);
          if (!g.phone && cleanPhone) g.phone = cleanPhone;
          if (!g.familyId && famId) g.familyId = famId;
        });

        const activeSiblingGroups = Array.from(mobileOrManualGroups.values())
          .filter((g) => g.students.length >= 2)
          .sort((a, b) => b.students.length - a.students.length);

        const basketStudents = sibBasketIds
          .map((id) => studentsData.students.find((s) => s.id === id))
          .filter((s): s is Student => Boolean(s));

        const classFilteredCandidates = studentsData.students.filter(
          (s) =>
            s.status !== 'TC_ISSUED' &&
            (sibClassFilter === 'ALL' || s.className === sibClassFilter)
        );

        const handleAddCandidateToBasket = (idToAdd?: string) => {
          const targetId = idToAdd || sibSelectedStudentId;
          if (!targetId) return;
          if (sibBasketIds.includes(targetId)) return;
          const st = studentsData.students.find((s) => s.id === targetId);
          setSibBasketIds((prev) => [...prev, targetId]);
          if (st && !sibSharedMobile) {
            const ph = (st.guardianPhone || '').replace(/\D/g, '').slice(-10);
            if (ph.length === 10) setSibSharedMobile(ph);
          }
          if (st && !sibCustomGroupId && (st.familyId || '').trim().length >= 2) {
            setSibCustomGroupId((st.familyId || '').trim());
          }
          setSibSelectedStudentId('');
        };

        const handleSaveManualSiblingGroup = () => {
          if (sibBasketIds.length < 2) {
            setFeedbackBanner('कृपया भाई-बहन जोड़ने के लिए कम से कम 2 छात्र चुनें!');
            return;
          }
          const finalGroupId =
            sibCustomGroupId.trim() || `SIB-${Date.now().toString().slice(-5)}`;
          const cleanMobile = sibSharedMobile.replace(/\D/g, '').slice(-10);

          updateStudentsData((prev) => ({
            ...prev,
            students: prev.students.map((s) => {
              if (!sibBasketIds.includes(s.id)) return s;
              return {
                ...s,
                familyId: finalGroupId,
                guardianPhone: cleanMobile.length === 10 ? cleanMobile : s.guardianPhone,
              };
            }),
          }));

          setFeedbackBanner(
            `✓ ${sibBasketIds.length} छात्र सफलतापूर्वक भाई-बहन (Sibling Group: ${finalGroupId}${
              cleanMobile ? ` • Mobile: ${cleanMobile}` : ''
            }) के रूप में जोड़ दिए गए!`
          );
          setSibBasketIds([]);
          setSibCustomGroupId('');
          setSibSharedMobile('');
        };

        const handleUnlinkStudentFromSiblings = (studentId: string) => {
          updateStudentsData((prev) => ({
            ...prev,
            students: prev.students.map((s) =>
              s.id === studentId ? { ...s, familyId: '' } : s
            ),
          }));
          setFeedbackBanner('छात्र को मैन्युअल भाई-बहन ग्रुप से अलग कर दिया गया।');
        };

        return (
          <div className="space-y-5">
            {/* Builder Card: Select Class -> Select Student Name -> Link Siblings */}
            <div className="bg-white rounded-2xl border-2 border-amber-300 shadow-md overflow-hidden">
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                    <Users className="w-5 h-5 text-amber-300" />
                    <span>
                      मैन्युअल एवं मोबाइल नंबर आधारित भाई-बहन लिंकर (Manual &amp; Mobile-Only Sibling Linker)
                    </span>
                  </h3>
                  <p className="text-[11px] text-blue-100 mt-0.5">
                    ✓ यहाँ माता-पिता के नाम से मिलान नहीं किया जाता। केवल <strong>मोबाइल नंबर (10 अंक)</strong> या नीचे <strong>कक्षा (Class) चुनकर → छात्रों के नाम चुनकर</strong> मैन्युअल भाई-बहन जोड़े जाते हैं।
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">
                  {activeSiblingGroups.length} Sibling Families Active
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-amber-50/60 p-4 rounded-xl border border-amber-200">
                  {/* 1. Select Class */}
                  <div className="lg:col-span-3">
                    <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                      1. कक्षा चुनें (Select Class)
                    </label>
                    <select
                      value={sibClassFilter}
                      onChange={(e) => {
                        setSibClassFilter(e.target.value);
                        setSibSelectedStudentId('');
                      }}
                      className="w-full h-10 px-3 rounded-xl border-2 border-blue-300 bg-white text-xs font-extrabold text-[#0018A8]"
                    >
                      <option value="ALL">सभी कक्षाएं (All Classes)</option>
                      {coreDirectory.classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Select Student from Selected Class */}
                  <div className="lg:col-span-6">
                    <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                      2. छात्र/छात्रा का नाम चुनें ({classFilteredCandidates.length} Students in{' '}
                      {sibClassFilter === 'ALL' ? 'All Classes' : sibClassFilter})
                    </label>
                    <select
                      value={sibSelectedStudentId}
                      onChange={(e) => setSibSelectedStudentId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border-2 border-slate-300 bg-white text-xs font-bold text-slate-900"
                    >
                      <option value="">-- छात्र का नाम चुनें (Select Student Name) --</option>
                      {classFilteredCandidates.map((s) => (
                        <option key={s.id} value={s.id}>
                          {formatStudentOptionLabel(s, { includePhone: true })}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Add to Sibling Basket Button */}
                  <div className="lg:col-span-3 flex items-end">
                    <button
                      type="button"
                      onClick={() => handleAddCandidateToBasket()}
                      className="w-full h-10 px-4 rounded-xl bg-gradient-to-r from-[#0018A8] to-[#0B1D51] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <UserPlus className="w-4 h-4 text-amber-300" />
                      <span>+ भाई/बहन सूची में जोड़ें</span>
                    </button>
                  </div>
                </div>

                {/* Quick Clickable Chips for Students of Selected Class */}
                {sibClassFilter !== 'ALL' && classFilteredCandidates.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-700">
                      {sibClassFilter} के छात्रों पर सीधे क्लिक करके भाई-बहन बास्केट में जोड़ें:
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                      {classFilteredCandidates.map((s) => {
                        const inBasket = sibBasketIds.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              inBasket
                                ? setSibBasketIds((prev) => prev.filter((id) => id !== s.id))
                                : handleAddCandidateToBasket(s.id)
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                              inBasket
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-300'
                            }`}
                          >
                            {inBasket ? '✓ ' : '+ '}
                            {s.firstName} {s.lastName}{' '}
                            <span className="font-mono text-[10px] opacity-80">
                              ({s.admissionNo})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Siblings Basket + Save Button */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50 via-blue-50 to-emerald-50 border-2 border-indigo-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0B1D51]">
                      चयनित भाई-बहन बास्केट ({basketStudents.length} छात्र चयनित — अलग-अलग कक्षाओं से जोड़ सकते हैं):
                    </span>
                    {basketStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSibBasketIds([])}
                        className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
                      >
                        बास्केट खाली करें (Clear)
                      </button>
                    )}
                  </div>

                  {basketStudents.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      ऊपर से कक्षा (Class) चुनें और 2 या अधिक भाई-बहनों के नाम चुनकर यहाँ जोड़ें।
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {basketStudents.map((st, idx) => (
                        <div
                          key={st.id}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border-2 border-[#0018A8] text-xs font-bold text-slate-900 shadow-2xs"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#0018A8] text-white text-[10px] flex items-center justify-center font-extrabold">
                            {idx + 1}
                          </span>
                          <span>
                            {st.firstName} {st.lastName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0018A8] font-mono text-[11px]">
                            {st.className} • Adm {st.admissionNo}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            📞 {st.guardianPhone || '—'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSibBasketIds((prev) => prev.filter((id) => id !== st.id))
                            }
                            className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-indigo-200/70">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        साझा मोबाइल नंबर (Shared Mobile No. - वैकल्पिक)
                      </label>
                      <input
                        type="text"
                        value={sibSharedMobile}
                        onChange={(e) => setSibSharedMobile(e.target.value)}
                        placeholder="10-अंकीय मोबाइल नंबर (सभी भाई-बहन में सेव होगा)"
                        className="w-full h-9 px-3 rounded-lg bg-white border border-slate-300 text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        फैमिली / सिबलिंग ग्रुप कोड (Auto या Custom)
                      </label>
                      <input
                        type="text"
                        value={sibCustomGroupId}
                        onChange={(e) => setSibCustomGroupId(e.target.value)}
                        placeholder="खाली छोड़ने पर ऑटो कोड बनेगा (जैसे SIB-1042)"
                        className="w-full h-9 px-3 rounded-lg bg-white border border-slate-300 text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-end">
                      <button
                        type="button"
                        disabled={basketStudents.length < 2}
                        onClick={handleSaveManualSiblingGroup}
                        className="w-full h-9 px-4 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>भाई-बहन ग्रुप सेव करें (Link Siblings)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Linked Sibling Groups List (Strictly Mobile No. & Manual Group ID) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h4 className="text-sm font-extrabold text-[#0B1D51]">
                वर्तमान में जुड़े हुए भाई-बहन समूह ({activeSiblingGroups.length} Groups — केवल मोबाइल नं. व मैन्युअल लिंक आधारित)
              </h4>

              {activeSiblingGroups.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                  अभी कोई भाई-बहन समूह नहीं मिला। ऊपर से कक्षा और छात्र चुनकर भाई-बहन जोड़ें।
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeSiblingGroups.map((grp, idx) => (
                    <div
                      key={grp.key}
                      className="rounded-xl border border-blue-200 overflow-hidden bg-slate-50/50"
                    >
                      <div className="px-3.5 py-2 bg-[#0B1D51] text-white flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-bold">
                          <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[11px]">
                            #{idx + 1} ({grp.students.length} Siblings)
                          </span>
                          {grp.phone && <span className="font-mono">📞 {grp.phone}</span>}
                          {grp.familyId && (
                            <span className="font-mono text-amber-300">
                              • Group: {grp.familyId}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSibBasketIds(grp.students.map((s) => s.id));
                            setSibSharedMobile(grp.phone);
                            setSibCustomGroupId(grp.familyId);
                          }}
                          className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer"
                        >
                          + और भाई/बहन जोड़ें (Edit)
                        </button>
                      </div>
                      <div className="divide-y divide-slate-200 text-xs">
                        {grp.students.map((st) => (
                          <div
                            key={st.id}
                            className="px-3.5 py-2 bg-white flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-extrabold text-slate-900">
                                {st.firstName} {st.lastName}
                              </span>{' '}
                              <span className="font-mono text-slate-600">
                                ({st.className}-{st.section} • Adm: {st.admissionNo})
                              </span>
                              <span className="block text-[11px] text-slate-500">
                                पिता: {st.fatherName || '—'} • गाँव:{' '}
                                {st.villageCategory || 'Nagora'} • 📞 {st.guardianPhone || '—'}
                              </span>
                            </div>
                            {st.familyId && (
                              <button
                                type="button"
                                onClick={() => handleUnlinkStudentFromSiblings(st.id)}
                                className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[10px] font-bold cursor-pointer shrink-0"
                              >
                                ग्रुप से हटाएँ
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* TAB 4: ONLINE ADMISSION REQUESTS & ENQUIRIES                          */}
      {/* ===================================================================== */}
      {subTab === 'requests' && (
        <div className="space-y-5">
          {/* Shareable Public Online Admission Portal Link Card */}
          <div className="bg-gradient-to-r from-[#0B1D51] via-[#102A71] to-[#0018A8] text-white rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Live Shareable Public Online Admission Portal (ऑनलाइन एडमिशन लिंक)</span>
              </div>
              <h2 className="text-base font-extrabold">
                Share this link or QR code with parents on WhatsApp — forms arrive here LIVE!
              </h2>
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 font-mono text-xs text-blue-100 break-all">
                {portalUrl}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(portalUrl);
                  setCopiedPortalLink(true);
                  setTimeout(() => setCopiedPortalLink(false), 2500);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#0B1D51] text-xs font-bold cursor-pointer"
              >
                {copiedPortalLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPortalLink ? 'Link Copied!' : 'Copy Link'}</span>
              </button>
              <a
                href={buildWhatsAppUrl(
                  '',
                  fillWhatsAppTemplate(
                    WHATSAPP_TEMPLATES.find((x) => x.id === 'online_admission_invite')!.body,
                    {
                      session: activeSession,
                      portal_link: portalUrl,
                      school_phone: coreDirectory.settings.phone || 'School Office',
                    }
                  )
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share Link on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setPrintMode({ type: 'PORTAL_QR_POSTER' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Print QR Poster</span>
              </button>
              <a
                href={portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/25"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Form</span>
              </a>
            </div>
          </div>

          {/* Filter & Add Enquiry Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ['ALL', 'NEW', 'FOLLOW_UP', 'TEST_SCHEDULED', 'APPROVED', 'ADMITTED', 'REJECTED'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReqFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    reqFilterStatus === st
                      ? 'bg-[#0B1D51] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingReqId(null);
                setReqForm(emptyRequestForm(coreDirectory.classes[0]?.name || 'Class 1'));
                setShowReqModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Walk-In / Phone Enquiry</span>
            </button>
          </div>

          {/* Requests Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredRequests.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No online admission requests or enquiries yet. Share the link above or click "Add Walk-In / Phone Enquiry".
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4">Request No &amp; Source</th>
                      <th className="py-3 px-3">Applicant &amp; Parents</th>
                      <th className="py-3 px-3">Class &amp; Village</th>
                      <th className="py-3 px-3">Status &amp; Follow-up</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRequests.map((req) => {
                      const estFee = getAutoCategoryClassFee(req.villageCategory, req.applyingClass);
                      const waReply =
                        `नमस्ते *${req.fatherName}* जी,\n` +
                        `Madani Memorial Public School, Nagora में आपके बच्चे *${req.studentName}* (आवेदन क्र. ${req.requestNo}, कक्षा ${req.applyingClass}, गाँव ${req.villageCategory}) के प्रवेश आवेदन के लिए धन्यवाद!\n` +
                        `कृपया मूल दस्तावेजों (जन्म प्रमाण-पत्र, आधार कार्ड, समग्र आईडी, 2 फोटो) के साथ स्कूल कार्यालय में संपर्क करें। 🙏`;

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono">
                            <div className="font-bold text-[#0018A8]">{req.requestNo}</div>
                            <div className="text-[10px] text-slate-500">
                              {req.source.replace('_', ' ')} · {(req.submittedAt || '').slice(0, 10)}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 text-sm">{req.studentName}</div>
                            <div className="text-slate-600">
                              F: {req.fatherName} · M: {req.motherName || '—'}
                            </div>
                            <div className="font-mono text-slate-500">
                              Mob: {req.guardianPhone} {req.previousSchool ? `· Prev: ${req.previousSchool}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-800">
                              {req.applyingClass} · <span className="text-[#0018A8]">{req.villageCategory}</span>
                            </div>
                            <div className="text-[11px] font-bold text-emerald-700 font-mono">
                              Est. Fee: ₹{estFee.toLocaleString('en-IN')}/yr
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={req.status}
                              onChange={(e) =>
                                handleUpdateRequestStatus(req.id, e.target.value as AdmissionRequestStatus)
                              }
                              className={`h-8 px-2 rounded-lg text-xs font-bold border ${
                                req.status === 'ADMITTED'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : req.status === 'NEW'
                                  ? 'bg-red-50 border-red-300 text-[#D90429]'
                                  : 'bg-blue-50 border-blue-200 text-[#0018A8]'
                              }`}
                            >
                              <option value="NEW">NEW</option>
                              <option value="FOLLOW_UP">FOLLOW UP</option>
                              <option value="TEST_SCHEDULED">TEST SCHEDULED</option>
                              <option value="APPROVED">APPROVED</option>
                              <option value="ADMITTED">ADMITTED</option>
                              <option value="REJECTED">REJECTED</option>
                            </select>
                            {req.followUpDate && (
                              <div className="text-[10px] font-mono text-slate-500 mt-1">
                                Follow-up: {req.followUpDate}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {req.status !== 'ADMITTED' && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveAndAdmitRequest(req)}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Approve &amp; Admit</span>
                                </button>
                              )}
                              <a
                                href={buildWhatsAppUrl(req.whatsappPhone || req.guardianPhone, waReply)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                              <button
                                type="button"
                                title="Edit Request"
                                onClick={() => {
                                  setEditingReqId(req.id);
                                  const { id: _i, requestNo: _rn, submittedAt: _sa, ...rest } = req;
                                  setReqForm(rest);
                                  setShowReqModal(true);
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete Request"
                                onClick={() => handleDeleteRequest(req.id)}
                                className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: ALL-PARENTS BULK WHATSAPP BROADCAST & DIRECT DOCUMENT SENDER   */}
      {/* ===================================================================== */}
      {subTab === 'whatsapp' &&
        (() => {
          const activeQueueList =
            waSelectedIds.length > 0
              ? waRecipients.filter((s) => waSelectedIds.includes(s.id))
              : waRecipients;

          const sentCountInQueue = activeQueueList.filter(
            (s) => waSentIds[s.id]
          ).length;
          const nextUnsentStudent =
            activeQueueList.find((s) => !waSentIds[s.id]) || null;

          const allVisibleSelected =
            waRecipients.length > 0 &&
            waRecipients.every((s) => waSelectedIds.includes(s.id));

          return (
            <div className="space-y-5">
              {/* Top Bulk Broadcast Campaign Hero Banner */}
              <div className="bg-gradient-to-r from-[#075E54] via-[#128C7E] to-[#0B1D51] text-white rounded-2xl p-5 shadow-md border border-emerald-400/30 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-emerald-100 text-[10px] font-black uppercase tracking-wider">
                    All-Parents Bulk WhatsApp Broadcast · Live Fee / Result / Admit Card / Notice Auto-Merge
                  </span>
                  <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-emerald-300" />
                    <span>
                      एक साथ सभी अभिभावकों को WhatsApp संदेश व डॉक्यूमेंट भेजने का केंद्र (Bulk Parent Broadcast Hub)
                    </span>
                  </h2>
                  <p className="text-xs text-emerald-100">
                    फीस रसीद, बकाया मांग-पत्र (Demand Notice), परीक्षा रिजल्ट, प्रवेश-पत्र (Admit Card), स्कूल नोटिस और उपस्थिति — हर अभिभावक के नाम और बच्चे के लाइव डेटा के साथ एक साथ भेजें।
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (waSelectedIds.length === 0) {
                        setWaSelectedIds(waRecipients.map((s) => s.id));
                      }
                      setWaBulkQueueOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      🚀 एक साथ सभी अभिभावकों को भेजें ({activeQueueList.length} Parents Queue)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const summaryText = activeQueueList
                        .map((s, idx) => {
                          const msg = buildStudentWhatsAppMessage(s, waCustomBody);
                          return `[${idx + 1}] ${s.firstName} ${s.lastName} (${s.className}) — 📞 ${
                            s.guardianPhone || 'N/A'
                          }\n${msg}`;
                        })
                        .join('\n\n------------------------------\n\n');
                      navigator.clipboard?.writeText(summaryText);
                      setWaCopiedAllSummary(true);
                      setTimeout(() => setWaCopiedAllSummary(false), 2500);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {waCopiedAllSummary ? (
                      <Check className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>
                      {waCopiedAllSummary
                        ? 'सभी मैसेज कॉपी हो गए ✓'
                        : 'सभी नंबर व मैसेज कॉपी करें'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Quick 1-Click Document & Notice Category Buttons */}
              <div className="bg-white border-2 border-emerald-200 rounded-2xl p-3.5 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0B1D51]">
                    1. क्या भेजना चाहते हैं? (1-Click में टेम्पलेट चुनें — छात्र का डेटा अपने-आप जुड़ जाएगा):
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700">
                    ✓ हर अभिभावक को उनके बच्चे की वास्तविक फीस, रसीद या रिजल्ट ही जाएगा
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {WHATSAPP_TEMPLATES.map((tpl) => {
                    const isActive = waTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setWaTemplateId(tpl.id);
                          setWaCustomBody(tpl.body);
                          if (tpl.id === 'fee_demand_notice') {
                            setWaOnlyDefaulters(true);
                          }
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-[#075E54] to-[#128C7E] text-white border-transparent shadow-sm'
                            : 'bg-emerald-50/60 hover:bg-emerald-100 text-emerald-950 border-emerald-200'
                        }`}
                      >
                        {tpl.labelHi}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rapid Bulk Send Queue Panel (Auto-Next Parent) */}
              {(waBulkQueueOpen || sentCountInQueue > 0) && (
                <div className="bg-gradient-to-r from-emerald-950 via-[#075E54] to-[#0B1D51] text-white rounded-2xl p-5 border-2 border-amber-400 shadow-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                    <div>
                      <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        RAPID BULK WHATSAPP SENDER QUEUE (ऑटो-नेक्स्ट कतार)
                      </span>
                      <h3 className="text-base font-black mt-1">
                        🚀 एक-एक कर सभी {activeQueueList.length} अभिभावकों को तेज़ी से WhatsApp भेजें (प्रगति: {sentCountInQueue} / {activeQueueList.length} भेजे गए)
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWaSentIds({})}
                        className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                      >
                        कतार रीसेट करें (Reset Progress)
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaBulkQueueOpen(false)}
                        className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-3 bg-white/15 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{
                        width: `${
                          activeQueueList.length > 0
                            ? Math.round(
                                (sentCountInQueue / activeQueueList.length) * 100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  {nextUnsentStudent ? (
                    <div className="bg-white text-slate-900 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-black">
                            अगला अभिभावक #{sentCountInQueue + 1} of{' '}
                            {activeQueueList.length}
                          </span>
                          <span className="text-sm font-black text-[#0B1D51]">
                            {nextUnsentStudent.firstName} {nextUnsentStudent.lastName} (
                            {nextUnsentStudent.className}-{nextUnsentStudent.section} ·{' '}
                            {getStudentVillage(nextUnsentStudent)})
                          </span>
                          <span className="text-xs font-bold text-slate-600">
                            पिता: {nextUnsentStudent.fatherName || '—'} · 📞{' '}
                            <strong className="font-mono text-[#D90429]">
                              {nextUnsentStudent.guardianPhone || 'No Phone'}
                            </strong>
                          </span>
                        </div>
                        <pre className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 whitespace-pre-wrap font-sans max-h-36 overflow-y-auto">
                          {buildStudentWhatsAppMessage(nextUnsentStudent, waCustomBody)}
                        </pre>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                        <a
                          href={buildWhatsAppUrl(
                            nextUnsentStudent.guardianPhone,
                            buildStudentWhatsAppMessage(nextUnsentStudent, waCustomBody)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setWaSentIds((prev) => ({
                              ...prev,
                              [nextUnsentStudent.id]: true,
                            }))
                          }
                          className="px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black inline-flex items-center gap-2 shadow-lg"
                        >
                          <MessageCircle className="w-5 h-5" />
                          <span>
                            📲 WhatsApp भेजें व अगले अभिभावक पर जाएँ (Send &amp; Next →)
                          </span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setWaSentIds((prev) => ({
                              ...prev,
                              [nextUnsentStudent.id]: true,
                            }))
                          }
                          className="px-3 py-3.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Skip (छोड़ें)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-500/20 border border-emerald-300/40 rounded-xl p-4 text-center space-y-2">
                      <p className="text-sm font-black text-amber-300">
                        🎉 बधाई! चुने गए सभी {activeQueueList.length} अभिभावकों को WhatsApp संदेश भेजे जा चुके हैं!
                      </p>
                      <button
                        type="button"
                        onClick={() => setWaSentIds({})}
                        className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                      >
                        दोबारा शुरू करें (Start Again)
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Template Composer */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                      <span>WhatsApp Message Composer (संदेश टेम्पलेट)</span>
                    </h2>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Choose Ready-Made Template (रेडीमेड टेम्पलेट चुनें)
                    </label>
                    <select
                      value={waTemplateId}
                      onChange={(e) => {
                        const chosen = WHATSAPP_TEMPLATES.find(
                          (x) => x.id === e.target.value
                        );
                        setWaTemplateId(e.target.value);
                        if (chosen) setWaCustomBody(chosen.body);
                      }}
                      className="w-full h-10 px-3 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      {WHATSAPP_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.labelHi}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Edit Message (Auto-fills student fee, receipt, result &amp; admit card details)
                    </label>
                    <textarea
                      rows={10}
                      value={waCustomBody}
                      onChange={(e) => setWaCustomBody(e.target.value)}
                      className="w-full p-3 text-xs border border-slate-300 rounded-xl font-sans leading-relaxed"
                    />
                    <div className="mt-2 flex flex-wrap gap-1">
                      {[
                        '{student_name}',
                        '{father_name}',
                        '{class}',
                        '{roll_no}',
                        '{admission_no}',
                        '{village}',
                        '{annual_fee}',
                        '{last_dues}',
                        '{discount}',
                        '{net_payable}',
                        '{paid_fee}',
                        '{pending_fee}',
                        '{latest_receipt_no}',
                        '{latest_receipt_amount}',
                        '{exam_name}',
                        '{result_summary}',
                        '{percentage}',
                        '{grade}',
                        '{exam_schedule}',
                        '{latest_notice}',
                      ].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setWaCustomBody((prev) => `${prev} ${tag}`)}
                          className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-mono text-[#0018A8] cursor-pointer border border-slate-200"
                        >
                          +{tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const rows = activeQueueList.map((s) => ({
                        'Student Name': `${s.firstName} ${s.lastName}`.trim(),
                        Class: `${s.className}-${s.section}`,
                        Village: getStudentVillage(s),
                        'Father Name': s.fatherName,
                        Phone: s.guardianPhone,
                        'Personalized WhatsApp Message': buildStudentWhatsAppMessage(
                          s,
                          waCustomBody
                        ).replace(/\n/g, ' | '),
                      }));
                      exportObjectsToStyledExcel({
                        fileName: `MMPS_WhatsApp_List_${todayIso()}`,
                        sheetName: 'WhatsApp_Broadcast',
                        reportTitle: 'WHATSAPP PARENT BROADCAST LIST (अभिभावक संदेश सूची)',
                        reportSubtitle: `${activeQueueList.length} Students · Session ${activeSession}`,
                        schoolName: coreDirectory.settings.schoolName,
                        schoolAddress: coreDirectory.settings.address,
                        sessionLabel: activeSession,
                        theme: 'EMERALD_ATTENDANCE',
                        orientation: 'landscape',
                        rows,
                      });
                    }}
                    className="w-full py-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      Export WhatsApp Broadcast Excel ({activeQueueList.length})
                    </span>
                  </button>
                </div>

                {/* Right: Filtered Parent List with Multi-Select Checkboxes & 1-Click Send */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={waSearch}
                        onChange={(e) => setWaSearch(e.target.value)}
                        placeholder="Search student / parent / phone..."
                        className="flex-1 min-w-[160px] h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white"
                      />
                      <select
                        value={waClassFilter}
                        onChange={(e) => setWaClassFilter(e.target.value)}
                        className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white font-bold"
                      >
                        <option value="ALL">All Classes (सभी कक्षाएं)</option>
                        {coreDirectory.classes.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={waVillageFilter}
                        onChange={(e) => setWaVillageFilter(e.target.value)}
                        className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white font-semibold text-[#0018A8]"
                      >
                        <option value="ALL">All Villages (सभी गाँव)</option>
                        {villageCategories.map((v) => (
                          <option key={v.id} value={v.name}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-rose-50 border border-rose-200 text-[#D90429] text-xs font-extrabold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={waOnlyDefaulters}
                          onChange={(e) => setWaOnlyDefaulters(e.target.checked)}
                          className="rounded text-[#D90429]"
                        />
                        <span>केवल बकायादार (Fee Due &gt; ₹0)</span>
                      </label>
                    </div>

                    {/* Select All & Bulk Queue Launch Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
                      <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0B1D51] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={() => {
                            if (allVisibleSelected) {
                              setWaSelectedIds([]);
                            } else {
                              setWaSelectedIds(waRecipients.map((s) => s.id));
                            }
                          }}
                          className="w-4 h-4 rounded accent-emerald-600"
                        />
                        <span>
                          सभी {waRecipients.length} अभिभावक चुनें (Select All Parents)
                        </span>
                        {waSelectedIds.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                            {waSelectedIds.length} Selected
                          </span>
                        )}
                      </label>

                      <div className="flex items-center gap-2">
                        {sentCountInQueue > 0 && (
                          <span className="text-[11px] font-extrabold text-emerald-700">
                            ✓ {sentCountInQueue} को भेजा जा चुका
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (waSelectedIds.length === 0) {
                              setWaSelectedIds(waRecipients.map((s) => s.id));
                            }
                            setWaBulkQueueOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            🚀 चुने गए {activeQueueList.length} अभिभावकों को क्रम से भेजें
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
                    {waRecipients.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No students match the selected class/village/defaulter filter.
                      </div>
                    ) : (
                      waRecipients.map((s) => {
                        const personalized = buildStudentWhatsAppMessage(
                          s,
                          waCustomBody
                        );
                        const feeStats = getStudentLiveFeeStats(s);
                        const isChecked = waSelectedIds.includes(s.id);
                        const isSent = Boolean(waSentIds[s.id]);
                        return (
                          <div
                            key={s.id}
                            className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                              isSent
                                ? 'bg-emerald-50/50'
                                : isChecked
                                ? 'bg-blue-50/30'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  setWaSelectedIds((prev) =>
                                    prev.includes(s.id)
                                      ? prev.filter((id) => id !== s.id)
                                      : [...prev, s.id]
                                  );
                                }}
                                className="mt-1 w-4 h-4 rounded accent-emerald-600 shrink-0 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-sm font-bold text-slate-900">
                                    {s.firstName} {s.lastName}
                                  </p>
                                  <span className="text-xs font-mono text-slate-500">
                                    ({s.className}-{s.section} ·{' '}
                                    {getStudentVillage(s)})
                                  </span>
                                  {feeStats.pendingFee > 0 ? (
                                    <span className="px-2 py-0.5 rounded bg-rose-50 text-[#D90429] border border-rose-200 text-[10px] font-black">
                                      बकाया: ₹
                                      {feeStats.pendingFee.toLocaleString('en-IN')}
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                      Fee Paid ✓
                                    </span>
                                  )}
                                  {isSent && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">
                                      ✓ Sent
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600">
                                  Parent: <strong>{s.fatherName || '—'}</strong> ·{' '}
                                  <span className="font-mono text-[#0018A8]">
                                    {s.guardianPhone || 'No Phone'}
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 whitespace-pre-line">
                                  {personalized}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(personalized);
                                  setCopiedWaStudentId(s.id);
                                  setTimeout(() => setCopiedWaStudentId(null), 2000);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer inline-flex items-center gap-1"
                              >
                                {copiedWaStudentId === s.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {copiedWaStudentId === s.id ? 'Copied' : 'Copy'}
                                </span>
                              </button>
                              <a
                                href={buildWhatsAppUrl(
                                  s.guardianPhone,
                                  personalized
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  setWaSentIds((prev) => ({
                                    ...prev,
                                    [s.id]: true,
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm ${
                                  isSent
                                    ? 'bg-emerald-800 hover:bg-emerald-900'
                                    : 'bg-emerald-600 hover:bg-emerald-700'
                                }`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>
                                  {isSent ? 'Resend WhatsApp' : 'Send WhatsApp'}
                                </span>
                              </a>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ===================================================================== */}
      {/* TAB 4: CERTIFICATES & TC GENERATOR                                    */}
      {/* ===================================================================== */}
      {subTab === 'certificates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#D90429]" />
              <span>Certificate &amp; TC Generator (प्रमाण-पत्र जनरेटर)</span>
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Select Student</label>
              <select
                value={selectedCertStudent?.id || ''}
                onChange={(e) => setCertStudentId(e.target.value)}
                className="w-full h-10 px-3 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
              >
                {studentsData.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatStudentOptionLabel(s, { includeRoll: true })}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Certificate Type</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['TC', 'Transfer Cert (TC)'],
                    ['BONAFIDE', 'Bonafide Cert'],
                    ['CHARACTER', 'Character Cert'],
                  ] as const
                ).map(([type, lbl]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCertType(type)}
                    className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                      certType === type
                        ? 'bg-[#0018A8] text-white border-[#0018A8]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {certType === 'TC' && (
              <div className="space-y-3 p-3.5 rounded-xl bg-red-50/50 border border-red-200">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">TC Book / Serial No.</label>
                    <input
                      value={tcNumber}
                      onChange={(e) => setTcNumber(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Date of Leaving</label>
                    <input
                      type="date"
                      value={tcLeaveDate}
                      onChange={(e) => setTcLeaveDate(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Reason for Leaving</label>
                  <input
                    value={tcReason}
                    onChange={(e) => setTcReason(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">General Conduct</label>
                <input
                  value={tcConduct}
                  onChange={(e) => setTcConduct(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
                <input
                  value={certRemarks}
                  onChange={(e) => setCertRemarks(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={!selectedCertStudent}
                onClick={() => handleIssueCertificateAndSaveTc(false)}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Preview &amp; Print A4</span>
              </button>
              {certType === 'TC' && (
                <button
                  type="button"
                  disabled={!selectedCertStudent}
                  onClick={() => handleIssueCertificateAndSaveTc(true)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#D90429] hover:bg-red-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Issue TC &amp; Print</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
              Live Certificate Summary Preview
            </h3>
            {!selectedCertStudent ? (
              <p className="text-xs text-slate-500">Add a student first to generate certificates.</p>
            ) : (
              <div className="relative overflow-hidden border-2 border-[#0018A8] rounded-xl p-5 space-y-3 text-xs bg-slate-50/40">
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                  <img
                    src={schoolLogo}
                    alt=""
                    className="w-44 h-44 rounded-full object-contain opacity-[0.07]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="relative z-10 flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-3 flex-1">
                    <img
                      src={schoolLogo}
                      alt="MMPS Crest Logo"
                      className="h-18 w-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt="Madani Memorial Public School"
                      className="h-20 sm:h-22 w-[82%] max-w-[560px] object-fill"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-600">
                    <div>UDISE: {coreDirectory.settings.uDiseCode || '—'}</div>
                    <div>Session: {selectedCertStudent.academicYear || activeSession}</div>
                  </div>
                </div>
                <div className="text-center">
                  <span className="text-sm font-black uppercase text-[#D90429] underline">
                    {certType === 'TC'
                      ? 'TRANSFER CERTIFICATE (स्थानांतरण प्रमाण-पत्र)'
                      : certType === 'BONAFIDE'
                      ? 'BONAFIDE / STUDY CERTIFICATE (अध्ययनरत प्रमाण-पत्र)'
                      : 'CHARACTER CERTIFICATE (चरित्र प्रमाण-पत्र)'}
                  </span>
                </div>
                <p className="leading-relaxed text-slate-700">
                  This is to certify that <strong>{selectedCertStudent.firstName} {selectedCertStudent.lastName}</strong>,
                  Son/Daughter of Shri <strong>{selectedCertStudent.fatherName || '—'}</strong> and
                  Smt. <strong>{selectedCertStudent.motherName || '—'}</strong> (Admission No:{' '}
                  <strong className="font-mono">{selectedCertStudent.admissionNo}</strong>, SSSM ID:{' '}
                  <strong className="font-mono">{selectedCertStudent.sssmId || '—'}</strong>), Date of Birth{' '}
                  <strong className="font-mono">{formatDateDMY(selectedCertStudent.dob)}</strong>, resident of{' '}
                  <strong>{selectedCertStudent.address || getStudentVillage(selectedCertStudent)}</strong>,
                  has been a bonafide student of <strong>{selectedCertStudent.className}</strong> at{' '}
                  <strong>{coreDirectory.settings.schoolName}</strong>.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 font-mono text-[11px] text-slate-600">
                  {certType === 'TC' && <div>TC No: {tcNumber}</div>}
                  {certType === 'TC' && <div>Leaving Date: {tcLeaveDate}</div>}
                  <div>Conduct: {tcConduct}</div>
                  <div>Remarks: {certRemarks}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: BULK CLASS PROMOTION, ROLL NO GENERATOR & VILLAGE UPDATE       */}
      {/* ===================================================================== */}
      {subTab === 'promotion' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Bulk Class Promotion + Bulk Village Category */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-[#0018A8]" />
              <span>Bulk Class Promotion &amp; Village Category Update (सत्र प्रमोशन)</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">From Class</label>
                <select
                  value={promoFromClass}
                  onChange={(e) => {
                    setPromoFromClass(e.target.value);
                    setSelectedPromoIds([]);
                  }}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                >
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Promote To Class</label>
                <select
                  value={promoToClass}
                  onChange={(e) => setPromoToClass(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-blue-300 rounded-lg bg-blue-50/40 text-[#0018A8]"
                >
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">New Session</label>
                <input
                  value={promoTargetSession}
                  onChange={(e) => setPromoTargetSession(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
              {promoSourceStudents.length === 0 ? (
                <p className="p-4 text-center text-slate-500">
                  No active students in {promoFromClass}.
                </p>
              ) : (
                promoSourceStudents.map((s) => {
                  const checked = selectedPromoIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedPromoIds((prev) =>
                              checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                            )
                          }
                        />
                        <div>
                          <span className="font-semibold text-slate-900">
                            {s.firstName} {s.lastName}
                          </span>{' '}
                          <span className="font-mono text-slate-500">({s.admissionNo})</span>
                          <div className="text-[11px] text-slate-600">
                            पिता (F): {s.fatherName || '—'}
                            {getStudentAddressLabel(s) ? ` · 📍 ${getStudentAddressLabel(s)}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="font-semibold text-[#0018A8]">{getStudentVillage(s)}</span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={promoSourceStudents.length === 0}
                onClick={handleRunBulkPromotion}
                className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Promote {selectedPromoIds.length > 0 ? selectedPromoIds.length : `All ${promoSourceStudents.length}`} Students to {promoToClass}
              </button>

              <div className="flex items-center gap-2">
                <select
                  value={bulkCatTarget}
                  onChange={(e) => setBulkCatTarget(e.target.value)}
                  className="h-9 px-2.5 text-xs font-bold border border-blue-200 rounded-lg bg-white text-[#0018A8]"
                >
                  {villageCategories.map((v) => (
                    <option key={v.id} value={v.name}>{v.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={promoSourceStudents.length === 0}
                  onClick={handleBulkAssignVillage}
                  className="h-9 px-3 rounded-lg border border-blue-300 bg-blue-50 text-[#0018A8] text-xs font-bold cursor-pointer"
                >
                  Set Village Category
                </button>
              </div>
            </div>
          </div>

          {/* Auto Roll Number Generator */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#0B1D51]">
              Auto Roll Number Generator (ऑटो रोल नंबर जनरेटर)
            </h2>
            <p className="text-xs text-slate-500">
              Automatically sort students in a class/section alphabetically (A–Z) or by Admission Number and assign clean sequential Roll Numbers (1, 2, 3...).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Class</label>
                <select
                  value={rollClass}
                  onChange={(e) => setRollClass(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Section</label>
                <select
                  value={rollSection}
                  onChange={(e) => setRollSection(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {coreDirectory.sections.map((sec) => (
                    <option key={sec.id} value={sec.name}>Section {sec.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleAutoGenerateRollNumbers('NAME')}
                className="w-full py-2.5 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
              >
                Assign Alphabetical Roll Numbers (A → Z)
              </button>
              <button
                type="button"
                onClick={() => handleAutoGenerateRollNumbers('ADMISSION_NO')}
                className="w-full py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
              >
                Assign Roll Numbers by Admission No.
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: DOCUMENT VERIFICATION CHECKLIST                                */}
      {/* ===================================================================== */}
      {subTab === 'documents' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={docClassFilter}
                onChange={(e) => setDocClassFilter(e.target.value)}
                className="h-9 px-3 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">All Classes</option>
                {coreDirectory.classes.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docOnlyPending}
                  onChange={(e) => setDocOnlyPending(e.target.checked)}
                />
                <span>Show Only Students with Missing Documents</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              {pendingDocChecklistCount > 0 && (
                <button
                  type="button"
                  onClick={() => setDocChecklistDrafts({})}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  रद्द करें (Reset)
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveDocChecklistChanges}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer shadow-sm transition-all ${
                  pendingDocChecklistCount > 0
                    ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                    : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  दस्तावेज़ चेकलिस्ट सहेजें (Save Changes
                  {pendingDocChecklistCount > 0 ? ` • ${pendingDocChecklistCount}` : ''})
                </span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4">Student &amp; Class</th>
                  {DOCUMENT_FIELDS.map((docField) => (
                    <th key={docField.key} className="py-3 px-2 text-center whitespace-nowrap">
                      {docField.labelEn}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right">WhatsApp Reminder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentsData.students
                  .filter((s) => (docClassFilter === 'ALL' ? true : s.className === docClassFilter))
                  .filter((s) => (docOnlyPending ? getDocsCount(s) < DOCUMENT_FIELDS.length : true))
                  .map((s) => {
                    const isDraftModified = docChecklistDrafts[s.id] !== undefined;
                    const docs = docChecklistDrafts[s.id] || s.documentsSubmitted || {};
                    const missing = getMissingDocLabels({ ...s, documentsSubmitted: docs });
                    const waMissingMsg = buildStudentWhatsAppMessage(
                      s,
                      WHATSAPP_TEMPLATES.find((x) => x.id === 'missing_docs')!.body
                    );
                    return (
                      <tr
                        key={s.id}
                        className={isDraftModified ? 'bg-amber-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-slate-900">
                            {s.firstName} {s.lastName}
                            {isDraftModified && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                                Unsaved
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            पिता: <span className="font-semibold text-slate-800">{s.fatherName || '—'}</span>
                            {getStudentAddressLabel(s) ? ` · 📍 ${getStudentAddressLabel(s)}` : ''}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500">
                            {s.className}-{s.section} · {s.admissionNo}
                          </div>
                        </td>
                        {DOCUMENT_FIELDS.map((df) => (
                          <td key={df.key} className="py-2.5 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(docs[df.key])}
                              onChange={() => handleToggleDocument(s.id, df.key)}
                              className="w-4 h-4 accent-[#0018A8] cursor-pointer"
                            />
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right">
                          {missing.length === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                              <Check className="w-3 h-3" /> Complete
                            </span>
                          ) : (
                            <a
                              href={buildWhatsAppUrl(s.guardianPhone, waMissingMsg)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Remind ({missing.length})</span>
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>

            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-700">
                {pendingDocChecklistCount > 0
                  ? `⚠️ ${pendingDocChecklistCount} छात्रों के दस्तावेज़ टिक किए गए हैं — सेव करने के लिए "दस्तावेज़ चेकलिस्ट सहेजें (Save Changes)" बटन दबाएं।`
                  : 'दस्तावेज़ टिक करने के बाद "Save Changes" बटन दबाकर सेव करें।'}
              </span>
              <div className="flex items-center gap-2">
                {pendingDocChecklistCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setDocChecklistDrafts({})}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    रद्द करें (Cancel)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveDocChecklistChanges}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    दस्तावेज़ चेकलिस्ट सहेजें (Save Changes
                    {pendingDocChecklistCount > 0 ? ` • ${pendingDocChecklistCount}` : ''})
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD / EDIT STUDENT                                             */}
      {/* ===================================================================== */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit & Update Student Record' : 'New Student Admission Form'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-6 overflow-y-auto space-y-5">
              {/* Photo + Core Identifiers */}
              <div className="flex flex-wrap items-start gap-6 pb-5 border-b border-slate-200">
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-24 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                    {resolveMediaUri(form.photoUrl, mediaCache) ? (
                      <img
                        src={resolveMediaUri(form.photoUrl, mediaCache)}
                        alt="Student Preview"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Camera className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <label className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                    {uploadingPhoto ? 'Compressing...' : 'Upload Photo'}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-[260px]">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Admission No. *</label>
                    <input
                      required
                      value={form.admissionNo}
                      onChange={(e) => setForm({ ...form, admissionNo: e.target.value })}
                      className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Roll No.</label>
                    <input
                      value={form.rollNo}
                      onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
                      className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                    <select
                      value={form.status || 'ACTIVE'}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE' })
                      }
                      className="w-full h-9 px-2 text-xs font-bold border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="TC_ISSUED">TC ISSUED</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">First Name *</label>
                    <input
                      required
                      value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                      className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Last Name</label>
                    <input
                      value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                      className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Class</label>
                      <select
                        value={form.className}
                        onChange={(e) => setForm({ ...form, className: e.target.value })}
                        className="w-full h-9 px-2 text-sm border border-slate-200 rounded-lg bg-white"
                      >
                        {coreDirectory.classes.map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Section</label>
                      <select
                        value={form.section}
                        onChange={(e) => setForm({ ...form, section: e.target.value })}
                        className="w-full h-9 px-2 text-sm border border-slate-200 rounded-lg bg-white"
                      >
                        {coreDirectory.sections.map((sec) => (
                          <option key={sec.id} value={sec.name}>{sec.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Family & Government IDs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Father's Name</label>
                  <input
                    value={form.fatherName}
                    onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Mother's Name</label>
                  <input
                    value={form.motherName}
                    onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Guardian / WhatsApp Phone (फिक्स 10 अंक)
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit Mobile No"
                    value={form.guardianPhone}
                    onChange={(e) =>
                      setForm({ ...form, guardianPhone: sanitizeMobile10(e.target.value) })
                    }
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.guardianPhone && !isValidMobile10(form.guardianPhone)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.guardianPhone && (
                    <span
                      className={`text-[10px] font-bold ${
                        isValidMobile10(form.guardianPhone) ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.guardianPhone.length}/10 अंक{' '}
                      {isValidMobile10(form.guardianPhone) ? '✓' : '(पूरे 10 अंक भरें)'}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Blood Group</label>
                  <input
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    placeholder="e.g. O+"
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    SSSM ID (समग्र सदस्य आईडी — 9 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="9-digit Samagra ID"
                    value={form.sssmId}
                    onChange={(e) => setForm({ ...form, sssmId: sanitizeSssm9(e.target.value) })}
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.sssmId && form.sssmId.length !== 9
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.sssmId && (
                    <span
                      className={`text-[10px] font-bold ${
                        form.sssmId.length === 9 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.sssmId.length}/9 अंक
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Family ID (समग्र परिवार आईडी — 8 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="8-digit Family ID"
                    value={form.familyId}
                    onChange={(e) =>
                      setForm({ ...form, familyId: sanitizeFamilyId8(e.target.value) })
                    }
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.familyId && form.familyId.length !== 8
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.familyId && (
                    <span
                      className={`text-[10px] font-bold ${
                        form.familyId.length === 8 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.familyId.length}/8 अंक
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Aadhar Number (आधार नंबर — फिक्स 12 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12-digit Aadhaar No"
                    value={form.aadharNo}
                    onChange={(e) =>
                      setForm({ ...form, aadharNo: sanitizeAadhaar12(e.target.value) })
                    }
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.aadharNo && !isValidAadhaar12(form.aadharNo)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.aadharNo && (
                    <span
                      className={`text-[10px] font-bold ${
                        isValidAadhaar12(form.aadharNo) ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.aadharNo.length}/12 अंक{' '}
                      {isValidAadhaar12(form.aadharNo) ? '✓' : '(पूरे 12 अंक भरें)'}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    UDISE+ PEN Number (11 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="11-digit Student PEN"
                    value={form.penNumber || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        penNumber: e.target.value.replace(/\D/g, '').slice(0, 11),
                      })
                    }
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.penNumber && form.penNumber.length !== 11
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.penNumber && (
                    <span
                      className={`text-[10px] font-bold ${
                        form.penNumber.length === 11 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.penNumber.length}/11 अंक {form.penNumber.length === 11 ? '✓' : '(पूरे 11 अंक)'}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    APAAR ID (12 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12-digit APAAR ID"
                    value={form.apaarId || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        apaarId: e.target.value.replace(/\D/g, '').slice(0, 12),
                      })
                    }
                    className={`w-full h-9 px-3 text-sm font-mono border rounded-lg ${
                      form.apaarId && form.apaarId.length !== 12
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                  {form.apaarId && (
                    <span
                      className={`text-[10px] font-bold ${
                        form.apaarId.length === 12 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {form.apaarId.length}/12 अंक {form.apaarId.length === 12 ? '✓' : '(पूरे 12 अंक)'}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Caste / Social Category</label>
                  <input
                    value={form.caste}
                    onChange={(e) => setForm({ ...form, caste: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Bank Account No. (9–18 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={form.bankAccountNo}
                    onChange={(e) =>
                      setForm({ ...form, bankAccountNo: sanitizeBankAccount(e.target.value) })
                    }
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    IFSC Code (11 अक्षर)
                  </label>
                  <input
                    maxLength={11}
                    value={form.ifscCode}
                    onChange={(e) =>
                      setForm({ ...form, ifscCode: sanitizeIfsc11(e.target.value) })
                    }
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Village Category & Auto Class-Wise Fee */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-blue-50/40 p-3.5 rounded-xl border border-blue-100">
                <div>
                  <label className="block text-xs font-bold text-[#0018A8] mb-1">
                    Village / Route Fee Category (गाँव कैटेगरी) *
                  </label>
                  <select
                    value={form.villageCategory || form.busRouteId || 'Nagora'}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        villageCategory: e.target.value,
                        busRouteId: e.target.value,
                      })
                    }
                    className="w-full h-9 px-3 text-sm font-bold border border-blue-300 rounded-lg bg-white text-[#0B1D51]"
                  >
                    {villageCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name} (₹{getAutoCategoryClassFee(cat.name, form.className).toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-center bg-white border border-emerald-200 rounded-lg px-3 py-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Auto Class-Wise Fee ({form.className} • {form.villageCategory || 'Nagora'})
                  </span>
                  <span className="text-base font-black text-emerald-700">
                    ₹{getAutoCategoryClassFee(form.villageCategory || 'Nagora', form.className).toLocaleString('en-IN')} / Year
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isFeeConcession}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          isFeeConcession: e.target.checked,
                          concessionPercent: e.target.checked ? form.concessionPercent || 25 : 0,
                        })
                      }
                    />
                    <span>Concession %</span>
                  </label>
                  {form.isFeeConcession && (
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={form.concessionPercent}
                      onChange={(e) => setForm({ ...form, concessionPercent: Number(e.target.value) })}
                      className="w-20 h-9 px-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  )}
                </div>
              </div>

              {/* Document Checklist inside Admission Form */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="text-xs font-bold text-slate-800">Submitted Documents Checklist (जमा दस्तावेज़)</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {DOCUMENT_FIELDS.map((df) => {
                    const checked = Boolean(form.documentsSubmitted?.[df.key]);
                    return (
                      <label key={df.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setForm({
                              ...form,
                              documentsSubmitted: {
                                ...(form.documentsSubmitted || {}),
                                [df.key]: !checked,
                              },
                            })
                          }
                        />
                        <span>{df.labelEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Previous School Name</label>
                  <input
                    value={form.previousSchool || ''}
                    onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Residential Address</label>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white text-xs font-bold cursor-pointer"
                >
                  {editingId ? 'Update Student Record' : 'Save New Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD / EDIT ADMISSION ENQUIRY / ONLINE REQUEST                  */}
      {/* ===================================================================== */}
      {showReqModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {editingReqId ? 'Edit Admission Request / Enquiry' : 'New Walk-In / Phone Admission Enquiry'}
              </h2>
              <button
                type="button"
                onClick={() => setShowReqModal(false)}
                className="p-1.5 rounded-lg border border-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRequest} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Student Name *</label>
                  <input
                    required
                    value={reqForm.studentName}
                    onChange={(e) => setReqForm({ ...reqForm, studentName: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Applying Class *</label>
                  <select
                    value={reqForm.applyingClass}
                    onChange={(e) => setReqForm({ ...reqForm, applyingClass: e.target.value })}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {coreDirectory.classes.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Father's Name *</label>
                  <input
                    required
                    value={reqForm.fatherName}
                    onChange={(e) => setReqForm({ ...reqForm, fatherName: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Mother's Name</label>
                  <input
                    value={reqForm.motherName}
                    onChange={(e) => setReqForm({ ...reqForm, motherName: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Mobile / WhatsApp No. (फिक्स 10 अंक) *
                  </label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit Mobile No"
                    value={reqForm.guardianPhone}
                    onChange={(e) => {
                      const clean = sanitizeMobile10(e.target.value);
                      setReqForm({
                        ...reqForm,
                        guardianPhone: clean,
                        whatsappPhone: clean,
                      });
                    }}
                    className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Village Category *</label>
                  <select
                    value={reqForm.villageCategory}
                    onChange={(e) => setReqForm({ ...reqForm, villageCategory: e.target.value })}
                    className="w-full h-9 px-2.5 font-bold border border-blue-300 rounded-lg bg-white text-[#0018A8]"
                  >
                    {villageCategories.map((v) => (
                      <option key={v.id} value={v.name}>{v.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Enquiry Source</label>
                  <select
                    value={reqForm.source}
                    onChange={(e) =>
                      setReqForm({
                        ...reqForm,
                        source: e.target.value as AdmissionRequest['source'],
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="WALK_IN">Walk-In Reception</option>
                    <option value="ONLINE_PORTAL">Online Portal</option>
                    <option value="FACEBOOK_AD">Facebook Ad</option>
                    <option value="INSTAGRAM_AD">Instagram Ad</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="PHONE_CALL">Phone Call</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={reqForm.followUpDate || ''}
                    onChange={(e) => setReqForm({ ...reqForm, followUpDate: e.target.value })}
                    className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Notes / Remarks</label>
                <textarea
                  rows={2}
                  value={reqForm.notes || ''}
                  onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
                  className="w-full p-2.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowReqModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#0018A8] text-white font-bold cursor-pointer"
                >
                  {editingReqId ? 'Update Request' : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PRINT MODALS: ADMISSION FORM, ID CARD, BULK ID CARDS, QR POSTER, CERT */}
      {/* ===================================================================== */}
      {printMode?.type === 'ADMISSION' && (
        <PrintModal
          title="Royal Printable Student Admission Form"
          onClose={() => setPrintMode(null)}
          whatsappPhone={printMode.student.guardianPhone}
          studentName={`${printMode.student.firstName} ${printMode.student.lastName}`}
          whatsappText={buildStudentWhatsAppMessage(
            printMode.student,
            WHATSAPP_TEMPLATES.find((t) => t.id === 'admission_welcome')?.body ||
              WHATSAPP_TEMPLATES[0].body
          )}
        >
          <div
            className="relative doc-guilloche-blue border-4 border-[#0B1D51] rounded-2xl p-8 max-w-3xl mx-auto text-slate-900 overflow-hidden shadow-sm"
            style={{
              boxShadow: 'inset 0 0 0 3px #FFFDF7, inset 0 0 0 5px #D97706',
            }}
          >
            <CornerOrnament position="tl" color="#D97706" />
            <CornerOrnament position="tr" color="#D97706" />
            <CornerOrnament position="bl" color="#D97706" />
            <CornerOrnament position="br" color="#D97706" />

            {/* Watermark */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.08] z-20 mix-blend-multiply">
              <img src={schoolLogo} alt="" className="w-80 h-80 rounded-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
            </div>

            <div className="relative z-10">
              <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8] rounded-full mb-4" />
              <div className="flex items-center justify-between gap-4 bg-white/95 border-2 border-[#0018A8]/25 rounded-xl p-4 mb-5">
                <div className="flex items-center gap-3.5 flex-1">
                  <img
                    src={schoolLogo}
                    alt="Madani Memorial Public School Crest"
                    className="h-18 w-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0 shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex flex-col gap-0.5 flex-1">
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt="Madani Memorial Public School"
                      className="h-22 sm:h-24 w-full max-w-[560px] object-fill"
                      referrerPolicy="no-referrer"
                    />
                    <p className="text-xs text-slate-700 font-mono font-bold">
                      UDISE: {coreDirectory.settings.uDiseCode || '—'} · Affiliation:{' '}
                      {coreDirectory.settings.affiliationNo || '—'} · Phone: {coreDirectory.settings.phone || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-white border border-slate-200 rounded-lg">
                    <QRCodeSVG
                      value={`MMPS-ADM|${printMode.student.admissionNo}|${printMode.student.firstName}|${printMode.student.className}`}
                      size={64}
                    />
                  </div>
                  <div className="w-24 h-28 border-2 border-[#D90429] rounded-xl flex items-center justify-center overflow-hidden shrink-0 bg-white shadow-sm">
                    {resolveMediaUri(printMode.student.photoUrl, mediaCache) ? (
                      <img
                        src={resolveMediaUri(printMode.student.photoUrl, mediaCache)}
                        alt="Student"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400">Student Photo</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-center mb-5">
                <span className="inline-block px-6 py-1.5 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-sm font-black uppercase tracking-wider shadow-sm border border-amber-300">
                  OFFICIAL STUDENT ADMISSION FORM · प्रवेश आवेदन पत्र ({printMode.student.academicYear || activeSession})
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs bg-transparent border-2 border-[#0018A8]/20 rounded-xl p-5">
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Admission No (प्रवेश क्र.):</span> <span className="font-mono font-black text-[#D90429] text-sm">{printMode.student.admissionNo}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Admission Date:</span> <span className="font-mono font-bold">{formatDateDMY(printMode.student.admissionDate)}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Student Name (छात्र का नाम):</span> <strong className="text-[#0B1D51] text-sm">{printMode.student.firstName} {printMode.student.lastName}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Class &amp; Section (कक्षा):</span> <strong className="text-[#0018A8]">{printMode.student.className} - {printMode.student.section}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Village Category (गाँव):</span> <strong>{getStudentVillage(printMode.student)}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Father&apos;s Name (पिता का नाम):</span> <strong>{printMode.student.fatherName}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Mother&apos;s Name (माता का नाम):</span> <strong>{printMode.student.motherName}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Date of Birth (जन्म तिथि):</span> <span className="font-mono font-bold">{formatDateDMY(printMode.student.dob)}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Gender / Blood Group:</span> <strong>{printMode.student.gender} / {printMode.student.bloodGroup || '—'}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Guardian Mobile:</span> <span className="font-mono font-bold text-[#0018A8]">{printMode.student.guardianPhone}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Caste / Category:</span> <strong>{printMode.student.caste || '—'}</strong></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Samagra SSSM ID:</span> <span className="font-mono font-bold">{printMode.student.sssmId || '—'}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Family ID (परिवार आईडी):</span> <span className="font-mono">{printMode.student.familyId || '—'}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Aadhar Number:</span> <span className="font-mono font-bold">{printMode.student.aadharNo || '—'}</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Bank A/C &amp; IFSC:</span> <span className="font-mono">{printMode.student.bankAccountNo || '—'} ({printMode.student.ifscCode || '—'})</span></div>
                <div className="border-b border-dashed border-slate-200 pb-1.5"><span className="font-semibold text-slate-500">Previous School:</span> {printMode.student.previousSchool || '—'}</div>
                <div className="col-span-2"><span className="font-semibold text-slate-500">Residential Address (पता):</span> <strong>{printMode.student.address || getStudentVillage(printMode.student)}</strong></div>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-amber-50/90 border border-amber-300 text-[11px] text-amber-950">
                <strong>अभिभावक घोषणा (Parent Declaration):</strong> मैं प्रमाणित करता/करती हूँ कि ऊपर दी गई छात्र की समस्त जानकारी सत्य है तथा मैं विद्यालय के नियमों एवं शुल्क अनुशासन का पालन करूँगा/करूँगी।
              </div>

              <div className="mt-8 pt-4 flex items-end justify-between text-xs">
                <div className="text-center">
                  <div className="w-44 border-t-2 border-slate-700 pt-1 font-bold text-slate-800">
                    Parent / Guardian Signature
                  </div>
                </div>
                <SchoolStampSvg
                  sealSrc={coreDirectory.settings.principalSealPath}
                  signatureSrc={coreDirectory.settings.principalSignaturePath}
                />
                <div className="text-center">
                  <div className="w-44 border-t-2 border-[#0B1D51] pt-1 font-extrabold text-[#0B1D51]">
                    Principal Signature &amp; Seal
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PrintModal>
      )}

      {printMode?.type === 'ID_CARD' && (
        <PrintModal
          title="Royal Designer Student QR Identity Card"
          onClose={() => setPrintMode(null)}
          whatsappPhone={printMode.student.guardianPhone}
          studentName={`${printMode.student.firstName} ${printMode.student.lastName}`}
          whatsappText={`🪪 *Student QR Identity Card — Madani Memorial Public School, Nagora*\n\nप्रिय अभिभावक *${printMode.student.fatherName || 'जी'}*,\nआपके पाल्य *${printMode.student.firstName} ${printMode.student.lastName}* (कक्षा: *${printMode.student.className}-${printMode.student.section}*, Adm No: *${printMode.student.admissionNo}*) का डिजिटल आईडी कार्ड तैयार है।`}
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-blue-200">
              <span className="text-xs font-extrabold text-[#0B1D51]">
                ID Card Design (ऊपर से 1, 2, 4, 6, 8, 9 या 10 / A4 चुनकर Multi-Print करें):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['CLASSIC_MAROON', 'Classic Maroon (6-Up Sticker Style)'],
                    ['ROYAL_BLUE', 'Royal Blue & Crimson'],
                    ['EMERALD_GOLD', 'Emerald & Royal Gold'],
                    ['PURPLE_GOLD', 'Royal Purple & Gold'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIdCardColorTheme(key)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border ${
                      idCardColorTheme === key
                        ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          {idCardColorTheme === 'CLASSIC_MAROON' ? (
            <div className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8] shadow-xs w-full">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-28 h-28 rounded-full object-contain opacity-[0.07]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="relative z-10 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                <img
                  src={schoolLogo}
                  alt="MMPS Crest"
                  className="w-10 h-10 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0 flex-1 text-center">
                  <div className="text-[12.5px] font-black text-amber-300 leading-tight truncate uppercase">
                    {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                  </div>
                  <div className="text-[8.5px] font-bold text-amber-100/95 truncate">
                    {coreDirectory.settings.affiliationNo ? `Affiliated: ${coreDirectory.settings.affiliationNo} | ` : ''}UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                  </div>
                  <div className="text-[8px] font-semibold text-white/90 truncate">
                    {coreDirectory.settings.address || 'Nagora, Teh. Badnawar, Dist. Dhar (M.P.)'} · Ph: {coreDirectory.settings.phone || ''}
                  </div>
                </div>
              </div>
              <div className="relative z-10 px-2.5 py-2 flex items-center gap-2.5">
                <div className="w-16 h-20 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                  {resolveMediaUri(printMode.student.photoUrl, mediaCache) ? (
                    <img
                      src={resolveMediaUri(printMode.student.photoUrl, mediaCache)}
                      alt={printMode.student.firstName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-xl font-black text-[#8b1116]">{printMode.student.firstName[0]}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0 text-[10.5px] space-y-0.5">
                  <div className="flex items-baseline gap-1.5 border-b border-dashed border-slate-300 pb-0.5">
                    <span className="font-bold text-[#8b1116] shrink-0">Name:</span>
                    <span className="font-black text-slate-900 uppercase truncate">
                      {printMode.student.firstName} {printMode.student.lastName}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                    <span>
                      <strong className="text-[#8b1116]">Class:</strong>{' '}
                      <strong className="text-slate-900">{printMode.student.className}</strong>
                    </span>
                    <span>
                      <strong className="text-[#8b1116]">Sec:</strong>{' '}
                      <strong className="text-slate-900">{printMode.student.section || 'A'}</strong>
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5 border-b border-dashed border-slate-300 pb-0.5">
                    <span className="font-bold text-[#8b1116] shrink-0">Father:</span>
                    <span className="font-bold text-slate-900 truncate">{printMode.student.fatherName || '—'}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                    <span>
                      <strong className="text-[#8b1116]">Roll No:</strong>{' '}
                      <strong className="font-mono text-slate-900">{printMode.student.rollNo || printMode.student.admissionNo}</strong>
                    </span>
                    <span>
                      <strong className="text-[#8b1116]">DOB:</strong>{' '}
                      <strong className="font-mono text-slate-900">{formatDateDMY(printMode.student.dob)}</strong>
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-bold text-[#8b1116] shrink-0">Subject / Mob:</span>
                    <span className="font-mono font-bold text-slate-700 truncate">
                      {printMode.student.guardianPhone || '__________________'}
                    </span>
                  </div>
                </div>
                <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                  <QRCodeSVG value={printMode.student.qrCodeToken || printMode.student.id} size={48} />
                </div>
              </div>
              <div className="relative z-10 bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8.5px] font-black tracking-wide uppercase">
                STUDENT IDENTITY CARD ({printMode.student.academicYear || activeSession}) · {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
              </div>
            </div>
          ) : (
          <div className="flex justify-center py-3">
            <div
              className={`w-[350px] rounded-2xl overflow-hidden shadow-lg border-[3px] relative ${
                idCardColorTheme === 'EMERALD_GOLD'
                  ? 'border-emerald-800 doc-guilloche-emerald'
                  : idCardColorTheme === 'PURPLE_GOLD'
                  ? 'border-purple-900 doc-guilloche-gold'
                  : 'border-[#0018A8] doc-guilloche-blue'
              }`}
              style={{
                boxShadow: 'inset 0 0 0 2px #FFFDF7, inset 0 0 0 4px #F59E0B',
              }}
            >
              {/* Top Royal Ribbon */}
              <div
                className={`h-2 ${
                  idCardColorTheme === 'EMERALD_GOLD'
                    ? 'bg-gradient-to-r from-emerald-700 via-amber-400 to-teal-800'
                    : idCardColorTheme === 'PURPLE_GOLD'
                    ? 'bg-gradient-to-r from-purple-900 via-amber-400 to-rose-700'
                    : 'bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]'
                }`}
              />

              {/* Center Watermark */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-36 h-36 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* School Logo + Name Header */}
              <div className="relative z-10 bg-white/95 px-3 py-2 border-b border-amber-300 flex items-center justify-center gap-2.5">
                <img
                  src={schoolLogo}
                  alt="MMPS Crest Logo"
                  className="h-12 w-12 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0 shadow-xs"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-14 w-full max-w-[275px] object-fill"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Session & Identity Title Strip */}
              <div
                className={`text-white text-center py-1.5 text-[11px] font-black uppercase tracking-wider border-b border-amber-300 ${
                  idCardColorTheme === 'EMERALD_GOLD'
                    ? 'bg-gradient-to-r from-emerald-900 via-emerald-700 to-teal-900'
                    : idCardColorTheme === 'PURPLE_GOLD'
                    ? 'bg-gradient-to-r from-purple-950 via-purple-800 to-rose-900'
                    : 'bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429]'
                }`}
              >
                STUDENT IDENTITY CARD · {printMode.student.academicYear || activeSession}
              </div>

              {/* Body */}
              <div className="p-4 flex items-center gap-3.5 relative">
                <div className="w-22 h-26 rounded-xl border-2 border-[#D90429] ring-2 ring-amber-400 overflow-hidden shrink-0 bg-white flex items-center justify-center shadow-sm">
                  {resolveMediaUri(printMode.student.photoUrl, mediaCache) ? (
                    <img
                      src={resolveMediaUri(printMode.student.photoUrl, mediaCache)}
                      alt={printMode.student.firstName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-2xl font-black text-[#0018A8]">{printMode.student.firstName[0]}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 text-xs space-y-1">
                  <p className="text-sm font-black text-[#0B1D51] truncate uppercase">
                    {printMode.student.firstName} {printMode.student.lastName}
                  </p>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#D90429] text-white text-[11px] font-black">
                    <span>Class: {printMode.student.className} - {printMode.student.section}</span>
                  </div>
                  <p className="text-[11px] text-slate-800 font-semibold truncate">
                    Father: <strong>{printMode.student.fatherName}</strong>
                  </p>
                  <p className="text-[11px] font-mono font-bold text-[#0018A8]">
                    Adm No: {printMode.student.admissionNo}
                  </p>
                  <p className="text-[11px] font-mono font-bold text-slate-800">
                    Mob: {printMode.student.guardianPhone}
                  </p>
                </div>
              </div>

              {/* Footer QR + Village + Principal Seal */}
              <div className="px-4 pb-3 pt-2.5 flex items-center justify-between border-t border-amber-300/80 bg-white/85">
                <div className="text-[10px] text-slate-700 space-y-0.5">
                  <div>
                    Village: <strong className="text-[#0B1D51]">{getStudentVillage(printMode.student)}</strong>
                  </div>
                  <div>
                    DOB: <span className="font-mono font-bold">{formatDateDMY(printMode.student.dob)}</span>
                  </div>
                  <div>
                    Blood Group:{' '}
                    <span className="px-1.5 py-0.2 rounded bg-rose-100 text-[#D90429] font-black">
                      {printMode.student.bloodGroup || '—'}
                    </span>
                  </div>
                  <div className="pt-1 flex items-center gap-1.5">
                    {coreDirectory.settings.principalSealPath && (
                      <img
                        src={coreDirectory.settings.principalSealPath}
                        alt="Seal"
                        referrerPolicy="no-referrer"
                        className="h-7 w-auto object-contain"
                      />
                    )}
                    {coreDirectory.settings.principalSignaturePath && (
                      <img
                        src={coreDirectory.settings.principalSignaturePath}
                        alt="Sign"
                        referrerPolicy="no-referrer"
                        className="h-6 w-auto object-contain"
                      />
                    )}
                    <span className="text-[9px] font-extrabold text-[#0018A8] uppercase">
                      Auth. Principal Sign &amp; Seal
                    </span>
                  </div>
                </div>
                <div className="p-1.5 bg-white border-2 border-[#0018A8] rounded-xl shadow-xs">
                  <QRCodeSVG value={printMode.student.qrCodeToken || printMode.student.id} size={58} />
                </div>
              </div>

              {/* Bottom Address Strip */}
              <div className="bg-[#0B1D51] text-amber-200 text-center py-1 px-2 text-[9px] font-bold tracking-wide">
                Nagora, Teh. Badnawar, Dist. Dhar (M.P.) · Ph: {coreDirectory.settings.phone || 'School Office'}
              </div>
            </div>
          </div>
          )}
        </PrintModal>
      )}

      {printMode?.type === 'BULK_ID_CARDS' && (
        <PrintModal
          title={`Royal Bulk QR ID Cards (${printMode.students.length} Students)`}
          onClose={() => setPrintMode(null)}
          defaultPerPage={6}
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-blue-200">
              <span className="text-xs font-extrabold text-[#0B1D51]">
                Printing {printMode.students.length} Student ID Cards (Choose 1, 2, 3, 4, 6, 8, 9, or 10 / A4 with ✂ Cut Lines above)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['CLASSIC_MAROON', 'Classic Maroon (6-Up Sticker)'],
                    ['ROYAL_BLUE', 'Royal Blue & Crimson'],
                    ['EMERALD_GOLD', 'Emerald & Gold'],
                    ['PURPLE_GOLD', 'Purple & Gold'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIdCardColorTheme(key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border ${
                      idCardColorTheme === key
                        ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          }
          items={printMode.students.map((st) =>
            idCardColorTheme === 'CLASSIC_MAROON' ? (
              <div
                key={st.id}
                className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8] shadow-xs break-inside-avoid"
              >
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                  <img
                    src={schoolLogo}
                    alt=""
                    className="w-24 h-24 rounded-full object-contain opacity-[0.07]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="relative z-10 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                  <img
                    src={schoolLogo}
                    alt="MMPS Crest"
                    className="w-9 h-9 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1 text-center">
                    <div className="text-[11.5px] font-black text-amber-300 leading-tight truncate uppercase">
                      {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                    </div>
                    <div className="text-[8px] font-bold text-amber-100/95 truncate">
                      {coreDirectory.settings.affiliationNo ? `Affiliated: ${coreDirectory.settings.affiliationNo} | ` : ''}UDISE: {coreDirectory.settings.uDiseCode || '232101'}
                    </div>
                    <div className="text-[7.5px] font-semibold text-white/90 truncate">
                      {coreDirectory.settings.address || 'Nagora, Teh. Badnawar, Dist. Dhar (M.P.)'} · Ph: {coreDirectory.settings.phone || ''}
                    </div>
                  </div>
                </div>
                <div className="relative z-10 px-2.5 py-2 flex items-center gap-2.5">
                  <div className="w-15 h-19 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center">
                    {resolveMediaUri(st.photoUrl, mediaCache) ? (
                      <img src={resolveMediaUri(st.photoUrl, mediaCache)} alt={st.firstName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-base font-black text-[#8b1116]">{st.firstName[0]}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 text-[10px] space-y-0.5">
                    <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                      <span className="font-bold text-[#8b1116] shrink-0">Name:</span>
                      <span className="font-black text-slate-900 uppercase truncate">{st.firstName} {st.lastName}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                      <span><strong className="text-[#8b1116]">Class:</strong> <strong className="text-slate-900">{st.className}</strong></span>
                      <span><strong className="text-[#8b1116]">Sec:</strong> <strong className="text-slate-900">{st.section || 'A'}</strong></span>
                    </div>
                    <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                      <span className="font-bold text-[#8b1116] shrink-0">Father:</span>
                      <span className="font-bold text-slate-900 truncate">{st.fatherName || '—'}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-1 border-b border-dashed border-slate-300 pb-0.5">
                      <span><strong className="text-[#8b1116]">Roll:</strong> <strong className="font-mono text-slate-900">{st.rollNo || st.admissionNo}</strong></span>
                      <span><strong className="text-[#8b1116]">DOB:</strong> <strong className="font-mono text-slate-900">{formatDateDMY(st.dob)}</strong></span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold text-[#8b1116] shrink-0">Mob:</span>
                      <span className="font-mono font-bold text-slate-800 truncate">{st.guardianPhone || '—'}</span>
                    </div>
                  </div>
                  <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                    <QRCodeSVG value={st.qrCodeToken || st.id} size={44} />
                  </div>
                </div>
                <div className="relative z-10 bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8px] font-black tracking-wide uppercase">
                  {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'} · {st.academicYear || activeSession}
                </div>
              </div>
            ) : (
            <div
              key={st.id}
              className={`relative rounded-2xl overflow-hidden break-inside-avoid border-[2.5px] shadow-xs ${
                idCardColorTheme === 'EMERALD_GOLD'
                  ? 'border-emerald-800 doc-guilloche-emerald'
                  : idCardColorTheme === 'PURPLE_GOLD'
                  ? 'border-purple-900 doc-guilloche-gold'
                  : 'border-[#0018A8] doc-guilloche-blue'
              }`}
              style={{
                boxShadow: 'inset 0 0 0 2px #FFFDF7, inset 0 0 0 3.5px #F59E0B',
              }}
            >
              {/* Center Watermark */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-28 h-28 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div
                className={`relative z-10 h-1.5 ${
                  idCardColorTheme === 'EMERALD_GOLD'
                    ? 'bg-gradient-to-r from-emerald-700 via-amber-400 to-teal-800'
                    : idCardColorTheme === 'PURPLE_GOLD'
                    ? 'bg-gradient-to-r from-purple-900 via-amber-400 to-rose-700'
                    : 'bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]'
                }`}
              />
              <div className="relative z-10 bg-white/95 px-2.5 py-1.5 border-b border-amber-300 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <img
                    src={schoolLogo}
                    alt="MMPS Crest Logo"
                    className="h-9 w-9 rounded-full object-contain border border-amber-400 bg-white p-0.5 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt="Madani Memorial Public School"
                    className="h-11 w-full max-w-[250px] object-contain object-left mix-blend-multiply"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-200 text-[9px] font-black uppercase shrink-0">
                  ID · {st.academicYear || activeSession}
                </span>
              </div>
              <div className="p-3 flex items-center gap-3">
                <div className="w-15 h-19 rounded-lg border-2 border-[#D90429] ring-1 ring-amber-400 overflow-hidden shrink-0 bg-white flex items-center justify-center">
                  {resolveMediaUri(st.photoUrl, mediaCache) ? (
                    <img src={resolveMediaUri(st.photoUrl, mediaCache)} alt={st.firstName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-base font-black text-[#0018A8]">{st.firstName[0]}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 text-[11px] space-y-0.5">
                  <p className="font-black text-[#0B1D51] truncate uppercase">{st.firstName} {st.lastName}</p>
                  <p className="font-extrabold text-[#D90429]">
                    {st.className}-{st.section} · <span className="text-[#0018A8]">{getStudentVillage(st)}</span>
                  </p>
                  <p className="text-slate-700 font-semibold truncate">F: {st.fatherName}</p>
                  <p className="font-mono font-bold text-slate-800">{st.admissionNo} · {st.guardianPhone}</p>
                  <p className="text-[9px] text-slate-600">
                    DOB: {formatDateDMY(st.dob)} · Blood: <strong className="text-[#D90429]">{st.bloodGroup || '—'}</strong>
                  </p>
                </div>
                <div className="p-1 bg-white border border-[#0018A8] rounded-lg shrink-0">
                  <QRCodeSVG value={st.qrCodeToken || st.id} size={46} />
                </div>
              </div>
              <div className="bg-[#0B1D51] text-amber-200 text-center py-0.5 px-2 text-[8px] font-bold">
                Madani Memorial Public School, Nagora (Badnawar, Dhar - M.P.)
              </div>
            </div>
            )
          )}
        />
      )}

      {printMode?.type === 'PORTAL_QR_POSTER' && (
        <PrintModal title="Online Admission QR Poster (Print & Paste on School Gate)" onClose={() => setPrintMode(null)}>
          <div
            className="relative doc-guilloche-gold border-4 border-[#0018A8] rounded-2xl p-8 max-w-xl mx-auto text-center space-y-5 overflow-hidden"
            style={{
              boxShadow: 'inset 0 0 0 3px #FFFDF7, inset 0 0 0 6px #D90429',
            }}
          >
            <CornerOrnament position="tl" color="#D90429" />
            <CornerOrnament position="tr" color="#D90429" />
            <CornerOrnament position="bl" color="#D90429" />
            <CornerOrnament position="br" color="#D90429" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
              <img src={schoolLogo} alt="" className="w-72 h-72 rounded-full object-contain opacity-[0.07] mix-blend-multiply" referrerPolicy="no-referrer" />
            </div>
            <div className="relative z-10 h-2 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8] rounded" />
            <div className="relative z-10 flex items-center justify-center gap-4 bg-white/95 border-2 border-amber-300 rounded-xl p-3">
              <img src={schoolLogo} alt="MMPS Crest Logo" className="h-18 w-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0" referrerPolicy="no-referrer" />
              <img src={DEFAULT_SCHOOL_CREST} alt="Madani Memorial Public School" className="h-20 sm:h-22 w-full max-w-[520px] object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
            </div>
            <div className="relative z-10 bg-gradient-to-r from-[#D90429] via-[#9B111E] to-[#0018A8] text-white py-2.5 px-4 rounded-xl font-black text-lg uppercase tracking-wide shadow-sm border border-amber-300">
              ADMISSIONS OPEN · प्रवेश प्रारंभ ({activeSession})
            </div>
            <p className="text-sm font-extrabold text-[#0B1D51]">
              स्कैन करें और घर बैठे ऑनलाइन प्रवेश फॉर्म भरें!<br />
              Scan QR Code to Apply Online for Admission
            </p>
            <div className="inline-block p-5 bg-white border-2 border-[#0018A8] ring-4 ring-amber-300 rounded-2xl shadow-sm">
              <QRCodeSVG value={portalUrl} size={210} />
            </div>
            <p className="text-xs font-mono text-slate-600 break-all">{portalUrl}</p>
            <div className="text-xs font-bold text-slate-800 border-t border-amber-300 pt-3">
              Bus Facility Available: Nagora · Palwada · Badagara · Nogawa · Babarda<br />
              Contact: {coreDirectory.settings.phone || 'School Office, Nagora, Badnawar (Dhar - MP)'}
            </div>
          </div>
        </PrintModal>
      )}

      {printMode?.type === 'CERTIFICATE' && (
        <PrintModal
          title={`Official Royal ${printMode.certType} Certificate`}
          onClose={() => setPrintMode(null)}
          whatsappPhone={printMode.student.guardianPhone}
          studentName={`${printMode.student.firstName} ${printMode.student.lastName}`}
          whatsappText={`📜 *Official ${printMode.certType} Certificate — Madani Memorial Public School, Nagora*\n\nप्रिय अभिभावक *${printMode.student.fatherName || 'जी'}*,\nविद्यार्थी *${printMode.student.firstName} ${printMode.student.lastName}* (कक्षा: *${printMode.student.className}*, Adm No: *${printMode.student.admissionNo}*) का आधिकारिक प्रमाण-पत्र (${printMode.certType}) जारी किया गया है।`}
        >
          <div
            className="relative doc-guilloche-gold border-4 border-[#0B1D51] rounded-2xl p-10 max-w-3xl mx-auto text-slate-900 space-y-6 overflow-hidden"
            style={{
              boxShadow: 'inset 0 0 0 4px #FFFDF7, inset 0 0 0 7px #D97706',
            }}
          >
            <CornerOrnament position="tl" color="#D97706" />
            <CornerOrnament position="tr" color="#D97706" />
            <CornerOrnament position="bl" color="#D97706" />
            <CornerOrnament position="br" color="#D97706" />

            {/* Center Watermark */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.08] z-20 mix-blend-multiply">
              <img src={schoolLogo} alt="" className="w-80 h-80 rounded-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
            </div>

            <div className="relative z-10 space-y-6">
              <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8] rounded-full" />
              <div className="flex items-center justify-between bg-white/95 border-2 border-amber-300 rounded-xl p-4 gap-3">
                <div className="flex items-center justify-center gap-3.5 flex-1">
                  <img
                    src={schoolLogo}
                    alt="MMPS Crest Logo"
                    className="h-18 w-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0 shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt="Madani Memorial Public School"
                    className="h-20 sm:h-22 w-full max-w-[560px] object-contain mix-blend-multiply"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="text-right text-xs font-mono font-bold text-slate-700 space-y-0.5 shrink-0">
                  <div className="text-[#0018A8]">UDISE: {coreDirectory.settings.uDiseCode || '—'}</div>
                  <div>Affiliation: {coreDirectory.settings.affiliationNo || '—'}</div>
                  <div>Issue Date: {formatDateDMY(todayIso())}</div>
                </div>
              </div>

              <div className="text-center">
                <span className="inline-block px-6 py-2 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-base font-black uppercase tracking-wider shadow-sm border-2 border-amber-300">
                  {printMode.certType === 'TC'
                    ? 'TRANSFER CERTIFICATE · स्थानांतरण प्रमाण-पत्र'
                    : printMode.certType === 'BONAFIDE'
                    ? 'BONAFIDE / STUDY CERTIFICATE · अध्ययनरत प्रमाण-पत्र'
                    : 'CHARACTER CERTIFICATE · चरित्र प्रमाण-पत्र'}
                </span>
                {printMode.certType === 'TC' && (
                  <p className="text-xs font-mono font-black text-[#D90429] mt-2">
                    TC Book Serial No: {tcNumber} · Admission No: {printMode.student.admissionNo}
                  </p>
                )}
              </div>

              {printMode.certType === 'TC' ? (
                <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-xs bg-transparent border-2 border-amber-300 rounded-xl p-5">
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>1. Student Name (छात्र का नाम):</strong> <span className="font-extrabold text-[#0B1D51]">{printMode.student.firstName} {printMode.student.lastName}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>2. Admission No (प्रवेश क्र.):</strong> <span className="font-mono font-bold text-[#D90429]">{printMode.student.admissionNo}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>3. Father&apos;s Name (पिता का नाम):</strong> {printMode.student.fatherName || '—'}</div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>4. Mother&apos;s Name (माता का नाम):</strong> {printMode.student.motherName || '—'}</div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>5. Date of Birth (जन्म तिथि):</strong> <span className="font-mono font-bold">{printMode.student.dob || '—'}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>6. Caste / Category (जाति/वर्ग):</strong> {printMode.student.caste || '—'}</div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>7. SSSM (Samagra) ID:</strong> <span className="font-mono font-bold">{printMode.student.sssmId || '—'}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>8. Aadhar Number:</strong> <span className="font-mono">{printMode.student.aadharNo || '—'}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>9. Class Last Studied (अंतिम कक्षा):</strong> <strong className="text-[#0018A8]">{printMode.student.className} - {printMode.student.section}</strong></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>10. Date of Leaving:</strong> <span className="font-mono font-bold">{tcLeaveDate}</span></div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>11. Reason for Leaving:</strong> {tcReason}</div>
                  <div className="border-b border-dashed border-amber-200 pb-1.5"><strong>12. General Conduct (आचरण):</strong> <strong className="text-emerald-800">{tcConduct}</strong></div>
                  <div className="col-span-2"><strong>13. Official Remarks (टिप्पणी):</strong> {certRemarks}</div>
                </div>
              ) : (
                <div className="bg-transparent border-2 border-amber-300 rounded-xl p-6 space-y-3">
                  <p className="text-sm leading-8 text-justify">
                    This is to certify that <strong className="text-[#0B1D51] underline">{printMode.student.firstName} {printMode.student.lastName}</strong>,
                    Son/Daughter of Shri <strong>{printMode.student.fatherName || '—'}</strong> and
                    Smt. <strong>{printMode.student.motherName || '—'}</strong>, bearing Admission No.{' '}
                    <strong className="font-mono text-[#D90429]">{printMode.student.admissionNo}</strong> and Samagra ID{' '}
                    <strong className="font-mono">{printMode.student.sssmId || '—'}</strong>, Date of Birth{' '}
                    <strong className="font-mono">{printMode.student.dob || '—'}</strong>, resident of{' '}
                    <strong>{printMode.student.address || getStudentVillage(printMode.student)}</strong>, is a regular and bonafide student of class{' '}
                    <strong className="text-[#0018A8]">{printMode.student.className} ({printMode.student.section})</strong> at{' '}
                    <strong>{coreDirectory.settings.schoolName}, Nagora, Badnawar (Dhar - M.P.)</strong> during the academic session{' '}
                    <strong>{printMode.student.academicYear || activeSession}</strong>.
                    {printMode.certType === 'CHARACTER' &&
                      ` During the period of study, their moral character and general conduct have been found to be "${tcConduct}". We wish them every success in future.`}
                  </p>
                </div>
              )}

              <div className="pt-6 flex items-end justify-between text-xs">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-white border border-amber-300 rounded-lg">
                    <QRCodeSVG
                      value={`MMPS-CERT|${printMode.certType}|${printMode.student.admissionNo}|${printMode.student.firstName}|${todayIso()}`}
                      size={56}
                    />
                  </div>
                  <div className="text-center">
                    <div className="w-36 border-t-2 border-slate-700 pt-1 font-bold">Class Teacher / Clerk</div>
                  </div>
                </div>
                {!(
                  String(printMode.certType || '').toUpperCase().includes('TC') ||
                  String(printMode.certType || '').toUpperCase().includes('TRANSFER')
                ) && (
                  <SchoolStampSvg
                    sealSrc={coreDirectory.settings.principalSealPath}
                    signatureSrc={coreDirectory.settings.principalSignaturePath}
                  />
                )}
                <div className="text-center">
                  <div className="w-48 border-t-2 border-[#0B1D51] pt-1 font-extrabold text-[#0B1D51]">
                    Principal Signature &amp; Official Seal
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PrintModal>
      )}
    </div>
  );
};
