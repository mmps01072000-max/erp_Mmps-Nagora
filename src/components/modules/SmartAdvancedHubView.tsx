import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Award,
  FileText,
  QrCode,
  MessageCircle,
  Printer,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  IndianRupee,
  ShieldCheck,
  Clock,
  Send,
  Link2,
  FileCheck2,
  Sparkles,
  UserCheck,
  Cake,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatStudentOptionLabel } from '../../lib/studentDisplayUtils';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  FeeRecord,
  IssuedDocumentLog,
  SiblingFeeItem,
  Student,
  VisitorGatePassItem,
} from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  printElementWithStyles,
  saveElementToJpeg,
  saveElementToPdf,
} from '../../lib/printUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { isValidMobile10, sanitizeMobile10, sanitizeFamilyId8 } from '../../lib/validationUtils';
import { SubTabSelectEventDetail } from '../Layout';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { resolveErpMasterSettings } from '../../lib/erpMasterSettingsUtils';
import {
  analyzePaperAgainstRskBlueprint,
  detectRskClassTier,
  generateRskBlueprintQuestions,
  generateThreeExamPaperSets,
  QuestionPaperSetCode,
  RSK_BLUEPRINT_TEMPLATES,
  RSK_CLASS_EVALUATION_RULES,
  RSK_MP_CO_SCHOLASTIC_AREAS,
  RSK_MP_GRADE_SCALE,
  RskExamPatternId,
  ThreeSetPaperBundle,
} from '../../lib/rskMpBlueprintEngine';
import {
  buildHomeworkItemFromQuestionBank,
  buildThreeSetsFromQuestionBank,
  ClassSubjectQuestionBank,
  generateDefault54QuestionBank,
  makeQuestionBankKey,
  QUESTION_BANK_QUOTA_SPECS,
  QuestionBankCategoryId,
  QuestionBankEntry,
  QuestionBankStaffAssignment,
  QuestionBankStoreMap,
} from '../../lib/rskQuestionBankEngine';
import {
  AssignedExamSubjectOption,
  QuestionBankManagerPanel,
} from '../QuestionBankManagerPanel';

export type SmartHubSubTab =
  | 'family_fee'
  | 'certificates'
  | 'question_paper'
  | 'qr_gatepass'
  | 'whatsapp_hub';

interface QuestionItem {
  id: string;
  section: 'A' | 'B' | 'C' | 'D';
  qNo: string;
  questionHi: string;
  questionEn: string;
  optionsHi?: string[];
  optionsEn?: string[];
  marks: number;
  rskSubType?: string;
}

interface SavedQuestionPaper {
  id: string;
  title: string;
  examType: string;
  className: string;
  subject: string;
  timeAllowed: string;
  maxMarks: number;
  examDate: string;
  instructionsHi: string;
  instructionsEn: string;
  questions: QuestionItem[];
  paperSets?: ThreeSetPaperBundle<QuestionItem>;
  updatedAt: string;
}

interface FamilyGroup {
  familyKey: string;
  matchMethod: 'FAMILY_ID' | 'MOBILE_NO' | 'SINGLE';
  familyId: string;
  fatherName: string;
  motherName: string;
  guardianPhone: string;
  village: string;
  children: Array<{
    student: Student;
    annualFee: number;
    prevDues: number;
    discount: number;
    netPayable: number;
    paidFee: number;
    pendingFee: number;
  }>;
  totalNetPayable: number;
  totalPaid: number;
  totalPending: number;
}

type CertificateType =
  | 'CHARACTER'
  | 'BONAFIDE'
  | 'DOB_PROOF'
  | 'FEE_TAX'
  | 'MERIT_TOPPER'
  | 'SPORTS_CULTURAL';

type WhatsAppMode =
  | 'ABSENT_TODAY'
  | 'FEE_DUES'
  | 'EXAM_ADMIT'
  | 'HOMEWORK_DIARY'
  | 'BIRTHDAY_WISH';

const DEFAULT_VILLAGE_CLASS_FEES: Record<string, Record<string, number>> = {
  nagora: {
    Nursery: 5500, LKG: 5800, 'KG-1': 5800, UKG: 6000, 'KG-2': 6000,
    'Class 1': 6500, 'Class 2': 6800, 'Class 3': 7000, 'Class 4': 7200,
    'Class 5': 7500, 'Class 6': 8000, 'Class 7': 8500, 'Class 8': 9000,
    'Class 9': 9500, 'Class 10': 10000,
  },
  palwada: {
    Nursery: 7500, LKG: 7800, 'KG-1': 7800, UKG: 8000, 'KG-2': 8000,
    'Class 1': 8500, 'Class 2': 8800, 'Class 3': 9000, 'Class 4': 9200,
    'Class 5': 9500, 'Class 6': 10000, 'Class 7': 10500, 'Class 8': 11000,
    'Class 9': 11500, 'Class 10': 12000,
  },
  badagara: {
    Nursery: 8000, LKG: 8300, 'KG-1': 8300, UKG: 8500, 'KG-2': 8500,
    'Class 1': 9000, 'Class 2': 9300, 'Class 3': 9500, 'Class 4': 9700,
    'Class 5': 10000, 'Class 6': 10500, 'Class 7': 11000, 'Class 8': 11500,
    'Class 9': 12000, 'Class 10': 12500,
  },
  nogawa: {
    Nursery: 8500, LKG: 8800, 'KG-1': 8800, UKG: 9000, 'KG-2': 9000,
    'Class 1': 9500, 'Class 2': 9800, 'Class 3': 10000, 'Class 4': 10200,
    'Class 5': 10500, 'Class 6': 11000, 'Class 7': 11500, 'Class 8': 12000,
    'Class 9': 12500, 'Class 10': 13000,
  },
  babarda: {
    Nursery: 9000, LKG: 9300, 'KG-1': 9300, UKG: 9500, 'KG-2': 9500,
    'Class 1': 10000, 'Class 2': 10300, 'Class 3': 10500, 'Class 4': 10700,
    'Class 5': 11000, 'Class 6': 11500, 'Class 7': 12000, 'Class 8': 12500,
    'Class 9': 13000, 'Class 10': 13500,
  },
};

const PRESET_SUBJECT_QUESTIONS: Record<string, QuestionItem[]> = {
  Mathematics: [
    {
      id: 'q1',
      section: 'A',
      qNo: '1',
      questionHi: 'सबसे छोटी अभाज्य संख्या (Smallest Prime Number) कौन-सी है? (a) 0  (b) 1  (c) 2  (d) 3',
      questionEn: 'Which is the smallest prime number? (a) 0  (b) 1  (c) 2  (d) 3',
      marks: 1,
    },
    {
      id: 'q2',
      section: 'A',
      qNo: '2',
      questionHi: 'त्रिभुज के तीनों अंतः कोणों का योग कितना होता है? (a) 90°  (b) 180°  (c) 270°  (d) 360°',
      questionEn: 'What is the sum of all interior angles of a triangle? (a) 90°  (b) 180°  (c) 270°  (d) 360°',
      marks: 1,
    },
    {
      id: 'q3',
      section: 'B',
      qNo: '3',
      questionHi: 'एक आयत की लंबाई 12 सेमी और चौड़ाई 8 सेमी है। उसका परिमाप एवं क्षेत्रफल ज्ञात कीजिए।',
      questionEn: 'The length of a rectangle is 12 cm and breadth is 8 cm. Find its perimeter and area.',
      marks: 3,
    },
    {
      id: 'q4',
      section: 'C',
      qNo: '4',
      questionHi: 'समीकरण हल कीजिए: 3x + 7 = 22 तथा उत्तर की जाँच कीजिए।',
      questionEn: 'Solve the equation: 3x + 7 = 22 and verify your answer.',
      marks: 5,
    },
    {
      id: 'q5',
      section: 'D',
      qNo: '5',
      questionHi: '₹ 5,000 का 8% वार्षिक ब्याज की दर से 3 वर्ष का साधारण ब्याज एवं मिश्रधन ज्ञात कीजिए।',
      questionEn: 'Find the Simple Interest and Amount on ₹ 5,000 at 8% per annum for 3 years.',
      marks: 8,
    },
  ],
  Science: [
    {
      id: 's1',
      section: 'A',
      qNo: '1',
      questionHi: 'पौधे अपना भोजन किस प्रक्रिया द्वारा बनाते हैं? (a) श्वसन (b) प्रकाश संश्लेषण (c) वाष्पोत्सर्जन (d) पाचन',
      questionEn: 'By which process do plants prepare their food? (a) Respiration (b) Photosynthesis (c) Transpiration (d) Digestion',
      marks: 1,
    },
    {
      id: 's2',
      section: 'B',
      qNo: '2',
      questionHi: 'भौतिक परिवर्तन और रासायनिक परिवर्तन में दो मुख्य अंतर उदाहरण सहित लिखिए।',
      questionEn: 'Write two main differences between Physical Change and Chemical Change with examples.',
      marks: 3,
    },
    {
      id: 's3',
      section: 'C',
      qNo: '3',
      questionHi: 'मानव पाचन तंत्र का नामांकित चित्र बनाइए एवं आमाशय के कार्य लिखिए।',
      questionEn: 'Draw a well-labeled diagram of the Human Digestive System and explain the role of the stomach.',
      marks: 5,
    },
    {
      id: 's4',
      section: 'D',
      qNo: '4',
      questionHi: 'विद्युत धारा के चुंबकीय प्रभाव को समझाइए एवं विद्युत घंटी की कार्यविधि का वर्णन कीजिए।',
      questionEn: 'Explain the magnetic effect of electric current and describe the working of an electric bell.',
      marks: 8,
    },
  ],
  Hindi: [
    {
      id: 'h1',
      section: 'A',
      qNo: '1',
      questionHi: '"विद्यालय" शब्द का सही संधि-विच्छेद चुनिए: (क) विद्या + आलय (ख) विद्य + आलय (ग) विद्या + लय',
      questionEn: 'Choose the correct Sandhi-Viched of "Vidyalaya".',
      marks: 1,
    },
    {
      id: 'h2',
      section: 'B',
      qNo: '2',
      questionHi: 'निम्नलिखित मुहावरों का अर्थ लिखकर वाक्यों में प्रयोग कीजिए: (1) आँखों का तारा (2) नौ दो ग्यारह होना।',
      questionEn: 'Write meanings and use in sentences: (1) Aankhon ka tara (2) Nau do gyarah hona.',
      marks: 3,
    },
    {
      id: 'h3',
      section: 'C',
      qNo: '3',
      questionHi: 'अपने प्रधानाचार्य जी को 3 दिन के अवकाश हेतु एक प्रार्थना-पत्र लिखिए।',
      questionEn: 'Write an application to your Principal requesting 3 days of leave.',
      marks: 5,
    },
    {
      id: 'h4',
      section: 'D',
      qNo: '4',
      questionHi: 'निम्नलिखित में से किसी एक विषय पर 150 शब्दों में निबंध लिखिए: (1) विज्ञान के चमत्कार (2) स्वच्छ भारत अभियान (3) मेरा प्रिय त्योहार।',
      questionEn: 'Write an essay in 150 words on any one topic: (1) Wonders of Science (2) Swachh Bharat Mission (3) My Favourite Festival.',
      marks: 8,
    },
  ],
  English: [
    {
      id: 'e1',
      section: 'A',
      qNo: '1',
      questionHi: 'सही आर्टिकल चुनिए (Choose the correct article): He is ___ honest boy. (a) a  (b) an  (c) the',
      questionEn: 'Choose the correct article: He is ___ honest boy. (a) a  (b) an  (c) the',
      marks: 1,
    },
    {
      id: 'e2',
      section: 'B',
      qNo: '2',
      questionHi: 'विलोम शब्द लिखिए (Write Opposite Words): (1) Happy (2) Honest (3) Ancient (4) Victory',
      questionEn: 'Write Opposite Words (Antonyms) for: (1) Happy (2) Honest (3) Ancient (4) Victory',
      marks: 4,
    },
    {
      id: 'e3',
      section: 'C',
      qNo: '3',
      questionHi: 'स्थानांतरण प्रमाण-पत्र (TC) प्राप्त करने हेतु प्राचार्य को अंग्रेजी में आवेदन-पत्र लिखिए।',
      questionEn: 'Write an application to the Principal of Madani Memorial Public School, Nagora requesting a Transfer Certificate (T.C.).',
      marks: 5,
    },
    {
      id: 'e4',
      section: 'D',
      qNo: '4',
      questionHi: '"Importance of Trees" अथवा "My School" विषय पर 120 शब्दों में पैराग्राफ लिखिए।',
      questionEn: 'Write a short paragraph in 120 words on "Importance of Trees" or "My School".',
      marks: 8,
    },
  ],
};

function formatDobInWords(dobIso: string): { en: string; hi: string } {
  if (!dobIso) return { en: 'Not Recorded', hi: 'दर्ज नहीं' };
  const d = new Date(dobIso);
  if (Number.isNaN(d.getTime())) return { en: dobIso, hi: dobIso };
  const monthsEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthsHi = [
    'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
    'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
  ];
  const day = d.getDate();
  const monthIdx = d.getMonth();
  const year = d.getFullYear();
  return {
    en: `${day} ${monthsEn[monthIdx]} ${year}`,
    hi: `${day} ${monthsHi[monthIdx]} ${year}`,
  };
}

