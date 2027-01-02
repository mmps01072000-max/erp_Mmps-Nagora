import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Lock,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Eye,
  EyeOff,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  Loader2,
  User,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { Exam, Student } from '../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import {
  printElementWithStyles,
  printHtmlDocument,
  saveElementToJpeg,
  saveElementToPdf,
} from '../lib/printUtils';
import { escapeHtmlText } from '../lib/payoutSecurityUtils';
import {
  MARKSHEET_DESIGN_OPTIONS,
  MarksheetDesignId,
  MarksheetTemplateRenderer,
} from './MarksheetTemplateRenderer';
import {
  computeExamMarksheetSummary,
  computeStudentFeeSummary,
  DEFAULT_ONLINE_RESULT_CONFIG,
  evaluateStudentResultAccess,
  ExamMarksheetSummary,
  formatScheduledDateTime,
  getCountdownParts,
  getEffectivePublishedExams,
  getOfficialOnlineResultUrl,
  GRADING_SCALE_ROWS,
  groupPublishedExams,
  isRollOrAdmMatch,
  normalizeDobForMatch,
  normalizeOnlineResultConfig,
  ResultAccessReason,
  StudentFeeClearanceSummary,
} from '../lib/onlineResultUtils';

interface PublicResultPortalProps {
  onBackToWebsite: () => void;
}

type PortalTab = 'check' | 'verify' | 'merit' | 'help';

interface LookupResultState {
  status: 'ALLOWED' | 'WITHHELD' | 'NO_MARKS';
  student: Student;
  exam: Exam;
  feeSummary: StudentFeeClearanceSummary;
  accessReason: ResultAccessReason;
  adminRemark?: string;
  marksheet: ExamMarksheetSummary;
  classRank?: number;
  classTotalAppeared?: number;
}

