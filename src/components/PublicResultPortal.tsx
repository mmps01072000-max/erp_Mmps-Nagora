import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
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
import { printHtmlDocument } from '../lib/printUtils';
import { escapeHtmlText } from '../lib/payoutSecurityUtils';
import {
  computeExamMarksheetSummary,
  computeStudentFeeSummary,
  DEFAULT_ONLINE_RESULT_CONFIG,
  evaluateStudentResultAccess,
  ExamMarksheetSummary,
  formatScheduledDateTime,
  getCountdownParts,
  getOfficialOnlineResultUrl,
  GRADING_SCALE_ROWS,
  isExamPublishedOnline,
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
  const { coreDirectory, studentsData, financeData, academicOps, mediaCache } = useErp();

  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [activeTab, setActiveTab] = useState<PortalTab>('check');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [rollOrAdm, setRollOrAdm] = useState('');
  const [verifyValue, setVerifyValue] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResultState | null>(null);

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

  const publishedExams = useMemo(() => {
    const all = academicOps.exams || [];
    return all.filter((ex) => isExamPublishedOnline(ex, config));
  }, [academicOps.exams, config]);

  const activeExamId = useMemo(() => {
    if (selectedExamId && publishedExams.some((e) => e.id === selectedExamId)) {
      return selectedExamId;
    }
    return publishedExams[0]?.id || '';
  }, [selectedExamId, publishedExams]);

  const activeExam = useMemo(
    () => publishedExams.find((e) => e.id === activeExamId) || null,
    [publishedExams, activeExamId]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    (coreDirectory.classes || []).forEach((c) => {
      if (c.name) set.add(c.name);
    });
    (studentsData.students || []).forEach((s) => {
      if (s.className) set.add(s.className);
    });
    return Array.from(set);
  }, [coreDirectory.classes, studentsData.students]);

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

    const allStudents = studentsData.students || [];
    const allMarks = academicOps.examMarks || [];
    const targetExams = activeExam ? [activeExam] : publishedExams;

    targetExams.forEach((ex) => {
      allStudents.forEach((st) => {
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
    activeExam,
    studentsData,
    academicOps.examMarks,
    coreDirectory,
    financeData,
  ]);

  const handleCheckResult = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLookupResult(null);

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

    if (!activeExam) {
      setErrorMsg(
        lang === 'hi'
          ? 'अभी कोई परीक्षा परिणाम ऑनलाइन प्रकाशित नहीं किया गया है।'
          : 'No exam result has been published online yet.'
      );
      return;
    }

    const q = rollOrAdm.trim().toLowerCase();
    if (!q) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया अपना रोल नंबर या प्रवेश संख्या (Admission No.) दर्ज करें।'
          : 'Please enter your Roll Number or Admission Number.'
      );
      return;
    }

    const candidates = (studentsData.students || []).filter((st) => {
      if (selectedClass !== 'ALL' && st.className !== selectedClass) return false;
      const roll = String(st.rollNo || '').trim().toLowerCase();
      const adm = String(st.admissionNo || '').trim().toLowerCase();
      return roll === q || adm === q;
    });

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

      matchedStudent =
        candidates.find((st) => {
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
        }) || null;

      if (!matchedStudent) {
        setErrorMsg(
          lang === 'hi'
            ? 'जन्म तिथि या मोबाइल के अंतिम 4 अंक रिकॉर्ड से मेल नहीं खाए। कृपया सही जानकारी दर्ज करें।'
            : 'Date of Birth or Mobile last 4 digits did not match our records. Please try again.'
        );
        return;
      }
    } else if (candidates.length > 1) {
      matchedStudent =
        candidates.find((s) => s.className === activeExam.className) || candidates[0];
    } else {
      matchedStudent = candidates[0];
    }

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
    const marksheet = computeExamMarksheetSummary(
      matchedStudent,
      activeExam,
      academicOps.examMarks || []
    );
    const adminRemark = config.studentRemarks?.[matchedStudent.id];

    if (!access.canView) {
      setLookupResult({
        status: 'WITHHELD',
        student: matchedStudent,
        exam: activeExam,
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
        exam: activeExam,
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
      exam: activeExam,
      feeSummary,
      accessReason: access.reason,
      adminRemark,
      marksheet,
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
    setErrorMsg(null);
    setRollOrAdm('');
    setVerifyValue('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EDF2FF] via-white to-[#FFF8EB] flex flex-col">
      {/* Top Tricolor & Gold Official Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />

      {/* Board-Style Official School Header */}
      <header className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white shadow-lg border-b-4 border-amber-400">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={docLogo}
              alt={schoolName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white object-contain border-2 border-amber-400 p-1 shadow-md shrink-0"
            />
            <div>
              <span className="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#0B1D51] text-[10px] font-black uppercase tracking-wider mb-1">
                {lang === 'hi'
                  ? config.portalHeadingHi || 'आधिकारिक ऑनलाइन परीक्षा परिणाम पोर्टल'
                  : config.portalHeadingEn || 'Official Online Examination Result Portal'}
              </span>
              <h1 className="text-lg sm:text-2xl font-black tracking-tight leading-tight">
                {schoolName}
              </h1>
              <p className="text-[11px] sm:text-xs text-blue-100 font-semibold">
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
                            value={activeExamId}
                            onChange={(e) => setSelectedExamId(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#0018A8] focus:outline-hidden text-sm font-bold text-slate-900 bg-white"
                          >
                            {publishedExams.map((ex) => (
                              <option key={ex.id} value={ex.id}>
                                {ex.name} ({ex.className} · {ex.academicYear})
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

                {/* State A: WITHHELD */}
                {lookupResult?.status === 'WITHHELD' && (
                  <div className="bg-white border-2 border-rose-300 rounded-2xl shadow-lg overflow-hidden">
                    <div className="bg-gradient-to-r from-rose-700 to-red-800 px-5 py-4 text-white flex items-center gap-2.5">
                      <Lock className="w-6 h-6 text-amber-300 shrink-0" />
                      <div>
                        <h2 className="text-base font-black">
                          {lang === 'hi' ? 'परिणाम रोका गया (Result Withheld)' : 'Result Withheld'}
                        </h2>
                        <p className="text-xs text-rose-100">
                          {lookupResult.accessReason === 'ADMIN_BLOCKED'
                            ? lang === 'hi'
                              ? 'प्रशासनिक कारण से आपका परिणाम अभी रोका गया है।'
                              : 'Your result is currently held by school administration.'
                            : lang === 'hi'
                            ? 'विद्यालय की बकाया फीस के कारण ऑनलाइन परिणाम लॉक है।'
                            : 'Online result is locked due to pending school fees.'}
                        </p>
                      </div>
                    </div>

                    <div className="p-6 space-y-4 text-center">
                      <div className="inline-flex flex-col sm:flex-row items-center gap-4 px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <span>
                          <strong>{lang === 'hi' ? 'विद्यार्थी:' : 'Student:'}</strong>{' '}
                          <span className="font-black text-[#0B1D51]">
                            {lookupResult.student.firstName} {lookupResult.student.lastName}
                          </span>
                        </span>
                        <span>
                          <strong>{lang === 'hi' ? 'कक्षा:' : 'Class:'}</strong>{' '}
                          {lookupResult.student.className}
                        </span>
                        <span>
                          <strong>{lang === 'hi' ? 'रोल नं.:' : 'Roll No.:'}</strong>{' '}
                          <span className="font-mono font-bold">{lookupResult.student.rollNo}</span>
                        </span>
                      </div>

                      {lookupResult.accessReason === 'FEE_DUE' && (
                        <div className="max-w-md mx-auto p-4 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-1">
                          <span className="text-xs font-extrabold text-amber-900 block">
                            {lang === 'hi' ? 'बकाया स्कूल फीस (Pending Fees)' : 'Pending School Fees'}
                          </span>
                          <div className="text-3xl font-black font-mono text-rose-700">
                            {formatCurrency(lookupResult.feeSummary.pendingTotal)}
                          </div>
                          <p className="text-[11px] text-amber-900 font-semibold pt-1">
                            {lang === 'hi'
                              ? 'कृपया विद्यालय कार्यालय में फीस जमा करें या विशेष अनुमति के लिए Admin से संपर्क करें। फीस क्लियर होते ही आपका परिणाम इसी लिंक पर तुरंत खुल जाएगा।'
                              : 'Please clear your pending dues at the school office or request Admin approval. Once cleared, your marksheet unlocks immediately.'}
                          </p>
                        </div>
                      )}

                      {lookupResult.adminRemark && (
                        <p className="text-xs font-bold text-slate-700 bg-slate-100 inline-block px-4 py-2 rounded-lg">
                          {lang === 'hi' ? 'कार्यालय टिप्पणी:' : 'Office Note:'} {lookupResult.adminRemark}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        {schoolPhone && (
                          <a
                            href={buildWhatsAppUrl(
                              schoolPhone,
                              `नमस्ते ${schoolName}, मैं ${lookupResult.student.firstName} ${lookupResult.student.lastName} (कक्षा ${lookupResult.student.className}, रोल नं. ${lookupResult.student.rollNo}) के ऑनलाइन रिजल्ट एवं फीस के संबंध में बात करना चाहता/चाहती हूँ।`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>
                              {lang === 'hi' ? 'WhatsApp स्कूल कार्यालय' : 'WhatsApp School Office'}
                            </span>
                          </a>
                        )}
                        {schoolPhone && (
                          <a
                            href={`tel:${schoolPhone.replace(/[^\d+]/g, '')}`}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-black shadow-sm"
                          >
                            <Phone className="w-4 h-4" />
                            <span>{schoolPhone}</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={resetSearch}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'दूसरा रिजल्ट देखें' : 'Check Another'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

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

                {/* State C: ALLOWED — Official Board-Style Marksheet with QR */}
                {lookupResult?.status === 'ALLOWED' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-2xs">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>
                          {lookupResult.accessReason === 'ADMIN_ALLOWED'
                            ? lang === 'hi'
                              ? 'Admin विशेष अनुमति द्वारा सत्यापित'
                              : 'Approved by School Admin'
                            : lang === 'hi'
                            ? 'आधिकारिक परिणाम उपलब्ध है'
                            : 'Official Result Verified'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePrintOfficialMarksheet}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer shadow-xs"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'hi' ? 'मार्कशीट डाउनलोड / प्रिंट (PDF)' : 'Download / Print PDF'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={resetSearch}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'नया सर्च' : 'Check Another'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border-4 border-[#0B1D51] ring-4 ring-amber-400/50 rounded-2xl shadow-xl overflow-hidden">
                      <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]" />
                      <div className="p-5 sm:p-7 space-y-5">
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
                            <div className="mt-2 inline-block px-4 py-1 rounded-full bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-amber-300 text-xs font-black tracking-wide">
                              {lookupResult.exam.name} ({lookupResult.exam.academicYear})
                            </div>
                          </div>
                          {(() => {
                            const photo = lookupResult.student.photoUrl
                              ? resolveMediaUri(lookupResult.student.photoUrl, mediaCache)
                              : '';
                            return photo ? (
                              <img
                                src={photo}
                                alt="Student"
                                className="w-16 h-20 rounded-lg object-cover border-2 border-[#0B1D51]"
                              />
                            ) : null;
                          })()}
                        </div>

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
                            <span className="text-slate-500 font-semibold">Verification ID:</span>{' '}
                            <strong className="font-mono text-emerald-700">
                              {lookupResult.marksheet.verificationCode}
                            </strong>
                          </div>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-slate-300">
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
                              {lookupResult.marksheet.rows.map((row, idx) => (
                                <tr key={`${row.subject}_${idx}`} className="hover:bg-blue-50/40">
                                  <td className="py-2.5 px-2 text-center font-mono text-slate-500">{idx + 1}</td>
                                  <td className="py-2.5 px-3 font-bold text-slate-900">{row.subject}</td>
                                  <td className="py-2.5 px-2 text-center font-mono">{row.maxMarks}</td>
                                  <td className="py-2.5 px-2 text-center font-mono">{row.isAbsent ? 'AB' : row.theory}</td>
                                  <td className="py-2.5 px-2 text-center font-mono">
                                    {row.maxPractical > 0 ? (row.isAbsent ? 'AB' : row.practical) : '—'}
                                  </td>
                                  <td className={`py-2.5 px-2 text-center font-mono font-black ${row.passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                                    {row.isAbsent ? 'ABSENT' : row.obtainedMarks}
                                  </td>
                                  <td className="py-2.5 px-2 text-center font-bold">{row.grade}</td>
                                  <td className={`py-2.5 px-2 text-center font-black ${row.passed ? 'text-emerald-700' : 'text-rose-700'}`}>
                                    {row.passed ? 'PASS' : row.isAbsent ? 'AB' : 'SUPP'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="bg-emerald-50 border-t-2 border-emerald-400 font-black text-sm">
                                <td colSpan={2} className="py-3 px-3 text-emerald-900">GRAND TOTAL / महायोग</td>
                                <td className="py-3 px-2 text-center font-mono">{lookupResult.marksheet.totalMax}</td>
                                <td colSpan={2} className="py-3 px-2 text-center text-[#0018A8] font-mono">
                                  {lookupResult.marksheet.percentage.toFixed(2)}%
                                </td>
                                <td className="py-3 px-2 text-center font-mono text-emerald-800">
                                  {lookupResult.marksheet.totalObtained}
                                </td>
                                <td className="py-3 px-2 text-center">{lookupResult.marksheet.overallGrade}</td>
                                <td className={`py-3 px-2 text-center ${lookupResult.marksheet.overallStatus === 'PASS' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {lookupResult.marksheet.overallStatus}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                            <span className="text-[11px] font-bold text-blue-700 block">Percentage / प्रतिशत</span>
                            <span className="text-xl font-black font-mono text-[#0018A8]">
                              {lookupResult.marksheet.percentage.toFixed(2)}%
                            </span>
                          </div>
                          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                            <span className="text-[11px] font-bold text-amber-800 block">Division / श्रेणी</span>
                            <span className="text-sm font-black text-amber-950 block mt-0.5">
                              {lang === 'hi' ? lookupResult.marksheet.divisionHi : lookupResult.marksheet.divisionEn}
                            </span>
                          </div>
                          <div className={`p-3 rounded-xl border ${lookupResult.marksheet.overallStatus === 'PASS' ? 'bg-emerald-50 border-emerald-300' : 'bg-rose-50 border-rose-300'}`}>
                            <span className="text-[11px] font-bold text-slate-700 block">Final Result / परिणाम</span>
                            <span className={`text-xl font-black block ${lookupResult.marksheet.overallStatus === 'PASS' ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {lookupResult.marksheet.overallStatus}
                            </span>
                          </div>
                        </div>

                        {/* QR Authenticity Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-dashed border-slate-300">
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 bg-white border border-slate-300 rounded-lg shrink-0">
                              <QRCodeSVG
                                value={`${getOfficialOnlineResultUrl()} | ID:${lookupResult.marksheet.verificationCode} | Roll:${lookupResult.student.rollNo} | ${lookupResult.marksheet.percentage.toFixed(2)}% | ${lookupResult.marksheet.overallStatus}`}
                                size={64}
                                level="M"
                              />
                            </div>
                            <div className="text-[11px] text-slate-600 space-y-0.5">
                              <p className="font-black text-[#0B1D51]">
                                Digital Verification Code:{' '}
                                <span className="font-mono text-emerald-700">
                                  {lookupResult.marksheet.verificationCode}
                                </span>
                              </p>
                              <p>
                                {lang === 'hi'
                                  ? 'यह ऑनलाइन कंप्यूटर-जनित अस्थायी अंकतालिका है। मूल अंकतालिका विद्यालय कार्यालय से प्राप्त करें।'
                                  : 'Computer-generated provisional online marksheet. Collect original printed copy from the school office.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handlePrintOfficialMarksheet}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0018A8] text-xs font-extrabold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print Marksheet</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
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