export const SmartAdvancedHubView: React.FC = () => {
  const {
    lang,
    activeSession,
    userRole,
    accessControl,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    mediaCache,
    updateCoreDirectory,
    updateStudentsData,
    updateFinanceData,
    updateAcademicOps,
  } = useErp();

  const allowedSmartHubSubTabs = useMemo<SmartHubSubTab[]>(() => {
    const all: SmartHubSubTab[] = [
      'family_fee',
      'certificates',
      'question_paper',
      'qr_gatepass',
      'whatsapp_hub',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'smart_hub', id)
    );
  }, [userRole, accessControl.permissions]);

  const [activeSubTab, setActiveSubTab] = useState<SmartHubSubTab>(
    () => allowedSmartHubSubTabs[0] || 'family_fee'
  );
  useReportActiveSubTab('smart_hub', activeSubTab);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    if (allowedSmartHubSubTabs.length > 0 && !allowedSmartHubSubTabs.includes(activeSubTab)) {
      setActiveSubTab(allowedSmartHubSubTabs[0]);
    }
  }, [allowedSmartHubSubTabs, activeSubTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (
        custom.detail?.tab === 'smart_hub' &&
        custom.detail.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'smart_hub', custom.detail.subTab)
      ) {
        setActiveSubTab(custom.detail.subTab as SmartHubSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const showToast = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(null), 4500);
  };

  const today = todayIso();
  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.documentLogoPath || coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  const activeStudents = useMemo(
    () =>
      studentsData.students.filter(
        (s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
      ),
    [studentsData.students]
  );

  const isSameAcademicSession = (a?: string, b?: string): boolean => {
    if (!a || !b) return true;
    const norm = (s: string) => s.replace(/\s+/g, '').replace(/^(\d{4})-20(\d{2})$/, '$1-$2');
    return norm(a) === norm(b);
  };

  const getStudentVillage = (s: Student): string => {
    const raw = (
      s.villageCategory ||
      studentsData.studentRouteMap?.[s.id] ||
      s.busRouteId ||
      ''
    ).trim();
    if (raw && raw !== '-1' && !/^category\s*\d+$/i.test(raw)) {
      const grp = coreDirectory.routeFeeGroups.find(
        (g) => g.id === raw || g.name.toLowerCase() === raw.toLowerCase()
      );
      return grp?.name || raw;
    }
    return 'Nagora';
  };

  const getStudentFeeBreakdown = (s: Student) => {
    const village = getStudentVillage(s);
    const vKey = village.toLowerCase();
    const grp = coreDirectory.routeFeeGroups.find(
      (g) => g.name.toLowerCase() === vKey
    );
    const rawCatFee = Number(grp?.classFees?.[s.className] ?? 0);
    const defaultCatFee = Number(
      DEFAULT_VILLAGE_CLASS_FEES[vKey]?.[s.className] ??
        DEFAULT_VILLAGE_CLASS_FEES.nagora[s.className] ??
        7200
    );
    const feeStruct = financeData.feeStructures.find((fs) => fs.className === s.className);
    const structFee = Number(feeStruct?.totalAnnualFee ?? 0);
    const customFee = Number(studentsData.studentCustomFees?.[s.id] ?? 0);
    const annualFee =
      customFee > 0
        ? customFee
        : rawCatFee > 0
        ? rawCatFee
        : defaultCatFee > 0
        ? defaultCatFee
        : structFee;

    const prevDues = Number(studentsData.studentPreviousDues?.[s.id] ?? 0);
    const studentRecs = financeData.feeRecords.filter(
      (r) =>
        String(r.studentId) === String(s.id) &&
        isSameAcademicSession(r.academicYear, activeSession)
    );
    const paidFee = studentRecs.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const receiptDiscounts = studentRecs.reduce(
      (sum, r) => sum + (Number(r.discountAmount) || 0),
      0
    );
    const otherBilled = studentRecs.reduce((sum, r) => sum + (Number(r.otherAmount) || 0), 0);
    const concessionDisc =
      s.isFeeConcession && s.concessionPercent > 0
        ? Math.round((annualFee * Number(s.concessionPercent)) / 100)
        : 0;
    const fixedDiscount = Number(studentsData.studentDiscounts?.[s.id] ?? 0);
    const discount = concessionDisc + fixedDiscount + receiptDiscounts;
    const netPayable = Math.max(0, annualFee + prevDues + otherBilled - discount);
    const pendingFee = Math.max(0, netPayable - paidFee);
    return { village, annualFee, prevDues, discount, netPayable, paidFee, pendingFee };
  };

  // ============================================================================
  // TAB 1: SMART FAMILY & SIBLING LINKER + COMBINED FAMILY RECEIPT
  // ============================================================================
  const [familySearch, setFamilySearch] = useState('');
  const [onlyMultiSiblings, setOnlyMultiSiblings] = useState(true);
  const [familySortBy, setFamilySortBy] = useState<'PENDING_DESC' | 'CHILDREN_DESC' | 'FATHER_ASC' | 'VILLAGE_ASC'>('PENDING_DESC');
  const [selectedFamilyForPayment, setSelectedFamilyForPayment] = useState<FamilyGroup | null>(null);
  const [siblingPaymentAmounts, setSiblingPaymentAmounts] = useState<Record<string, number>>({});
  const [siblingDiscounts, setSiblingDiscounts] = useState<Record<string, number>>({});
  const [familyPaymentMode, setFamilyPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [familyRemarks, setFamilyRemarks] = useState('');
  const [lastCombinedReceipt, setLastCombinedReceipt] = useState<FeeRecord | null>(null);
  const combinedReceiptPrintRef = useRef<HTMLDivElement | null>(null);

  const [manualSibClassFilter, setManualSibClassFilter] = useState('ALL');
  const [manualSibStudentToAdd, setManualSibStudentToAdd] = useState('');
  const [manualSibBasketIds, setManualSibBasketIds] = useState<string[]>([]);
  const [manualSibSharedPhone, setManualSibSharedPhone] = useState('');
  const [showManualLinkerBox, setShowManualLinkerBox] = useState(false);

  const familyGroups = useMemo<FamilyGroup[]>(() => {
    // STRICT RULE: Group siblings ONLY by 10-digit Mobile Number OR Manual Family Group ID (familyId) — NEVER by Father/Mother Name
    const phoneToGroupKey = new Map<string, string>();
    const famIdToGroupKey = new Map<string, string>();
    const groupsMap = new Map<string, { method: FamilyGroup['matchMethod']; students: Student[] }>();

    for (const s of activeStudents) {
      const rawFam = (s.familyId || '').trim();
      const validManualFamId =
        rawFam.length >= 2 &&
        !['0', '-1', '-', 'na', 'n/a', 'none', 'null', 'undefined', 'no'].includes(
          rawFam.toLowerCase()
        )
          ? rawFam
          : '';
      const cleanPhone = sanitizeMobile10(s.guardianPhone || '');
      const validMobile = isValidMobile10(cleanPhone) ? cleanPhone : '';

      let key = '';
      let method: FamilyGroup['matchMethod'] = 'SINGLE';

      const existingByFam = validManualFamId ? famIdToGroupKey.get(validManualFamId.toUpperCase()) : undefined;
      const existingByMob = validMobile ? phoneToGroupKey.get(validMobile) : undefined;

      if (existingByFam) {
        key = existingByFam;
        method = 'FAMILY_ID';
      } else if (existingByMob) {
        key = existingByMob;
        method = validManualFamId ? 'FAMILY_ID' : 'MOBILE_NO';
      } else if (validManualFamId) {
        key = `FAM_${validManualFamId.toUpperCase()}`;
        method = 'FAMILY_ID';
      } else if (validMobile) {
        key = `MOB_${validMobile}`;
        method = 'MOBILE_NO';
      } else {
        key = `SINGLE_${s.id}`;
        method = 'SINGLE';
      }

      if (validManualFamId) {
        famIdToGroupKey.set(validManualFamId.toUpperCase(), key);
      }
      if (validMobile) {
        phoneToGroupKey.set(validMobile, key);
      }

      const existing = groupsMap.get(key);
      if (existing) {
        existing.students.push(s);
        if (validManualFamId) existing.method = 'FAMILY_ID';
      } else {
        groupsMap.set(key, { method, students: [s] });
      }
    }

    const list: FamilyGroup[] = [];
    for (const [key, entry] of groupsMap.entries()) {
      const first = entry.students[0];
      const groupPhone =
        entry.students
          .map((stu) => sanitizeMobile10(stu.guardianPhone || ''))
          .find((p) => isValidMobile10(p)) ||
        first.guardianPhone ||
        '';
      const groupFamId =
        entry.students
          .map((stu) => (stu.familyId || '').trim())
          .find((f) => f.length >= 2) || '';

      const children = entry.students.map((stu) => {
        const fee = getStudentFeeBreakdown(stu);
        return {
          student: stu,
          annualFee: fee.annualFee,
          prevDues: fee.prevDues,
          discount: fee.discount,
          netPayable: fee.netPayable,
          paidFee: fee.paidFee,
          pendingFee: fee.pendingFee,
        };
      });
      const totalNetPayable = children.reduce((acc, c) => acc + c.netPayable, 0);
      const totalPaid = children.reduce((acc, c) => acc + c.paidFee, 0);
      const totalPending = children.reduce((acc, c) => acc + c.pendingFee, 0);

      list.push({
        familyKey: key,
        matchMethod: entry.method,
        familyId: groupFamId,
        fatherName: first.fatherName || '—',
        motherName: first.motherName || '—',
        guardianPhone: groupPhone,
        village: getStudentVillage(first),
        children,
        totalNetPayable,
        totalPaid,
        totalPending,
      });
    }

    return list
      .filter((fg) => {
        if (onlyMultiSiblings && fg.children.length < 2) return false;
        if (!familySearch.trim()) return true;
        const q = familySearch.toLowerCase();
        return (
          fg.fatherName.toLowerCase().includes(q) ||
          fg.guardianPhone.includes(q) ||
          fg.familyId.toLowerCase().includes(q) ||
          fg.village.toLowerCase().includes(q) ||
          fg.children.some(
            (c) =>
              `${c.student.firstName} ${c.student.lastName}`.toLowerCase().includes(q) ||
              c.student.admissionNo.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => {
        if (familySortBy === 'PENDING_DESC') return b.totalPending - a.totalPending;
        if (familySortBy === 'CHILDREN_DESC') return b.children.length - a.children.length;
        if (familySortBy === 'VILLAGE_ASC') return a.village.localeCompare(b.village);
        return a.fatherName.localeCompare(b.fatherName);
      });
  }, [activeStudents, financeData, coreDirectory.routeFeeGroups, onlyMultiSiblings, familySearch, familySortBy]);

  const handleAutoSyncFamilyIds = () => {
    let linkedCount = 0;
    updateStudentsData((prev) => {
      // Strictly match ONLY by 10-digit Mobile Number — NEVER by Father/Mother Name
      const byMobileOnly = new Map<string, Student[]>();
      prev.students.forEach((s) => {
        if (s.status === 'TC_ISSUED' || s.status === 'INACTIVE') return;
        const ph = sanitizeMobile10(s.guardianPhone || '');
        if (!isValidMobile10(ph)) return;
        const arr = byMobileOnly.get(ph) || [];
        arr.push(s);
        byMobileOnly.set(ph, arr);
      });

      const sharedFamilyIdByStudentId = new Map<string, string>();
      for (const [, group] of byMobileOnly.entries()) {
        if (group.length < 2) continue;
        const existingValid = group
          .map((g) => (g.familyId || '').trim())
          .find((fid) => fid.length >= 2);
        const generatedFamId =
          existingValid ||
          String(
            10000000 +
              (Math.abs(group[0].id.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 89999999)
          );
        group.forEach((stu) => {
          if (stu.familyId !== generatedFamId) {
            sharedFamilyIdByStudentId.set(stu.id, generatedFamId);
            linkedCount += 1;
          }
        });
      }

      return {
        ...prev,
        students: prev.students.map((s) =>
          sharedFamilyIdByStudentId.has(s.id)
            ? { ...s, familyId: sharedFamilyIdByStudentId.get(s.id)! }
            : s
        ),
      };
    });
    showToast(
      lang === 'hi'
        ? `✅ समान 10-अंकीय मोबाइल नंबर वाले ${linkedCount} भाई-बहन ऑटो-लिंक कर दिए गए (माता-पिता के नाम का उपयोग नहीं किया गया)!`
        : `✅ Mobile-Only Sibling Auto-Link Complete: ${linkedCount} students with matching 10-digit mobile numbers linked!`
    );
  };

  const handleSaveManualSiblingGroup = () => {
    if (manualSibBasketIds.length < 2) {
      showToast(
        lang === 'hi'
          ? '⚠️ कृपया मैनुअल भाई-बहन लिंक करने के लिए कम से कम 2 छात्र चुनें!'
          : '⚠️ Please select at least 2 students to link manually as siblings!'
      );
      return;
    }
    const chosen = studentsData.students.filter((s) => manualSibBasketIds.includes(s.id));
    const existingFamId =
      chosen.map((s) => (s.familyId || '').trim()).find((f) => f.length >= 2) ||
      `SIB-${Date.now().toString().slice(-5)}`;
    const cleanInputMob = sanitizeMobile10(manualSibSharedPhone);
    const finalPhone = isValidMobile10(cleanInputMob) ? cleanInputMob : '';

    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (!manualSibBasketIds.includes(s.id)) return s;
        return {
          ...s,
          familyId: existingFamId,
          guardianPhone: finalPhone || s.guardianPhone,
        };
      }),
    }));

    showToast(
      lang === 'hi'
        ? `✅ ${manualSibBasketIds.length} छात्र सफलतापूर्वक मैनुअल भाई-बहन (Group: ${existingFamId}) के रूप में जोड़ दिए गए!`
        : `✅ ${manualSibBasketIds.length} students manually linked as siblings (Group: ${existingFamId})!`
    );
    setManualSibBasketIds([]);
    setManualSibSharedPhone('');
    setShowManualLinkerBox(false);
  };

  const handleUnlinkSibling = (studentId: string) => {
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === studentId ? { ...s, familyId: '' } : s)),
    }));
    showToast(
      lang === 'hi'
        ? '✅ छात्र को मैनुअल भाई-बहन ग्रुप से अलग (Unlink) कर दिया गया।'
        : '✅ Student unlinked from manual sibling group.'
    );
  };

  const openFamilyPaymentModal = (fg: FamilyGroup) => {
    setSelectedFamilyForPayment(fg);
    const initAmounts: Record<string, number> = {};
    const initDisc: Record<string, number> = {};
    fg.children.forEach((c) => {
      initAmounts[c.student.id] = c.pendingFee;
      initDisc[c.student.id] = 0;
    });
    setSiblingPaymentAmounts(initAmounts);
    setSiblingDiscounts(initDisc);
    setFamilyRemarks(
      lang === 'hi'
        ? `परिवार संयुक्त शुल्क (${fg.children.length} भाई-बहन) — पिता: श्री ${fg.fatherName}`
        : `Combined Family Fee (${fg.children.length} siblings) — Father: ${fg.fatherName}`
    );
  };

  const handleConfirmCombinedFamilyPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamilyForPayment) return;

    const receiptNo = `FAM-${new Date().getFullYear()}-${String(
      financeData.feeRecords.length + 1
    ).padStart(4, '0')}`;
    const siblingGroupId = `SIBGRP_${Date.now()}`;

    const siblingItems: SiblingFeeItem[] = selectedFamilyForPayment.children.map((c) => {
      const paidNow = Math.max(0, Number(siblingPaymentAmounts[c.student.id] || 0));
      const extraDisc = Math.max(0, Number(siblingDiscounts[c.student.id] || 0));
      const balanceAfter = Math.max(0, c.pendingFee - extraDisc - paidNow);
      return {
        studentId: c.student.id,
        studentName: `${c.student.firstName} ${c.student.lastName}`.trim(),
        admissionNo: c.student.admissionNo,
        className: c.student.className,
        routeName: selectedFamilyForPayment.village,
        tuitionAmount: c.annualFee,
        transportAmount: 0,
        previousDuesAmount: c.prevDues,
        otherAmount: 0,
        discountAmount: c.discount + extraDisc,
        totalPayableBeforePayment: c.pendingFee,
        paidNowAmount: paidNow,
        netAmount: paidNow,
        balanceAfterPayment: balanceAfter,
      };
    });

    const newRecords: FeeRecord[] = [];
    selectedFamilyForPayment.children.forEach((c, idx) => {
      const paidNow = Math.max(0, Number(siblingPaymentAmounts[c.student.id] || 0));
      const extraDisc = Math.max(0, Number(siblingDiscounts[c.student.id] || 0));
      if (paidNow <= 0 && extraDisc <= 0) return;
      const balanceAfter = Math.max(0, c.pendingFee - extraDisc - paidNow);
      newRecords.push({
        id: generateId('fee'),
        studentId: c.student.id,
        studentName: `${c.student.firstName} ${c.student.lastName}`.trim(),
        admissionNo: c.student.admissionNo,
        className: c.student.className,
        receiptNo: idx === 0 ? receiptNo : `${receiptNo}-${idx + 1}`,
        amount: paidNow,
        feeType: 'Combined Sibling Family Fee',
        paymentMode: familyPaymentMode,
        paymentDate: today,
        academicYear: activeSession,
        status: balanceAfter === 0 ? 'PAID' : 'PARTIAL',
        remarks: familyRemarks,
        collectedBy: userRole,
        tuitionAmount: c.annualFee,
        previousDuesAmount: c.prevDues,
        discountAmount: extraDisc,
        balanceAfterPayment: balanceAfter,
        routeName: selectedFamilyForPayment.village,
        isSiblingCombined: true,
        siblingGroupId,
        siblingItems,
      });
    });

    if (newRecords.length === 0) {
      showToast(lang === 'hi' ? '⚠️ कृपया कम से कम एक छात्र की जमा राशि दर्ज करें।' : '⚠️ Enter payment amount for at least one child.');
      return;
    }

    updateFinanceData((prev) => ({
      ...prev,
      feeRecords: [...newRecords, ...prev.feeRecords],
    }));

    const combinedDisplayRecord: FeeRecord = {
      ...newRecords[0],
      receiptNo,
      amount: siblingItems.reduce((s, i) => s + (i.paidNowAmount || 0), 0),
      discountAmount: siblingItems.reduce((s, i) => s + i.discountAmount, 0),
      balanceAfterPayment: siblingItems.reduce((s, i) => s + (i.balanceAfterPayment || 0), 0),
      siblingItems,
    };

    setLastCombinedReceipt(combinedDisplayRecord);
    setSelectedFamilyForPayment(null);
    showToast(
      lang === 'hi'
        ? `✅ संयुक्त परिवार रसीद (${receiptNo}) सफलतापूर्वक जनरेट व क्लाउड पर सेव हो गई!`
        : `✅ Combined Family Receipt (${receiptNo}) saved to Cloud!`
    );
  };

  // ============================================================================
  // TAB 2: 1-CLICK OFFICIAL CERTIFICATE STUDIO (6 CERTIFICATES)
  // ============================================================================
  const [certStudentSearch, setCertStudentSearch] = useState('');
  const [selectedCertStudentId, setSelectedCertStudentId] = useState<string>('');
  const [certType, setCertType] = useState<CertificateType>('CHARACTER');
  const [certRefNo, setCertRefNo] = useState(() => `MMPS/CERT/${new Date().getFullYear()}/101`);
  const [certIssueDate, setCertIssueDate] = useState(today);
  const [certConduct, setCertConduct] = useState('उत्तम (Excellent / Good Moral Character)');
  const [certAchievementText, setCertAchievementText] = useState(
    'वार्षिक परीक्षा एवं विद्यालय गतिविधियों में उत्कृष्ट प्रदर्शन (First Division / Merit Topper)'
  );
  const [certPurposeText, setCertPurposeText] = useState(
    'छात्रवृत्ति / बैंक खाता / शासकीय दस्तावेज़ सत्यापन हेतु (For Scholarship & Official Purpose)'
  );
  const certificatePrintRef = useRef<HTMLDivElement | null>(null);

  const filteredCertStudents = useMemo(() => {
    const q = certStudentSearch.trim().toLowerCase();
    return studentsData.students.filter((s) => {
      if (!q) return true;
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q)
      );
    });
  }, [studentsData.students, certStudentSearch]);

  const selectedCertStudent = useMemo(
    () =>
      studentsData.students.find((s) => s.id === selectedCertStudentId) ||
      filteredCertStudents[0] ||
      null,
    [studentsData.students, selectedCertStudentId, filteredCertStudents]
  );

  const handlePrintAndLogCertificate = () => {
    if (!selectedCertStudent) return;
    const certTitleMap: Record<CertificateType, { hi: string; en: string }> = {
      CHARACTER: { hi: 'चरित्र प्रमाण-पत्र', en: 'CHARACTER CERTIFICATE' },
      BONAFIDE: { hi: 'अध्ययनरत / बोनाफाइड प्रमाण-पत्र', en: 'BONAFIDE / STUDY CERTIFICATE' },
      DOB_PROOF: { hi: 'जन्मतिथि प्रमाण-पत्र', en: 'DATE OF BIRTH CERTIFICATE' },
      FEE_TAX: { hi: 'शिक्षण शुल्क प्रमाण-पत्र', en: 'TUITION FEE CERTIFICATE' },
      MERIT_TOPPER: { hi: 'मेधावी छात्र सम्मान प्रमाण-पत्र', en: 'ACADEMIC MERIT & TOPPER CERTIFICATE' },
      SPORTS_CULTURAL: { hi: 'खेलकूद एवं सांस्कृतिक उत्कृष्टता प्रमाण-पत्र', en: 'SPORTS & CULTURAL EXCELLENCE CERTIFICATE' },
    };

    const newLog: IssuedDocumentLog = {
      id: generateId('doclog'),
      refNo: certRefNo,
      templateId: `SMART_CERT_${certType}`,
      templateTitle: `${certTitleMap[certType].hi} (${certTitleMap[certType].en})`,
      recipientType: 'STUDENT',
      recipientName: `${selectedCertStudent.firstName} ${selectedCertStudent.lastName}`.trim(),
      recipientMeta: `Adm No: ${selectedCertStudent.admissionNo} | Class: ${selectedCertStudent.className} | Father: ${selectedCertStudent.fatherName}`,
      phone: selectedCertStudent.guardianPhone,
      issueDate: certIssueDate,
      issuedBy: userRole,
      remarks: certConduct,
    };

    updateCoreDirectory((prev) => {
      const existingLogs = Array.isArray(prev.customTemplateConfigs?.issuedDocumentLogs)
        ? (prev.customTemplateConfigs.issuedDocumentLogs as IssuedDocumentLog[])
        : [];
      return {
        ...prev,
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          issuedDocumentLogs: [newLog, ...existingLogs],
        },
      };
    });

    if (certificatePrintRef.current) {
      printElementWithStyles(
        certificatePrintRef.current,
        `${certTitleMap[certType].en}_${selectedCertStudent.admissionNo}`
      );
    }
    showToast(
      lang === 'hi'
        ? `✅ प्रमाण-पत्र (${certRefNo}) जारी रजिस्टर में सेव हो गया और प्रिंट के लिए तैयार है!`
        : `✅ Certificate (${certRefNo}) logged in Issued Register and opened for printing!`
    );
  };

  // ============================================================================
  // TAB 3: SMART BILINGUAL QUESTION PAPER MAKER
  // ============================================================================
  const savedPapers = useMemo<SavedQuestionPaper[]>(() => {
    const raw = coreDirectory.customTemplateConfigs?.savedQuestionPapers;
    return Array.isArray(raw) ? (raw as SavedQuestionPaper[]) : [];
  }, [coreDirectory.customTemplateConfigs]);

  const [qpExamType, setQpExamType] = useState(
    'वार्षिक मूल्यांकन परीक्षा (म.प्र. राज्य शिक्षा केंद्र पैटर्न)'
  );
  const [qpClass, setQpClass] = useState('Class 8');
  const [qpSubject, setQpSubject] = useState('Mathematics');
  const [rskPatternId, setRskPatternId] = useState<RskExamPatternId>('ANNUAL_60');
  const [qpTimeAllowed, setQpTimeAllowed] = useState('2 घंटे 30 मिनट (2.5 Hours)');
  const [qpMaxMarks, setQpMaxMarks] = useState(60);
  const [qpDate, setQpDate] = useState(today);
  const [qpInstructionsHi, setQpInstructionsHi] = useState(
    RSK_BLUEPRINT_TEMPLATES.ANNUAL_60.instructionsHi
  );
  const [qpInstructionsEn, setQpInstructionsEn] = useState(
    RSK_BLUEPRINT_TEMPLATES.ANNUAL_60.instructionsEn
  );
  const [qpWorkspaceMode, setQpWorkspaceMode] = useState<'PAPER_MAKER' | 'QUESTION_BANK'>(
    'PAPER_MAKER'
  );
  const [qpSets, setQpSets] = useState<ThreeSetPaperBundle<QuestionItem>>(() =>
    generateThreeExamPaperSets(
      generateRskBlueprintQuestions('Class 8', 'Mathematics', 'ANNUAL_60'),
      0
    )
  );
  const [activePaperSet, setActivePaperSet] = useState<QuestionPaperSetCode>('A');
  const [previewAllThreeSets, setPreviewAllThreeSets] = useState(false);
  const [setShuffleSeed, setSetShuffleSeed] = useState(0);
  const [newQSection, setNewQSection] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [newQHi, setNewQHi] = useState('');
  const [newQEn, setNewQEn] = useState('');
  const [newQMarks, setNewQMarks] = useState(2);
  const [showRskRegulations, setShowRskRegulations] = useState(false);
  const [includeRskBlueprintOnPaper, setIncludeRskBlueprintOnPaper] = useState(true);
  const [qpDownloadingFormat, setQpDownloadingFormat] = useState<'PDF' | 'JPEG' | null>(null);
  const questionPaperPrintRef = useRef<HTMLDivElement | null>(null);
  const setSheetRefs = useRef<Record<QuestionPaperSetCode, HTMLDivElement | null>>({
    A: null,
    B: null,
    C: null,
  });

  const questionBankStore = useMemo<QuestionBankStoreMap>(() => {
    const raw = coreDirectory.customTemplateConfigs?.rskQuestionBanks;
    return raw && typeof raw === 'object' ? (raw as QuestionBankStoreMap) : {};
  }, [coreDirectory.customTemplateConfigs]);

  const getAssignedSubjectsForClass = useMemo(() => {
    return (targetClassName: string): AssignedExamSubjectOption[] => {
      const clsNorm = String(targetClassName || '')
        .trim()
        .toLowerCase();
      const map = new Map<string, AssignedExamSubjectOption>();

      // 1. Subjects explicitly scheduled / selected in Exams for this class
      for (const sch of academicOps.examSchedules || []) {
        const schCls = String(sch.className || '')
          .trim()
          .toLowerCase();
        const subName = String(sch.subject || '').trim();
        if (!subName) continue;
        if (schCls === clsNorm || schCls === 'all') {
          map.set(subName.toLowerCase(), { name: subName, source: 'EXAM' });
        }
      }

      // 2. Subjects explicitly assigned to this class (or all classes) in Core Directory
      for (const sub of coreDirectory.subjects || []) {
        const subName = String(sub.name || '').trim();
        if (!subName) continue;
        const subCls = String(sub.className || '')
          .trim()
          .toLowerCase();
        if (!subCls || subCls === 'all' || subCls === clsNorm) {
          if (!map.has(subName.toLowerCase())) {
            map.set(subName.toLowerCase(), { name: subName, source: 'ASSIGNED' });
          }
        }
      }

      // 3. Subjects assigned via Teacher Timetable / Class Assignments
      for (const tch of coreDirectory.teachers || []) {
        for (const asgn of tch.classSubjectAssignments || []) {
          const aCls = String(asgn.className || '')
            .trim()
            .toLowerCase();
          const aSub = String(asgn.subject || '').trim();
          if (aSub && (aCls === clsNorm || aCls === 'all') && !map.has(aSub.toLowerCase())) {
            map.set(aSub.toLowerCase(), { name: aSub, source: 'ASSIGNED' });
          }
        }
      }

      // 4. Fallback to standard MP RSKMP subjects if none configured yet
      if (map.size === 0) {
        const tier = detectRskClassTier(targetClassName);
        const defaults =
          tier.tierId === 'PRE_PRIMARY'
            ? ['Hindi', 'English', 'Mathematics', 'Drawing & Activity']
            : tier.tierId === 'PRIMARY_1_2'
            ? ['Hindi', 'English', 'Mathematics', 'EVS']
            : tier.tierId === 'PRIMARY_3_4' || tier.tierId === 'BOARD_5'
            ? ['Hindi', 'English', 'Mathematics', 'Environmental Studies (EVS)']
            : ['Hindi', 'English', 'Mathematics', 'Science', 'Social Science', 'Sanskrit'];
        for (const d of defaults) {
          map.set(d.toLowerCase(), { name: d, source: 'ASSIGNED' });
        }
      }

      return Array.from(map.values());
    };
  }, [academicOps.examSchedules, coreDirectory.subjects, coreDirectory.teachers]);

  const activeClassSubjects = useMemo(
    () => getAssignedSubjectsForClass(qpClass),
    [getAssignedSubjectsForClass, qpClass]
  );

  const qpQuestions = useMemo(() => qpSets[activePaperSet], [qpSets, activePaperSet]);

  const rskClassRule = useMemo(() => detectRskClassTier(qpClass), [qpClass]);
  const rskCompliance = useMemo(
    () => analyzePaperAgainstRskBlueprint(qpQuestions, rskPatternId),
    [qpQuestions, rskPatternId]
  );

  const handleSaveQuestionBank = (bank: ClassSubjectQuestionBank) => {
    updateCoreDirectory((prev) => {
      const existing =
        prev.customTemplateConfigs?.rskQuestionBanks &&
        typeof prev.customTemplateConfigs.rskQuestionBanks === 'object'
          ? (prev.customTemplateConfigs.rskQuestionBanks as QuestionBankStoreMap)
          : {};
      return {
        ...prev,
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          rskQuestionBanks: {
            ...existing,
            [bank.bankKey]: bank,
          },
        },
      };
    });
    showToast(
      lang === 'hi'
        ? `💾 ${bank.className} — ${bank.subject} का प्रश्न बैंक (${bank.items.length} प्रश्न) क्लाउड में सेव हो गया!`
        : `💾 Saved Question Bank for ${bank.className} - ${bank.subject} (${bank.items.length} questions)!`
    );
  };

  const questionBankStaffAssignments = useMemo<QuestionBankStaffAssignment[]>(() => {
    const raw = coreDirectory.customTemplateConfigs?.questionBankStaffAssignments;
    return Array.isArray(raw) ? (raw as QuestionBankStaffAssignment[]) : [];
  }, [coreDirectory.customTemplateConfigs]);

  const handleAssignQuestionBankToStaff = (params: {
    bank: ClassSubjectQuestionBank;
    teacherId: string;
    teacherName: string;
    dueDate: string;
    instructionNote: string;
  }) => {
    const { bank, teacherId, teacherName, dueDate, instructionNote } = params;
    updateCoreDirectory((prev) => {
      const existingBanks =
        prev.customTemplateConfigs?.rskQuestionBanks &&
        typeof prev.customTemplateConfigs.rskQuestionBanks === 'object'
          ? (prev.customTemplateConfigs.rskQuestionBanks as QuestionBankStoreMap)
          : {};
      const existingAsgns = Array.isArray(
        prev.customTemplateConfigs?.questionBankStaffAssignments
      )
        ? (prev.customTemplateConfigs.questionBankStaffAssignments as QuestionBankStaffAssignment[])
        : [];
      const alreadyIdx = existingAsgns.findIndex(
        (a) => a.bankKey === bank.bankKey && a.teacherId === teacherId
      );
      const nextRecord: QuestionBankStaffAssignment = {
        id: alreadyIdx >= 0 ? existingAsgns[alreadyIdx].id : generateId('qbasgn'),
        bankKey: bank.bankKey,
        className: bank.className,
        subject: bank.subject,
        teacherId,
        teacherName,
        assignedBy: 'Principal / Admin',
        assignedAt: new Date().toISOString(),
        dueDate: dueDate || undefined,
        instructionNote: instructionNote || undefined,
        status: alreadyIdx >= 0 ? existingAsgns[alreadyIdx].status : 'ASSIGNED',
        sentToStudentsCount:
          alreadyIdx >= 0 ? existingAsgns[alreadyIdx].sentToStudentsCount || 0 : 0,
        lastSentToStudentsAt:
          alreadyIdx >= 0 ? existingAsgns[alreadyIdx].lastSentToStudentsAt : undefined,
      };
      const updatedAsgns =
        alreadyIdx >= 0
          ? existingAsgns.map((a, i) => (i === alreadyIdx ? nextRecord : a))
          : [nextRecord, ...existingAsgns];

      return {
        ...prev,
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          rskQuestionBanks: {
            ...existingBanks,
            [bank.bankKey]: bank,
          },
          questionBankStaffAssignments: updatedAsgns,
        },
      };
    });

    showToast(
      lang === 'hi'
        ? `✅ ${bank.className} — ${bank.subject} का प्रश्न बैंक (${bank.items.length} प्रश्न) शिक्षक ${teacherName} के स्टाफ पोर्टल में असाइन कर दिया गया!`
        : `✅ Assigned ${bank.className} - ${bank.subject} Question Bank to ${teacherName}!`
    );
  };

  const handleRevokeQuestionBankStaffAssignment = (assignmentId: string) => {
    updateCoreDirectory((prev) => {
      const existingAsgns = Array.isArray(
        prev.customTemplateConfigs?.questionBankStaffAssignments
      )
        ? (prev.customTemplateConfigs.questionBankStaffAssignments as QuestionBankStaffAssignment[])
        : [];
      return {
        ...prev,
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          questionBankStaffAssignments: existingAsgns.filter((a) => a.id !== assignmentId),
        },
      };
    });
    showToast(
      lang === 'hi'
        ? '🗑️ स्टाफ प्रश्न बैंक असाइनमेंट हटा दिया गया।'
        : '🗑️ Staff Question Bank assignment removed.'
    );
  };

  const handleSendQuestionBankAsHomework = (params: {
    bank: ClassSubjectQuestionBank;
    categoryScope: 'ALL' | QuestionBankCategoryId;
    dueDate: string;
    instructionNote: string;
  }) => {
    const hwItem = buildHomeworkItemFromQuestionBank({
      id: generateId('qbhw'),
      bank: params.bank,
      section: 'All',
      categoryScope: params.categoryScope,
      dueDate: params.dueDate,
      teacherName: 'Principal / Academic Cell',
      assignedByRole: 'ADMIN',
      instructionNote: params.instructionNote,
    });

    updateCoreDirectory((prev) => {
      const existingBanks =
        prev.customTemplateConfigs?.rskQuestionBanks &&
        typeof prev.customTemplateConfigs.rskQuestionBanks === 'object'
          ? (prev.customTemplateConfigs.rskQuestionBanks as QuestionBankStoreMap)
          : {};
      return {
        ...prev,
        homework: [hwItem, ...(prev.homework || [])],
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          rskQuestionBanks: {
            ...existingBanks,
            [params.bank.bankKey]: params.bank,
          },
        },
      };
    });

    showToast(
      lang === 'hi'
        ? `🎓 ${params.bank.className} — ${params.bank.subject} का परीक्षा तैयारी प्रश्न बैंक (${hwItem.questionBankHomework?.totalQuestions || params.bank.items.length} प्रश्न) विद्यार्थियों के होमवर्क पोर्टल में भेज दिया गया!`
        : `🎓 Sent ${params.bank.className} - ${params.bank.subject} Question Bank as Student Homework!`
    );
  };

  const handleGenerate3SetPaperFromBank = (bank: ClassSubjectQuestionBank) => {
    const tier = detectRskClassTier(bank.className);
    const effectivePattern: RskExamPatternId =
      tier.tierId === 'PRE_PRIMARY'
        ? 'PRE_PRIMARY_50'
        : rskPatternId === 'PRE_PRIMARY_50'
        ? 'ANNUAL_60'
        : rskPatternId;
    const tpl = RSK_BLUEPRINT_TEMPLATES[effectivePattern] || RSK_BLUEPRINT_TEMPLATES.ANNUAL_60;
    const nextSeed = setShuffleSeed + 1;
    const setsFromBank =
      effectivePattern === 'PRE_PRIMARY_50'
        ? generateThreeExamPaperSets(
            generateRskBlueprintQuestions(bank.className, bank.subject, effectivePattern),
            nextSeed
          )
        : buildThreeSetsFromQuestionBank(bank, effectivePattern, nextSeed);

    setQpClass(bank.className);
    setQpSubject(bank.subject);
    setRskPatternId(effectivePattern);
    setQpExamType(tpl.examHeaderHi);
    setQpTimeAllowed(
      tier.tierId === 'PRIMARY_1_2' && effectivePattern !== 'MONTHLY_20'
        ? tier.timeAllowedHi
        : tpl.timeAllowedHi
    );
    setQpMaxMarks(tpl.maxMarks);
    setQpInstructionsHi(tpl.instructionsHi);
    setQpInstructionsEn(tpl.instructionsEn);
    setSetShuffleSeed(nextSeed);
    setQpSets(setsFromBank);
    setActivePaperSet('A');
    setPreviewAllThreeSets(false);
    setQpWorkspaceMode('PAPER_MAKER');

    showToast(
      lang === 'hi'
        ? `⚡ ${bank.className} (${bank.subject}) के ${bank.items.length}-प्रश्न बैंक से 3 अलग-अलग सेट (Set-A, Set-B, Set-C) तैयार हो गए!`
        : `⚡ Generated 3 distinct sets (Set-A, Set-B, Set-C) from ${bank.className} - ${bank.subject} Question Bank!`
    );
  };

  const handlePushSingleBankQuestionToPaper = (entry: QuestionBankEntry) => {
    const spec = QUESTION_BANK_QUOTA_SPECS.find((s) => s.id === entry.category);
    const section = spec?.section || 'B';
    const prefixTag =
      entry.category === 'MCQ'
        ? '[बहुविकल्पीय] '
        : entry.category === 'FILL_BLANK'
        ? '[रिक्त स्थान] '
        : '';
    const newItem: QuestionItem = {
      id: `${entry.id}_${Date.now()}`,
      section,
      qNo: String(qpSets[activePaperSet].length + 1),
      questionHi: entry.questionHi.startsWith('[') ? entry.questionHi : `${prefixTag}${entry.questionHi}`,
      questionEn: entry.questionEn,
      marks: entry.marks,
      rskSubType: spec?.rskSubType,
    };
    setQpSets((prev) => ({
      ...prev,
      [activePaperSet]: [...prev[activePaperSet], newItem],
    }));
    showToast(
      lang === 'hi'
        ? `➕ प्रश्न को वर्तमान पेपर के SET-${activePaperSet} (खंड ${section}) में जोड़ दिया गया!`
        : `➕ Added question to SET-${activePaperSet} (Section ${section})!`
    );
  };

  const handleGenerateRskBlueprintPaper = (
    targetClass = qpClass,
    targetSubject = qpSubject,
    targetPattern?: RskExamPatternId
  ) => {
    const tier = detectRskClassTier(targetClass);
    const effectivePattern: RskExamPatternId =
      targetPattern || (tier.tierId === 'PRE_PRIMARY' ? 'PRE_PRIMARY_50' : rskPatternId);
    const tpl = RSK_BLUEPRINT_TEMPLATES[effectivePattern] || RSK_BLUEPRINT_TEMPLATES.ANNUAL_60;
    const nextSeed = setShuffleSeed + 1;

    // Prefer the class+subject's 54-question Question Bank so Set-A, Set-B, Set-C get genuinely different questions!
    const bankKey = makeQuestionBankKey(targetClass, targetSubject);
    const activeBank =
      questionBankStore[bankKey] || generateDefault54QuestionBank(targetClass, targetSubject);
    const generatedSets =
      effectivePattern === 'PRE_PRIMARY_50'
        ? generateThreeExamPaperSets(
            generateRskBlueprintQuestions(targetClass, targetSubject, effectivePattern),
            nextSeed
          )
        : buildThreeSetsFromQuestionBank(activeBank, effectivePattern, nextSeed);

    setQpClass(targetClass);
    setQpSubject(targetSubject);
    setRskPatternId(effectivePattern);
    setQpExamType(tpl.examHeaderHi);
    setQpTimeAllowed(
      tier.tierId === 'PRIMARY_1_2' && effectivePattern !== 'MONTHLY_20'
        ? tier.timeAllowedHi
        : tpl.timeAllowedHi
    );
    setQpMaxMarks(tpl.maxMarks);
    setQpInstructionsHi(tpl.instructionsHi);
    setQpInstructionsEn(tpl.instructionsEn);
    setSetShuffleSeed(nextSeed);
    setQpSets(generatedSets);

    showToast(
      lang === 'hi'
        ? `🏛️ ${targetClass} (${targetSubject}) के 54-प्रश्न बैंक से 3 अलग-अलग सेट (Set-A, Set-B, Set-C — ${tpl.maxMarks} अंक · ${tpl.totalQuestions} प्रश्न) तैयार हो गए!`
        : `🏛️ Generated 3 distinct Sets (Set-A, Set-B, Set-C) from 54-Question Bank for ${targetClass} - ${targetSubject}!`
    );
  };

  const handleRegenerateThreeSets = () => {
    const nextSeed = setShuffleSeed + 1;
    setSetShuffleSeed(nextSeed);
    setQpSets((prev) => generateThreeExamPaperSets(prev.A, nextSeed));
    showToast(
      lang === 'hi'
        ? '🔀 Set-A के आधार पर Set-B और Set-C का नया अलग-अलग प्रश्न क्रम तैयार हो गया है!'
        : '🔀 Regenerated fresh distinct permutations for Set-B and Set-C from Set-A!'
    );
  };

  const handleApplyRskRulesToErp = () => {
    updateCoreDirectory((prev) => {
      const current = resolveErpMasterSettings(prev.customTemplateConfigs?.erpMasterSettings);
      const next = {
        ...current,
        exams: {
          ...current.exams,
          passingPercentage: 33,
          gradeScale: RSK_MP_GRADE_SCALE.map((g) => ({
            grade: g.grade,
            minPct: g.minPct,
            maxPct: g.maxPct,
            remark: `${g.remarkEn} / ${g.remarkHi.split(' (')[0]}`,
          })),
        },
      };
      return {
        ...prev,
        customTemplateConfigs: {
          ...prev.customTemplateConfigs,
          erpMasterSettings: next,
          rskMpRulesAppliedAt: new Date().toISOString(),
          rskMpBoardPattern: 'MP_RSK_NURSERY_TO_8',
        },
      };
    });
    showToast(
      lang === 'hi'
        ? '✅ मध्य प्रदेश राज्य शिक्षा केंद्र (RSKMP) नर्सरी से 8वीं तक की ग्रेडिंग (A+ से E), 33% उत्तीर्णांक एवं मार्कशीट नियम पूरे ERP में लागू हो गए हैं!'
        : '✅ MP Rajya Shiksha Kendra (RSKMP) Nursery–8th Grading (A+ to E), 33% passing & marksheet rules applied across the ERP!'
    );
  };

  const handleLoadSubjectPreset = (subj: string) => {
    handleGenerateRskBlueprintPaper(qpClass, subj, rskPatternId);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQHi.trim() && !newQEn.trim()) return;
    const baseItem: QuestionItem = {
      id: generateId('q'),
      section: newQSection,
      qNo: String(qpSets[activePaperSet].length + 1),
      questionHi: newQHi.trim(),
      questionEn: newQEn.trim(),
      marks: Math.max(1, Number(newQMarks || 1)),
    };

    if (activePaperSet === 'A' && !previewAllThreeSets) {
      setQpSets((prev) => generateThreeExamPaperSets([...prev.A, baseItem], setShuffleSeed));
    } else {
      setQpSets((prev) => ({
        ...prev,
        [activePaperSet]: [...prev[activePaperSet], baseItem],
      }));
    }
    setNewQHi('');
    setNewQEn('');
  };

  const handleRemoveQuestionFromSet = (setCode: QuestionPaperSetCode, questionId: string) => {
    setQpSets((prev) => ({
      ...prev,
      [setCode]: prev[setCode].filter((item) => item.id !== questionId),
    }));
  };

  const handleSaveQuestionPaper = () => {
    const paper: SavedQuestionPaper = {
      id: generateId('qp'),
      title: `${qpClass} - ${qpSubject} (${qpExamType}) [Set A/B/C]`,
      examType: qpExamType,
      className: qpClass,
      subject: qpSubject,
      timeAllowed: qpTimeAllowed,
      maxMarks: qpMaxMarks,
      examDate: qpDate,
      instructionsHi: qpInstructionsHi,
      instructionsEn: qpInstructionsEn,
      questions: qpSets.A,
      paperSets: qpSets,
      updatedAt: new Date().toISOString(),
    };
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...prev.customTemplateConfigs,
        savedQuestionPapers: [paper, ...savedPapers.slice(0, 29)],
      },
    }));
    showToast(
      lang === 'hi'
        ? `✅ प्रश्न-पत्र के तीनों सेट (Set-A, Set-B, Set-C) क्लाउड डेटाबेस में सेव हो गए!`
        : `✅ All 3 Sets (Set-A, Set-B, Set-C) saved to Cloud!`
    );
  };

  const handleLoadSavedPaper = (paper: SavedQuestionPaper) => {
    setQpExamType(paper.examType);
    setQpClass(paper.className);
    setQpSubject(paper.subject);
    setQpTimeAllowed(paper.timeAllowed);
    setQpMaxMarks(paper.maxMarks);
    setQpDate(paper.examDate || today);
    setQpInstructionsHi(paper.instructionsHi);
    setQpInstructionsEn(paper.instructionsEn);
    setQpSets(
      paper.paperSets && paper.paperSets.A && paper.paperSets.B && paper.paperSets.C
        ? paper.paperSets
        : generateThreeExamPaperSets(paper.questions || [], 0)
    );
    setActivePaperSet('A');
    showToast(
      lang === 'hi'
        ? `📄 सेव किया गया प्रश्न-पत्र (${paper.title}) Set-A, Set-B व Set-C सहित लोड हो गया!`
        : `📄 Loaded saved question paper (${paper.title}) with Set-A, Set-B & Set-C!`
    );
  };

  const handleDeleteSavedPaper = (paperId: string) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...prev.customTemplateConfigs,
        savedQuestionPapers: savedPapers.filter((p) => p.id !== paperId),
      },
    }));
    showToast(lang === 'hi' ? '🗑️ प्रश्न-पत्र हटा दिया गया।' : '🗑️ Saved paper deleted.');
  };

  // ============================================================================
  // TAB 4: QR DOCUMENT VERIFICATION & DIGITAL STUDENT GATE PASS
  // ============================================================================
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [gatePassStudentId, setGatePassStudentId] = useState('');
  const [gatePassParentName, setGatePassParentName] = useState('');
  const [gatePassRelation, setGatePassRelation] = useState('पिता (Father)');
  const [gatePassPhone, setGatePassPhone] = useState('');
  const [gatePassReason, setGatePassReason] = useState('स्वास्थ्य कारण / आवश्यक पारिवारिक कार्य (Medical / Urgent Family Work)');
  const [gatePassTime, setGatePassTime] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );
  const [lastIssuedGatePass, setLastIssuedGatePass] = useState<VisitorGatePassItem | null>(null);
  const gatePassPrintRef = useRef<HTMLDivElement | null>(null);

  const selectedGatePassStudent = useMemo(
    () =>
      activeStudents.find((s) => s.id === gatePassStudentId) ||
      activeStudents[0] ||
      null,
    [activeStudents, gatePassStudentId]
  );

  useEffect(() => {
    if (selectedGatePassStudent) {
      setGatePassParentName(selectedGatePassStudent.fatherName || '');
      setGatePassPhone(sanitizeMobile10(selectedGatePassStudent.guardianPhone || ''));
    }
  }, [selectedGatePassStudent?.id]);

  const verificationResult = useMemo(() => {
    const q = verifyCodeInput.trim().toLowerCase();
    if (!q) return null;

    const matchedStudent = studentsData.students.find(
      (s) =>
        s.admissionNo.toLowerCase() === q ||
        (s.tcNo && s.tcNo.toLowerCase() === q) ||
        (s.qrCodeToken && s.qrCodeToken.toLowerCase() === q) ||
        s.sssmId === q
    );
    if (matchedStudent) {
      return {
        type: matchedStudent.status === 'TC_ISSUED' ? 'TC_VERIFIED' : 'STUDENT_VERIFIED',
        student: matchedStudent,
      } as const;
    }

    const matchedReceipt = financeData.feeRecords.find(
      (r) => r.receiptNo.toLowerCase() === q
    );
    if (matchedReceipt) {
      return {
        type: 'RECEIPT_VERIFIED',
        receipt: matchedReceipt,
      } as const;
    }

    const issuedLogs = Array.isArray(coreDirectory.customTemplateConfigs?.issuedDocumentLogs)
      ? (coreDirectory.customTemplateConfigs.issuedDocumentLogs as IssuedDocumentLog[])
      : [];
    const matchedDoc = issuedLogs.find((d) => d.refNo.toLowerCase() === q);
    if (matchedDoc) {
      return {
        type: 'CERTIFICATE_VERIFIED',
        docLog: matchedDoc,
      } as const;
    }

    return { type: 'NOT_FOUND' } as const;
  }, [verifyCodeInput, studentsData.students, financeData.feeRecords, coreDirectory.customTemplateConfigs]);

  const handleIssueStudentGatePass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGatePassStudent) return;
    const cleanPhone = sanitizeMobile10(gatePassPhone);
    if (!isValidMobile10(cleanPhone)) {
      showToast(
        lang === 'hi'
          ? '⚠️ कृपया अभिभावक का सही 10 अंकों का मोबाइल नंबर दर्ज करें।'
          : '⚠️ Please enter a valid 10-digit parent mobile number.'
      );
      return;
    }

    const existingPasses = academicOps.visitorGatePasses || [];
    const passNo = `GP-${new Date().getFullYear()}-${String(existingPasses.length + 1).padStart(3, '0')}`;
    const newPass: VisitorGatePassItem = {
      id: generateId('gp'),
      passNo,
      passType: 'STUDENT_EARLY_LEAVE',
      date: today,
      inTime: gatePassTime,
      outTime: gatePassTime,
      personName: gatePassParentName.trim() || selectedGatePassStudent.fatherName || 'Guardian',
      phone: cleanPhone,
      studentName: `${selectedGatePassStudent.firstName} ${selectedGatePassStudent.lastName}`.trim(),
      className: selectedGatePassStudent.className,
      relationOrDesignation: gatePassRelation,
      purpose: gatePassReason,
      approvedBy: coreDirectory.settings.principalName || 'Principal',
      status: 'GATE_PASS_ISSUED',
    };

    updateAcademicOps((prev) => ({
      ...prev,
      visitorGatePasses: [newPass, ...(prev.visitorGatePasses || [])],
    }));
    setLastIssuedGatePass(newPass);
    showToast(
      lang === 'hi'
        ? `✅ छात्र गेट-पास (${passNo}) जारी हो गया! अब आप इसे प्रिंट या WhatsApp कर सकते हैं।`
        : `✅ Student Gate Pass (${passNo}) issued!`
    );
  };

  // ============================================================================
  // TAB 5: 1-CLICK WHATSAPP SMART PARENT BROADCAST CENTER
  // ============================================================================
  const [waMode, setWaMode] = useState<WhatsAppMode>('FEE_DUES');
  const [waClassFilter, setWaClassFilter] = useState('ALL');
  const [waCustomNote, setWaCustomNote] = useState('');
  const [sentWaIds, setSentWaIds] = useState<Record<string, boolean>>({});

  const waTargetRows = useMemo(() => {
    const todayMonthDay = today.slice(5);
    const todayAttMap = new Map<string, string>();
    academicOps.studentAttendance
      .filter((a) => a.date === today)
      .forEach((a) => todayAttMap.set(a.studentId, a.status));

    return activeStudents
      .filter((s) => {
        if (waClassFilter !== 'ALL' && s.className !== waClassFilter) return false;
        if (waMode === 'ABSENT_TODAY') {
          return todayAttMap.get(s.id) === 'ABSENT';
        }
        if (waMode === 'FEE_DUES') {
          return getStudentFeeBreakdown(s).pendingFee > 0;
        }
        if (waMode === 'BIRTHDAY_WISH') {
          return Boolean(s.dob && s.dob.slice(5) === todayMonthDay);
        }
        return true;
      })
      .map((s) => {
        const fee = getStudentFeeBreakdown(s);
        const fullName = `${s.firstName} ${s.lastName}`.trim();
        const schoolTitle = coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';
        let message = '';

        if (waMode === 'ABSENT_TODAY') {
          message = `🙏 *नमस्ते श्री ${s.fatherName || 'अभिभावक'} जी,*\n\n*${schoolTitle}* से सूचना:\nआपका पुत्र/पुत्री *${fullName}* (कक्षा: *${s.className}*, प्रवेश क्र.: *${s.admissionNo}*) आज दिनांक *${today}* को विद्यालय में *अनुपस्थित (Absent)* है।\n${waCustomNote ? `\n📌 विशेष: ${waCustomNote}\n` : ''}\nकृपया अवकाश का कारण सूचित करें।\n— प्राचार्य, ${schoolTitle} (https://mmpsnagora.in)`;
        } else if (waMode === 'FEE_DUES') {
          message = `🙏 *नमस्ते श्री ${s.fatherName || 'अभिभावक'} जी,*\n\n*${schoolTitle}* (सत्र ${activeSession}) शुल्क विवरण:\n👦 विद्यार्थी: *${fullName}* (कक्षा: *${s.className}*, Adm No: *${s.admissionNo}*)\n💰 कुल देय शुल्क: *${formatCurrency(fee.netPayable)}*\n✅ जमा राशि: *${formatCurrency(fee.paidFee)}*\n⚠️ *शेष बकाया शुल्क: ${formatCurrency(fee.pendingFee)}*\n${waCustomNote ? `\n📌 सूचना: ${waCustomNote}\n` : ''}\nकृपया विद्यालय कार्यालय में बकाया शुल्क जमा कर रसीद प्राप्त करें।\n— प्राचार्य, ${schoolTitle}`;
        } else if (waMode === 'EXAM_ADMIT') {
          message = `🙏 *नमस्ते श्री ${s.fatherName || 'अभिभावक'} जी,*\n\n*${schoolTitle}* परीक्षा सूचना:\nविद्यार्थी *${fullName}* (कक्षा: *${s.className}*) की आगामी परीक्षा समय-सारणी एवं प्रवेश-पत्र (Admit Card) तैयार हैं।\n${waCustomNote ? `\n📌 परीक्षा निर्देश: ${waCustomNote}\n` : ''}\nकृपया विद्यार्थी को नियमित रूप से समय पर विद्यालय भेजें एवं पोर्टल https://mmpsnagora.in पर विवरण देखें।\n— प्राचार्य, ${schoolTitle}`;
        } else if (waMode === 'HOMEWORK_DIARY') {
          message = `📚 *दैनिक गृहकार्य एवं कक्षा डायरी — ${schoolTitle}*\n\nविद्यार्थी: *${fullName}* (कक्षा: *${s.className}*)\nदिनांक: *${today}*\n📝 आज का गृहकार्य / सूचना: *${waCustomNote || 'कृपया आज कक्षा में पढ़ाए गए पाठ का रिवीजन करें एवं कॉपी पूर्ण करें।'}*\n\n— वर्ग शिक्षक, ${schoolTitle}`;
        } else {
          message = `🎂🎉 *जन्मदिन की हार्दिक शुभकामनाएँ!* 🎉🎂\n\nप्रिय विद्यार्थी *${fullName}* (कक्षा: *${s.className}*),\n*${schoolTitle}* परिवार की ओर से आपको जन्मदिन की ढेर सारी बधाई एवं उज्ज्वल भविष्य की शुभकामनाएँ! 🌟\n\n— प्राचार्य एवं समस्त स्टाफ, ${schoolTitle}`;
        }

        return {
          student: s,
          fullName,
          cleanPhone: sanitizeMobile10(s.guardianPhone || ''),
          pendingFee: fee.pendingFee,
          paidFee: fee.paidFee,
          message,
        };
      });
  }, [activeStudents, waClassFilter, waMode, waCustomNote, today, academicOps.studentAttendance, financeData]);

  const classList = useMemo(
    () =>
      coreDirectory.classes.length > 0
        ? coreDirectory.classes.map((c) => c.name)
        : ['Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'],
    [coreDirectory.classes]
  );

  const allSubTabs: Array<{
    id: SmartHubSubTab;
    labelHi: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'family_fee',
      labelHi: '1. परिवार व भाई-बहन संयुक्त फीस',
      labelEn: '1. Family & Sibling Fee Hub',
      icon: Users,
    },
    {
      id: 'certificates',
      labelHi: '2. 1-Click सर्टिफिकेट स्टूडियो',
      labelEn: '2. 1-Click Certificate Studio',
      icon: Award,
    },
    {
      id: 'question_paper',
      labelHi: '3. स्मार्ट प्रश्न-पत्र निर्माता',
      labelEn: '3. Smart Question Paper Maker',
      icon: FileText,
    },
    {
      id: 'qr_gatepass',
      labelHi: '4. QR सत्यापन व डिजिटल गेट-पास',
      labelEn: '4. QR Verify & Digital Gate Pass',
      icon: QrCode,
    },
    {
      id: 'whatsapp_hub',
      labelHi: '5. 1-Click WhatsApp स्मार्ट केंद्र',
      labelEn: '5. 1-Click WhatsApp Smart Center',
      icon: MessageCircle,
    },
  ];
  const subTabs = allSubTabs.filter((t) => allowedSmartHubSubTabs.includes(t.id));

  const totalQuestionMarks = useMemo(
    () => qpQuestions.reduce((sum, q) => sum + Number(q.marks || 0), 0),
    [qpQuestions]
  );

  return (
    <div className="space-y-4 pb-10">
      {/* Top Executive Banner */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] rounded-2xl p-4 sm:p-5 text-white shadow-md border border-blue-900/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'hi'
                  ? 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा • एक्सक्लूसिव 5-in-1 स्मार्ट एडवांस सुइट'
                  : 'Madani Memorial Public School, Nagora • Exclusive 5-in-1 Next-Gen ERP Suite'}
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
              {lang === 'hi'
                ? 'स्मार्ट एडवांस टूल्स एवं ऑटोमेशन केंद्र (Smart Advanced Hub)'
                : 'Smart Advanced Tools & Automation Hub'}
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs bg-white/10 border border-white/20 rounded-xl px-3.5 py-2">
            <div>
              <p className="text-blue-200 text-[11px]">
                {lang === 'hi' ? 'कुल सक्रिय परिवार' : 'Total Active Families'}
              </p>
              <p className="text-base font-extrabold font-mono tabular-nums text-amber-300">
                {familyGroups.length}
              </p>
            </div>
            <span className="text-white/30">|</span>
            <div>
              <p className="text-blue-200 text-[11px]">
                {lang === 'hi' ? 'सेव किए गए प्रश्न-पत्र' : 'Saved Question Papers'}
              </p>
              <p className="text-base font-extrabold font-mono tabular-nums text-emerald-300">
                {savedPapers.length}
              </p>
            </div>
          </div>
        </div>

        {/* Royal Multi-Color Glossy 3D Sub-Tab Switcher Buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-2 bg-black/25 p-2 rounded-2xl border border-amber-300/35">
          {subTabs.map((st, idx) => {
            const Icon = st.icon;
            const active = activeSubTab === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  playRoyalTabSound();
                  setActiveSubTab(st.id);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, active)}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{lang === 'hi' ? st.labelHi : st.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {bannerMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between shadow-xs">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ========================================================================
          SUB-TAB 1: SMART FAMILY / SIBLING LINKER & COMBINED FAMILY FEE PANEL
      ======================================================================== */}
      {activeSubTab === 'family_fee' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {lang === 'hi'
                    ? '👨‍👩‍👧‍👦 स्मार्ट परिवार एवं भाई-बहन संयुक्त फीस पैनल (Mobile No. + Manual Sibling Link Only)'
                    : '👨‍👩‍👧‍👦 Smart Family & Sibling Combined Fee Panel (Mobile No. & Manual Link Only)'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'भाई-बहन केवल 10-अंकीय मोबाइल नंबर या मैनुअल लिंक (जो पहले से एड हैं) से ही जोड़े जाते हैं — माता-पिता के समान नाम से कभी नहीं।'
                    : 'Siblings are strictly matched ONLY by 10-digit Mobile Number or Manual Sibling Link — never by Parent Name.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualLinkerBox((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {lang === 'hi'
                      ? 'मैनुअल भाई-बहन जोड़ें (Manual Add)'
                      : 'Manual Link Existing Siblings'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleAutoSyncFamilyIds}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Link2 className="w-4 h-4 text-amber-300" />
                  <span>
                    {lang === 'hi'
                      ? 'केवल समान मोबाइल नंबर से भाई-बहन लिंक करें'
                      : 'Auto-Link by Mobile Number Only'}
                  </span>
                </button>
              </div>
            </div>

            {showManualLinkerBox && (
              <div className="bg-amber-50/80 border-2 border-amber-300 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-900">
                    {lang === 'hi'
                      ? '🔗 पहले से एड (Existing) छात्रों को मैनुअल भाई-बहन के रूप में जोड़ें:'
                      : '🔗 Manually Link Pre-Existing Students as Siblings:'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowManualLinkerBox(false)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <select
                    value={manualSibClassFilter}
                    onChange={(e) => setManualSibClassFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="ALL">
                      {lang === 'hi' ? 'सभी कक्षाएं (All Classes)' : 'All Classes'}
                    </option>
                    {classList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={manualSibStudentToAdd}
                    onChange={(e) => {
                      const id = e.target.value;
                      setManualSibStudentToAdd('');
                      if (!id || manualSibBasketIds.includes(id)) return;
                      const st = activeStudents.find((s) => s.id === id);
                      setManualSibBasketIds((prev) => [...prev, id]);
                      if (st && !manualSibSharedPhone) {
                        const ph = sanitizeMobile10(st.guardianPhone || '');
                        if (isValidMobile10(ph)) setManualSibSharedPhone(ph);
                      }
                    }}
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="">
                      {lang === 'hi'
                        ? '+ भाई/बहन चुनने के लिए यहाँ क्लिक करें...'
                        : '+ Select existing student to add as sibling...'}
                    </option>
                    {activeStudents
                      .filter(
                        (s) =>
                          (manualSibClassFilter === 'ALL' || s.className === manualSibClassFilter) &&
                          !manualSibBasketIds.includes(s.id)
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {formatStudentOptionLabel(s, { includePhone: true })}
                        </option>
                      ))}
                  </select>

                  <input
                    type="text"
                    maxLength={10}
                    value={manualSibSharedPhone}
                    onChange={(e) => setManualSibSharedPhone(sanitizeMobile10(e.target.value))}
                    placeholder={
                      lang === 'hi' ? 'साझा 10-अंकीय मोबाइल (वैकल्पिक)' : 'Shared 10-digit Mobile'
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                  />
                </div>

                {manualSibBasketIds.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {manualSibBasketIds.map((id) => {
                        const st = activeStudents.find((s) => s.id === id);
                        if (!st) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-400 text-xs font-extrabold text-slate-900"
                          >
                            <span>
                              {st.firstName} {st.lastName} ({st.className})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setManualSibBasketIds((prev) => prev.filter((x) => x !== id))
                              }
                              className="text-rose-600 hover:text-rose-800 font-black cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveManualSiblingGroup}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? `${manualSibBasketIds.length} भाई-बहन स्थायी रूप से लिंक करें`
                          : `Save ${manualSibBasketIds.length} Siblings Link`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={familySearch}
                  onChange={(e) => setFamilySearch(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'पिता का नाम, मोबाइल नं., समग्र Family ID, छात्र या गाँव से खोजें...'
                      : 'Search by father name, mobile no, Family ID, child name or village...'
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:border-[#0018A8]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setOnlyMultiSiblings(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                      onlyMultiSiblings
                        ? 'bg-[#0B1D51] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'hi' ? 'केवल भाई-बहन (2+ बच्चे)' : 'Multiple Siblings (2+)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyMultiSiblings(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                      !onlyMultiSiblings
                        ? 'bg-[#0B1D51] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'hi' ? 'सभी परिवार (All Families)' : 'All Families'}
                  </button>
                </div>

                <select
                  value={familySortBy}
                  onChange={(e) => setFamilySortBy(e.target.value as typeof familySortBy)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold text-slate-800 bg-white cursor-pointer"
                >
                  <option value="PENDING_DESC">
                    {lang === 'hi' ? 'क्रम: सर्वाधिक बकाया फीस पहले' : 'Sort: Highest Pending Dues'}
                  </option>
                  <option value="CHILDREN_DESC">
                    {lang === 'hi' ? 'क्रम: सर्वाधिक बच्चे पहले' : 'Sort: Most Children First'}
                  </option>
                  <option value="FATHER_ASC">
                    {lang === 'hi' ? 'क्रम: पिता के नाम अनुसार (A-Z)' : 'Sort: Father Name (A-Z)'}
                  </option>
                  <option value="VILLAGE_ASC">
                    {lang === 'hi' ? 'क्रम: गाँव के अनुसार' : 'Sort: Village-wise'}
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Newly Generated Combined Receipt Print Card (if just paid) */}
          {lastCombinedReceipt && (
            <div className="bg-emerald-50/90 border-2 border-emerald-400 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-950 font-extrabold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>
                    {lang === 'hi'
                      ? `संयुक्त परिवार फीस रसीद तैयार है: ${lastCombinedReceipt.receiptNo}`
                      : `Combined Family Fee Receipt Ready: ${lastCombinedReceipt.receiptNo}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (combinedReceiptPrintRef.current) {
                        printElementWithStyles(
                          combinedReceiptPrintRef.current,
                          `Family_Receipt_${lastCombinedReceipt.receiptNo}`
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-amber-300" />
                    <span>{lang === 'hi' ? 'संयुक्त रसीद प्रिंट करें (A4)' : 'Print Combined Receipt'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCombinedReceipt(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {lang === 'hi' ? 'बंद करें' : 'Close'}
                  </button>
                </div>
              </div>

              <div
                ref={combinedReceiptPrintRef}
                className="bg-white border-2 border-[#0B1D51] rounded-xl p-5 text-slate-900 space-y-3"
              >
                <div className="flex items-center justify-between border-b-2 border-[#0B1D51] pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={schoolLogo}
                      alt="School Crest"
                      className="w-14 h-14 object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <h3 className="text-lg font-black text-[#0B1D51] uppercase">
                        {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                      </h3>
                      <p className="text-xs font-semibold text-slate-600">
                        {coreDirectory.settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) - 454001'}
                      </p>
                      <p className="text-xs font-extrabold text-[#D90429] mt-0.5">
                        {lang === 'hi'
                          ? 'परिवार / भाई-बहन संयुक्त शुल्क रसीद (COMBINED FAMILY FEE RECEIPT)'
                          : 'COMBINED FAMILY / SIBLING FEE RECEIPT'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs space-y-0.5">
                    <p className="font-extrabold text-[#0B1D51]">Receipt No: {lastCombinedReceipt.receiptNo}</p>
                    <p>Date: {lastCombinedReceipt.paymentDate}</p>
                    <p>Session: {lastCombinedReceipt.academicYear}</p>
                    <p>Mode: {lastCombinedReceipt.paymentMode}</p>
                  </div>
                </div>

                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900">
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">#</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Admission No</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Student Name</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Class</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Payable Before</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Paid Today</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Balance Dues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(lastCombinedReceipt.siblingItems || []).map((item, i) => (
                      <tr key={item.studentId}>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{i + 1}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold">
                          {item.admissionNo}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                          {item.studentName}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5">{item.className}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {formatCurrency(item.totalPayableBeforePayment || 0)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums font-extrabold text-emerald-700">
                          {formatCurrency(item.paidNowAmount || 0)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums font-bold text-rose-700">
                          {formatCurrency(item.balanceAfterPayment || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-blue-50 font-extrabold text-slate-900">
                      <td colSpan={5} className="border border-slate-300 px-2.5 py-2 text-right">
                        {lang === 'hi' ? 'कुल परिवार जमा राशि (Total Paid Today):' : 'Total Family Paid Today:'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums text-emerald-800">
                        {formatCurrency(lastCombinedReceipt.amount)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums text-rose-800">
                        {formatCurrency(lastCombinedReceipt.balanceAfterPayment || 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                <div className="flex items-end justify-between pt-4 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-700">{lastCombinedReceipt.remarks}</p>
                    <p className="text-[11px] text-slate-500">
                      Official Portal: https://mmpsnagora.in • Computer Generated Verified Receipt
                    </p>
                  </div>
                  <div className="flex items-center gap-6">
                    <QRCodeSVG
                      value={`https://mmpsnagora.in/?verify=${encodeURIComponent(lastCombinedReceipt.receiptNo)}`}
                      size={52}
                    />
                    <div className="text-center border-t border-slate-400 pt-1 px-4 font-bold text-slate-800">
                      {lang === 'hi' ? 'प्राचार्य / कैशियर हस्ताक्षर' : 'Authorized Signatory'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Family Cards List */}
          {familyGroups.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">
                {lang === 'hi'
                  ? 'इस फ़िल्टर में कोई परिवार नहीं मिला। ऊपर "सभी परिवार (All Families)" बटन पर क्लिक करें।'
                  : 'No matching family groups found. Click "All Families" above to see single-child families too.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {familyGroups.map((fg) => {
                const cleanMob = sanitizeMobile10(fg.guardianPhone);
                const familyWaMessage = `🙏 *नमस्ते श्री ${fg.fatherName} जी,*\n\n*${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}* से आपके परिवार के सभी बच्चों (${fg.children.length}) का संयुक्त शुल्क विवरण (सत्र ${activeSession}):\n${fg.children
                  .map(
                    (c, idx) =>
                      `${idx + 1}. *${c.student.firstName} ${c.student.lastName}* (${c.student.className}) — देय: ${formatCurrency(
                        c.netPayable
                      )}, जमा: ${formatCurrency(c.paidFee)}, *बकाया: ${formatCurrency(c.pendingFee)}*`
                  )
                  .join('\n')}\n\n💰 *कुल परिवार बकाया राशि: ${formatCurrency(fg.totalPending)}*\nकृपया विद्यालय कार्यालय में संपर्क करें।`;

                return (
                  <div
                    key={fg.familyKey}
                    className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
                  >
                    <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-semibold">
                          <span className="font-extrabold text-[#0B1D51] text-sm">
                            {lang === 'hi' ? `पिता: श्री ${fg.fatherName}` : `Father: ${fg.fatherName}`}
                          </span>
                          <span>·</span>
                          <span>
                            {lang === 'hi' ? `माता: ${fg.motherName}` : `Mother: ${fg.motherName}`}
                          </span>
                          <span>·</span>
                          <span className="text-[#D90429] font-bold">
                            {lang === 'hi' ? `गाँव: ${fg.village}` : `Village: ${fg.village}`}
                          </span>
                          <span>·</span>
                          <span className="font-mono">
                            {fg.guardianPhone ? `📞 ${fg.guardianPhone}` : 'No Mobile'}
                          </span>
                          {fg.familyId && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-indigo-700">
                                Family ID: {fg.familyId}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openFamilyPaymentModal(fg)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#059669] to-[#047857] hover:from-emerald-700 hover:to-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-2xs whitespace-nowrap"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'hi'
                              ? `1-Click संयुक्त फीस जमा (${fg.children.length} बच्चे)`
                              : `1-Click Combined Fee (${fg.children.length} kids)`}
                          </span>
                        </button>

                        {isValidMobile10(cleanMob) && (
                          <a
                            href={buildWhatsAppUrl(cleanMob, familyWaMessage)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100 text-xs font-extrabold whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{lang === 'hi' ? 'परिवार WhatsApp बिल' : 'WhatsApp Family Bill'}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100/70 text-slate-700 border-b border-slate-200">
                            <th className="px-3 py-2 text-left font-bold">Adm No</th>
                            <th className="px-3 py-2 text-left font-bold">
                              {lang === 'hi' ? 'छात्र / छात्रा का नाम' : 'Child Name'}
                            </th>
                            <th className="px-3 py-2 text-left font-bold">
                              {lang === 'hi' ? 'कक्षा' : 'Class'}
                            </th>
                            <th className="px-3 py-2 text-right font-bold">
                              {lang === 'hi' ? 'वार्षिक शुल्क' : 'Annual Fee'}
                            </th>
                            <th className="px-3 py-2 text-right font-bold">
                              {lang === 'hi' ? 'पिछला बकाया' : 'Prev Dues'}
                            </th>
                            <th className="px-3 py-2 text-right font-bold">
                              {lang === 'hi' ? 'छूट' : 'Discount'}
                            </th>
                            <th className="px-3 py-2 text-right font-bold">
                              {lang === 'hi' ? 'जमा राशि' : 'Paid'}
                            </th>
                            <th className="px-3 py-2 text-right font-bold">
                              {lang === 'hi' ? 'शेष बकाया' : 'Pending'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fg.children.map((c) => (
                            <tr key={c.student.id} className="hover:bg-blue-50/40">
                              <td className="px-3 py-2 font-mono font-bold text-[#0018A8]">
                                {c.student.admissionNo}
                              </td>
                              <td className="px-3 py-2 font-extrabold text-slate-900">
                                <div className="flex items-center justify-between gap-2">
                                  <span>
                                    {c.student.firstName} {c.student.lastName}
                                  </span>
                                  {c.student.familyId && fg.children.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleUnlinkSibling(c.student.id)}
                                      title={
                                        lang === 'hi'
                                          ? 'इस छात्र को मैनुअल भाई-बहन ग्रुप से अलग करें'
                                          : 'Unlink from manual sibling group'
                                      }
                                      className="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer"
                                    >
                                      {lang === 'hi' ? 'अलग करें' : 'Unlink'}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-700">
                                {c.student.className} ({c.student.section})
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {formatCurrency(c.annualFee)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700">
                                {formatCurrency(c.prevDues)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums text-purple-700">
                                {formatCurrency(c.discount)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                                {formatCurrency(c.paidFee)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums font-extrabold text-rose-700">
                                {formatCurrency(c.pendingFee)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-slate-50 font-extrabold border-t border-slate-200">
                            <td colSpan={3} className="px-3 py-2 text-right text-slate-700">
                              {lang === 'hi'
                                ? `परिवार का कुल योग (${fg.children.length} बच्चे):`
                                : `Total Family Summary (${fg.children.length} children):`}
                            </td>
                            <td colSpan={3} className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                              {lang === 'hi' ? 'कुल देय:' : 'Net Payable:'} {formatCurrency(fg.totalNetPayable)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">
                              {formatCurrency(fg.totalPaid)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-700">
                              {formatCurrency(fg.totalPending)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Combined Family Fee Payment Modal */}
          {selectedFamilyForPayment && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      {lang === 'hi'
                        ? `संयुक्त परिवार शुल्क जमा — श्री ${selectedFamilyForPayment.fatherName}`
                        : `Combined Family Fee Collection — ${selectedFamilyForPayment.fatherName}`}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lang === 'hi'
                        ? 'प्रत्येक बच्चे की आज जमा होने वाली राशि या भाई-बहन छूट (Sibling Discount) नीचे दर्ज करें:'
                        : 'Enter today’s payment amount and optional sibling discount for each child:'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFamilyForPayment(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleConfirmCombinedFamilyPayment} className="space-y-4">
                  <div className="space-y-2.5">
                    {selectedFamilyForPayment.children.map((c) => (
                      <div
                        key={c.student.id}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">
                            {c.student.firstName} {c.student.lastName}{' '}
                            <span className="font-mono text-[#0018A8]">({c.student.admissionNo})</span>
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {c.student.className} ·{' '}
                            {lang === 'hi' ? 'वर्तमान बकाया:' : 'Current Pending:'}{' '}
                            <span className="font-mono font-bold text-rose-700">
                              {formatCurrency(c.pendingFee)}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600">
                              {lang === 'hi' ? 'भाई-बहन छूट (₹)' : 'Sibling Discount (₹)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={siblingDiscounts[c.student.id] ?? 0}
                              onChange={(e) =>
                                setSiblingDiscounts((prev) => ({
                                  ...prev,
                                  [c.student.id]: Math.max(0, Number(e.target.value || 0)),
                                }))
                              }
                              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold bg-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-emerald-800">
                              {lang === 'hi' ? 'आज जमा राशि (₹)' : 'Pay Today (₹)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={siblingPaymentAmounts[c.student.id] ?? 0}
                              onChange={(e) =>
                                setSiblingPaymentAmounts((prev) => ({
                                  ...prev,
                                  [c.student.id]: Math.max(0, Number(e.target.value || 0)),
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 rounded-lg border-2 border-emerald-500 text-xs font-mono font-extrabold bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'भुगतान का माध्यम (Payment Mode)' : 'Payment Mode'}
                      </label>
                      <select
                        value={familyPaymentMode}
                        onChange={(e) =>
                          setFamilyPaymentMode(e.target.value as typeof familyPaymentMode)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                      >
                        <option value="CASH">Cash (नकद)</option>
                        <option value="UPI">UPI / PhonePe / Google Pay</option>
                        <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                        <option value="CHEQUE">Cheque (चेक)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'रसीद विवरण (Remarks)' : 'Receipt Remarks'}
                      </label>
                      <input
                        type="text"
                        value={familyRemarks}
                        onChange={(e) => setFamilyRemarks(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                    <div className="text-xs font-extrabold text-slate-900">
                      {lang === 'hi' ? 'आज की कुल संयुक्त जमा राशि:' : 'Total Combined Payment Today:'}{' '}
                      <span className="text-base font-mono text-emerald-700">
                        {formatCurrency(
                          Object.values(siblingPaymentAmounts).reduce(
                            (s, v) => s + (Number(v) || 0),
                            0
                          )
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFamilyForPayment(null)}
                        className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#059669] to-[#047857] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                      >
                        {lang === 'hi'
                          ? '✅ संयुक्त रसीद सेव व जनरेट करें'
                          : '✅ Save & Generate Combined Receipt'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          SUB-TAB 2: 1-CLICK OFFICIAL CERTIFICATE STUDIO (6 CERTIFICATES)
      ======================================================================== */}
      {activeSubTab === 'certificates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Configuration Column */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {lang === 'hi'
                  ? '🏆 1-Click ऑफिशियल सर्टिफिकेट स्टूडियो'
                  : '🏆 1-Click Official Certificate Studio'}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'किसी भी छात्र को चुनें और 1 क्लिक में QR सत्यापन कोड व स्कूल मोहर के साथ रंगीन A4 प्रमाण-पत्र प्रिंट करें।'
                  : 'Select any student and print an official A4 bilingual certificate with QR verification.'}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? '1. छात्र खोजें (Search Student)' : '1. Search Student'}
                </label>
                <input
                  type="text"
                  value={certStudentSearch}
                  onChange={(e) => setCertStudentSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'नाम, प्रवेश क्र. या कक्षा टाइप करें...' : 'Type name, admission no or class...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? '2. छात्र चुनें (Select Student)' : '2. Select Student'}
                </label>
                <select
                  value={selectedCertStudent?.id || ''}
                  onChange={(e) => setSelectedCertStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  {filteredCertStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatStudentOptionLabel(s, { includeRoll: true })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? '3. प्रमाण-पत्र का प्रकार (Certificate Type)' : '3. Certificate Type'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {[
                    { id: 'CHARACTER', hi: 'चरित्र प्रमाण-पत्र', en: 'Character Certificate' },
                    { id: 'BONAFIDE', hi: 'बोनाफाइड / अध्ययनरत', en: 'Bonafide Certificate' },
                    { id: 'DOB_PROOF', hi: 'जन्मतिथि प्रमाण-पत्र', en: 'Date of Birth Proof' },
                    { id: 'FEE_TAX', hi: 'शिक्षण शुल्क प्रमाण-पत्र', en: 'Tuition Fee Certificate' },
                    { id: 'MERIT_TOPPER', hi: 'मेधावी / टॉपर अवार्ड', en: 'Merit Topper Award' },
                    { id: 'SPORTS_CULTURAL', hi: 'खेलकूद / सांस्कृतिक सम्मान', en: 'Sports & Cultural Award' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCertType(item.id as CertificateType)}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-extrabold transition-all cursor-pointer ${
                        certType === item.id
                          ? 'bg-[#0B1D51] text-white border-[#0B1D51] shadow-2xs'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-blue-50'
                      }`}
                    >
                      {lang === 'hi' ? item.hi : item.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'प्रमाण-पत्र क्रमांक (Ref No)' : 'Certificate Ref No'}
                  </label>
                  <input
                    type="text"
                    value={certRefNo}
                    onChange={(e) => setCertRefNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'जारी दिनांक (Issue Date)' : 'Issue Date'}
                  </label>
                  <input
                    type="date"
                    value={certIssueDate}
                    onChange={(e) => setCertIssueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'आचरण / उपलब्धि / विशेष विवरण' : 'Conduct / Achievement Remark'}
                </label>
                <input
                  type="text"
                  value={
                    certType === 'MERIT_TOPPER' || certType === 'SPORTS_CULTURAL'
                      ? certAchievementText
                      : certType === 'BONAFIDE' || certType === 'FEE_TAX'
                      ? certPurposeText
                      : certConduct
                  }
                  onChange={(e) => {
                    if (certType === 'MERIT_TOPPER' || certType === 'SPORTS_CULTURAL') {
                      setCertAchievementText(e.target.value);
                    } else if (certType === 'BONAFIDE' || certType === 'FEE_TAX') {
                      setCertPurposeText(e.target.value);
                    } else {
                      setCertConduct(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={handlePrintAndLogCertificate}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#D90429] via-[#0018A8] to-[#0B1D51] text-white text-xs font-extrabold cursor-pointer shadow-md"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'hi'
                    ? 'A4 प्रमाण-पत्र प्रिंट करें व रजिस्टर में सेव करें'
                    : 'Print A4 Certificate & Log in Register'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Live A4 Certificate Preview */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs overflow-x-auto">
            {selectedCertStudent ? (
              <div
                ref={certificatePrintRef}
                className="min-w-[640px] bg-white border-4 border-double border-[#0B1D51] rounded-xl p-7 text-slate-900 space-y-5 relative"
              >
                {/* Certificate Header */}
                <div className="flex items-center justify-between border-b-2 border-[#0B1D51] pb-4">
                  <img
                    src={schoolLogo}
                    alt="School Crest"
                    className="w-16 h-16 object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-center px-3">
                    <p className="text-[11px] font-extrabold tracking-widest text-[#D90429] uppercase">
                      {coreDirectory.settings.affiliationBoard || 'Recognized by MP Education Department'} •{' '}
                      {coreDirectory.settings.uDiseCode
                        ? `UDISE: ${coreDirectory.settings.uDiseCode}`
                        : 'Session ' + activeSession}
                    </p>
                    <h2 className="text-xl font-black text-[#0B1D51] uppercase tracking-tight">
                      {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                    </h2>
                    <p className="text-xs font-bold text-slate-700">
                      {coreDirectory.settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Official Portal: https://mmpsnagora.in • Email: {coreDirectory.settings.email || 'mmps55864@gmail.com'}
                    </p>
                  </div>
                  <div className="w-16 h-20 border border-slate-300 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center shrink-0">
                    {selectedCertStudent.photoUrl ? (
                      <img
                        src={resolveMediaUri(selectedCertStudent.photoUrl, mediaCache, schoolLogo)}
                        alt={selectedCertStudent.firstName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400 text-center px-1">
                        PHOTO
                      </span>
                    )}
                  </div>
                </div>

                {/* Ref No & Date Row */}
                <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-700">
                  <span>Ref. No.: {certRefNo}</span>
                  <span>Admission No.: {selectedCertStudent.admissionNo}</span>
                  <span>Date: {certIssueDate}</span>
                </div>

                {/* Certificate Badge Title */}
                <div className="text-center py-1">
                  <div className="inline-block px-6 py-2 rounded-xl bg-[#0B1D51] text-amber-300 font-black text-base tracking-wide uppercase border-2 border-amber-400">
                    {certType === 'CHARACTER' && 'चरित्र प्रमाण-पत्र / CHARACTER CERTIFICATE'}
                    {certType === 'BONAFIDE' && 'अध्ययनरत प्रमाण-पत्र / BONAFIDE STUDY CERTIFICATE'}
                    {certType === 'DOB_PROOF' && 'जन्मतिथि प्रमाण-पत्र / DATE OF BIRTH CERTIFICATE'}
                    {certType === 'FEE_TAX' && 'शिक्षण शुल्क प्रमाण-पत्र / TUITION FEE CERTIFICATE'}
                    {certType === 'MERIT_TOPPER' && 'मेधावी छात्र सम्मान / ACADEMIC EXCELLENCE AWARD'}
                    {certType === 'SPORTS_CULTURAL' && 'उत्कृष्टता सम्मान प्रमाण-पत्र / CERTIFICATE OF EXCELLENCE'}
                  </div>
                </div>

                {/* Bilingual Body Text */}
                <div className="space-y-4 text-sm leading-relaxed text-slate-800 px-2">
                  <p className="text-justify font-medium">
                    प्रमाणित किया जाता है कि विद्यार्थी{' '}
                    <strong className="text-[#0B1D51] underline">
                      {selectedCertStudent.firstName} {selectedCertStudent.lastName}
                    </strong>
                    , आत्मज/आत्मजा श्री{' '}
                    <strong className="text-[#0B1D51] underline">
                      {selectedCertStudent.fatherName || '—'}
                    </strong>{' '}
                    एवं श्रीमती{' '}
                    <strong className="text-[#0B1D51] underline">
                      {selectedCertStudent.motherName || '—'}
                    </strong>
                    , निवासी ग्राम{' '}
                    <strong>{getStudentVillage(selectedCertStudent)}</strong>, इस विद्यालय में शैक्षणिक सत्र{' '}
                    <strong>{activeSession}</strong> में कक्षा{' '}
                    <strong className="text-[#D90429]">{selectedCertStudent.className}</strong> (प्रवेश क्रमांक:{' '}
                    <strong className="font-mono">{selectedCertStudent.admissionNo}</strong>, समग्र ID:{' '}
                    <strong className="font-mono">{selectedCertStudent.sssmId || '—'}</strong>) का/की नियमित विद्यार्थी है।
                  </p>

                  {certType === 'CHARACTER' && (
                    <p className="text-justify font-medium">
                      विद्यालय के अभिलेखानुसार इनकी जन्मतिथि{' '}
                      <strong className="font-mono">{selectedCertStudent.dob || '—'}</strong> (शब्दों में:{' '}
                      <strong>{formatDobInWords(selectedCertStudent.dob).hi}</strong>) है। विद्यालय में अध्ययन के दौरान इनका नैतिक आचरण एवं व्यवहार{' '}
                      <strong className="text-emerald-800">{certConduct}</strong> रहा है। हम इनके उज्ज्वल भविष्य की कामना करते हैं।
                    </p>
                  )}

                  {certType === 'BONAFIDE' && (
                    <p className="text-justify font-medium">
                      यह प्रमाण-पत्र विद्यार्थी के अनुरोध पर{' '}
                      <strong className="text-[#0018A8]">{certPurposeText}</strong> जारी किया जा रहा है। विद्यालय रजिस्टर के अनुसार इनकी जन्मतिथि{' '}
                      <strong className="font-mono">{selectedCertStudent.dob || '—'}</strong> है।
                    </p>
                  )}

                  {certType === 'DOB_PROOF' && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1 text-xs">
                      <p>
                        <strong>जन्मतिथि (अंकों में / In Figures):</strong>{' '}
                        <span className="font-mono font-extrabold text-sm text-[#0B1D51]">
                          {selectedCertStudent.dob || 'Not Recorded'}
                        </span>
                      </p>
                      <p>
                        <strong>जन्मतिथि (हिन्दी शब्दों में):</strong>{' '}
                        <span className="font-extrabold text-[#D90429]">
                          {formatDobInWords(selectedCertStudent.dob).hi}
                        </span>
                      </p>
                      <p>
                        <strong>Date of Birth (In English Words):</strong>{' '}
                        <span className="font-extrabold text-[#0018A8]">
                          {formatDobInWords(selectedCertStudent.dob).en}
                        </span>
                      </p>
                    </div>
                  )}

                  {certType === 'FEE_TAX' && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs">
                      <p>
                        प्रमाणित किया जाता है कि सत्र <strong>{activeSession}</strong> के लिए विद्यार्थी का वार्षिक निर्धारित शुल्क{' '}
                        <strong className="font-mono">
                          {formatCurrency(getStudentFeeBreakdown(selectedCertStudent).netPayable)}
                        </strong>{' '}
                        है, जिसमें से आज दिनांक तक कुल{' '}
                        <strong className="font-mono text-emerald-800">
                          {formatCurrency(getStudentFeeBreakdown(selectedCertStudent).paidFee)}
                        </strong>{' '}
                        विद्यालय में जमा किया जा चुका है।
                      </p>
                      <p className="text-slate-600">उद्देश्य: {certPurposeText}</p>
                    </div>
                  )}

                  {(certType === 'MERIT_TOPPER' || certType === 'SPORTS_CULTURAL') && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1 text-xs">
                      <p className="font-extrabold text-[#0B1D51] text-sm">
                        🌟 विशेष उपलब्धि / सम्मान (Citation of Excellence):
                      </p>
                      <p className="font-bold text-[#D90429]">{certAchievementText}</p>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 italic">
                    This is to certify that <strong>{selectedCertStudent.firstName} {selectedCertStudent.lastName}</strong>, S/o / D/o{' '}
                    <strong>{selectedCertStudent.fatherName || '—'}</strong>, is a bonafide student of Class{' '}
                    <strong>{selectedCertStudent.className}</strong> (Admission No.{' '}
                    <strong className="font-mono">{selectedCertStudent.admissionNo}</strong>) during Academic Session{' '}
                    <strong>{activeSession}</strong> at Madani Memorial Public School, Nagora.
                  </p>
                </div>

                {/* Certificate Footer with QR Verification & Signatures */}
                <div className="flex items-end justify-between pt-8 border-t border-slate-200 text-xs">
                  <div className="flex items-center gap-3">
                    <QRCodeSVG
                      value={`https://mmpsnagora.in/?verify=${encodeURIComponent(certRefNo)}`}
                      size={58}
                    />
                    <div className="text-[10px] text-slate-500 leading-tight">
                      <p className="font-bold text-slate-800">QR Verified Document</p>
                      <p>Verify online at:</p>
                      <p className="font-mono text-[#0018A8]">https://mmpsnagora.in</p>
                      <p className="font-mono">Code: {certRefNo}</p>
                    </div>
                  </div>

                  <div className="text-center">
                    <div className="h-10" />
                    <p className="border-t border-slate-400 pt-1 px-4 font-bold text-slate-700">
                      कक्षा अध्यापक (Class Teacher)
                    </p>
                  </div>

                  <div className="text-center">
                    <div className="h-10" />
                    <p className="border-t-2 border-[#0B1D51] pt-1 px-5 font-extrabold text-[#0B1D51]">
                      प्राचार्य (Principal) & विद्यालय मुद्रा
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 p-6 text-center">
                {lang === 'hi' ? 'कृपया बाईं तरफ से छात्र चुनें।' : 'Please select a student on the left.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          SUB-TAB 3: SMART BILINGUAL EXAM QUESTION PAPER MAKER + MP BOARD (RSKMP) BLUEPRINT ENGINE
      ======================================================================== */}
      {activeSubTab === 'question_paper' && (
        <div className="space-y-4">
          {/* TOP BANNER: MP BOARD / RAJYA SHIKSHA KENDRA (RSKMP) NURSERY–8th BLUEPRINT & RULES CONTROL */}
          <div className="rounded-2xl border-2 border-[#0B1D51] bg-gradient-to-br from-[#0B1D51] via-[#132a6e] to-[#0018A8] text-white p-4 shadow-md space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10.5px] font-black uppercase tracking-wide">
                  🏛️ MP Board · मध्य प्रदेश राज्य शिक्षा केंद्र (RSKMP, भोपाल)
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight">
                  {lang === 'hi'
                    ? 'कक्षा नर्सरी से 8वीं — राज्य शिक्षा केंद्र ब्लूप्रिंट, मूल्यांकन एवं मार्कशीट नियम मॉड्यूल'
                    : 'Nursery to Class 8 — MP Rajya Shiksha Kendra (RSKMP) Blueprint & Marksheet Rules Module'}
                </h2>
                <p className="text-xs text-blue-100">
                  {rskClassRule.tierNameHi} ({rskClassRule.classesLabel}) ·{' '}
                  <strong className="text-amber-300">{rskClassRule.promotionPolicyHi}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRskRegulations((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold cursor-pointer"
                >
                  {showRskRegulations
                    ? '▲ RSK नियम व मार्कशीट तालिका छुपाएं'
                    : '📜 RSK नियम, ग्रेडिंग व मार्कशीट रूल्स देखें'}
                </button>
                <button
                  type="button"
                  onClick={handleApplyRskRulesToErp}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer shadow-sm"
                >
                  ✅ पूरे ERP में RSK MP नियम व ग्रेडिंग लागू करें
                </button>
              </div>
            </div>

            {/* RSK MP Quick Blueprint Pattern Selector Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-white/10 rounded-xl p-3 border border-white/15">
              <div className="md:col-span-3">
                <label className="block text-[10.5px] font-bold text-blue-100 mb-1">
                  1. कक्षा चुनें (Nursery – Class 8)
                </label>
                <select
                  value={qpClass}
                  onChange={(e) => {
                    const nextCls = e.target.value;
                    const tier = detectRskClassTier(nextCls);
                    setQpClass(nextCls);
                    if (tier.tierId === 'PRE_PRIMARY') {
                      setRskPatternId('PRE_PRIMARY_50');
                    } else if (rskPatternId === 'PRE_PRIMARY_50') {
                      setRskPatternId('ANNUAL_60');
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-white text-slate-900 text-xs font-extrabold border border-white/40"
                >
                  {classList.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[10.5px] font-bold text-blue-100 mb-1">
                  2. RSK MP परीक्षा ब्लूप्रिंट पैटर्न चुनें
                </label>
                <select
                  value={rskPatternId}
                  onChange={(e) => setRskPatternId(e.target.value as RskExamPatternId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white text-slate-900 text-xs font-extrabold border border-white/40"
                >
                  {(Object.keys(RSK_BLUEPRINT_TEMPLATES) as RskExamPatternId[]).map((pid) => (
                    <option key={pid} value={pid}>
                      {RSK_BLUEPRINT_TEMPLATES[pid].titleHi}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10.5px] font-bold text-blue-100 mb-1">
                  3. विषय (Assigned / Exam Subject)
                </label>
                <select
                  value={
                    activeClassSubjects.some((s) => s.name === qpSubject)
                      ? qpSubject
                      : activeClassSubjects[0]?.name || qpSubject
                  }
                  onChange={(e) => setQpSubject(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white text-slate-900 text-xs font-extrabold border border-white/40"
                >
                  {activeClassSubjects.map((sub) => (
                    <option key={sub.name} value={sub.name}>
                      {sub.name} {sub.source === 'EXAM' ? '(Exam)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={() => handleGenerateRskBlueprintPaper(qpClass, qpSubject, rskPatternId)}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer shadow-sm"
                >
                  ⚡ 1-Click 3 सेट (Set-A, B, C) बनाएं
                </button>
              </div>
            </div>

            {/* Live Blueprint Compliance Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
              {rskCompliance.sectionSummary.map((sec) => (
                <div
                  key={sec.sectionCode}
                  className={`rounded-lg px-2.5 py-1.5 border ${
                    sec.isExact
                      ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-100'
                      : 'bg-amber-500/20 border-amber-300/60 text-amber-100'
                  }`}
                >
                  <div className="font-black flex items-center justify-between">
                    <span>खंड {sec.sectionCode}</span>
                    <span>{sec.isExact ? '✅' : '⚠️'}</span>
                  </div>
                  <div className="text-[10px] font-mono">
                    प्र.: {sec.actualCount}/{sec.targetCount} · अंक: {sec.actualMarks}/{sec.targetMarks}
                  </div>
                </div>
              ))}
              <div
                className={`rounded-lg px-2.5 py-1.5 border ${
                  rskCompliance.isFullyCompliant
                    ? 'bg-emerald-500/30 border-emerald-300 text-white'
                    : 'bg-rose-500/25 border-rose-300/60 text-rose-100'
                }`}
              >
                <div className="font-black">कुल RSK मानक</div>
                <div className="text-[10px] font-mono">
                  {rskCompliance.totalActualQuestions}/{rskCompliance.totalTargetQuestions} प्र. ·{' '}
                  {rskCompliance.totalActualMarks}/{rskCompliance.totalTargetMarks} अंक
                </div>
              </div>
            </div>
          </div>

          {/* COLLAPSIBLE OFFICIAL MP RAJYA SHIKSHA KENDRA RULES & MARKSHEET REGULATIONS DRAWER */}
          {showRskRegulations && (
            <div className="bg-white rounded-2xl border-2 border-indigo-200 p-4 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div>
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    📜 मध्य प्रदेश राज्य शिक्षा केंद्र (RSKMP, भोपाल) — कक्षा नर्सरी से 8वीं आधिकारिक नियम, ब्लूप्रिंट एवं मार्कशीट गाइडलाइन्स
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    वार्षिक मूल्यांकन: 60 अंक लिखित + 20 अंक प्रोजेक्ट कार्य + 20 अंक अर्धवार्षिक = 100 अंक प्रति विषय (33% न्यूनतम उत्तीर्णांक)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRskRegulations(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  बंद करें ✕
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Class-wise Evaluation & Passing Rules Table */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-[#0B1D51]">
                    1. कक्षावार अंक-विभाजन एवं उत्तीर्ण नियम (Nursery to Class 8)
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 font-extrabold">
                          <th className="py-2 px-2.5 border-b">कक्षा स्तर</th>
                          <th className="py-2 px-2 border-b text-center">लिखित</th>
                          <th className="py-2 px-2 border-b text-center">प्रोजेक्ट</th>
                          <th className="py-2 px-2 border-b text-center">अर्धवार्षिक</th>
                          <th className="py-2 px-2 border-b text-center">कुल</th>
                          <th className="py-2 px-2.5 border-b">RSK नियम</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Object.values(RSK_CLASS_EVALUATION_RULES).map((r) => (
                          <tr
                            key={r.tierId}
                            className={r.tierId === rskClassRule.tierId ? 'bg-blue-50/70' : ''}
                          >
                            <td className="py-2 px-2.5 font-bold text-slate-900">
                              {r.classesLabel}
                              <span className="block text-[9.5px] font-normal text-slate-500">
                                {r.timeAllowedHi}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold">
                              {r.writtenMax}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold">
                              {r.projectMax}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold">
                              {r.halfYearlyWeight}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-black text-[#0018A8]">
                              {r.grandTotalMax}
                            </td>
                            <td className="py-2 px-2.5 text-[10px] text-slate-700">
                              {r.reExamRuleHi}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 2. Official RSK MP 8-Point Grading Scale + Blueprint Matrix */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-black text-[#0B1D51]">
                      2. राज्य शिक्षा केंद्र (RSKMP) आधिकारिक ग्रेडिंग स्केल (Marksheet Grade Table)
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                      {RSK_MP_GRADE_SCALE.map((g) => (
                        <div
                          key={g.grade}
                          className={`p-2 rounded-lg border ${
                            g.statusTag === 'RE_EXAM'
                              ? 'bg-rose-50 border-rose-200 text-rose-900'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between font-black">
                            <span className="text-sm">{g.grade}</span>
                            <span className="font-mono text-[10px]">
                              {g.minPct}–{g.maxPct}%
                            </span>
                          </div>
                          <div className="text-[9.5px] mt-0.5 leading-tight">{g.remarkHi}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3. Question Paper Blueprint Table */}
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-black text-[#0B1D51]">
                      3. चयनित ब्लूप्रिंट संरचना: {rskCompliance.blueprint.titleHi}
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800 font-extrabold">
                            <th className="py-1.5 px-2 border-b">प्रश्न प्रकार</th>
                            <th className="py-1.5 px-2 border-b text-center">क्रमांक</th>
                            <th className="py-1.5 px-2 border-b text-center">प्रश्न × अंक</th>
                            <th className="py-1.5 px-2 border-b text-right">कुल अंक</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rskCompliance.blueprint.sections.map((s) => (
                            <tr key={s.id}>
                              <td className="py-1.5 px-2 font-semibold text-slate-900">
                                {s.titleHi}
                                <span className="block text-[9.5px] text-slate-500">
                                  शब्द सीमा: {s.wordLimitHi}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-center font-mono">
                                {s.questionRangeLabel}
                              </td>
                              <td className="py-1.5 px-2 text-center font-mono">
                                {s.questionCount} × {s.marksPerQuestion}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-black text-[#0018A8]">
                                {s.totalMarks}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-blue-50 font-black">
                            <td className="py-1.5 px-2">कुल योग (Total Written)</td>
                            <td className="py-1.5 px-2 text-center font-mono">
                              {rskCompliance.blueprint.totalQuestions} प्रश्न
                            </td>
                            <td className="py-1.5 px-2 text-center text-[10px]">
                              सरल {rskCompliance.blueprint.difficultySplit.easyPct}% · औसत{' '}
                              {rskCompliance.blueprint.difficultySplit.averagePct}% · कठिन{' '}
                              {rskCompliance.blueprint.difficultySplit.difficultPct}%
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono text-[#D90429]">
                              {rskCompliance.blueprint.maxMarks} अंक
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Co-Scholastic & Personal-Social Qualities strip */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 text-[11px]">
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200">
                  <p className="font-black text-amber-950 mb-1">
                    ⭐ सह-शैक्षिक क्षेत्र (Co-Scholastic Areas — ग्रेड A+ से C):
                  </p>
                  <p className="text-slate-700">
                    {RSK_MP_CO_SCHOLASTIC_AREAS.coScholastic.map((x) => x.hi).join(' • ')}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <p className="font-black text-emerald-950 mb-1">
                    🌟 व्यक्तिगत-सामाजिक गुण (Personal-Social Qualities — ग्रेड A+ से C):
                  </p>
                  <p className="text-slate-700">
                    {RSK_MP_CO_SCHOLASTIC_AREAS.personalSocial.map((x) => x.hi).join(' • ')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* WORKSPACE SWITCHER: QUESTION PAPER 3-SET MAKER vs 54-QUESTION BANK MANAGER */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-2 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQpWorkspaceMode('PAPER_MAKER')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                  qpWorkspaceMode === 'PAPER_MAKER'
                    ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51] shadow-sm'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>📄 प्रश्न-पत्र व 3 सेट मेकर (Set-A, Set-B, Set-C)</span>
              </button>
              <button
                type="button"
                onClick={() => setQpWorkspaceMode('QUESTION_BANK')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                  qpWorkspaceMode === 'QUESTION_BANK'
                    ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
                    : 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  🏦 कक्षा व विषय-वार प्रश्न बैंक (54 प्रश्न: 10 MCQ + 10 रिक्त स्थान + 12 Short + 12 Medium + 10 Long)
                </span>
              </button>
            </div>
            <span className="text-[11px] font-bold text-slate-600 px-2">
              चयनित: <strong className="text-[#0B1D51]">{qpClass} — {qpSubject}</strong>
            </span>
          </div>

          {/* VIEW A: CLASS & SUBJECT 54-QUESTION BANK MANAGER */}
          {qpWorkspaceMode === 'QUESTION_BANK' && (
            <QuestionBankManagerPanel
              lang={lang}
              schoolName={
                coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'
              }
              schoolLogo={schoolLogo}
              activeSession={activeSession}
              classes={classList}
              getAssignedSubjectsForClass={getAssignedSubjectsForClass}
              selectedClass={qpClass}
              selectedSubject={qpSubject}
              onSelectClass={(nextCls) => {
                setQpClass(nextCls);
                const tier = detectRskClassTier(nextCls);
                if (tier.tierId === 'PRE_PRIMARY') {
                  setRskPatternId('PRE_PRIMARY_50');
                } else if (rskPatternId === 'PRE_PRIMARY_50') {
                  setRskPatternId('ANNUAL_60');
                }
              }}
              onSelectSubject={setQpSubject}
              bankStore={questionBankStore}
              onSaveBank={handleSaveQuestionBank}
              onGenerate3SetPaperFromBank={handleGenerate3SetPaperFromBank}
              onPushSingleQuestionToPaper={handlePushSingleBankQuestionToPaper}
              teachers={coreDirectory.teachers || []}
              staffAssignments={questionBankStaffAssignments}
              onAssignBankToStaff={handleAssignQuestionBankToStaff}
              onRevokeStaffAssignment={handleRevokeQuestionBankStaffAssignment}
              onSendBankAsHomeworkToStudents={handleSendQuestionBankAsHomework}
            />
          )}

          {/* VIEW B: MAIN QUESTION PAPER BUILDER + LIVE A4 3-SET PREVIEW */}
          {qpWorkspaceMode === 'PAPER_MAKER' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Builder Panel */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {lang === 'hi'
                      ? '📝 स्मार्ट द्विभाषी प्रश्न-पत्र निर्माता'
                      : '📝 Smart Bilingual Question Paper Maker'}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {lang === 'hi'
                      ? 'RSK MP ब्लूप्रिंट के अनुसार विषय लोड करें, प्रश्न संपादित/जोड़ें और A4 पेपर प्रिंट/PDF/JPEG निकालें।'
                      : 'Load MP RSK blueprint templates, edit/add questions, and export A4 Print, PDF, or HD JPEG.'}
                  </p>
                </div>
              </div>

              {/* 1-Click Ready-Made Subject Presets */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700">
                  {lang === 'hi'
                    ? '1-Click RSK ब्लूप्रिंट विषय टेम्पलेट लोड करें:'
                    : '1-Click Load RSK Blueprint Subject Template:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['Mathematics', 'Hindi', 'English', 'Science', 'Social Science'].map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => handleLoadSubjectPreset(subj)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                        qpSubject === subj
                          ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                      }`}
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'परीक्षा का नाम (Exam Heading)' : 'Examination Title'}
                  </label>
                  <input
                    type="text"
                    value={qpExamType}
                    onChange={(e) => setQpExamType(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'विषय (Subject)' : 'Subject'}
                  </label>
                  <input
                    type="text"
                    value={qpSubject}
                    onChange={(e) => setQpSubject(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'समय (Time Allowed)' : 'Time Allowed'}
                  </label>
                  <input
                    type="text"
                    value={qpTimeAllowed}
                    onChange={(e) => setQpTimeAllowed(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'लिखित पूर्णांक (Written M.M.)' : 'Written Max Marks'}
                  </label>
                  <input
                    type="number"
                    value={qpMaxMarks}
                    onChange={(e) => setQpMaxMarks(Number(e.target.value || 60))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'परीक्षा दिनांक' : 'Exam Date'}
                  </label>
                  <input
                    type="date"
                    value={qpDate}
                    onChange={(e) => setQpDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Blueprint Print Toggle */}
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs font-bold text-[#0B1D51] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeRskBlueprintOnPaper}
                  onChange={(e) => setIncludeRskBlueprintOnPaper(e.target.checked)}
                  className="rounded accent-[#0018A8]"
                />
                <span>
                  प्रश्न-पत्र पर म.प्र. राज्य शिक्षा केंद्र (RSKMP) ब्लूप्रिंट व अंक-विभाजन सारणी दिखाएं
                </span>
              </label>

              {/* Add Question Form */}
              <form
                onSubmit={handleAddQuestion}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <p className="text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi' ? '+ नया प्रश्न जोड़ें (Add New Question)' : '+ Add New Question'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      {lang === 'hi' ? 'खंड (RSK Section)' : 'RSK Section'}
                    </label>
                    <select
                      value={newQSection}
                      onChange={(e) => {
                        const sec = e.target.value as 'A' | 'B' | 'C' | 'D';
                        setNewQSection(sec);
                        setNewQMarks(sec === 'A' ? 1 : sec === 'B' ? 2 : sec === 'C' ? 3 : 5);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                    >
                      <option value="A">खंड अ — वस्तुनिष्ठ / MCQ / रिक्त स्थान (1 अंक)</option>
                      <option value="B">खंड ब — अति लघु उत्तरीय (2 अंक)</option>
                      <option value="C">खंड स — लघु उत्तरीय (3 अंक)</option>
                      <option value="D">खंड द — दीर्घ उत्तरीय (5 अंक)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      {lang === 'hi' ? 'अंक (Marks)' : 'Marks'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={newQMarks}
                      onChange={(e) => setNewQMarks(Number(e.target.value || 1))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    {lang === 'hi' ? 'प्रश्न (हिन्दी में)' : 'Question (in Hindi)'}
                  </label>
                  <textarea
                    rows={2}
                    value={newQHi}
                    onChange={(e) => setNewQHi(e.target.value)}
                    placeholder="यहाँ हिन्दी में प्रश्न लिखें..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    {lang === 'hi' ? 'प्रश्न (English में - वैकल्पिक)' : 'Question (in English - Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={newQEn}
                    onChange={(e) => setNewQEn(e.target.value)}
                    placeholder="Type question in English (optional)..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {lang === 'hi'
                      ? activePaperSet === 'A'
                        ? 'प्रश्न जोड़ें (तीनों सेट में सिंक होगा)'
                        : `केवल SET-${activePaperSet} में प्रश्न जोड़ें`
                      : `Add Question to SET-${activePaperSet}`}
                  </span>
                </button>
              </form>

              {/* Export / Save Action Buttons (Cloud Save + Print + PDF + HD JPEG for Single or All 3 Sets) */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSaveQuestionPaper}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>{lang === 'hi' ? 'तीनों सेट सेव करें' : 'Save All 3 Sets'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (questionPaperPrintRef.current) {
                        const tag = previewAllThreeSets ? 'ALL_3_SETS_A_B_C' : `SET-${activePaperSet}`;
                        printElementWithStyles(
                          questionPaperPrintRef.current,
                          `RSK_MP_Question_Paper_${qpClass}_${qpSubject}_${tag}`
                        );
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0B1D51] hover:bg-slate-900 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    <span>
                      {previewAllThreeSets
                        ? lang === 'hi'
                          ? 'तीनों सेट A4 प्रिंट'
                          : 'Print All 3 Sets'
                        : lang === 'hi'
                        ? `SET-${activePaperSet} प्रिंट करें`
                        : `Print SET-${activePaperSet}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={qpDownloadingFormat !== null}
                    onClick={async () => {
                      if (!questionPaperPrintRef.current) return;
                      setQpDownloadingFormat('PDF');
                      try {
                        const tag = previewAllThreeSets ? 'ALL_3_SETS_A_B_C' : `SET-${activePaperSet}`;
                        await saveElementToPdf(
                          questionPaperPrintRef.current,
                          `RSK_MP_Question_Paper_${qpClass}_${qpSubject}_${tag}`
                        );
                      } finally {
                        setQpDownloadingFormat(null);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#D90429] hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {qpDownloadingFormat === 'PDF'
                        ? 'PDF बन रहा...'
                        : previewAllThreeSets
                        ? 'तीनों सेट PDF'
                        : `SET-${activePaperSet} PDF`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={qpDownloadingFormat !== null}
                    onClick={async () => {
                      setQpDownloadingFormat('JPEG');
                      try {
                        if (previewAllThreeSets) {
                          for (const code of ['A', 'B', 'C'] as const) {
                            const node = setSheetRefs.current[code];
                            if (node) {
                              await saveElementToJpeg(
                                node,
                                `RSK_MP_Question_Paper_${qpClass}_${qpSubject}_SET-${code}`
                              );
                            }
                          }
                        } else if (questionPaperPrintRef.current) {
                          await saveElementToJpeg(
                            questionPaperPrintRef.current,
                            `RSK_MP_Question_Paper_${qpClass}_${qpSubject}_SET-${activePaperSet}`
                          );
                        }
                      } finally {
                        setQpDownloadingFormat(null);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {qpDownloadingFormat === 'JPEG'
                        ? 'JPEG बन रहा...'
                        : previewAllThreeSets
                        ? 'तीनों सेट HD JPEG'
                        : `SET-${activePaperSet} HD JPEG`}
                    </span>
                  </button>
                </div>

                {!previewAllThreeSets && (
                  <button
                    type="button"
                    onClick={() => setPreviewAllThreeSets(true)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-[#0B1D51] border border-amber-300 text-xs font-black cursor-pointer"
                  >
                    📑 तीनों सेट (Set-A + Set-B + Set-C) एक साथ देखें व प्रिंट/डाउनलोड करें
                  </button>
                )}
              </div>

              {/* Saved Question Papers Library */}
              {savedPapers.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <p className="text-xs font-extrabold text-slate-800">
                    📚 सेव किए गए प्रश्न-पत्र ({savedPapers.length})
                  </p>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {savedPapers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedPaper(p)}
                          className="text-left flex-1 min-w-0 cursor-pointer hover:text-[#0018A8]"
                        >
                          <div className="font-bold text-slate-900 truncate">{p.title}</div>
                          <div className="text-[10px] text-slate-500">
                            {p.questions.length} प्रश्न · {p.maxMarks} अंक · {p.examDate} · Set A/B/C
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedPaper(p.id)}
                          className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer shrink-0"
                          title="हटाएं"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Live A4 Question Paper Preview with Set-A / Set-B / Set-C Switcher */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3 overflow-x-auto">
              {/* 3-SET CONTROL BAR (SET-A, SET-B, SET-C, ALL 3 SETS + RESHUFFLE) */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['A', 'B', 'C'] as const).map((code) => {
                    const isActive = !previewAllThreeSets && activePaperSet === code;
                    const badgeDesc =
                      code === 'A' ? 'मूल क्रम' : code === 'B' ? 'बदला क्रम' : 'तीसरा क्रम';
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setPreviewAllThreeSets(false);
                          setActivePaperSet(code);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer transition-all ${
                          isActive
                            ? code === 'A'
                              ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51] shadow-xs'
                              : code === 'B'
                              ? 'bg-[#B91C1C] text-white border-[#B91C1C] shadow-xs'
                              : 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        SET - {code}{' '}
                        <span className="text-[10px] font-bold opacity-85">({badgeDesc})</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setPreviewAllThreeSets((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer transition-all ${
                      previewAllThreeSets
                        ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                        : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                    }`}
                  >
                    📑 तीनों सेट एक साथ (A+B+C)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRegenerateThreeSets}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold cursor-pointer shadow-2xs"
                  title="Set-A के प्रश्नों से Set-B और Set-C का नया अलग क्रम तैयार करें"
                >
                  🔀 नया क्रम बनाएं (Shuffle B &amp; C)
                </button>
              </div>

              {/* Printable Container (Single Set or All 3 Sets with clean A4 Page Breaks) */}
              <div ref={questionPaperPrintRef} className="space-y-8">
                {(previewAllThreeSets
                  ? (['A', 'B', 'C'] as const)
                  : ([activePaperSet] as const)
                ).map((setCode, setIdx, arr) => {
                  const setQuestions = qpSets[setCode];
                  const setMarksTotal = setQuestions.reduce((s, q) => s + Number(q.marks || 0), 0);
                  const setAccentClass =
                    setCode === 'A'
                      ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                      : setCode === 'B'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-emerald-800 text-white border-emerald-800';

                  return (
                    <div
                      key={setCode}
                      ref={(el) => {
                        setSheetRefs.current[setCode] = el;
                      }}
                      style={
                        previewAllThreeSets && setIdx < arr.length - 1
                          ? { pageBreakAfter: 'always', breakAfter: 'page' }
                          : undefined
                      }
                      className="relative overflow-hidden min-w-[640px] bg-white border-2 border-slate-900 p-6 text-slate-900 space-y-4"
                    >
                      {/* School Logo Watermark on every Question Paper Sheet (SET-A / SET-B / SET-C) */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                      >
                        <img
                          src={schoolLogo}
                          alt=""
                          className="w-80 h-80 object-contain opacity-[0.08]"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Exam Paper Header with Prominent Official MP Board SET Badge */}
                      <div className="relative z-10 border-b-2 border-slate-900 pb-3 space-y-1">
                        <div className="flex items-start justify-between gap-3">
                          <img
                            src={schoolLogo}
                            alt="School Crest"
                            className="w-12 h-12 object-contain shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="flex-1 text-center">
                            <h2 className="text-lg font-black uppercase tracking-tight text-slate-950">
                              {coreDirectory.settings.schoolName ||
                                'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                            </h2>
                            <p className="text-[11px] font-extrabold text-[#0B1D51]">
                              म.प्र. बोर्ड / राज्य शिक्षा केंद्र (भोपाल) पाठ्यक्रम एवं ब्लूप्रिंट आधारित मूल्यांकन
                            </p>
                            <p className="text-xs font-bold text-slate-700">
                              {qpExamType} • शैक्षणिक सत्र (Session): {activeSession}
                            </p>
                          </div>
                          {/* Bold Official Exam Set Box (SET-A / SET-B / SET-C) */}
                          <div
                            className={`shrink-0 rounded-lg border-2 px-3 py-1.5 text-center shadow-2xs ${setAccentClass}`}
                          >
                            <div className="text-[8.5px] font-bold uppercase tracking-widest opacity-90">
                              PAPER CODE
                            </div>
                            <div className="text-base font-black tracking-wider leading-tight">
                              SET - {setCode}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-2 pt-2 text-xs font-bold border-t border-slate-300 mt-2">
                          <div className="text-left">कक्षा (Class): {qpClass}</div>
                          <div className="text-center">विषय: {qpSubject}</div>
                          <div className="text-center font-black text-[#0B1D51]">
                            सेट (Set): SET - {setCode}
                          </div>
                          <div className="text-center">समय: {qpTimeAllowed}</div>
                          <div className="text-right font-mono">
                            पूर्णांक: {qpMaxMarks} (योग: {setMarksTotal})
                          </div>
                        </div>
                      </div>

                      {/* Roll No Box & General Instructions */}
                      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 bg-slate-50/90 border border-slate-300 rounded-lg p-2.5 text-[11px]">
                        <div className="space-y-0.5 flex-1">
                          <p className="font-extrabold text-slate-900">
                            सामान्य निर्देश (General Instructions):
                          </p>
                          <p className="whitespace-pre-line text-slate-700">{qpInstructionsHi}</p>
                        </div>
                        <div className="border border-slate-400 rounded px-3 py-1.5 bg-white/95 font-mono text-xs font-bold shrink-0 space-y-1">
                          <div>विद्यार्थी रोल नं. (Roll No.): ______________</div>
                          <div className="flex items-center justify-between gap-3 text-[10px] text-slate-700">
                            <span>दिनांक: {qpDate}</span>
                            <span className="font-black text-[#0B1D51]">सेट कोड: SET-{setCode}</span>
                          </div>
                        </div>
                      </div>

                      {/* Optional Official RSK MP Blueprint Matrix Strip */}
                      {includeRskBlueprintOnPaper && (
                        <div className="relative z-10 border border-slate-400 rounded-lg overflow-hidden text-[10px]">
                          <div className="bg-slate-800 text-white px-2.5 py-1 font-extrabold flex items-center justify-between">
                            <span>
                              म.प्र. राज्य शिक्षा केंद्र (RSKMP) अंक-विभाजन ब्लूप्रिंट ({rskClassRule.classesLabel}) · SET-{setCode}
                            </span>
                            <span>
                              वार्षिक कुल: लिखित {rskClassRule.writtenMax} + प्रोजेक्ट {rskClassRule.projectMax}
                              {rskClassRule.halfYearlyWeight > 0
                                ? ` + अर्धवार्षिक ${rskClassRule.halfYearlyWeight}`
                                : ''}{' '}
                              = {rskClassRule.grandTotalMax} अंक
                            </span>
                          </div>
                          <div className="grid grid-cols-5 divide-x divide-slate-300 bg-slate-50 text-center">
                            {rskCompliance.blueprint.sections.map((sec) => (
                              <div key={sec.id} className="p-1.5">
                                <div className="font-bold text-slate-900 truncate">
                                  {sec.questionRangeLabel}
                                </div>
                                <div className="text-[9px] text-slate-600 truncate">
                                  {sec.titleHi.split(' (')[0]}
                                </div>
                                <div className="font-mono font-black text-[#0018A8]">
                                  {sec.questionCount}×{sec.marksPerQuestion} = {sec.totalMarks} अंक
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Questions Grouped by Sections A, B, C, D with Official Continuous RSK Numbering (Q.1 – Q.26) */}
                      <div className="relative z-10 space-y-4">
                        {(() => {
                          let runningQuestionNo = 0;
                          return (['A', 'B', 'C', 'D'] as const).map((sec) => {
                            const secQuestions = setQuestions.filter((q) => q.section === sec);
                            if (secQuestions.length === 0) return null;
                            const secMarksSum = secQuestions.reduce(
                              (s, q) => s + Number(q.marks || 0),
                              0
                            );
                            const secTitles: Record<'A' | 'B' | 'C' | 'D', string> = {
                              A: `खंड - अ : वस्तुनिष्ठ प्रश्न — बहुविकल्पीय एवं रिक्त स्थान (Section A — Objective) [${secMarksSum} अंक]`,
                              B: `खंड - ब : अति लघु उत्तरीय प्रश्न (Section B — Very Short Answer) [${secMarksSum} अंक]`,
                              C: `खंड - स : लघु उत्तरीय प्रश्न (Section C — Short Answer) [${secMarksSum} अंक]`,
                              D: `खंड - द : दीर्घ उत्तरीय प्रश्न (Section D — Long Answer) [${secMarksSum} अंक]`,
                            };
                            return (
                              <div key={sec} className="space-y-2">
                                <div className="bg-slate-100 border-y border-slate-400 px-3 py-1 text-xs font-extrabold text-slate-900">
                                  {secTitles[sec]}
                                </div>
                                <div className="space-y-2.5 px-1">
                                  {secQuestions.map((q) => {
                                    runningQuestionNo += 1;
                                    const qDisplayNo = runningQuestionNo;
                                    return (
                                      <div
                                        key={q.id}
                                        className="flex items-start justify-between gap-3 text-xs border-b border-dotted border-slate-200 pb-2"
                                      >
                                        <div className="space-y-0.5 flex-1">
                                          <p className="font-bold text-slate-900">
                                            प्र. {qDisplayNo}. {q.questionHi}
                                          </p>
                                          {q.questionEn && q.questionEn !== q.questionHi && (
                                            <p className="text-slate-700 italic pl-4">
                                              {q.questionEn}
                                            </p>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="font-mono font-extrabold text-slate-900">
                                            [{q.marks} अंक]
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRemoveQuestionFromSet(setCode, q.id)
                                            }
                                            className="no-print text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                                            title={`SET-${setCode} से हटाएं`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>

                      <div className="relative z-10 pt-4 border-t border-slate-400 text-center text-[11px] font-bold text-slate-600">
                        *** समाप्त (End of SET - {setCode}) •{' '}
                        {coreDirectory.settings.schoolName ||
                          'Madani Memorial Public School, Nagora'}{' '}
                        ***
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* ========================================================================
          SUB-TAB 4: QR DOCUMENT VERIFICATION & DIGITAL STUDENT GATE PASS
      ======================================================================== */}
      {activeSubTab === 'qr_gatepass' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Instant QR / Document Verification Console */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>
                  {lang === 'hi'
                    ? 'आधिकारिक दस्तावेज़ एवं QR सत्यापन केंद्र'
                    : 'Official Document & QR Verification Center'}
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'प्रवेश क्रमांक (Adm No), TC नंबर, फीस रसीद नंबर या प्रमाण-पत्र क्रमांक डालकर तुरंत सत्यता जाँचें।'
                  : 'Enter any Admission No, TC No, Fee Receipt No, or Certificate Ref No to verify records instantly.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={verifyCodeInput}
                onChange={(e) => setVerifyCodeInput(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'उदा: ADM-101, RCPT-1, MMPS/CERT/2026/101 या 9-अंकीय समग्र ID...'
                    : 'e.g. ADM-101, RCPT-1, MMPS/CERT/2026/101 or 9-digit Samagra ID...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:outline-none focus:border-[#0018A8]"
              />
              {activeStudents[0] && (
                <button
                  type="button"
                  onClick={() => setVerifyCodeInput(activeStudents[0].admissionNo)}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  {lang === 'hi' ? 'डेमो टेस्ट' : 'Test Sample'}
                </button>
              )}
            </div>

            {verificationResult && (
              <div className="rounded-xl border p-4 space-y-2">
                {verificationResult.type === 'NOT_FOUND' ? (
                  <div className="text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'कोई मिलान नहीं मिला। कृपया सही प्रवेश क्रमांक / रसीद नंबर / प्रमाण-पत्र क्रमांक दर्ज करें।'
                        : 'No matching official record found for this code.'}
                    </span>
                  </div>
                ) : verificationResult.type === 'STUDENT_VERIFIED' ||
                  verificationResult.type === 'TC_VERIFIED' ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-emerald-800 font-extrabold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {verificationResult.type === 'TC_VERIFIED'
                          ? '✅ VERIFIED TRANSFER CERTIFICATE (TC RECORD)'
                          : '✅ VERIFIED BONAFIDE STUDENT RECORD'}
                      </span>
                      <span className="font-mono">{verificationResult.student.admissionNo}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-slate-800">
                      <p>
                        <strong>विद्यार्थी:</strong> {verificationResult.student.firstName}{' '}
                        {verificationResult.student.lastName}
                      </p>
                      <p>
                        <strong>कक्षा:</strong> {verificationResult.student.className} (
                        {verificationResult.student.section})
                      </p>
                      <p>
                        <strong>पिता का नाम:</strong> {verificationResult.student.fatherName || '—'}
                      </p>
                      <p>
                        <strong>माता का नाम:</strong> {verificationResult.student.motherName || '—'}
                      </p>
                      <p>
                        <strong>समग्र ID:</strong>{' '}
                        <span className="font-mono">{verificationResult.student.sssmId || '—'}</span>
                      </p>
                      <p>
                        <strong>स्थिति (Status):</strong>{' '}
                        <span className="font-bold text-emerald-700">
                          {verificationResult.student.status || 'ACTIVE'}
                        </span>
                      </p>
                    </div>
                  </div>
                ) : verificationResult.type === 'RECEIPT_VERIFIED' ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-emerald-800 font-extrabold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ✅ VERIFIED OFFICIAL FEE RECEIPT
                      </span>
                      <span className="font-mono">{verificationResult.receipt.receiptNo}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-slate-800">
                      <p>
                        <strong>विद्यार्थी:</strong> {verificationResult.receipt.studentName}
                      </p>
                      <p>
                        <strong>कक्षा:</strong> {verificationResult.receipt.className}
                      </p>
                      <p>
                        <strong>जमा राशि:</strong>{' '}
                        <span className="font-mono font-extrabold text-emerald-700">
                          {formatCurrency(verificationResult.receipt.amount)}
                        </span>
                      </p>
                      <p>
                        <strong>दिनांक व माध्यम:</strong> {verificationResult.receipt.paymentDate} (
                        {verificationResult.receipt.paymentMode})
                      </p>
                    </div>
                  </div>
                ) : verificationResult.type === 'CERTIFICATE_VERIFIED' &&
                  verificationResult.docLog ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-emerald-800 font-extrabold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ✅ VERIFIED ISSUED CERTIFICATE
                      </span>
                      <span className="font-mono">{verificationResult.docLog.refNo}</span>
                    </div>
                    <p>
                      <strong>प्रमाण-पत्र:</strong> {verificationResult.docLog.templateTitle}
                    </p>
                    <p>
                      <strong>विद्यार्थी:</strong> {verificationResult.docLog.recipientName} (
                      {verificationResult.docLog.recipientMeta})
                    </p>
                    <p>
                      <strong>जारी दिनांक:</strong> {verificationResult.docLog.issueDate}
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Right: Digital Student Early-Leave Gate Pass Generator */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#0018A8]" />
                <span>
                  {lang === 'hi'
                    ? 'फोटो व QR वाला डिजिटल छात्र गेट-पास (Student Gate Pass)'
                    : 'Digital Student Early-Leave Gate Pass'}
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'विद्यालय समय में अभिभावक के साथ बच्चे को घर भेजते समय आधिकारिक गेट-पास जारी करें व माता-पिता को WhatsApp अलर्ट भेजें।'
                  : 'Issue an official photo & QR gate pass when a parent picks up a child early, with 1-click WhatsApp confirmation.'}
              </p>
            </div>

            <form onSubmit={handleIssueStudentGatePass} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'छात्र / छात्रा चुनें (Select Student)' : 'Select Student'}
                </label>
                <select
                  value={selectedGatePassStudent?.id || ''}
                  onChange={(e) => setGatePassStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatStudentOptionLabel(s, { includeRoll: true })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'साथ जाने वाले अभिभावक का नाम' : 'Accompanying Guardian'}
                  </label>
                  <input
                    type="text"
                    required
                    value={gatePassParentName}
                    onChange={(e) => setGatePassParentName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'छात्र से संबंध' : 'Relation'}
                  </label>
                  <select
                    value={gatePassRelation}
                    onChange={(e) => setGatePassRelation(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="पिता (Father)">पिता (Father)</option>
                    <option value="माता (Mother)">माता (Mother)</option>
                    <option value="भाई / बहन (Brother/Sister)">भाई / बहन (Sibling)</option>
                    <option value="दादा / चाचा (Guardian)">दादा / चाचा (Guardian)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'मोबाइल नं. (10 अंक)' : 'Mobile No (10 digits)'}
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    required
                    value={gatePassPhone}
                    onChange={(e) => setGatePassPhone(sanitizeMobile10(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'जाने का कारण (Reason)' : 'Reason for Early Leave'}
                  </label>
                  <input
                    type="text"
                    value={gatePassReason}
                    onChange={(e) => setGatePassReason(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'प्रस्थान समय (Out Time)' : 'Out Time'}
                  </label>
                  <input
                    type="text"
                    value={gatePassTime}
                    onChange={(e) => setGatePassTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                <Clock className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'hi'
                    ? 'डिजिटल गेट-पास जारी करें (Issue Student Gate Pass)'
                    : 'Issue Digital Student Gate Pass'}
                </span>
              </button>
            </form>

            {lastIssuedGatePass && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <div
                  ref={gatePassPrintRef}
                  className="border-2 border-[#0B1D51] rounded-xl p-4 bg-white text-slate-900 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={schoolLogo}
                        alt="Logo"
                        className="w-10 h-10 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <p className="font-black text-[#0B1D51] text-sm uppercase">
                          {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                        </p>
                        <p className="text-[11px] font-extrabold text-[#D90429]">
                          STUDENT EARLY-LEAVE GATE PASS (छात्र निकास गेट-पास)
                        </p>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <p className="font-extrabold">Pass No: {lastIssuedGatePass.passNo}</p>
                      <p>
                        {lastIssuedGatePass.date} • {lastIssuedGatePass.outTime}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <p>
                      <strong>विद्यार्थी (Student):</strong> {lastIssuedGatePass.studentName}
                    </p>
                    <p>
                      <strong>कक्षा (Class):</strong> {lastIssuedGatePass.className}
                    </p>
                    <p>
                      <strong>साथ जाने वाले अभिभावक:</strong> {lastIssuedGatePass.personName} (
                      {lastIssuedGatePass.relationOrDesignation})
                    </p>
                    <p>
                      <strong>मोबाइल नं.:</strong>{' '}
                      <span className="font-mono font-bold">{lastIssuedGatePass.phone}</span>
                    </p>
                    <p className="col-span-2">
                      <strong>कारण (Reason):</strong> {lastIssuedGatePass.purpose}
                    </p>
                  </div>

                  <div className="flex items-end justify-between pt-3 border-t border-slate-200">
                    <QRCodeSVG
                      value={`GATEPASS:${lastIssuedGatePass.passNo}|STUDENT:${lastIssuedGatePass.studentName}|TIME:${lastIssuedGatePass.outTime}`}
                      size={44}
                    />
                    <span className="border-t border-slate-400 pt-1 px-3 font-bold">
                      अभिभावक हस्ताक्षर
                    </span>
                    <span className="border-t border-slate-400 pt-1 px-3 font-bold">
                      प्राचार्य / गेट प्रभारी
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (gatePassPrintRef.current) {
                        printElementWithStyles(
                          gatePassPrintRef.current,
                          `GatePass_${lastIssuedGatePass.passNo}`
                        );
                      }
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-amber-300" />
                    <span>{lang === 'hi' ? 'गेट-पास स्लिप प्रिंट करें' : 'Print Gate Pass Slip'}</span>
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      lastIssuedGatePass.phone,
                      `🛡️ *छात्र सुरक्षा गेट-पास सूचना — ${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\nगेट-पास क्र.: *${lastIssuedGatePass.passNo}*\nविद्यार्थी: *${lastIssuedGatePass.studentName}* (${lastIssuedGatePass.className})\nदिनांक व समय: *${lastIssuedGatePass.date} (${lastIssuedGatePass.outTime})*\nसाथ जाने वाले अभिभावक: *${lastIssuedGatePass.personName}* (${lastIssuedGatePass.relationOrDesignation})\nकारण: ${lastIssuedGatePass.purpose}\n\n— प्राचार्य, ${coreDirectory.settings.schoolName || 'MMPS Nagora'}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'अभिभावक को WhatsApp अलर्ट' : 'WhatsApp Parent Alert'}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          SUB-TAB 5: 1-CLICK WHATSAPP SMART PARENT BROADCAST CENTER
      ======================================================================== */}
      {activeSubTab === 'whatsapp_hub' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {lang === 'hi'
                    ? '💬 1-Click स्मार्ट WhatsApp अभिभावक संवाद केंद्र'
                    : '💬 1-Click Smart WhatsApp Parent Communication Center'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'hi'
                    ? 'छात्र के नाम, पिता के नाम, कक्षा और सटीक बकाया राशि के साथ 1-क्लिक में अभिभावक के WhatsApp पर आधिकारिक हिन्दी संदेश भेजें।'
                    : 'Send personalized official Hindi + English messages with student name, class, and exact fee/attendance details in 1 click.'}
                </p>
              </div>
            </div>

            {/* 5 Mode Selector Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'FEE_DUES', hi: '💰 बकाया फीस रिमाइंडर', en: '💰 Pending Fee Dues', icon: IndianRupee },
                { id: 'ABSENT_TODAY', hi: '🚨 आज अनुपस्थित छात्र अलर्ट', en: '🚨 Absent Today Alert', icon: AlertTriangle },
                { id: 'EXAM_ADMIT', hi: '📋 परीक्षा व प्रवेश-पत्र सूचना', en: '📋 Exam & Admit Card Notice', icon: Award },
                { id: 'HOMEWORK_DIARY', hi: '📚 दैनिक होमवर्क व डायरी', en: '📚 Daily Homework Diary', icon: BookOpen },
                { id: 'BIRTHDAY_WISH', hi: '🎂 आज जन्मदिन शुभकामना', en: '🎂 Today’s Birthday Wishes', icon: Cake },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setWaMode(m.id as WhatsAppMode)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                    waMode === m.id
                      ? 'bg-[#059669] text-white border-[#059669] shadow-2xs'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  {lang === 'hi' ? m.hi : m.en}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi' ? 'कक्षा फ़िल्टर (Class Filter)' : 'Filter by Class'}
                </label>
                <select
                  value={waClassFilter}
                  onChange={(e) => setWaClassFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="ALL">{lang === 'hi' ? 'सभी कक्षाएं (All Classes)' : 'All Classes'}</option>
                  {classList.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'अतिरिक्त कस्टम संदेश / होमवर्क नोट (संदेश में अपने-आप जुड़ जाएगा)'
                    : 'Optional Custom Note / Homework Instruction (auto-inserted in message)'}
                </label>
                <input
                  type="text"
                  value={waCustomNote}
                  onChange={(e) => setWaCustomNote(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'उदा: कल सुबह 9 बजे PTM बैठक है / कृपया कल तक शुल्क जमा करें...'
                      : 'e.g. PTM tomorrow at 9:00 AM / Please clear pending fee by Friday...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-extrabold text-slate-800">
              <span>
                {lang === 'hi'
                  ? `कुल चयनित छात्र: ${waTargetRows.length}`
                  : `Matching Students: ${waTargetRows.length}`}
              </span>
              <span className="text-emerald-700">
                {lang === 'hi'
                  ? `आज भेजे गए संदेश: ${Object.keys(sentWaIds).length}`
                  : `Messages Sent in Session: ${Object.keys(sentWaIds).length}`}
              </span>
            </div>

            {waTargetRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 font-semibold">
                {lang === 'hi'
                  ? 'इस श्रेणी में अभी कोई छात्र नहीं है (जैसे आज कोई अनुपस्थित छात्र या आज किसी का जन्मदिन नहीं है)।'
                  : 'No students match this filter right now.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                      <th className="px-3 py-2 text-left font-bold">Adm No</th>
                      <th className="px-3 py-2 text-left font-bold">
                        {lang === 'hi' ? 'विद्यार्थी व पिता का नाम' : 'Student & Father Name'}
                      </th>
                      <th className="px-3 py-2 text-left font-bold">
                        {lang === 'hi' ? 'कक्षा' : 'Class'}
                      </th>
                      <th className="px-3 py-2 text-left font-bold">
                        {lang === 'hi' ? 'मोबाइल नं.' : 'Mobile No'}
                      </th>
                      <th className="px-3 py-2 text-left font-bold">
                        {lang === 'hi' ? 'तैयार संदेश प्रीव्यू' : 'Personalized Message Preview'}
                      </th>
                      <th className="px-3 py-2 text-right font-bold">
                        {lang === 'hi' ? '1-Click WhatsApp' : 'Action'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {waTargetRows.slice(0, 80).map((row) => {
                      const validMob = isValidMobile10(row.cleanPhone);
                      const wasSent = Boolean(sentWaIds[row.student.id]);
                      return (
                        <tr key={row.student.id} className="hover:bg-emerald-50/30">
                          <td className="px-3 py-2.5 font-mono font-bold text-[#0018A8]">
                            {row.student.admissionNo}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-extrabold text-slate-900">{row.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              Father: {row.student.fatherName || '—'}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 font-semibold">{row.student.className}</td>
                          <td className="px-3 py-2.5 font-mono font-bold">
                            {validMob ? (
                              <span className="text-slate-900">{row.cleanPhone}</span>
                            ) : (
                              <span className="text-rose-600">
                                {row.student.guardianPhone || 'अधूरा नंबर'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 max-w-md">
                            <p className="text-[11px] text-slate-600 line-clamp-2 whitespace-pre-line">
                              {row.message}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {validMob ? (
                              <a
                                href={buildWhatsAppUrl(row.cleanPhone, row.message)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  setSentWaIds((prev) => ({ ...prev, [row.student.id]: true }))
                                }
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap ${
                                  wasSent
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    : 'bg-[#059669] hover:bg-emerald-700 text-white shadow-2xs'
                                }`}
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {wasSent
                                    ? lang === 'hi'
                                      ? '✓ पुनः भेजें'
                                      : '✓ Send Again'
                                    : lang === 'hi'
                                    ? 'WhatsApp भेजें'
                                    : 'Send WhatsApp'}
                                </span>
                              </a>
                            ) : (
                              <span className="text-[11px] font-bold text-rose-600">
                                {lang === 'hi' ? '10-अंक मोबाइल नहीं' : 'Invalid Mobile'}
                              </span>
                            )}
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
    </div>
  );
};