const FAQS = [
  {
    qHi: 'मेरा ऑनलाइन रिजल्ट "Withheld (बकाया फीस)" क्यों दिखा रहा है?',
    aHi: 'विद्यालय के नियम अनुसार ऑनलाइन मार्कशीट डाउनलोड करने के लिए संपूर्ण फीस क्लियर होना आवश्यक है। फीस जमा करने या विशेष अनुमति के लिए विद्यालय कार्यालय से संपर्क करें — क्लियर होते ही इसी लिंक पर रिजल्ट तुरंत खुल जाएगा।',
    qEn: 'Why does my result show "Withheld (Pending Fees)"?',
    aEn: 'As per school policy, school fees must be cleared to view and download the online marksheet. Contact the school office to clear dues or request approval; once updated, your result unlocks immediately.',
  },
  {
    qHi: 'अगर जन्म तिथि या मोबाइल के अंतिम 4 अंक मैच न हों तो क्या करें?',
    aHi: 'कृपया अपने प्रवेश फॉर्म / स्कूल रिकॉर्ड के अनुसार सही जन्म तिथि (DD-MM-YYYY) या रजिस्टर्ड अभिभावक मोबाइल नंबर के अंतिम 4 अंक दर्ज करें। सुधार के लिए कार्यालय से संपर्क करें।',
    qEn: 'What if Date of Birth or Mobile last 4 digits do not match?',
    aEn: 'Enter the exact DOB (DD-MM-YYYY) or last 4 digits of the guardian phone number registered with the school. Contact the office if a record update is needed.',
  },
  {
    qHi: 'क्या यह ऑनलाइन मार्कशीट मान्य है और असली मार्कशीट कहाँ से मिलेगी?',
    aHi: 'यह ऑनलाइन कंप्यूटर-जनित अस्थायी (Provisional) अंकतालिका है जिसमें QR सत्यापन कोड दिया गया है। मूल (Original) प्रिंटेड अंकतालिका विद्यालय कार्यालय से वितरित की जाएगी।',
    qEn: 'Is this online marksheet valid? Where do I get the original copy?',
    aEn: 'This is a provisional computer-generated statement of marks with a QR verification ID. The original printed marksheet will be issued by the school office.',
  },
  {
    qHi: 'रिजल्ट में किसी विषय के अंक में त्रुटि लगे तो क्या करें?',
    aHi: 'ऑनलाइन रिजल्ट जारी होने के 7 कार्य दिवसों के भीतर विद्यालय कार्यालय में लिखित आवेदन देकर पुनः जांच (Re-verification) के लिए अनुरोध किया जा सकता है।',
    qEn: 'How can I request re-verification if I notice a marks discrepancy?',
    aEn: 'Submit a written application at the school office within 7 working days of result declaration for marks verification.',
  },
];

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export const PublicResultPortal: React.FC<PublicResultPortalProps> = ({
  onBackToWebsite,
}) => {
  const { coreDirectory, studentsData, financeData, academicOps, mediaCache, syncStatus } = useErp();

  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [activeTab, setActiveTab] = useState<PortalTab>('check');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const [selectedExamGroupKey, setSelectedExamGroupKey] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [marksheetDesign, setMarksheetDesign] =
    useState<MarksheetDesignId>('MP_RSKMP_OFFICIAL');
  const allowedMarksheetRef = useRef<HTMLDivElement | null>(null);
  const [rollOrAdm, setRollOrAdm] = useState('');
  const [verifyValue, setVerifyValue] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResultState | null>(null);
  const [showFullMarksheet, setShowFullMarksheet] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'PDF' | 'JPEG' | null>(null);

  // Marksheet Verify ID Lookup
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    found: boolean;
    message: string;
    detail?: {
      name: string;
      className: string;
      examName: string;
      rollNo: string;
      percentage: number;
      status: string;
      code: string;
    };
  } | null>(null);

  const settings = coreDirectory.settings;
  const docLogo = resolveDocumentLogo(settings, mediaCache);
  const schoolName = settings.schoolName || 'Madani Memorial Public School';
  const schoolAddress = settings.address || 'Nagora';
  const schoolPhone = settings.phone || '';
  const udiseCode = settings.uDiseCode || '';
  const affiliation = settings.affiliationBoard || 'MPBSE';

  const config = useMemo(
    () =>
      academicOps.onlineResultConfig
        ? normalizeOnlineResultConfig(academicOps.onlineResultConfig)
        : DEFAULT_ONLINE_RESULT_CONFIG,
    [academicOps.onlineResultConfig]
  );

  // Real-time 1-second ticker for live countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdown = useMemo(
    () => getCountdownParts(config.scheduledReleaseAt, nowMs),
    [config.scheduledReleaseAt, nowMs]
  );
  const isWaitingCountdown = Boolean(
    config.showCountdown && countdown.isScheduled && !countdown.isLive
  );
  const formattedSchedule = useMemo(
    () => formatScheduledDateTime(config.scheduledReleaseAt, lang),
    [config.scheduledReleaseAt, lang]
  );

  const { exams: publishedExams } = useMemo(
    () =>
      getEffectivePublishedExams(
        academicOps.exams || [],
        academicOps.examMarks || [],
        config,
        !isWaitingCountdown
      ),
    [academicOps.exams, academicOps.examMarks, config, isWaitingCountdown]
  );

  const groupedExams = useMemo(() => groupPublishedExams(publishedExams), [publishedExams]);

  const activeExamGroupKey = useMemo(() => {
    if (selectedExamGroupKey && groupedExams.some((g) => g.groupKey === selectedExamGroupKey)) {
      return selectedExamGroupKey;
    }
    return groupedExams[0]?.groupKey || '';
  }, [selectedExamGroupKey, groupedExams]);

  const activeExamGroup = useMemo(
    () => groupedExams.find((g) => g.groupKey === activeExamGroupKey) || null,
    [groupedExams, activeExamGroupKey]
  );

  const availableClasses = useMemo(() => {
    if (activeExamGroup && activeExamGroup.classNames.length > 0) {
      const orderMap = new Map<string, number>();
      (coreDirectory.classes || []).forEach((c, idx) => orderMap.set(c.name, idx));
      return [...activeExamGroup.classNames].sort((a, b) => {
        const oa = orderMap.has(a) ? orderMap.get(a)! : 999;
        const ob = orderMap.has(b) ? orderMap.get(b)! : 999;
        return oa !== ob ? oa - ob : a.localeCompare(b);
      });
    }
    const set = new Set<string>();
    (coreDirectory.classes || []).forEach((c) => {
      if (c.name) set.add(c.name);
    });
    (studentsData.students || []).forEach((s) => {
      if (s.className) set.add(s.className);
    });
    return Array.from(set);
  }, [activeExamGroup, coreDirectory.classes, studentsData.students]);

  const isPortalHydrating =
    syncStatus === 'syncing' && (academicOps.exams || []).length === 0;

  // Aggregate live stats & permitted Merit Toppers (never leaks unpaid student marks)
  const portalInsights = useMemo(() => {
    if (!config.isPortalEnabled || isWaitingCountdown || publishedExams.length === 0) {
      return { appeared: 0, passed: 0, distinction: 0, passPct: 0, toppers: [] as Array<{
        studentName: string;
        className: string;
        examName: string;
        percentage: number;
        division: string;
      }> };
    }
    let appeared = 0;
    let passed = 0;
    let distinction = 0;
    const toppersList: Array<{
      studentName: string;
      className: string;
      examName: string;
      percentage: number;
      division: string;
    }> = [];

    const allStudents = (studentsData.students || []).filter((s) => s.status !== 'TC_ISSUED');
    const allMarks = academicOps.examMarks || [];
    const targetExams = activeExamGroup ? activeExamGroup.exams : publishedExams;

    targetExams.forEach((ex) => {
      allStudents.forEach((st) => {
        if (ex.className && st.className !== ex.className) return;
        const ms = computeExamMarksheetSummary(st, ex, allMarks);
        if (ms.rows.length === 0) return;
        appeared++;
        if (ms.overallStatus === 'PASS') {
          passed++;
          if (ms.percentage >= 75) distinction++;
          const fee = computeStudentFeeSummary(st, coreDirectory, studentsData, financeData);
          const access = evaluateStudentResultAccess(st.id, fee.pendingTotal, config);
          if (access.canView) {
            toppersList.push({
              studentName: `${st.firstName} ${st.lastName}`.trim(),
              className: st.className,
              examName: ex.name,
              percentage: ms.percentage,
              division: ms.divisionHi,
            });
          }
        }
      });
    });

    toppersList.sort((a, b) => b.percentage - a.percentage);
    return {
      appeared,
      passed,
      distinction,
      passPct: appeared > 0 ? Math.round((passed / appeared) * 1000) / 10 : 0,
      toppers: toppersList.slice(0, 6),
    };
  }, [
    config,
    isWaitingCountdown,
    publishedExams,
    activeExamGroup,
    studentsData,
    academicOps.examMarks,
    coreDirectory,
    financeData,
  ]);

  const handleCheckResult = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLookupResult(null);
    setShowFullMarksheet(false);

    if (!config.isPortalEnabled) {
      setErrorMsg(
        lang === 'hi'
          ? 'ऑनलाइन परीक्षा परिणाम पोर्टल अभी अस्थायी रूप से बंद है।'
          : 'Online result portal is currently closed.'
      );
      return;
    }

    if (isWaitingCountdown) {
      setErrorMsg(
        lang === 'hi'
          ? 'परिणाम घोषित होने का समय अभी शेष है। काउंटडाउन समाप्त होते ही यह पोर्टल अपने आप खुल जाएगा।'
          : 'Result release countdown is still running. Check back when the timer hits zero.'
      );
      return;
    }

    if (!activeExamGroup || activeExamGroup.exams.length === 0) {
      setErrorMsg(
        lang === 'hi'
          ? 'अभी कोई परीक्षा परिणाम ऑनलाइन प्रकाशित नहीं किया गया है।'
          : 'No exam result has been published online yet.'
      );
      return;
    }

    const q = rollOrAdm.trim();
    if (!q) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया अपना रोल नंबर या प्रवेश संख्या (Admission No.) दर्ज करें।'
          : 'Please enter your Roll Number or Admission Number.'
      );
      return;
    }

    const activePool = (studentsData.students || []).filter((st) => st.status !== 'TC_ISSUED');
    const fullPool = studentsData.students || [];

    const matchPool = (pool: Student[]) =>
      pool.filter((st) => {
        if (selectedClass !== 'ALL' && st.className !== selectedClass) return false;
        if (
          selectedClass === 'ALL' &&
          activeExamGroup.classNames.length > 0 &&
          !activeExamGroup.classNames.includes(st.className)
        ) {
          return false;
        }
        return isRollOrAdmMatch(st, q);
      });

    let candidates = matchPool(activePool);
    if (candidates.length === 0) {
      candidates = matchPool(fullPool);
    }

    if (candidates.length === 0) {
      setErrorMsg(
        lang === 'hi'
          ? 'इस रोल नंबर / प्रवेश संख्या से कोई छात्र रिकॉर्ड नहीं मिला। कृपया सही कक्षा व रोल नंबर चुनें।'
          : 'No student record found for this Roll Number / Admission Number. Please verify class and roll number.'
      );
      return;
    }

    let matchedStudent: Student | null = null;

    if (config.requireIdentityCheck) {
      const vRaw = verifyValue.trim();
      if (!vRaw) {
        setErrorMsg(
          lang === 'hi'
            ? 'सुरक्षा सत्यापन के लिए जन्म तिथि (DD-MM-YYYY) या पंजीकृत मोबाइल के अंतिम 4 अंक दर्ज करें।'
            : 'Please enter Date of Birth (DD-MM-YYYY) or last 4 digits of registered mobile number.'
        );
        return;
      }

      const vDob = normalizeDobForMatch(vRaw);
      const vDigits = vRaw.replace(/\D/g, '');

      const verifiedCandidates = candidates.filter((st) => {
        const stDob = normalizeDobForMatch(st.dob);
        const phoneDigits = String(st.guardianPhone || '').replace(/\D/g, '');
        const last4 = phoneDigits.length >= 4 ? phoneDigits.slice(-4) : '';
        if (vDob && stDob && vDob === stDob) return true;
        if (vDigits.length === 4 && last4 && vDigits === last4) return true;
        if (
          vDigits.length >= 10 &&
          phoneDigits &&
          vDigits.slice(-10) === phoneDigits.slice(-10)
        ) {
          return true;
        }
        return false;
      });

      if (verifiedCandidates.length === 0) {
        setErrorMsg(
          lang === 'hi'
            ? 'जन्म तिथि या मोबाइल के अंतिम 4 अंक रिकॉर्ड से मेल नहीं खाए। कृपया सही जानकारी दर्ज करें।'
            : 'Date of Birth or Mobile last 4 digits did not match our records. Please try again.'
        );
        return;
      }

      if (verifiedCandidates.length > 1 && selectedClass === 'ALL') {
        setErrorMsg(
          lang === 'hi'
            ? 'इस रोल नंबर पर एक से अधिक कक्षाओं में छात्र मिले हैं। कृपया ऊपर से अपनी कक्षा (Class) चुनें।'
            : 'Multiple students matched this Roll Number across classes. Please select your Class above.'
        );
        return;
      }
      matchedStudent = verifiedCandidates[0];
    } else if (candidates.length > 1) {
      if (selectedClass === 'ALL') {
        setErrorMsg(
          lang === 'hi'
            ? 'इस रोल नंबर पर एक से अधिक कक्षाओं में छात्र मिले हैं। कृपया ऊपर से अपनी कक्षा (Class) चुनें या प्रवेश संख्या (Admission No.) डालें।'
            : 'Multiple students share this Roll Number across classes. Please select your Class or enter Admission No.'
        );
        return;
      }
      matchedStudent = candidates[0];
    } else {
      matchedStudent = candidates[0];
    }

    // Resolve the exact Exam record for matchedStudent's class inside the selected exam group
    const allMarks = academicOps.examMarks || [];
    const resolvedExam =
      activeExamGroup.exams.find(
        (ex) =>
          ex.className.trim().toLowerCase() === matchedStudent!.className.trim().toLowerCase() &&
          allMarks.some((m) => m.examId === ex.id && m.studentId === matchedStudent!.id)
      ) ||
      activeExamGroup.exams.find(
        (ex) => ex.className.trim().toLowerCase() === matchedStudent!.className.trim().toLowerCase()
      ) ||
      publishedExams.find(
        (ex) =>
          ex.className.trim().toLowerCase() === matchedStudent!.className.trim().toLowerCase() &&
          allMarks.some((m) => m.examId === ex.id && m.studentId === matchedStudent!.id)
      ) ||
      activeExamGroup.exams[0];

    const feeSummary = computeStudentFeeSummary(
      matchedStudent,
      coreDirectory,
      studentsData,
      financeData
    );
    const access = evaluateStudentResultAccess(
      matchedStudent.id,
      feeSummary.pendingTotal,
      config
    );
    const marksheet = computeExamMarksheetSummary(matchedStudent, resolvedExam, allMarks);
    const adminRemark = config.studentRemarks?.[matchedStudent.id];

    // Compute accurate class rank for ALLOWED students who passed / have marks
    let classRank: number | undefined;
    let classTotalAppeared: number | undefined;
    if (access.canView && marksheet.rows.length > 0) {
      const classmates = activePool.filter(
        (s) => s.className.trim().toLowerCase() === matchedStudent!.className.trim().toLowerCase()
      );
      const scored = classmates
        .map((cm) => ({
          id: cm.id,
          ms: computeExamMarksheetSummary(cm, resolvedExam, allMarks),
        }))
        .filter((item) => item.ms.rows.length > 0)
        .sort((a, b) => b.ms.percentage - a.ms.percentage || b.ms.totalObtained - a.ms.totalObtained);
      classTotalAppeared = scored.length;
      const idx = scored.findIndex((item) => item.id === matchedStudent!.id);
      if (idx >= 0) classRank = idx + 1;
    }

    if (!access.canView) {
      setLookupResult({
        status: 'WITHHELD',
        student: matchedStudent,
        exam: resolvedExam,
        feeSummary,
        accessReason: access.reason,
        adminRemark,
        marksheet,
      });
      return;
    }

    if (marksheet.rows.length === 0) {
      setLookupResult({
        status: 'NO_MARKS',
        student: matchedStudent,
        exam: resolvedExam,
        feeSummary,
        accessReason: access.reason,
        adminRemark,
        marksheet,
      });
      return;
    }

    setLookupResult({
      status: 'ALLOWED',
      student: matchedStudent,
      exam: resolvedExam,
      feeSummary,
      accessReason: access.reason,
      adminRemark,
      marksheet,
      classRank,
      classTotalAppeared,
    });
  };

  const handleVerifyByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = verifyCodeInput.trim().toUpperCase();
    if (!code) return;
    if (isWaitingCountdown || !config.isPortalEnabled) {
      setVerifyResult({
        found: false,
        message:
          lang === 'hi'
            ? 'परिणाम सत्यापन केवल रिजल्ट लाइव होने के बाद उपलब्ध है।'
            : 'Verification is available once results are live.',
      });
      return;
    }
    const allStudents = studentsData.students || [];
    const allMarks = academicOps.examMarks || [];

    for (const ex of publishedExams) {
      for (const st of allStudents) {
        const ms = computeExamMarksheetSummary(st, ex, allMarks);
        if (ms.rows.length === 0) continue;
        if (ms.verificationCode.toUpperCase() === code) {
          const fee = computeStudentFeeSummary(st, coreDirectory, studentsData, financeData);
          const access = evaluateStudentResultAccess(st.id, fee.pendingTotal, config);
          if (!access.canView) {
            setVerifyResult({
              found: false,
              message:
                lang === 'hi'
                  ? 'यह सत्यापन कोड रिकॉर्ड में है लेकिन फीस बकाया / प्रशासनिक रोक के कारण अभी लॉक है।'
                  : 'This verification ID exists but is currently withheld pending clearance.',
            });
            return;
          }
          setVerifyResult({
            found: true,
            message:
              lang === 'hi'
                ? 'सत्यापित! यह ऑनलाइन मार्कशीट आधिकारिक विद्यालय रिकॉर्ड से मेल खाती है।'
                : 'Verified! This online marksheet matches official school records.',
            detail: {
              name: `${st.firstName} ${st.lastName}`.trim(),
              className: st.className,
              examName: ex.name,
              rollNo: st.rollNo,
              percentage: ms.percentage,
              status: ms.overallStatus,
              code: ms.verificationCode,
            },
          });
          return;
        }
      }
    }

    setVerifyResult({
      found: false,
      message:
        lang === 'hi'
          ? 'इस Verification ID से कोई प्रकाशित मार्कशीट नहीं मिली। कृपया कोड दोबारा जांचें।'
          : 'No published marksheet matched this Verification ID. Please double-check the code.',
    });
  };

  const handlePrintOfficialMarksheet = () => {
    if (!lookupResult || lookupResult.status !== 'ALLOWED') return;
    const { student, exam, marksheet } = lookupResult;

    if (allowedMarksheetRef.current) {
      printElementWithStyles(
        allowedMarksheetRef.current,
        `Marksheet_${student.rollNo || student.admissionNo}_${exam.name}`
      );
      return;
    }

    const safeSchool = escapeHtmlText(schoolName.toUpperCase());
    const safeAddr = escapeHtmlText(schoolAddress);
    const safePhone = escapeHtmlText(schoolPhone);
    const safeUdise = escapeHtmlText(udiseCode);
    const safeBoard = escapeHtmlText(affiliation);
    const safeExam = escapeHtmlText(exam.name);
    const safeYear = escapeHtmlText(exam.academicYear || settings.activeAcademicYear || '2026-27');
    const safeName = escapeHtmlText(`${student.firstName} ${student.lastName}`.trim());
    const safeFather = escapeHtmlText(student.fatherName || '—');
    const safeMother = escapeHtmlText(student.motherName || '—');
    const safeClass = escapeHtmlText(`${student.className}${student.section ? ` - ${student.section}` : ''}`);
    const safeRoll = escapeHtmlText(student.rollNo || '—');
    const safeAdm = escapeHtmlText(student.admissionNo || '—');
    const safeDob = escapeHtmlText(student.dob ? formatDateDMY(student.dob) : '—');
    const safeVerCode = escapeHtmlText(marksheet.verificationCode);
    const safeDivEn = escapeHtmlText(marksheet.divisionEn);
    const safeDivHi = escapeHtmlText(marksheet.divisionHi);
    const safeResult = escapeHtmlText(marksheet.overallStatus);
    const safePhoto = student.photoUrl ? resolveMediaUri(student.photoUrl, mediaCache) : '';

    const rowsHtml = marksheet.rows
      .map(
        (row, idx) => `
      <tr>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center;">${idx + 1}</td>
        <td style="padding:7px 10px; border:1px solid #94a3b8; font-weight:700; color:#0f172a;">${escapeHtmlText(row.subject)}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center;">${row.maxMarks}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center;">${row.isAbsent ? 'AB' : row.theory}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center;">${row.maxPractical > 0 ? (row.isAbsent ? 'AB' : row.practical) : '—'}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center; font-weight:900; color:${row.passed ? '#065f46' : '#be123c'};">${row.isAbsent ? 'ABSENT' : row.obtainedMarks}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center; font-weight:700;">${escapeHtmlText(row.grade)}</td>
        <td style="padding:7px 8px; border:1px solid #94a3b8; text-align:center; font-weight:800; color:${row.passed ? '#065f46' : '#be123c'};">${row.passed ? 'PASS' : row.isAbsent ? 'AB' : 'SUPP'}</td>
      </tr>`
      )
      .join('');

    const html = `
      <div style="position:relative; border:4px solid #0B1D51; box-shadow:inset 0 0 0 4px #FFFDF7, inset 0 0 0 6px #D97706; background:linear-gradient(135deg,#F8FBFF 0%,#FFFDF7 52%,#EFF6FF 100%); padding:22px; border-radius:14px; max-width:780px; margin:0 auto; font-family:'Inter',Arial,sans-serif; color:#0f172a;">
        <div style="height:6px; background:linear-gradient(90deg,#D90429,#F59E0B,#0018A8); border-radius:99px; margin-bottom:14px;"></div>
        <div style="display:flex; align-items:center; justify-content:center; gap:14px; background:#fff; border:2px solid #D97706; border-radius:12px; padding:12px 16px; margin-bottom:12px;">
          <img src="${docLogo}" alt="School Logo" style="width:74px; height:74px; object-fit:contain; border-radius:50%; border:2px solid #D97706; padding:2px;" />
          <div style="text-align:center; flex:1;">
            <img src="${DEFAULT_SCHOOL_CREST}" alt="${safeSchool}" style="height:62px; max-width:480px; width:100%; object-fit:contain; margin:0 auto; display:block;" />
            <div style="font-size:11px; color:#334155; font-weight:700; margin-top:4px;">${safeAddr}${safeUdise ? ` • U-DISE: ${safeUdise}` : ''}${safeBoard ? ` • Board: ${safeBoard}` : ''}${safePhone ? ` • Ph: ${safePhone}` : ''}</div>
          </div>
          ${safePhoto ? `<img src="${safePhoto}" alt="Student" style="width:68px; height:80px; object-fit:cover; border-radius:6px; border:2px solid #0B1D51;" />` : ''}
        </div>
        <div style="text-align:center; margin-bottom:14px;">
          <span style="display:inline-block; background:linear-gradient(90deg,#0B1D51,#0018A8); color:#fff; border:1.5px solid #FCD34D; padding:5px 22px; border-radius:99px; font-size:12px; font-weight:900; letter-spacing:0.5px;">
            ONLINE STATEMENT OF MARKS — ${safeExam.toUpperCase()} (${safeYear})
          </span>
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:14px; background:#fff;">
          <tr>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; width:22%; color:#475569; font-weight:700;">Student Name</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; width:28%; font-weight:900; color:#0B1D51;">${safeName}</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; width:22%; color:#475569; font-weight:700;">Roll Number</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; width:28%; font-weight:900; font-family:monospace; color:#D90429;">${safeRoll}</td>
          </tr>
          <tr>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Father's Name</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-weight:700;">${safeFather}</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Admission No.</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-family:monospace; font-weight:700;">${safeAdm}</td>
          </tr>
          <tr>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Mother's Name</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-weight:700;">${safeMother}</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Class &amp; Section</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-weight:800; color:#0018A8;">${safeClass}</td>
          </tr>
          <tr>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Date of Birth</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-family:monospace; font-weight:700;">${safeDob}</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; color:#475569; font-weight:700;">Verify ID</td>
            <td style="padding:6px 10px; border:1px solid #cbd5e1; font-family:monospace; font-weight:800; color:#065f46;">${safeVerCode}</td>
          </tr>
        </table>
        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:14px; background:#fff;">
          <thead>
            <tr style="background:#0B1D51; color:#fff;">
              <th style="padding:8px 6px; border:1px solid #0B1D51;">#</th>
              <th style="padding:8px 10px; border:1px solid #0B1D51; text-align:left;">Subject / विषय</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Max</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Theory</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Prac.</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Obtained</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Grade</th>
              <th style="padding:8px 6px; border:1px solid #0B1D51;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr style="background:#ECFDF5; font-weight:900; font-size:13px;">
              <td colspan="2" style="padding:9px 10px; border:1px solid #059669; color:#065f46;">GRAND TOTAL / महायोग</td>
              <td style="padding:9px 6px; border:1px solid #059669; text-align:center;">${marksheet.totalMax}</td>
              <td colspan="2" style="padding:9px 6px; border:1px solid #059669; text-align:center; color:#0B1D51;">${marksheet.percentage.toFixed(2)}%</td>
              <td style="padding:9px 6px; border:1px solid #059669; text-align:center; color:#065f46;">${marksheet.totalObtained}</td>
              <td style="padding:9px 6px; border:1px solid #059669; text-align:center;">${escapeHtmlText(marksheet.overallGrade)}</td>
              <td style="padding:9px 6px; border:1px solid #059669; text-align:center; color:${marksheet.overallStatus === 'PASS' ? '#065f46' : '#be123c'};">${safeResult}</td>
            </tr>
          </tbody>
        </table>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; background:#F1F5F9; border:1.5px solid #cbd5e1; border-radius:10px; padding:10px 14px; font-size:12px; margin-bottom:22px;">
          <div><strong>Division / श्रेणी:</strong> <span style="color:#0018A8; font-weight:900;">${safeDivEn} (${safeDivHi})</span></div>
          <div><strong>Final Result:</strong> <span style="color:${marksheet.overallStatus === 'PASS' ? '#059669' : '#D90429'}; font-weight:900;">${safeResult}</span></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:26px; font-size:11px;">
          <div>
            <div style="font-size:10px; color:#64748b;">Verify ID: <strong style="color:#065f46; font-family:monospace;">${safeVerCode}</strong></div>
            <div style="font-size:10px; color:#64748b;">Issued Online: ${escapeHtmlText(new Date().toLocaleDateString('en-IN'))}</div>
            <div style="font-size:10px; color:#64748b;">Portal: ${escapeHtmlText(getOfficialOnlineResultUrl())}</div>
          </div>
          <div style="text-align:center; border-top:2px solid #0B1D51; padding-top:4px; min-width:170px; font-weight:900; color:#0B1D51;">Principal / Controller of Exams</div>
        </div>
        <p style="margin-top:14px; font-size:10px; color:#475569; text-align:center; border-top:1px dashed #cbd5e1; padding-top:8px;">
          Note: This is a computer-generated online provisional statement of marks. Original printed marksheet will be issued by the school office.
        </p>
      </div>
    `;

    printHtmlDocument(`Result_${safeRoll}_${safeExam}`, html, {
      orientation: 'PORTRAIT',
      perPage: 1,
      duplicateSingle: false,
    });
  };

  const resetSearch = () => {
    setLookupResult(null);
    setShowFullMarksheet(false);
    setErrorMsg(null);
    setRollOrAdm('');
    setVerifyValue('');
  };

  const handleDownloadMarksheetPdf = async () => {
    if (!lookupResult || lookupResult.status !== 'ALLOWED' || downloadingFormat) return;
    setDownloadingFormat('PDF');
    try {
      await saveElementToPdf(
        allowedMarksheetRef.current,
        `Marksheet_${lookupResult.student.rollNo || lookupResult.student.admissionNo}_${lookupResult.exam.name}`,
        { orientation: 'PORTRAIT', perPage: 1 }
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleDownloadMarksheetJpeg = async () => {
    if (!lookupResult || lookupResult.status !== 'ALLOWED' || downloadingFormat) return;
    setDownloadingFormat('JPEG');
    try {
      await saveElementToJpeg(
        allowedMarksheetRef.current,
        `Marksheet_${lookupResult.student.rollNo || lookupResult.student.admissionNo}_${lookupResult.exam.name}`,
        { orientation: 'PORTRAIT', perPage: 1 }
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EDF2FF] via-white to-[#FFF8EB] flex flex-col">
      {/* Top Tricolor & Gold Official Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />

      {/* Board-Style Official School Header */}
      <header className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white shadow-lg border-b-4 border-amber-400">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 flex-1 min-w-0">
            <img
              src={docLogo}
              alt={`${schoolName} Logo`}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white object-contain border-2 border-amber-400 p-0.5 shadow-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="flex-1 min-w-0 max-w-2xl">
              <span className="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#0B1D51] text-[10px] font-black uppercase tracking-wider mb-1">
                {lang === 'hi'
                  ? config.portalHeadingHi || 'आधिकारिक ऑनलाइन परीक्षा परिणाम पोर्टल'
                  : config.portalHeadingEn || 'Official Online Examination Result Portal'}
              </span>
              <h1 className="sr-only">{schoolName}</h1>
              <div className="bg-white rounded-xl px-3 py-1.5 border border-amber-300 shadow-xs w-full">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={schoolName}
                  className="w-full h-14 sm:h-18 object-fill block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <p className="text-[11px] sm:text-xs text-blue-100 font-semibold mt-1">
                {schoolAddress}
                {udiseCode ? ` · U-DISE: ${udiseCode}` : ''}
                {affiliation ? ` · ${affiliation}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'hi' ? 'en' : 'hi'))}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-extrabold cursor-pointer"
            >
              {lang === 'hi' ? 'English' : 'हिंदी'}
            </button>
            <button
              type="button"
              onClick={onBackToWebsite}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B1D51] text-xs font-black cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'विद्यालय वेबसाइट' : 'School Website'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Official Announcement Ticker */}
      <div className="bg-[#0B1D51] text-amber-200 border-b border-blue-900 text-[11px] font-bold py-1.5 px-4">
        <div className="max-w-5xl mx-auto flex items-center gap-2 overflow-hidden">
          <span className="px-2 py-0.5 rounded bg-[#D90429] text-white text-[10px] font-black uppercase shrink-0">
            {isWaitingCountdown ? (lang === 'hi' ? 'शीघ्र जारी' : 'UPCOMING') : 'LIVE'}
          </span>
          <span className="truncate">
            {lang === 'hi' ? config.tickerTextHi : config.tickerTextEn}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-7 space-y-6">
        {/* Scheduled Release Date/Time + Live Countdown Banner */}
        {(formattedSchedule || config.releaseDateLabel) && (
          <div className="bg-gradient-to-r from-[#0B1D51] via-[#172554] to-[#0018A8] text-white rounded-2xl p-5 sm:p-6 shadow-xl border-2 border-amber-400/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black uppercase tracking-wider">
                  <Clock className="w-3 h-3" />
                  <span>
                    {isWaitingCountdown
                      ? lang === 'hi'
                        ? 'परिणाम घोषणा काउंटडाउन'
                        : 'Result Declaration Countdown'
                      : lang === 'hi'
                      ? 'आधिकारिक परिणाम घोषित'
                      : 'Official Result Declared'}
                  </span>
                </span>
                <h2 className="text-base sm:text-xl font-black text-white">
                  {formattedSchedule || config.releaseDateLabel}
                </h2>
              </div>
              {isWaitingCountdown ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-[#0B1D51] text-xs font-black">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'जल्द लाइव होगा' : 'Going Live Soon'}</span>
                </span>
              ) : !config.isPortalEnabled ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-400 text-rose-950 text-xs font-black">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'पोर्टल अभी बंद है' : 'Portal Closed'}</span>
                </span>
              ) : isPortalHydrating ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-300 text-[#0B1D51] text-xs font-black">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{lang === 'hi' ? 'लोड हो रहा है...' : 'Loading...'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 text-emerald-950 text-xs font-black">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'रिजल्ट अभी LIVE है!' : 'Result is LIVE Now!'}</span>
                </span>
              )}
            </div>

            {isWaitingCountdown && (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-xl mx-auto pt-1">
                {[
                  { val: pad2(countdown.days), labelHi: 'दिन', labelEn: 'Days' },
                  { val: pad2(countdown.hours), labelHi: 'घंटे', labelEn: 'Hours' },
                  { val: pad2(countdown.minutes), labelHi: 'मिनट', labelEn: 'Minutes' },
                  { val: pad2(countdown.seconds), labelHi: 'सेकंड', labelEn: 'Seconds' },
                ].map((tile) => (
                  <div
                    key={tile.labelEn}
                    className="bg-white/10 backdrop-blur-xs border border-amber-300/40 rounded-xl py-3 px-2 text-center shadow-inner"
                  >
                    <div className="text-2xl sm:text-4xl font-black font-mono tabular-nums text-amber-300 leading-none">
                      {tile.val}
                    </div>
                    <div className="text-[10px] sm:text-xs font-bold text-blue-100 mt-1.5 uppercase tracking-wide">
                      {lang === 'hi' ? tile.labelHi : tile.labelEn}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isWaitingCountdown && (
              <p className="text-center text-xs text-blue-100 font-semibold">
                {lang === 'hi'
                  ? 'काउंटडाउन शून्य (00:00:00) होते ही परिणाम जांचने का फॉर्म इसी पेज पर अपने आप खुल जाएगा। अपना रोल नंबर तैयार रखें!'
                  : 'The result lookup form unlocks automatically on this page as soon as the countdown hits zero. Keep your Roll Number ready!'}
              </p>
            )}
          </div>
        )}

        {/* Portal Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-2xs">
          {(
            [
              { id: 'check', labelHi: 'परिणाम देखें', labelEn: 'Check Result', icon: Search },
              { id: 'verify', labelHi: 'मार्कशीट सत्यापन', labelEn: 'Verify Marksheet', icon: FileCheck2 },
              ...(config.showToppersPreview
                ? [{ id: 'merit', labelHi: 'मेरिट सूची', labelEn: 'Merit Highlights', icon: Trophy }]
                : []),
              { id: 'help', labelHi: 'ग्रेडिंग व सहायता', labelEn: 'Grading & Help', icon: HelpCircle },
            ] as Array<{ id: PortalTab; labelHi: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer transition ${
                  active
                    ? 'bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-blue-50 text-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Aggregate Result Stats Ribbon */}
        {config.showStatsRibbon &&
          !isWaitingCountdown &&
          config.isPortalEnabled &&
          publishedExams.length > 0 &&
          portalInsights.appeared > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-white border border-blue-200 rounded-xl p-3 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 block">
                  {lang === 'hi' ? 'प्रदर्शित छात्र' : 'Students Appeared'}
                </span>
                <strong className="text-xl font-black font-mono text-[#0018A8]">
                  {portalInsights.appeared}
                </strong>
              </div>
              <div className="bg-white border border-emerald-200 rounded-xl p-3 shadow-2xs">
                <span className="text-[11px] font-bold text-emerald-700 block">
                  {lang === 'hi' ? 'उत्तीर्ण प्रतिशत' : 'Pass Percentage'}
                </span>
                <strong className="text-xl font-black font-mono text-emerald-700">
                  {portalInsights.passPct}%
                </strong>
              </div>
              <div className="bg-white border border-amber-200 rounded-xl p-3 shadow-2xs">
                <span className="text-[11px] font-bold text-amber-800 block">
                  {lang === 'hi' ? 'विशेष योग्यता (75%+)' : 'Distinction (75%+)'}
                </span>
                <strong className="text-xl font-black font-mono text-amber-700">
                  {portalInsights.distinction}
                </strong>
              </div>
              <div className="bg-white border border-indigo-200 rounded-xl p-3 shadow-2xs">
                <span className="text-[11px] font-bold text-indigo-800 block">
                  {lang === 'hi' ? 'प्रकाशित परीक्षाएं' : 'Published Exams'}
                </span>
                <strong className="text-xl font-black font-mono text-indigo-800">
                  {publishedExams.length}
                </strong>
              </div>
            </div>
          )}

        {/* TAB 1: CHECK RESULT */}
        {activeTab === 'check' && (
          <>
            {/* Important Notice Strip */}
            {(config.customNoticeHi || config.customNoticeEn) && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5 text-xs text-amber-950 flex items-start gap-2">
                <Award className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="font-semibold leading-relaxed">
                  {lang === 'hi' ? config.customNoticeHi : config.customNoticeEn}
                </p>
              </div>
            )}

            {!config.isPortalEnabled ? (
              <div className="bg-white border-2 border-rose-200 rounded-2xl p-8 text-center shadow-sm space-y-3">
                <Lock className="w-10 h-10 text-rose-600 mx-auto" />
                <h2 className="text-lg font-black text-slate-900">
                  {lang === 'hi'
                    ? 'ऑनलाइन रिजल्ट पोर्टल अभी बंद है'
                    : 'Online Result Portal is Currently Closed'}
                </h2>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {lang === 'hi'
                    ? 'परिणाम घोषणा के समय यह लिंक पुनः लाइव किया जाएगा। अधिक जानकारी के लिए विद्यालय कार्यालय से संपर्क करें।'
                    : 'This link will reopen when results are declared. Please contact the school office for updates.'}
                </p>
              </div>
            ) : isPortalHydrating ? (
              <div className="bg-white border-2 border-blue-200 rounded-2xl p-8 text-center shadow-sm space-y-3">
                <Loader2 className="w-10 h-10 text-[#0018A8] mx-auto animate-spin" />
                <h2 className="text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'आधिकारिक परीक्षा परिणाम लोड हो रहे हैं...'
                    : 'Loading Official Examination Results...'}
                </h2>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {lang === 'hi'
                    ? 'कृपया 2 सेकंड प्रतीक्षा करें, विद्यालय सर्वर से लाइव रिजल्ट डेटा सिंक हो रहा है।'
                    : 'Please wait a moment while live examination records load from the school server.'}
                </p>
              </div>
            ) : publishedExams.length === 0 ? (
              <div className="bg-white border-2 border-blue-200 rounded-2xl p-8 text-center shadow-sm space-y-3">
                <GraduationCap className="w-11 h-11 text-[#0018A8] mx-auto" />
                <h2 className="text-lg font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'परीक्षा परिणाम शीघ्र घोषित किया जाएगा'
                    : 'Examination Results Coming Soon'}
                </h2>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {lang === 'hi'
                    ? 'अभी कोई परीक्षा ऑनलाइन परिणाम के लिए प्रकाशित नहीं की गई है। विद्यालय द्वारा परिणाम जारी होते ही आप यहीं से अपना रिजल्ट देख व डाउनलोड कर सकेंगे।'
                    : 'No examination has been published online yet. Once declared by the school, you can view and download your marksheet here.'}
                </p>
              </div>
            ) : isWaitingCountdown ? (
              <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 text-center shadow-sm space-y-3">
                <Lock className="w-9 h-9 text-amber-600 mx-auto" />
                <h3 className="text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'परिणाम घोषित होने की प्रतीक्षा है'
                    : 'Awaiting Scheduled Result Release'}
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {lang === 'hi'
                    ? `निर्धारित समय (${formattedSchedule}) पर यह पोर्टल अपने आप खुल जाएगा। कृपया अपना रोल नंबर और जन्म तिथि तैयार रखें।`
                    : `This portal will automatically open at ${formattedSchedule}. Please keep your Roll Number and Date of Birth handy.`}
                </p>
              </div>
            ) : (
              <>
                {!lookupResult && (
                  <form
                    onSubmit={handleCheckResult}
                    className="bg-white border-2 border-blue-200 rounded-2xl shadow-md overflow-hidden"
                  >
                    <div className="bg-gradient-to-r from-[#0B1D51] to-[#1E3A8A] px-5 py-3.5 text-white flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-5 h-5 text-amber-300" />
                        <h2 className="text-sm sm:text-base font-black">
                          {lang === 'hi'
                            ? 'अपना परीक्षा परिणाम जांचें (Check Result Online)'
                            : 'Check Your Examination Result'}
                        </h2>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-400 text-emerald-950 uppercase">
                        LIVE
                      </span>
                    </div>

                    <div className="p-5 sm:p-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                            {lang === 'hi' ? 'परीक्षा चुनें (Select Exam) *' : 'Select Examination *'}
                          </label>
                          <select
                            value={activeExamGroupKey}
                            onChange={(e) => {
                              setSelectedExamGroupKey(e.target.value);
                              setSelectedClass('ALL');
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#0018A8] focus:outline-hidden text-sm font-bold text-slate-900 bg-white"
                          >
                            {groupedExams.map((grp) => (
                              <option key={grp.groupKey} value={grp.groupKey}>
                                {grp.name}
                                {grp.academicYear ? ` (${grp.academicYear})` : ''}
                                {grp.classNames.length === 1 ? ` — ${grp.classNames[0]}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                            {lang === 'hi' ? 'कक्षा चुनें (Class - वैकल्पिक)' : 'Class (Optional)'}
                          </label>
                          <select
                            value={selectedClass}
                            onChange={(e) => setSelectedClass(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#0018A8] focus:outline-hidden text-sm font-bold text-slate-900 bg-white"
                          >
                            <option value="ALL">
                              {lang === 'hi' ? 'सभी कक्षाएं (All Classes)' : 'All Classes'}
                            </option>
                            {availableClasses.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                            {lang === 'hi'
                              ? 'रोल नंबर / प्रवेश संख्या (Roll No. / Admission No.) *'
                              : 'Roll Number / Admission Number *'}
                          </label>
                          <input
                            type="text"
                            required
                            value={rollOrAdm}
                            onChange={(e) => setRollOrAdm(e.target.value)}
                            placeholder={lang === 'hi' ? 'उदा. 101 या ADM-101' : 'e.g. 101 or ADM-101'}
                            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#0018A8] focus:outline-hidden text-sm font-mono font-bold text-slate-900"
                          />
                        </div>

                        {config.requireIdentityCheck && (
                          <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                              {lang === 'hi'
                                ? 'जन्म तिथि (DD-MM-YYYY) या मोबाइल अंतिम 4 अंक *'
                                : 'DOB (DD-MM-YYYY) or Mobile Last 4 Digits *'}
                            </label>
                            <input
                              type="text"
                              required
                              value={verifyValue}
                              onChange={(e) => setVerifyValue(e.target.value)}
                              placeholder={lang === 'hi' ? 'उदा. 15-08-2012 या 4321' : 'e.g. 15-08-2012 or 4321'}
                              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#0018A8] focus:outline-hidden text-sm font-mono font-bold text-slate-900"
                            />
                          </div>
                        )}
                      </div>

                      {errorMsg && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-900 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 font-semibold">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            {config.requireFeesClear
                              ? lang === 'hi'
                                ? 'फीस क्लियर होने या Admin अनुमति होने पर ही मार्कशीट डाउनलोड होगी।'
                                : 'Fee clearance or Admin approval is required to download marksheet.'
                              : lang === 'hi'
                              ? 'आधिकारिक ऑनलाइन मार्कशीट तुरंत देखें एवं डाउनलोड करें।'
                              : 'View & download official provisional marksheet instantly.'}
                          </span>
                        </p>
                        <button
                          type="submit"
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-[#D90429] to-[#B91C1C] hover:opacity-95 text-white text-sm font-black shadow-md cursor-pointer"
                        >
                          <Search className="w-4 h-4" />
                          <span>{lang === 'hi' ? 'परिणाम देखें (Check Result)' : 'Check Result'}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* 3-Step Visual Guide below form */}
                {!lookupResult && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {[
                      {
                        step: '1',
                        titleHi: 'परीक्षा व रोल नं. चुनें',
                        titleEn: 'Select Exam & Roll No.',
                        descHi: 'अपनी परीक्षा चुनें और एडमिट कार्ड से रोल नंबर / प्रवेश संख्या भरें।',
                        descEn: 'Pick your exam and enter Roll or Admission number.',
                      },
                      {
                        step: '2',
                        titleHi: 'पहचान सत्यापित करें',
                        titleEn: 'Verify Identity',
                        descHi: 'गोपनीयता के लिए जन्म तिथि या रजिस्टर्ड मोबाइल के अंतिम 4 अंक डालें।',
                        descEn: 'Enter DOB or last 4 digits of registered phone.',
                      },
                      {
                        step: '3',
                        titleHi: 'मार्कशीट डाउनलोड करें',
                        titleEn: 'Download Marksheet',
                        descHi: 'फीस क्लियर होने पर QR कोड सहित PDF मार्कशीट तुरंत डाउनलोड करें।',
                        descEn: 'Download official QR-verified provisional PDF marksheet.',
                      },
                    ].map((s) => (
                      <div
                        key={s.step}
                        className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3 shadow-2xs"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#0018A8] text-white font-black text-xs flex items-center justify-center shrink-0">
                          {s.step}
                        </span>
                        <div>
                          <h4 className="font-black text-[#0B1D51]">
                            {lang === 'hi' ? s.titleHi : s.titleEn}
                          </h4>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            {lang === 'hi' ? s.descHi : s.descEn}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* State A: WITHHELD / DISALLOWED — Result Card Opens, Subject-Wise Marks Blurred & Hidden */}
                {lookupResult?.status === 'WITHHELD' && (() => {
                  const fallbackSubjects =
                    lookupResult.marksheet.rows.length > 0
                      ? lookupResult.marksheet.rows.map((r) => ({
                          subject: r.subject,
                          maxMarks: r.maxMarks,
                          hasPractical: r.maxPractical > 0,
                        }))
                      : (academicOps.examSchedules || [])
                          .filter((sc) => sc.examId === lookupResult.exam.id)
                          .map((sc) => ({
                            subject: sc.subject,
                            maxMarks: (sc.maxTheoryMarks || 80) + (sc.maxPracticalMarks || 0),
                            hasPractical: (sc.maxPracticalMarks || 0) > 0,
                          }));
                  const maskedSubjectRows =
                    fallbackSubjects.length > 0
                      ? fallbackSubjects
                      : (coreDirectory.subjects || []).slice(0, 6).map((s) => ({
                          subject: s.name,
                          maxMarks: 100,
                          hasPractical: false,
                        }));
                  const photo = lookupResult.student.photoUrl
                    ? resolveMediaUri(lookupResult.student.photoUrl, mediaCache)
                    : '';

                  return (
                    <div className="space-y-4">
                      {/* Top Action & Status Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50 border-2 border-rose-300 rounded-xl px-4 py-3 shadow-2xs">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-rose-900">
                          <EyeOff className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>
                            {lookupResult.accessReason === 'ADMIN_BLOCKED'
                              ? lang === 'hi'
                                ? 'परिणाम खुला है, परंतु विद्यालय प्रशासन द्वारा विषयवार अंक छिपाए (Blur) गए हैं।'
                                : 'Result opened — Subject-wise marks are hidden/blurred by School Admin.'
                              : lookupResult.accessReason === 'ADMIN_APPROVAL_REQUIRED'
                              ? lang === 'hi'
                                ? 'विद्यालय प्रशासन (Admin) द्वारा अभी इस विद्यार्थी का ऑनलाइन रिजल्ट Allow (अनलॉक) नहीं किया गया है।'
                                : 'Online result has not been allowed for this student by School Admin yet.'
                              : lang === 'hi'
                              ? 'परिणाम खुला है, परंतु बकाया फीस के कारण विषयवार अंक छिपाए (Blur) गए हैं।'
                              : 'Result opened — Subject-wise marks are blurred due to pending school fees.'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={resetSearch}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'दूसरा रिजल्ट देखें' : 'Check Another'}</span>
                        </button>
                      </div>

                      {/* Official Marksheet Frame (Student Info Visible, Marks Blurred & Protected) */}
                      <div className="bg-white border-4 border-[#0B1D51] ring-4 ring-rose-300/60 rounded-2xl shadow-xl overflow-hidden">
                        <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />
                        <div className="p-5 sm:p-7 space-y-5">
                          {/* School Header + Student Photo */}
                          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b-2 border-amber-400 pb-4">
                            <img
                              src={docLogo}
                              alt={schoolName}
                              className="w-16 h-16 rounded-full border-2 border-amber-500 p-1 object-contain bg-white"
                            />
                            <div className="text-center flex-1">
                              <h2 className="text-lg sm:text-xl font-black text-[#0B1D51] uppercase tracking-tight">
                                {schoolName}
                              </h2>
                              <p className="text-xs font-bold text-slate-600">{schoolAddress}</p>
                              <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2">
                                <span className="px-4 py-1 rounded-full bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-amber-300 text-xs font-black tracking-wide">
                                  {lookupResult.exam.name} ({lookupResult.exam.academicYear})
                                </span>
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-black">
                                  <Lock className="w-3 h-3" />
                                  <span>
                                    {lang === 'hi' ? 'अंक लॉक (Marks Hidden)' : 'Marks Locked'}
                                  </span>
                                </span>
                              </div>
                            </div>
                            {photo ? (
                              <img
                                src={photo}
                                alt="Student"
                                className="w-16 h-20 rounded-lg object-cover border-2 border-[#0B1D51]"
                              />
                            ) : null}
                          </div>

                          {/* Visible Student Details */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                            <div>
                              <span className="text-slate-500 font-semibold">Student Name:</span>{' '}
                              <strong className="text-[#0B1D51] font-black">
                                {lookupResult.student.firstName} {lookupResult.student.lastName}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Roll Number:</span>{' '}
                              <strong className="font-mono text-[#D90429] font-black">
                                {lookupResult.student.rollNo}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Father&apos;s Name:</span>{' '}
                              <strong className="text-slate-900">
                                {lookupResult.student.fatherName || '—'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Admission No.:</span>{' '}
                              <strong className="font-mono text-slate-900">
                                {lookupResult.student.admissionNo}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Mother&apos;s Name:</span>{' '}
                              <strong className="text-slate-900">
                                {lookupResult.student.motherName || '—'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Class &amp; Section:</span>{' '}
                              <strong className="text-[#0018A8]">
                                {lookupResult.student.className}
                                {lookupResult.student.section ? ` - ${lookupResult.student.section}` : ''}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Date of Birth:</span>{' '}
                              <strong className="font-mono text-slate-900">
                                {lookupResult.student.dob ? formatDateDMY(lookupResult.student.dob) : '—'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">Result Access:</span>{' '}
                              <strong className="text-rose-700 font-black">
                                {lang === 'hi'
                                  ? 'अंक लॉक (कार्यालय अनुमति आवश्यक)'
                                  : 'Marks Locked (Approval Required)'}
                              </strong>
                            </div>
                          </div>

                          {/* Blurred Subject-Wise Marks Table with Centered Unlock Notice Overlay */}
                          <div className="relative rounded-xl border-2 border-slate-300 overflow-hidden">
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="bg-[#0B1D51] text-white">
                                    <th className="py-2.5 px-2 text-center">#</th>
                                    <th className="py-2.5 px-3 text-left">Subject / विषय</th>
                                    <th className="py-2.5 px-2 text-center">Max</th>
                                    <th className="py-2.5 px-2 text-center">Theory</th>
                                    <th className="py-2.5 px-2 text-center">Prac.</th>
                                    <th className="py-2.5 px-2 text-center">Obtained</th>
                                    <th className="py-2.5 px-2 text-center">Grade</th>
                                    <th className="py-2.5 px-2 text-center">Result</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {maskedSubjectRows.map((row, idx) => (
                                    <tr key={`${row.subject}_${idx}`} className="bg-white">
                                      <td className="py-2.5 px-2 text-center font-mono text-slate-500">
                                        {idx + 1}
                                      </td>
                                      <td className="py-2.5 px-3 font-bold text-slate-900">
                                        {row.subject}
                                      </td>
                                      <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                                        {row.maxMarks}
                                      </td>
                                      <td
                                        aria-hidden="true"
                                        className="py-2.5 px-2 text-center font-mono font-bold text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                      >
                                        ••
                                      </td>
                                      <td
                                        aria-hidden="true"
                                        className="py-2.5 px-2 text-center font-mono font-bold text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                      >
                                        {row.hasPractical ? '••' : '—'}
                                      </td>
                                      <td
                                        aria-hidden="true"
                                        className="py-2.5 px-2 text-center font-mono font-black text-slate-600 blur-[6px] opacity-65 select-none pointer-events-none"
                                      >
                                        ••
                                      </td>
                                      <td
                                        aria-hidden="true"
                                        className="py-2.5 px-2 text-center font-bold text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                      >
                                        ••
                                      </td>
                                      <td
                                        aria-hidden="true"
                                        className="py-2.5 px-2 text-center font-black text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                      >
                                        ••••
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-sm">
                                    <td colSpan={2} className="py-3 px-3 text-slate-800">
                                      GRAND TOTAL / महायोग
                                    </td>
                                    <td className="py-3 px-2 text-center font-mono text-slate-600">
                                      {lookupResult.marksheet.totalMax ||
                                        maskedSubjectRows.reduce((s, r) => s + r.maxMarks, 0)}
                                    </td>
                                    <td
                                      colSpan={2}
                                      aria-hidden="true"
                                      className="py-3 px-2 text-center font-mono text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                    >
                                      ••.••%
                                    </td>
                                    <td
                                      aria-hidden="true"
                                      className="py-3 px-2 text-center font-mono text-slate-600 blur-[6px] opacity-65 select-none pointer-events-none"
                                    >
                                      •••
                                    </td>
                                    <td
                                      aria-hidden="true"
                                      className="py-3 px-2 text-center text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                    >
                                      ••
                                    </td>
                                    <td
                                      aria-hidden="true"
                                      className="py-3 px-2 text-center text-slate-500 blur-[6px] opacity-65 select-none pointer-events-none"
                                    >
                                      LOCKED
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>

                            {/* Frosted Center Overlay Card over Marks */}
                            <div className="inset-0 sm:absolute flex items-center justify-center p-4 bg-white/70 sm:bg-white/45 backdrop-blur-[1.5px]">
                              <div className="w-full max-w-md bg-white/95 border-2 border-rose-300 rounded-2xl shadow-xl p-4 sm:p-5 text-center space-y-2.5">
                                <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center mx-auto">
                                  <Lock className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm sm:text-base font-black text-[#0B1D51]">
                                  {lang === 'hi'
                                    ? 'विषयवार अंक छिपाए गए हैं (Subject Marks Locked)'
                                    : 'Subject-Wise Marks Hidden / Blurred'}
                                </h3>
                                {lookupResult.accessReason === 'FEE_DUE' ? (
                                  <div className="space-y-1">
                                    <p className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-1.5 inline-block">
                                      {lang === 'hi' ? 'बकाया स्कूल फीस:' : 'Pending School Fees:'}{' '}
                                      <strong className="font-mono text-rose-700 text-sm">
                                        {formatCurrency(lookupResult.feeSummary.pendingTotal)}
                                      </strong>
                                    </p>
                                    <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
                                      {lang === 'hi'
                                        ? 'पूर्ण विषयवार अंक व मार्कशीट PDF देखने के लिए कृपया विद्यालय कार्यालय में फीस जमा करें या Admin से अनुमति प्राप्त करें।'
                                        : 'Please clear pending fees at the school office or request Admin approval to view full subject-wise marks & download PDF.'}
                                    </p>
                                  </div>
                                ) : lookupResult.accessReason === 'ADMIN_APPROVAL_REQUIRED' ? (
                                  <div className="space-y-1">
                                    {lookupResult.feeSummary.pendingTotal > 0 && (
                                      <p className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-1.5 inline-block">
                                        {lang === 'hi' ? 'बकाया स्कूल फीस:' : 'Pending School Fees:'}{' '}
                                        <strong className="font-mono text-rose-700 text-sm">
                                          {formatCurrency(lookupResult.feeSummary.pendingTotal)}
                                        </strong>
                                      </p>
                                    )}
                                    <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
                                      {lang === 'hi'
                                        ? 'विद्यालय प्रशासन (Admin) द्वारा अभी इस विद्यार्थी का ऑनलाइन रिजल्ट Allow (अनलॉक) नहीं किया गया है। कृपया रिजल्ट देखने की अनुमति के लिए विद्यालय कार्यालय से संपर्क करें।'
                                        : 'Online result access has not been allowed for this student by School Admin yet. Please contact the school office for approval.'}
                                    </p>
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
                                    {lang === 'hi'
                                      ? 'विद्यालय प्रशासन (Admin) द्वारा इस विद्यार्थी के विषयवार अंक अभी लॉक किए गए हैं। पूर्ण मार्कशीट खुलवाने के लिए विद्यालय कार्यालय से संपर्क करें।'
                                      : 'Subject-wise marks for this student are currently withheld by School Administration. Please contact the school office.'}
                                  </p>
                                )}

                                {lookupResult.adminRemark && (
                                  <p className="text-[11px] font-bold text-slate-800 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg">
                                    {lang === 'hi' ? 'कार्यालय टिप्पणी:' : 'Office Note:'}{' '}
                                    {lookupResult.adminRemark}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                                  {schoolPhone && (
                                    <a
                                      href={buildWhatsAppUrl(
                                        schoolPhone,
                                        `नमस्ते ${schoolName}, मैं ${lookupResult.student.firstName} ${lookupResult.student.lastName} (कक्षा ${lookupResult.student.className}, रोल नं. ${lookupResult.student.rollNo}) के ऑनलाइन रिजल्ट के विषयवार अंक अनलॉक कराने के संबंध में संपर्क कर रहा/रही हूँ।`
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span>
                                        {lang === 'hi' ? 'WhatsApp कार्यालय' : 'WhatsApp Office'}
                                      </span>
                                    </a>
                                  )}
                                  {schoolPhone && (
                                    <a
                                      href={`tel:${schoolPhone.replace(/[^\d+]/g, '')}`}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-black shadow-xs"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      <span>{schoolPhone}</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Blurred Summary Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-[11px] font-bold text-slate-500 block">
                                Percentage / प्रतिशत
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-xl font-black font-mono text-slate-400 blur-[6px] select-none pointer-events-none inline-block"
                              >
                                ••.••%
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-[11px] font-bold text-slate-500 block">
                                Division / श्रेणी
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-sm font-black text-slate-400 blur-[6px] select-none pointer-events-none inline-block mt-1"
                              >
                                ••••••••
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                              <span className="text-[11px] font-bold text-rose-700 block">
                                Final Result / परिणाम
                              </span>
                              <span className="text-xs font-black text-rose-700 inline-flex items-center gap-1 mt-1">
                                <Lock className="w-3.5 h-3.5" />
                                <span>{lang === 'hi' ? 'अनलॉक प्रतीक्षित' : 'LOCKED'}</span>
                              </span>
                            </div>
                          </div>

                          {/* Footer notice — PDF locked */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-dashed border-slate-300 text-[11px] text-slate-600">
                            <span className="font-bold flex items-center gap-1.5 text-rose-800">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'hi'
                                  ? 'सत्यापन कोड (QR) व PDF डाउनलोड अनुमति मिलने के बाद स्वतः अनलॉक हो जाएंगे।'
                                  : 'QR Verification ID and PDF download will unlock automatically once approved.'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={resetSearch}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'नया सर्च' : 'Check Another'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* State B: NO MARKS */}
                {lookupResult?.status === 'NO_MARKS' && (
                  <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 text-center space-y-3 shadow-sm">
                    <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
                    <h2 className="text-base font-black text-slate-900">
                      {lang === 'hi' ? 'अंक अभी अपलोड नहीं हुए हैं' : 'Marks Not Uploaded Yet'}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {lang === 'hi'
                        ? `${lookupResult.student.firstName} ${lookupResult.student.lastName} के इस परीक्षा (${lookupResult.exam.name}) के अंक अभी दर्ज नहीं किए गए हैं।`
                        : `Marks for ${lookupResult.student.firstName} ${lookupResult.student.lastName} in ${lookupResult.exam.name} have not been uploaded yet.`}
                    </p>
                    <button
                      type="button"
                      onClick={resetSearch}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0018A8] text-white text-xs font-black cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'वापस जाएँ' : 'Check Another'}</span>
                    </button>
                  </div>
                )}

                {/* State C: ALLOWED — Step 1: Result Summary Card | Step 2: Full Marksheet & PDF/HD JPEG */}
                {lookupResult?.status === 'ALLOWED' && (() => {
                  const st = lookupResult.student;
                  const ex = lookupResult.exam;
                  const ms = lookupResult.marksheet;
                  const fullName = `${st.firstName} ${st.lastName}`.trim();
                  const photoUri = st.photoUrl ? resolveMediaUri(st.photoUrl, mediaCache) : '';
                  const initials = fullName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() || '')
                    .join('');

                  const isPass = ms.overallStatus === 'PASS';
                  const isSupp = ms.overallStatus === 'SUPPLEMENTARY';
                  const isLowPass = isPass && ms.percentage < 50;
                  const isDistinction = isPass && ms.percentage >= 75;

                  const statusLabelHi = isPass
                    ? 'उत्तीर्ण (PASS)'
                    : isSupp
                    ? 'पूरक (SUPPLEMENTARY)'
                    : 'अनुत्तीर्ण (FAIL)';
                  const statusLabelEn = isPass
                    ? 'PASSED'
                    : isSupp
                    ? 'SUPPLEMENTARY'
                    : 'NEEDS IMPROVEMENT (FAIL)';

                  const schoolMessage = isPass
                    ? isLowPass
                      ? {
                          titleHi: `बधाई हो ${fullName}! अगली बार और बेहतर प्रदर्शन करें`,
                          titleEn: `Congratulations ${fullName}! Aim Even Higher Next Time`,
                          bodyHi: `${schoolName} परिवार की ओर से आपको परीक्षा उत्तीर्ण करने की हार्दिक बधाई। आपने सफलता की सीढ़ी पार कर ली है — अब नियमित अभ्यास और लगन से आप अगले सत्र में और भी उच्च अंक व विशेष योग्यता हासिल कर सकते हैं। आपके उज्ज्वल भविष्य के लिए अनंत शुभकामनाएं!`,
                          bodyEn: `Warm congratulations from ${schoolName} on passing your examination! You have cleared this milestone — with consistent study and confidence, you can achieve even higher marks next term. Best wishes for a bright and successful future!`,
                        }
                      : isDistinction
                      ? {
                          titleHi: `हार्दिक बधाई एवं उज्ज्वल भविष्य की शुभकामनाएं, ${fullName}!`,
                          titleEn: `Heartiest Congratulations & Best Wishes, ${fullName}!`,
                          bodyHi: `${schoolName} के प्रधानाचार्य एवं समस्त शिक्षक परिवार की ओर से आपको विशेष योग्यता (${ms.percentage.toFixed(2)}%) के साथ शानदार सफलता प्राप्त करने पर बहुत-बहुत बधाई। आपकी मेहनत और लगन विद्यालय का गौरव है। ईश्वर करे आप जीवन की हर परीक्षा में ऐसे ही नए कीर्तिमान स्थापित करें — उज्ज्वल भविष्य की ढेरों शुभकामनाएं!`,
                          bodyEn: `Heartiest congratulations from the Principal and faculty of ${schoolName} on your outstanding achievement with Distinction (${ms.percentage.toFixed(2)}%)! Your dedication makes the entire school proud. We wish you continued excellence and a very bright future ahead!`,
                        }
                      : {
                          titleHi: `हार्दिक बधाई एवं उज्ज्वल भविष्य की शुभकामनाएं, ${fullName}!`,
                          titleEn: `Congratulations & Best Wishes for a Bright Future, ${fullName}!`,
                          bodyHi: `${schoolName} के प्रधानाचार्य एवं समस्त शिक्षक परिवार की ओर से आपको इस परीक्षा में सफल होने पर हार्दिक बधाई। आपकी मेहनत रंग लाई है — आगे भी इसी आत्मविश्वास और अनुशासन के साथ आगे बढ़ें। आपके सुनहरे और उज्ज्वल भविष्य के लिए विद्यालय परिवार की ओर से अनंत शुभकामनाएं!`,
                          bodyEn: `Warm congratulations from the Principal and teachers of ${schoolName} on successfully passing your examination! Your hard work has paid off. Keep moving forward with dedication and confidence — we wish you a very bright and successful future!`,
                        }
                    : isSupp
                    ? {
                        titleHi: `हिम्मत रखें ${fullName} — आप निश्चित ही बेहतर कर सकते हैं!`,
                        titleEn: `Stay Encouraged, ${fullName} — You Will Come Back Stronger!`,
                        bodyHi: `प्रिय ${fullName}, बिल्कुल निराश न हों। एक परीक्षा या किसी विषय में कम अंक आपकी असली क्षमता तय नहीं करते। ${schoolName} का पूरा शिक्षक परिवार आपके साथ है — पूरक परीक्षा (Supplementary) के लिए थोड़ी और मेहनत व अभ्यास करें, सफलता निश्चित ही आपकी होगी। आगे और अच्छा करने के लिए हमारी शुभकामनाएं!`,
                        bodyEn: `Dear ${fullName}, please do not feel discouraged. A supplementary result in a subject never defines your true potential. All teachers at ${schoolName} stand with you — with focused revision and steady effort, you will clear this with confidence and shine brightly!`,
                      }
                    : {
                        titleHi: `निराश न हों ${fullName} — हर असफलता नई शुरुआत का अवसर है`,
                        titleEn: `Do Not Lose Heart, ${fullName} — Every Setback Builds Strength`,
                        bodyHi: `प्रिय ${fullName}, इस परिणाम से बिल्कुल हताश न हों। असफलता कभी अंत नहीं होती, बल्कि और मजबूत बनकर आगे बढ़ने की पहली सीढ़ी होती है। ${schoolName} के सभी शिक्षक व विद्यालय परिवार आपके साथ खड़े हैं — धैर्य रखें, नियमित अभ्यास करें और मार्गदर्शन लें, अगली बार आप अवश्य शानदार सफलता प्राप्त करेंगे!`,
                        bodyEn: `Dear ${fullName}, please stay strong and do not feel disheartened. A tough result is never the end — it is a stepping stone to a stronger comeback. Your teachers and the entire ${schoolName} family stand firmly beside you. With steady effort and guidance, success will surely be yours!`,
                      };

                  return !showFullMarksheet ? (
                    <div className="space-y-5">
                      {/* Main Result Summary Card */}
                      <div className="bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
                        {/* Subtle Institutional Top Bar */}
                        <div
                          className={`px-5 sm:px-7 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
                            isPass
                              ? 'bg-[#0B1D51] text-white border-blue-900'
                              : isSupp
                              ? 'bg-amber-950 text-white border-amber-900'
                              : 'bg-slate-900 text-white border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-blue-100/90 font-semibold truncate">
                              {schoolName} · {ex.name} ({ex.academicYear || settings.activeAcademicYear || '2026-27'})
                            </p>
                            <h2 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
                              {lang === 'hi' ? 'ऑनलाइन परीक्षा परिणाम सारांश' : 'Online Examination Result Summary'}
                            </h2>
                          </div>
                          <button
                            type="button"
                            onClick={resetSearch}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'दूसरा रिजल्ट देखें' : 'Check Another'}</span>
                          </button>
                        </div>

                        <div className="p-5 sm:p-7 space-y-6">
                          {/* Student Profile Photo + Basic Details */}
                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                            {/* Profile Photo with Resilient Fallback */}
                            <div className="shrink-0">
                              {photoUri ? (
                                <img
                                  src={photoUri}
                                  alt={fullName}
                                  referrerPolicy="no-referrer"
                                  className="w-28 h-32 sm:w-32 sm:h-36 rounded-xl object-cover border-2 border-slate-200 shadow-sm bg-slate-50"
                                />
                              ) : (
                                <div className="w-28 h-32 sm:w-32 sm:h-36 rounded-xl bg-slate-100 border-2 border-slate-200 flex flex-col items-center justify-center text-[#0B1D51] shadow-xs">
                                  <User className="w-9 h-9 text-slate-400 mb-1" />
                                  <span className="text-lg font-black tracking-wider">
                                    {initials || 'ST'}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Basic Student Info */}
                            <div className="flex-1 min-w-0 w-full text-center sm:text-left space-y-3">
                              <div>
                                <h3 className="text-xl sm:text-2xl font-black text-[#0B1D51] tracking-tight">
                                  {fullName}
                                </h3>
                                <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1">
                                  <span>
                                    {lang === 'hi' ? 'कक्षा' : 'Class'}:{' '}
                                    <strong className="text-slate-900">
                                      {st.className}
                                      {st.section ? ` - ${st.section}` : ''}
                                    </strong>
                                  </span>
                                  <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                                  <span>
                                    {lang === 'hi' ? 'रोल नं.' : 'Roll No.'}:{' '}
                                    <strong className="font-mono tabular-nums text-[#0018A8]">
                                      {st.rollNo || '—'}
                                    </strong>
                                  </span>
                                  <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                                  <span>
                                    {lang === 'hi' ? 'प्रवेश सं.' : 'Adm. No.'}:{' '}
                                    <strong className="font-mono tabular-nums text-slate-900">
                                      {st.admissionNo || '—'}
                                    </strong>
                                  </span>
                                </p>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-3 border-t border-slate-100 text-xs sm:text-sm text-left">
                                <div className="flex justify-between sm:justify-start sm:gap-2">
                                  <span className="text-slate-500 font-medium">
                                    {lang === 'hi' ? 'पिता का नाम:' : "Father's Name:"}
                                  </span>
                                  <strong className="text-slate-900 font-bold">
                                    {st.fatherName || '—'}
                                  </strong>
                                </div>
                                <div className="flex justify-between sm:justify-start sm:gap-2">
                                  <span className="text-slate-500 font-medium">
                                    {lang === 'hi' ? 'माता का नाम:' : "Mother's Name:"}
                                  </span>
                                  <strong className="text-slate-900 font-bold">
                                    {st.motherName || '—'}
                                  </strong>
                                </div>
                                <div className="flex justify-between sm:justify-start sm:gap-2">
                                  <span className="text-slate-500 font-medium">
                                    {lang === 'hi' ? 'जन्म तिथि:' : 'Date of Birth:'}
                                  </span>
                                  <strong className="font-mono tabular-nums text-slate-900 font-bold">
                                    {st.dob ? formatDateDMY(st.dob) : '—'}
                                  </strong>
                                </div>
                                <div className="flex justify-between sm:justify-start sm:gap-2">
                                  <span className="text-slate-500 font-medium">
                                    {lang === 'hi' ? 'सत्यापन कोड:' : 'Verify ID:'}
                                  </span>
                                  <strong className="font-mono tabular-nums text-emerald-800 font-bold">
                                    {ms.verificationCode}
                                  </strong>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Result Outcome Strip: Status, Percentage, Total Marks, Division */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
                            <div
                              className={`rounded-xl p-4 border text-center ${
                                isPass
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : isSupp
                                  ? 'bg-amber-50 border-amber-200'
                                  : 'bg-rose-50 border-rose-200'
                              }`}
                            >
                              <span className="text-xs font-semibold text-slate-600 block">
                                {lang === 'hi' ? 'परिणाम (Result)' : 'Final Result'}
                              </span>
                              <div
                                className={`mt-1.5 inline-flex items-center justify-center gap-1.5 text-sm sm:text-base font-black ${
                                  isPass
                                    ? 'text-emerald-800'
                                    : isSupp
                                    ? 'text-amber-900'
                                    : 'text-rose-800'
                                }`}
                              >
                                {isPass ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 shrink-0" />
                                )}
                                <span>{lang === 'hi' ? statusLabelHi : statusLabelEn}</span>
                              </div>
                            </div>

                            <div className="rounded-xl p-4 bg-slate-50 border border-slate-200 text-center">
                              <span className="text-xs font-semibold text-slate-600 block">
                                {lang === 'hi' ? 'प्रतिशत (Percentage)' : 'Percentage'}
                              </span>
                              <div className="mt-1 text-2xl font-black font-mono tabular-nums text-[#0B1D51]">
                                {ms.percentage.toFixed(2)}%
                              </div>
                            </div>

                            <div className="rounded-xl p-4 bg-slate-50 border border-slate-200 text-center">
                              <span className="text-xs font-semibold text-slate-600 block">
                                {lang === 'hi' ? 'प्राप्तांक (Total Marks)' : 'Total Marks'}
                              </span>
                              <div className="mt-1 text-xl font-black font-mono tabular-nums text-slate-900">
                                {ms.totalObtained}
                                <span className="text-sm font-bold text-slate-500">
                                  {' '}
                                  / {ms.totalMax}
                                </span>
                              </div>
                            </div>

                            <div className="rounded-xl p-4 bg-slate-50 border border-slate-200 text-center">
                              <span className="text-xs font-semibold text-slate-600 block">
                                {lang === 'hi' ? 'श्रेणी / ग्रेड' : 'Division / Grade'}
                              </span>
                              <div className="mt-1 text-sm font-black text-[#0018A8]">
                                {lang === 'hi' ? ms.divisionHi : ms.divisionEn}
                              </div>
                              <div className="text-xs font-mono font-bold text-slate-600 mt-0.5">
                                {lang === 'hi' ? 'ग्रेड:' : 'Grade:'} {ms.overallGrade}
                                {lookupResult.classRank
                                  ? ` · Rank #${lookupResult.classRank}`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          {/* Personalized School Congratulatory / Encouraging Message */}
                          <div
                            className={`rounded-xl p-5 border ${
                              isPass && !isLowPass
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                : isLowPass || isSupp
                                ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                                : 'bg-blue-50/70 border-blue-200 text-slate-900'
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                  isPass && !isLowPass
                                    ? 'bg-emerald-600 text-white'
                                    : isLowPass || isSupp
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-[#0B1D51] text-white'
                                }`}
                              >
                                {isPass && !isLowPass ? (
                                  <Trophy className="w-5 h-5" />
                                ) : (
                                  <HeartHandshake className="w-5 h-5" />
                                )}
                              </div>
                              <div className="space-y-1.5 min-w-0">
                                <h4 className="text-sm sm:text-base font-black leading-snug">
                                  {lang === 'hi' ? schoolMessage.titleHi : schoolMessage.titleEn}
                                </h4>
                                <p className="text-xs sm:text-sm leading-relaxed font-medium opacity-90">
                                  {lang === 'hi' ? schoolMessage.bodyHi : schoolMessage.bodyEn}
                                </p>
                                <p className="text-xs font-bold opacity-75 pt-1">
                                  — {schoolName}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Primary Action: View Full Marksheet / Report Card */}
                          <div className="pt-2 flex flex-col items-center gap-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => setShowFullMarksheet(true)}
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-sm font-black shadow-md cursor-pointer transition whitespace-nowrap"
                            >
                              <FileText className="w-4 h-4 shrink-0" />
                              <span>
                                {lang === 'hi'
                                  ? 'पूर्ण मार्कशीट / रिपोर्ट कार्ड देखें (View Full Marksheet)'
                                  : 'View Full Marksheet / Report Card'}
                              </span>
                            </button>
                            <p className="text-xs text-slate-500 font-medium">
                              {lang === 'hi'
                                ? 'विषयवार अंक देखने और उच्च गुणवत्ता PDF / HD JPEG डाउनलोड करने के लिए ऊपर क्लिक करें।'
                                : 'Click above to view subject-wise marks and download in PDF or HD JPEG format.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-2xs space-y-3 no-print">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setShowFullMarksheet(false)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'सारांश पर वापस' : 'Back to Summary'}</span>
                            </button>
                            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                              <Eye className="w-4 h-4 text-emerald-600" />
                              <span>
                                {lang === 'hi' ? 'पूर्ण अंकतालिका (Full Marksheet)' : 'Full Marksheet'}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handlePrintOfficialMarksheet}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-black cursor-pointer shadow-xs whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'hi' ? 'प्रिंट करें' : 'Print'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingFormat !== null}
                              onClick={() => void handleDownloadMarksheetPdf()}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-xs whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>
                                {downloadingFormat === 'PDF'
                                  ? lang === 'hi'
                                    ? 'PDF बन रही है...'
                                    : 'Saving PDF...'
                                  : lang === 'hi'
                                  ? 'PDF डाउनलोड'
                                  : 'Download PDF'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingFormat !== null}
                              onClick={() => void handleDownloadMarksheetJpeg()}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-xs whitespace-nowrap"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>
                                {downloadingFormat === 'JPEG'
                                  ? lang === 'hi'
                                    ? 'JPEG बन रहा है...'
                                    : 'Saving JPEG...'
                                  : lang === 'hi'
                                  ? 'HD JPEG डाउनलोड'
                                  : 'Download HD JPEG'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={resetSearch}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'नया सर्च' : 'Check Another'}</span>
                            </button>
                          </div>
                        </div>

                        {/* 4 Branded Marksheet Design Switcher */}
                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-slate-600">
                            {lang === 'hi'
                              ? 'मार्कशीट डिज़ाइन / फॉर्मेट चुनें:'
                              : 'Select Marksheet Style:'}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {MARKSHEET_DESIGN_OPTIONS.map((opt) => {
                              const isSelected = marksheetDesign === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setMarksheetDesign(opt.id)}
                                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#0B1D51] text-white border-[#0B1D51] shadow-xs'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-xs shrink-0 border border-white/60"
                                    style={{ backgroundColor: opt.accentHex }}
                                  />
                                  <span>{lang === 'hi' ? opt.labelHi : opt.labelEn}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto pb-2">
                        <div ref={allowedMarksheetRef} className="min-w-[680px]">
                          <MarksheetTemplateRenderer
                            design={marksheetDesign}
                            lang={lang}
                            data={{
                              schoolName: schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL',
                              schoolNameHi: 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा',
                              schoolAddress,
                              udiseCode,
                              affiliation,
                              schoolPhone,
                              docLogo,
                              examName: ex.name,
                              examType: ex.examType,
                              session:
                                ex.academicYear ||
                                settings.activeAcademicYear ||
                                '2026-27',
                              studentName: fullName,
                              fatherName: st.fatherName || '—',
                              motherName: st.motherName || '—',
                              className: st.className,
                              section: st.section,
                              rollNo: st.rollNo || '—',
                              admissionNo: st.admissionNo || '—',
                              dob: st.dob,
                              sssmId: st.sssmId,
                              studentPhoto: photoUri || undefined,
                              rows: ms.rows.map((r) => ({
                                subject: r.subject,
                                maxTotal: r.maxMarks,
                                passThreshold: Math.ceil(
                                  r.maxMarks * ((ex.passingPercent || 33) / 100)
                                ),
                                maxTheory: r.maxTheory,
                                maxPractical: r.maxPractical,
                                theory: r.theory,
                                practical: r.practical,
                                obtained: r.obtainedMarks,
                                isAbsent: r.isAbsent,
                                grade: r.grade,
                                passed: r.passed,
                                percent: r.percent,
                              })),
                              totalMax: ms.totalMax,
                              totalObtained: ms.totalObtained,
                              percentage: ms.percentage,
                              overallGrade: ms.overallGrade,
                              divisionHi: ms.divisionHi,
                              divisionEn: ms.divisionEn,
                              overallStatus: ms.overallStatus,
                              classRankLabel: lookupResult.classRank
                                ? `#${lookupResult.classRank}${
                                    lookupResult.classTotalAppeared
                                      ? ` / ${lookupResult.classTotalAppeared}`
                                      : ''
                                  }`
                                : undefined,
                              verificationCode: ms.verificationCode,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </>
        )}

        {/* TAB 2: VERIFY MARKSHEET BY CODE */}
        {activeTab === 'verify' && (
          <div className="bg-white border-2 border-emerald-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-700" />
                <span>
                  {lang === 'hi'
                    ? 'ऑनलाइन मार्कशीट प्रमाणिकता सत्यापन (Verify by ID)'
                    : 'Verify Provisional Marksheet Authenticity'}
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? 'अंकतालिका पर लिखा Verification ID (जैसे MMPS-R123456-0101) दर्ज करके जांचें कि वह विद्यालय के रिकॉर्ड में असली है।'
                  : 'Enter the Verification ID printed on a marksheet (e.g. MMPS-R123456-0101) to confirm authenticity.'}
              </p>
            </div>
            <form onSubmit={handleVerifyByCode} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={verifyCodeInput}
                onChange={(e) => setVerifyCodeInput(e.target.value)}
                placeholder="MMPS-R123456-0101"
                className="flex-1 px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-600 focus:outline-hidden font-mono text-sm font-bold uppercase"
              />
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer shrink-0"
              >
                {lang === 'hi' ? 'सत्यापित करें' : 'Verify Now'}
              </button>
            </form>
            {verifyResult && (
              <div
                className={`p-4 rounded-xl border-2 text-xs space-y-2 ${
                  verifyResult.found
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}
              >
                <p className="font-black flex items-center gap-2">
                  {verifyResult.found ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                  <span>{verifyResult.message}</span>
                </p>
                {verifyResult.detail && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-200">
                    <div>
                      <span className="text-slate-600 block">Student</span>
                      <strong>{verifyResult.detail.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-600 block">Class &amp; Roll</span>
                      <strong>
                        {verifyResult.detail.className} (#{verifyResult.detail.rollNo})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-600 block">Result</span>
                      <strong className="text-emerald-800">
                        {verifyResult.detail.percentage.toFixed(2)}% ({verifyResult.detail.status})
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MERIT HIGHLIGHTS */}
        {activeTab === 'merit' && config.showToppersPreview && (
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-600" />
              <span>
                {lang === 'hi' ? 'विद्यालय मेरिट सूची (Top Performers)' : 'School Merit Highlights'}
              </span>
            </h2>
            {isWaitingCountdown ? (
              <p className="text-xs text-slate-500 py-6 text-center font-bold">
                {lang === 'hi'
                  ? 'काउंटडाउन समाप्त होने पर मेरिट सूची यहाँ प्रदर्शित होगी।'
                  : 'Merit highlights will appear once the countdown completes.'}
              </p>
            ) : portalInsights.toppers.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center font-bold">
                {lang === 'hi'
                  ? 'अभी कोई प्रकाशित मेरिट रिकॉर्ड उपलब्ध नहीं है।'
                  : 'No published merit entries available yet.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {portalInsights.toppers.map((tp, idx) => (
                  <div
                    key={`${tp.studentName}_${idx}`}
                    className={`p-4 rounded-xl border-2 space-y-1.5 ${
                      idx === 0
                        ? 'bg-amber-50 border-amber-400'
                        : idx === 1
                        ? 'bg-slate-50 border-slate-300'
                        : 'bg-blue-50/50 border-blue-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-[#0B1D51] text-amber-300 text-[10px] font-black">
                        Rank #{idx + 1}
                      </span>
                      <span className="text-lg font-black font-mono text-emerald-700">
                        {tp.percentage.toFixed(2)}%
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-[#0B1D51]">{tp.studentName}</h3>
                    <p className="text-[11px] font-bold text-slate-600">
                      {tp.className} · {tp.examName}
                    </p>
                    <p className="text-[10px] font-extrabold text-amber-900">{tp.division}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GRADING SCALE & HELP / FAQ */}
        {activeTab === 'help' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {config.showGradingScale && (
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#0018A8]" />
                  <span>
                    {lang === 'hi' ? 'आधिकारिक ग्रेडिंग स्केल' : 'Official Grading Scale'}
                  </span>
                </h3>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="py-2 px-2.5 text-left border border-slate-200">Marks %</th>
                      <th className="py-2 px-2.5 text-center border border-slate-200">Grade</th>
                      <th className="py-2 px-2.5 text-left border border-slate-200">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {GRADING_SCALE_ROWS.map((g) => (
                      <tr key={g.grade}>
                        <td className="py-1.5 px-2.5 font-mono font-bold border border-slate-200">
                          {g.range}
                        </td>
                        <td className="py-1.5 px-2.5 text-center font-black text-[#0018A8] border border-slate-200">
                          {g.grade}
                        </td>
                        <td className="py-1.5 px-2.5 border border-slate-200 text-slate-700">
                          {lang === 'hi' ? g.labelHi : g.labelEn}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className={config.showGradingScale ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
              {config.showFaqHelp && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-emerald-700" />
                    <span>
                      {lang === 'hi' ? 'अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions'}
                    </span>
                  </h3>
                  <div className="space-y-2">
                    {FAQS.map((item, idx) => {
                      const open = openFaqIdx === idx;
                      return (
                        <div key={idx} className="border border-slate-200 rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setOpenFaqIdx(open ? null : idx)}
                            className="w-full px-4 py-2.5 text-left text-xs font-extrabold text-slate-900 bg-slate-50 hover:bg-blue-50 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span>{lang === 'hi' ? item.qHi : item.qEn}</span>
                            {open ? (
                              <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" />
                            ) : (
                              <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
                            )}
                          </button>
                          {open && (
                            <p className="px-4 py-3 text-xs text-slate-700 leading-relaxed bg-white">
                              {lang === 'hi' ? item.aHi : item.aEn}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-black text-amber-300">
                    {lang === 'hi' ? 'सहायता केंद्र (School Result Helpline)' : 'School Result Helpline'}
                  </p>
                  <p className="text-blue-100 mt-0.5">
                    {config.helplineHours || '9:00 AM – 2:30 PM (Mon–Sat)'}
                    {schoolPhone ? ` · ${schoolPhone}` : ''}
                  </p>
                </div>
                {schoolPhone && (
                  <a
                    href={buildWhatsAppUrl(
                      schoolPhone,
                      `नमस्ते ${schoolName}, मुझे ऑनलाइन रिजल्ट देखने में सहायता चाहिए।`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Help</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="bg-slate-900 text-slate-300 text-[11px] py-4 px-4 text-center">
        © {new Date().getFullYear()} {schoolName}, {schoolAddress} · Official Online Result Portal
        {schoolPhone ? ` · Helpline: ${schoolPhone}` : ''}
      </footer>
    </div>
  );
};
