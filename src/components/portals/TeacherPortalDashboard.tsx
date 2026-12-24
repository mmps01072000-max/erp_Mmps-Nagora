import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit2,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  IndianRupee,
  KeyRound,
  Lock,
  Megaphone,
  Phone,
  Printer,
  Send,
  ShieldCheck,
  User as UserIcon,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { formatCurrency, generateId, resolveMediaUri, todayIso } from '../../lib/mediaUtils';
import {
  ActiveTab,
  AttendanceStatus,
  DEFAULT_PORTAL_PASSWORD,
  DEFAULT_PORTAL_PERMISSIONS,
  Notice,
} from '../../types/erp';
import {
  isValidAadhaar12,
  isValidMobile10,
  isValidSssm9,
  sanitizeAadhaar12,
  sanitizeMobile10,
  sanitizeSssm9,
} from '../../lib/validationUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { getAllowedTabsForRole, isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { dispatchModuleSubTab, MODULE_SUB_MENUS, SubTabSelectEventDetail } from '../Layout';
import { OfficialSchoolNoticeCard } from '../OfficialSchoolNoticeCard';
import { DEFAULT_MP_SCHOOL_HOLIDAYS } from '../../lib/academicAutoGenerators';
import { formatMonthLabel, getMonthDayColumns } from '../../lib/attendanceRegisterUtils';
import { printElementWithStyles } from '../../lib/printUtils';
import { exportStyledExcelWorkbook } from '../../lib/styledExcelUtils';
import {
  WEEKDAY_HI_LABELS,
  buildTeacherPersonalSchedule,
  formatTime12h,
  getTeacherAttendanceAccess,
  getTodayWeekdayName,
} from '../../lib/teacherAssignmentUtils';
import { TeacherPayoutDetailsCard } from '../TeacherPayoutDetailsCard';
import {
  exportSingleTeacherTimetableExcel,
  printSingleTeacherTimetable,
} from '../../lib/timetableExportUtils';
import { StaffMobileBellBar } from '../StaffMobileBellBar';
import {
  computeStaffRunningBalance,
  getSalaryInstallments,
  getSlipSettlement,
} from '../../lib/salaryCalcUtils';

interface TeacherPortalDashboardProps {
  onNavigate: (tab: ActiveTab) => void;
}

const DEFAULT_BILINGUAL_SCHOOL_NOTICES: Notice[] = [
  {
    id: 'default_notice_1',
    titleHi: 'आवश्यक शैक्षणिक एवं उपस्थिति निर्देश (सत्र 2026-27)',
    titleEn: 'Important Academic & Attendance Guidelines (Session 2026-27)',
    contentHi:
      'सभी शिक्षक एवं छात्र कृपया ध्यान दें: दैनिक कक्षा उपस्थिति, गृहकार्य डायरी और परीक्षा अंक प्रविष्टि समय पर पोर्टल पर अपडेट करें तथा विद्यालय समय का पालन करें।',
    contentEn:
      'Attention all Faculty & Students: Please ensure daily class attendance, homework diary updates, and exam marks entries are completed on schedule and school timings are strictly followed.',
    date: todayIso(),
    targetRole: 'ALL',
    isImportant: true,
  },
  {
    id: 'default_notice_2',
    titleHi: 'परीक्षा प्रवेश पत्र, फीस एवं प्रगति पत्रक सूचना',
    titleEn: 'Exam Admit Card, Fee Ledger & Report Card Notice',
    contentHi:
      'आगामी परीक्षाओं के प्रवेश पत्र (Admit Card), समय-सारणी और रिपोर्ट कार्ड पोर्टल के मेनू एवं सब-मेनू में उपलब्ध हैं। किसी भी संशोधन हेतु विद्यालय कार्यालय से संपर्क करें।',
    contentEn:
      'Upcoming exam admit cards, date-sheets, and report cards are available under the portal Menus & Sub-Menus. Please contact the school office for any profile corrections.',
    date: todayIso(),
    targetRole: 'ALL',
    isImportant: false,
  },
];

export const TeacherPortalDashboard: React.FC<TeacherPortalDashboardProps> = ({ onNavigate }) => {
  const {
    user,
    member,
    userRole,
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    mediaCache,
    updateCoreDirectory,
    updateAcademicOps,
    updateAccessControl,
    uploadMediaPhoto,
  } = useErp();

  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);
  const [lastLeaveWhatsAppUrl, setLastLeaveWhatsAppUrl] = useState<string | null>(null);
  const [activeDashboardSub, setActiveDashboardSub] = useState<string>('overview');
  useReportActiveSubTab('dashboard', activeDashboardSub);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [attendanceMonth, setAttendanceMonth] = useState<string>(() => todayIso().slice(0, 7));
  const [selectedAttDate, setSelectedAttDate] = useState<string | null>(null);

  const overviewRef = useRef<HTMLDivElement>(null);
  const myAttendanceRef = useRef<HTMLDivElement>(null);
  const printableMyAttendanceRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const modulesMenuRef = useRef<HTMLDivElement>(null);
  const scheduleRef = useRef<HTMLDivElement>(null);
  const leaveRef = useRef<HTMLDivElement>(null);
  const bankPayoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<SubTabSelectEventDetail>;
      if (custom.detail?.tab === 'dashboard' && custom.detail?.subTab) {
        const sub = custom.detail.subTab;
        setActiveDashboardSub(sub);
        const refMap: Record<string, React.RefObject<HTMLDivElement | null>> = {
          overview: overviewRef,
          summary: summaryRef,
          modules_menu: modulesMenuRef,
          schedule: scheduleRef,
          leave: leaveRef,
          bank_upi: bankPayoutRef,
        };
        const target = refMap[sub]?.current;
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);

  // Resolve logged-in Teacher record strictly by unique ID / Mobile / Username / Employee ID / Email (never by name alone)
  const currentTeacher = useMemo(() => {
    const list = coreDirectory.teachers;
    const entityId = (member?.entityId || '').trim();
    const loginId = (member?.loginId || member?.authEmailKey || '').trim().toLowerCase();
    const loginDigits = sanitizeMobile10(loginId);

    return (
      list.find((t) => entityId && t.id === entityId) ||
      list.find((t) => loginDigits.length === 10 && sanitizeMobile10(t.phone) === loginDigits) ||
      list.find((t) => loginId && (t.loginUsername || '').trim().toLowerCase() === loginId) ||
      list.find((t) => loginId && (t.employeeId || '').trim().toLowerCase() === loginId) ||
      list.find((t) => loginId && (t.email || '').trim().toLowerCase() === loginId) ||
      null
    );
  }, [coreDirectory.teachers, member]);

  const teacherPhoto = resolveMediaUri(
    currentTeacher?.photoUrl || member?.photoUrl,
    mediaCache,
    undefined,
    currentTeacher?.id ||
      currentTeacher?.loginUsername ||
      currentTeacher?.employeeId ||
      currentTeacher?.name ||
      member?.entityId ||
      member?.loginId
  );

  const portalPerms = useMemo(
    () => ({
      ...DEFAULT_PORTAL_PERMISSIONS,
      ...(accessControl.portalPermissions || {}),
    }),
    [accessControl.portalPermissions]
  );
  const canEditTeacherProfile = Boolean(portalPerms.allowTeacherProfileEdit);
  const canChangeTeacherPassword = Boolean(portalPerms.allowTeacherPasswordChange);
  const canShowMySalary = currentTeacher ? currentTeacher.showSalaryInPortal !== false : true;

  const [teacherModalMode, setTeacherModalMode] = useState<'NONE' | 'PROFILE' | 'PASSWORD'>('NONE');
  const [editTeacherName, setEditTeacherName] = useState('');
  const [editTeacherFatherHusband, setEditTeacherFatherHusband] = useState('');
  const [editTeacherMother, setEditTeacherMother] = useState('');
  const [editTeacherDob, setEditTeacherDob] = useState('');
  const [editTeacherSamagra, setEditTeacherSamagra] = useState('');
  const [editTeacherAadhar, setEditTeacherAadhar] = useState('');
  const [editTeacherEmail, setEditTeacherEmail] = useState('');
  const [editTeacherPhone, setEditTeacherPhone] = useState('');
  const [editTeacherQual, setEditTeacherQual] = useState('');
  const [teacherProfileErr, setTeacherProfileErr] = useState<string | null>(null);
  const [teacherProfileMsg, setTeacherProfileMsg] = useState<string | null>(null);

  const [pwdResetMethod, setPwdResetMethod] = useState<'OTP' | 'CURRENT'>('OTP');
  const [otpMobileInput, setOtpMobileInput] = useState('');
  const [generatedOtpCode, setGeneratedOtpCode] = useState<string | null>(null);
  const [generatedOtpExpiry, setGeneratedOtpExpiry] = useState<number>(0);
  const [otpResendCooldown, setOtpResendCooldown] = useState<number>(0);
  const [otpEnteredCode, setOtpEnteredCode] = useState('');
  const [curTeacherPwd, setCurTeacherPwd] = useState('');
  const [newTeacherPwd, setNewTeacherPwd] = useState('');
  const [confirmTeacherPwd, setConfirmTeacherPwd] = useState('');
  const [teacherPwdMsg, setTeacherPwdMsg] = useState<string | null>(null);
  const [teacherPwdErr, setTeacherPwdErr] = useState<string | null>(null);

  useEffect(() => {
    if (otpResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpResendCooldown]);

  const registeredTeacherMobile10 = useMemo(() => {
    const fromPhone = sanitizeMobile10(currentTeacher?.phone || '');
    if (fromPhone.length === 10) return fromPhone;
    const fromLogin = sanitizeMobile10(currentTeacher?.loginUsername || '');
    if (fromLogin.length === 10) return fromLogin;
    return '';
  }, [currentTeacher]);

  const maskedTeacherMobile = registeredTeacherMobile10
    ? `${registeredTeacherMobile10.slice(0, 2)}******${registeredTeacherMobile10.slice(-2)}`
    : '';

  const openTeacherProfileEditor = () => {
    if (!canEditTeacherProfile || !currentTeacher) return;
    setEditTeacherName(currentTeacher.name || '');
    setEditTeacherFatherHusband(currentTeacher.fatherOrHusbandName || '');
    setEditTeacherMother(currentTeacher.motherName || '');
    setEditTeacherDob(currentTeacher.dob || '');
    setEditTeacherSamagra(sanitizeSssm9(currentTeacher.samagraId || ''));
    setEditTeacherAadhar(sanitizeAadhaar12(currentTeacher.aadharNo || ''));
    setEditTeacherEmail(currentTeacher.email || '');
    setEditTeacherPhone(sanitizeMobile10(currentTeacher.phone || ''));
    setEditTeacherQual(currentTeacher.qualification || '');
    setTeacherProfileErr(null);
    setTeacherProfileMsg(null);
    setTeacherModalMode('PROFILE');
  };

  const openTeacherPasswordEditor = () => {
    if (!canChangeTeacherPassword || !currentTeacher) return;
    setPwdResetMethod('OTP');
    setOtpMobileInput('');
    setGeneratedOtpCode(null);
    setGeneratedOtpExpiry(0);
    setOtpResendCooldown(0);
    setOtpEnteredCode('');
    setCurTeacherPwd('');
    setNewTeacherPwd('');
    setConfirmTeacherPwd('');
    setTeacherPwdMsg(null);
    setTeacherPwdErr(null);
    setTeacherModalMode('PASSWORD');
  };

  const handleSaveTeacherProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherProfileErr(null);
    setTeacherProfileMsg(null);
    if (!canEditTeacherProfile || !currentTeacher) return;

    const cleanName = editTeacherName.trim();
    if (!cleanName) {
      setTeacherProfileErr('कृपया पूरा नाम (Full Name) दर्ज करें।');
      return;
    }

    const cleanPhone10 = sanitizeMobile10(editTeacherPhone);
    if (!isValidMobile10(cleanPhone10)) {
      setTeacherProfileErr(
        `त्रुटि: मोबाइल नंबर ठीक 10 अंकों का वैध भारतीय नंबर होना चाहिए (अभी ${cleanPhone10.length} अंक हैं)।`
      );
      return;
    }

    // Ensure no OTHER teacher already uses this 10-digit mobile number
    const duplicatePhoneTeacher = coreDirectory.teachers.find(
      (t) => t.id !== currentTeacher.id && sanitizeMobile10(t.phone) === cleanPhone10
    );
    if (duplicatePhoneTeacher) {
      setTeacherProfileErr(
        `यह मोबाइल नंबर (${cleanPhone10}) पहले से दूसरे शिक्षक (${duplicatePhoneTeacher.name}) के खाते में दर्ज है।`
      );
      return;
    }

    const cleanSamagra = sanitizeSssm9(editTeacherSamagra);
    if (cleanSamagra && !isValidSssm9(cleanSamagra)) {
      setTeacherProfileErr(
        `त्रुटि: समग्र आईडी (Samagra ID) ठीक 9 अंकों की होनी चाहिए (अभी ${cleanSamagra.length} अंक हैं)।`
      );
      return;
    }

    const cleanAadhar = sanitizeAadhaar12(editTeacherAadhar);
    if (cleanAadhar && !isValidAadhaar12(cleanAadhar)) {
      setTeacherProfileErr(
        `त्रुटि: आधार कार्ड नंबर (Aadhaar No.) ठीक 12 अंकों का होना चाहिए (अभी ${cleanAadhar.length} अंक हैं)।`
      );
      return;
    }

    const cleanFatherHusband = editTeacherFatherHusband.trim();
    const cleanMother = editTeacherMother.trim();
    const cleanDob = editTeacherDob.trim();
    const cleanEmail = editTeacherEmail.trim();
    const cleanQual = editTeacherQual.trim();
    const phoneChanged = cleanPhone10 !== sanitizeMobile10(currentTeacher.phone || '');
    const nowIso = new Date().toISOString();

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === currentTeacher.id
          ? {
              ...t,
              name: cleanName,
              fatherOrHusbandName: cleanFatherHusband,
              motherName: cleanMother,
              dob: cleanDob,
              samagraId: cleanSamagra,
              aadharNo: cleanAadhar,
              email: cleanEmail,
              phone: cleanPhone10,
              qualification: cleanQual,
              loginUsername: cleanPhone10,
            }
          : t
      ),
    }));

    if (cleanName !== currentTeacher.name || phoneChanged) {
      updateAccessControl((prev) => {
        const idx = prev.credentials.findIndex(
          (c) => c.entityType === 'TEACHER' && c.entityId === currentTeacher.id
        );
        const nextCreds = [...prev.credentials];
        if (idx >= 0) {
          nextCreds[idx] = {
            ...nextCreds[idx],
            name: cleanName,
            username: cleanPhone10,
            updatedAt: nowIso,
          };
        } else {
          nextCreds.unshift({
            id: generateId('cred'),
            entityType: 'TEACHER',
            entityId: currentTeacher.id,
            name: cleanName,
            username: cleanPhone10,
            password: currentTeacher.loginPassword || DEFAULT_PORTAL_PASSWORD,
            roleOrClass: currentTeacher.designation || 'TEACHER',
            isActive: true,
            updatedAt: nowIso,
          });
        }
        return { ...prev, credentials: nextCreds, updatedAt: nowIso };
      });
    }

    setTeacherProfileMsg(
      phoneChanged
        ? lang === 'hi'
          ? `✅ आपकी शिक्षक प्रोफाइल अपडेट हो गई है! आपका नया लॉगिन मोबाइल नंबर अब ${cleanPhone10} है।`
          : `✅ Profile updated! Your new Login Mobile Number is now ${cleanPhone10}.`
        : lang === 'hi'
        ? '✅ आपकी शिक्षक प्रोफाइल सफलतापूर्वक अपडेट हो गई है!'
        : '✅ Your faculty profile has been updated!'
    );
  };

  const handleSendTeacherOtp = () => {
    setTeacherPwdErr(null);
    setTeacherPwdMsg(null);
    if (!canChangeTeacherPassword || !currentTeacher) {
      setTeacherPwdErr('Super Admin द्वारा पासवर्ड बदलने की अनुमति बंद है।');
      return;
    }
    if (!registeredTeacherMobile10) {
      setTeacherPwdErr(
        'आपके प्रोफाइल में 10 अंकों का रजिस्टर्ड मोबाइल नंबर दर्ज नहीं है। कृपया पहले "प्रोफाइल बदलें" से मोबाइल नंबर अपडेट करें।'
      );
      return;
    }
    const enteredMob = sanitizeMobile10(otpMobileInput);
    if (!isValidMobile10(enteredMob)) {
      setTeacherPwdErr('कृपया अपना सही 10 अंकों का रजिस्टर्ड मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (enteredMob !== registeredTeacherMobile10) {
      setTeacherPwdErr(
        `दर्ज किया गया मोबाइल नंबर आपके रजिस्टर्ड मोबाइल (${maskedTeacherMobile}) से मेल नहीं खाता।`
      );
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtpCode(code);
    setGeneratedOtpExpiry(Date.now() + 5 * 60 * 1000);
    setOtpResendCooldown(30);
    setOtpEnteredCode('');
  };

  const teacherOtpWhatsAppUrl = useMemo(() => {
    if (!generatedOtpCode || !registeredTeacherMobile10 || !currentTeacher) return null;
    const msg = `Madani Memorial Public School ERP\nशिक्षक पासवर्ड वेरिफिकेशन कोड (OTP): ${generatedOtpCode}\nशिक्षक: ${currentTeacher.name}\nयह कोड 5 मिनट तक मान्य है। इसे किसी के साथ साझा न करें।`;
    return buildWhatsAppUrl(registeredTeacherMobile10, msg);
  }, [generatedOtpCode, registeredTeacherMobile10, currentTeacher]);

  const handleChangeTeacherPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherPwdErr(null);
    setTeacherPwdMsg(null);
    if (!canChangeTeacherPassword || !currentTeacher) {
      setTeacherPwdErr('Super Admin द्वारा पासवर्ड बदलने की अनुमति बंद है।');
      return;
    }

    const enteredNew = newTeacherPwd.trim();
    const enteredConfirm = confirmTeacherPwd.trim();

    if (enteredNew.length < 6) {
      setTeacherPwdErr('नया पासवर्ड कम से कम 6 अक्षरों (characters) का होना चाहिए।');
      return;
    }
    if (enteredNew !== enteredConfirm) {
      setTeacherPwdErr('नया पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खा रहे हैं।');
      return;
    }

    const mob10 = registeredTeacherMobile10;

    if (pwdResetMethod === 'OTP') {
      if (!generatedOtpCode) {
        setTeacherPwdErr('कृपया पहले रजिस्टर्ड मोबाइल नंबर दर्ज कर 6 अंकों का वेरिफिकेशन कोड प्राप्त करें।');
        return;
      }
      if (Date.now() > generatedOtpExpiry) {
        setTeacherPwdErr('वेरिफिकेशन कोड की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया कोड प्राप्त करें।');
        return;
      }
      if (otpEnteredCode.trim() !== generatedOtpCode) {
        setTeacherPwdErr('वेरिफिकेशन कोड (OTP) गलत है। कृपया सही 6 अंकों का कोड दर्ज करें।');
        return;
      }
    } else {
      const enteredCur = curTeacherPwd.trim();
      const existingCred = accessControl.credentials.find(
        (c) =>
          c.entityType === 'TEACHER' &&
          (c.entityId === currentTeacher.id ||
            (mob10.length === 10 && sanitizeMobile10(c.username) === mob10))
      );
      const isLegacyOrDefault = (pwd?: string) => {
        if (!pwd || !pwd.trim()) return true;
        const t = pwd.trim();
        return t === DEFAULT_PORTAL_PASSWORD || /^MMPS@\d{4}$/i.test(t);
      };
      const expectedPwd = existingCred?.password || currentTeacher.loginPassword || '';
      const curValid =
        (expectedPwd && enteredCur === expectedPwd.trim()) ||
        (isLegacyOrDefault(expectedPwd) && enteredCur === DEFAULT_PORTAL_PASSWORD);

      if (!curValid) {
        setTeacherPwdErr(
          `वर्तमान पासवर्ड सही नहीं है। यदि पासवर्ड भूल गए हैं, तो ऊपर "📱 मोबाइल वेरिफिकेशन कोड (OTP)" विकल्प चुनें।`
        );
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const targetUsername =
      mob10.length === 10
        ? mob10
        : currentTeacher.loginUsername || currentTeacher.employeeId || displayLoginId;

    updateAccessControl((prev) => {
      const idx = prev.credentials.findIndex(
        (c) => c.entityType === 'TEACHER' && c.entityId === currentTeacher.id
      );
      const nextCreds = [...prev.credentials];
      if (idx >= 0) {
        nextCreds[idx] = {
          ...nextCreds[idx],
          username: targetUsername,
          password: enteredNew,
          isActive: true,
          updatedAt: nowIso,
        };
      } else {
        nextCreds.unshift({
          id: generateId('cred'),
          entityType: 'TEACHER',
          entityId: currentTeacher.id,
          name: currentTeacher.name,
          username: targetUsername,
          password: enteredNew,
          roleOrClass: currentTeacher.designation || 'TEACHER',
          isActive: true,
          updatedAt: nowIso,
        });
      }
      return { ...prev, credentials: nextCreds, updatedAt: nowIso };
    });

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === currentTeacher.id
          ? { ...t, loginUsername: targetUsername, loginPassword: enteredNew }
          : t
      ),
    }));

    setGeneratedOtpCode(null);
    setOtpEnteredCode('');
    setCurTeacherPwd('');
    setNewTeacherPwd('');
    setConfirmTeacherPwd('');
    setTeacherPwdMsg(
      lang === 'hi'
        ? '✅ पासवर्ड सफलतापूर्वक बदल दिया गया है! अगली बार लॉगिन में नया पासवर्ड उपयोग करें।'
        : '✅ Password updated successfully! Please use your new password on next login.'
    );
  };

  const handleTeacherPhotoUpload = async (file: File) => {
    if (!canEditTeacherProfile) return;
    const targetId = currentTeacher?.id || member?.entityId || member?.loginId || 'teacher_main';
    setPhotoUploading(true);
    try {
      const dataUri = await uploadMediaPhoto('TEACHER', targetId, file);
      if (dataUri && currentTeacher) {
        updateCoreDirectory((prev) => ({
          ...prev,
          teachers: prev.teachers.map((t) =>
            t.id === currentTeacher.id ? { ...t, photoUrl: dataUri } : t
          ),
        }));
      }
    } finally {
      setPhotoUploading(false);
    }
  };

  // School Notices for Teacher (Both Hindi & English)
  const bilingualNotices = useMemo(() => {
    const list = (coreDirectory.notices || []).filter(
      (n) => !n.targetRole || n.targetRole === 'ALL' || n.targetRole === 'TEACHER'
    );
    return list.length > 0 ? list : DEFAULT_BILINGUAL_SCHOOL_NOTICES;
  }, [coreDirectory.notices]);

  // Teacher's Own Attendance %
  const teacherAttendanceStats = useMemo(() => {
    const tId = currentTeacher?.id || member?.entityId || '';
    const tName = (currentTeacher?.name || member?.displayName || '').trim().toLowerCase();
    const records = academicOps.teacherAttendance
      .filter(
        (r) =>
          (tId && r.teacherId === tId) ||
          (tName && r.teacherName.trim().toLowerCase() === tName)
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = records.length;
    const present = records.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
    const halfDay = records.filter((r) => r.status === 'HALF_DAY').length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const leave = records.filter((r) => r.status === 'LEAVE').length;
    const percentage =
      total > 0 ? Math.round(((present + halfDay * 0.5) / total) * 1000) / 10 : 100;

    return { records, total, present, halfDay, absent, leave, percentage };
  }, [academicOps.teacherAttendance, currentTeacher, member]);

  // Teacher's Full-Month Daily Attendance (1..31 Calendar + Holidays + Timings)
  const effectiveHolidays = useMemo(() => {
    return academicOps.holidays && academicOps.holidays.length > 0
      ? academicOps.holidays
      : DEFAULT_MP_SCHOOL_HOLIDAYS;
  }, [academicOps.holidays]);

  const myMonthlyAttendance = useMemo(() => {
    const dayCols = getMonthDayColumns(attendanceMonth, effectiveHolidays);
    const tId = currentTeacher?.id || member?.entityId || '';
    const tName = (currentTeacher?.name || member?.displayName || '').trim().toLowerCase();
    const myLeaveRequests = (academicOps.leaveRequests || []).filter(
      (lr) =>
        lr.applicantType === 'TEACHER' &&
        ((tId && lr.applicantId === tId) ||
          (tName && lr.applicantName.trim().toLowerCase() === tName))
    );

    const byDate = new Map<
      string,
      { status: AttendanceStatus; adminReason?: string; timings?: string }
    >();
    teacherAttendanceStats.records.forEach((rec) => {
      if (rec.date && rec.date.startsWith(`${attendanceMonth}-`)) {
        const timingParts = [
          rec.checkInTime ? `In: ${rec.checkInTime}` : '',
          rec.checkOutTime ? `Out: ${rec.checkOutTime}` : '',
        ].filter(Boolean);
        byDate.set(rec.date, {
          status: rec.status,
          adminReason: rec.reason?.trim() || undefined,
          timings: timingParts.length > 0 ? timingParts.join(' · ') : undefined,
        });
      }
    });

    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    let markedWorking = 0;
    let sundays = 0;
    let holidays = 0;

    const days = dayCols.map((col) => {
      const rec = byDate.get(col.isoDate);
      const matchingLeave = myLeaveRequests.find(
        (lr) => lr.fromDate && lr.toDate && col.isoDate >= lr.fromDate && col.isoDate <= lr.toDate
      );
      const leaveReason = matchingLeave?.reason?.trim() || undefined;
      const adminReason = rec?.adminReason;
      const reason = adminReason || leaveReason;

      if (col.isSunday) sundays += 1;
      else if (col.isHoliday) holidays += 1;

      if (rec) {
        if (!col.isOff) {
          markedWorking += 1;
          if (rec.status === 'PRESENT') present += 1;
          else if (rec.status === 'HALF_DAY') halfDay += 1;
          else if (rec.status === 'LATE') {
            late += 1;
            present += 1;
          } else if (rec.status === 'ABSENT') absent += 1;
          else if (rec.status === 'LEAVE') leave += 1;
        }
      }
      const combinedRemarks = [reason, rec?.timings].filter(Boolean).join(' · ') || undefined;
      return {
        ...col,
        status: rec?.status,
        reason,
        adminReason,
        leaveReason,
        leaveStatus: matchingLeave?.status,
        timings: rec?.timings,
        remarks: combinedRemarks,
      };
    });

    const firstDateObj = dayCols[0] ? new Date(`${dayCols[0].isoDate}T00:00:00`) : null;
    const leadingBlankCells = firstDateObj && !Number.isNaN(firstDateObj.getTime()) ? firstDateObj.getDay() : 0;
    const pct =
      markedWorking > 0 ? Math.round(((present + halfDay * 0.5) / markedWorking) * 1000) / 10 : 0;

    return {
      days,
      leadingBlankCells,
      totalDays: dayCols.length,
      markedWorking,
      present,
      halfDay,
      absent,
      leave,
      late,
      sundays,
      holidays,
      pct,
    };
  }, [
    attendanceMonth,
    effectiveHolidays,
    teacherAttendanceStats.records,
    academicOps.leaveRequests,
    currentTeacher,
    member,
  ]);

  const shiftAttendanceMonth = (deltaMonths: number) => {
    const [yStr, mStr] = attendanceMonth.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const m = Number(mStr) || new Date().getMonth() + 1;
    const d = new Date(y, m - 1 + deltaMonths, 1);
    setAttendanceMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setSelectedAttDate(null);
  };

  const handleExportMyAttendanceExcel = () => {
    const teacherName = currentTeacher?.name || member?.displayName || 'Teacher';
    const empId = currentTeacher?.employeeId || 'STAFF';
    const monthLbl = formatMonthLabel(attendanceMonth);
    const statusText = (d: (typeof myMonthlyAttendance.days)[number]) => {
      if (d.status === 'PRESENT') return 'P';
      if (d.status === 'HALF_DAY') return 'HD';
      if (d.status === 'ABSENT') return 'A';
      if (d.status === 'LEAVE') return 'L';
      if (d.status === 'LATE') return 'Lt';
      if (d.isSunday) return 'S';
      if (d.isHoliday) return 'H';
      return '-';
    };
    const statusFull = (d: (typeof myMonthlyAttendance.days)[number]) => {
      if (d.status === 'PRESENT') return 'PRESENT (उपस्थित)';
      if (d.status === 'HALF_DAY') return 'HALF DAY (अर्ध दिवस)';
      if (d.status === 'ABSENT') return 'ABSENT (अनुपस्थित)';
      if (d.status === 'LEAVE') return 'LEAVE (अवकाश)';
      if (d.status === 'LATE') return 'LATE (विलंब)';
      if (d.isSunday) return 'Sunday (रविवार)';
      if (d.isHoliday) return d.holidayLabel || 'Holiday (अवकाश)';
      return 'Not Marked (दर्ज नहीं)';
    };

    const dailyHeaders = [
      'S.No.',
      'Date (दिनांक)',
      'Day (वार)',
      'Code',
      'Attendance Status (उपस्थिति स्थिति)',
      'Remarks / Holiday Details',
    ];
    const dailyRows = myMonthlyAttendance.days.map((d, idx) => [
      idx + 1,
      d.isoDate,
      d.weekdayShort,
      statusText(d),
      statusFull(d),
      d.remarks || (d.isHoliday ? d.holidayLabel || 'School Holiday' : d.isSunday ? 'Weekly Off' : ''),
    ]);
    dailyRows.push([
      '',
      'TOTAL',
      `${myMonthlyAttendance.totalDays} Days`,
      `${myMonthlyAttendance.pct}%`,
      `Present: ${myMonthlyAttendance.present} | Half Day: ${myMonthlyAttendance.halfDay} | Absent: ${myMonthlyAttendance.absent} | Leave: ${myMonthlyAttendance.leave} | Late: ${myMonthlyAttendance.late}`,
      `Working Marked: ${myMonthlyAttendance.markedWorking} | Sundays/Holidays: ${myMonthlyAttendance.sundays + myMonthlyAttendance.holidays}`,
    ]);

    exportStyledExcelWorkbook(
      `MMPS_Teacher_Attendance_${teacherName.replace(/\s+/g, '_')}_${attendanceMonth}`,
      [
        {
          sheetName: `${attendanceMonth}_Daily`,
          reportTitle: `TEACHER FULL-MONTH DAILY ATTENDANCE — ${teacherName} (${empId})`,
          reportSubtitle: `${monthLbl.en} (${monthLbl.hi})`,
          schoolName: coreDirectory.settings.schoolName,
          schoolAddress: coreDirectory.settings.address,
          sessionLabel: activeSession,
          legendText: 'Color Key: P = Present (Green) | HD = Half Day (Purple) | A = Absent (Red) | L = Leave (Amber) | Lt = Late (Blue) | S = Sunday (Pink) | H = Holiday (Sky)',
          theme: 'EMERALD_ATTENDANCE',
          orientation: 'portrait',
          headers: dailyHeaders,
          rows: dailyRows,
          isAttendanceMatrix: true,
        },
      ]
    );
  };

  // Teacher's Salary History
  const teacherSalaries = useMemo(() => {
    const tId = currentTeacher?.id || member?.entityId || '';
    const tName = (currentTeacher?.name || member?.displayName || '').trim().toLowerCase();
    return financeData.salaries.filter(
      (s) =>
        (tId && s.teacherId === tId) ||
        (tName && s.teacherName.trim().toLowerCase() === tName)
    );
  }, [financeData.salaries, currentTeacher, member]);

  const totalSalaryPaid = useMemo(
    () => teacherSalaries.reduce((sum, s) => sum + (Number(s.netPaid) || 0), 0),
    [teacherSalaries]
  );

  // Teacher's Personal Assigned Classes, Subjects & Timetable Periods (strictly scoped to this teacher)
  const myScheduleSlots = useMemo(
    () => buildTeacherPersonalSchedule(currentTeacher, academicOps.timetableEntries),
    [currentTeacher, academicOps.timetableEntries]
  );

  const todayWeekday = useMemo(() => getTodayWeekdayName(), []);
  const todayScheduleSlots = useMemo(
    () => myScheduleSlots.filter((s) => s.day === 'ALL_DAYS' || s.day === todayWeekday),
    [myScheduleSlots, todayWeekday]
  );

  // Allowed modules from Super Admin permissions matrix (strict single source of truth)
  const allowedModules = useMemo(
    () => getAllowedTabsForRole(userRole, accessControl.permissions),
    [accessControl.permissions, userRole]
  );

  // Per-teacher attendance permission (respects Admin's canTakeAttendance toggle on assigned classes)
  const teacherAttendanceAccess = useMemo(
    () =>
      getTeacherAttendanceAccess(
        currentTeacher,
        coreDirectory.classes.map((c) => c.name),
        coreDirectory.sections.map((s) => s.name)
      ),
    [currentTeacher, coreDirectory.classes, coreDirectory.sections]
  );

  const canTakeAnyAttendance =
    userRole !== 'TEACHER'
      ? allowedModules.includes('attendance')
      : allowedModules.includes('attendance') && teacherAttendanceAccess.hasAnyAssignment;

  const canShowDashboardSub = (subId: string) =>
    isSubTabAllowedForRole(userRole, accessControl.permissions, 'dashboard', subId);

  const QUICK_MODULES: Array<{
    id: ActiveTab;
    titleHi: string;
    titleEn: string;
    descHi: string;
    descEn: string;
    icon: React.ComponentType<{ className?: string }>;
    gradient: string;
  }> = [
    {
      id: 'attendance',
      titleHi: 'छात्र उपस्थिति रजिस्टर व QR',
      titleEn: 'Mark Student Attendance & QR',
      descHi: 'दैनिक कक्षा उपस्थिति दर्ज करें और मासिक रिपोर्ट देखें',
      descEn: 'Mark daily class attendance and view monthly sheet',
      icon: CalendarCheck,
      gradient: 'from-emerald-600 to-teal-700',
    },
    {
      id: 'exams',
      titleHi: 'परीक्षा अंक प्रविष्टि व रिजल्ट',
      titleEn: 'Exam Marks Entry & Results',
      descHi: 'विषयवार अंक दर्ज करें, प्रवेश पत्र व प्रगति पत्रक देखें',
      descEn: 'Enter subject marks, admit cards & report cards',
      icon: Award,
      gradient: 'from-[#D90429] to-purple-800',
    },
    {
      id: 'academics',
      titleHi: 'दैनिक गृहकार्य व समय-सारणी',
      titleEn: 'Homework Diary & Timetable',
      descHi: 'कक्षाओं के लिए होमवर्क दें और टाइम-टेबल देखें',
      descEn: 'Assign daily homework and manage class timetable',
      icon: BookOpen,
      gradient: 'from-[#0284C7] to-[#0018A8]',
    },
    {
      id: 'students',
      titleHi: 'छात्र सूची एवं प्रोफ़ाइल',
      titleEn: 'Student Directory',
      descHi: 'अपनी कक्षा के छात्रों का विवरण और दस्तावेज़ देखें',
      descEn: 'View student profiles, roll numbers & guardian contacts',
      icon: Users,
      gradient: 'from-indigo-600 to-[#0B1D51]',
    },
    {
      id: 'operations',
      titleHi: 'सूचना पटल एवं अवकाश आवेदन',
      titleEn: 'Notices & Leave Requests',
      descHi: 'विद्यालय सूचनाएं पढ़ें और अवकाश स्वीकृत करें',
      descEn: 'View school notices, library & leave applications',
      icon: Megaphone,
      gradient: 'from-amber-600 to-orange-700',
    },
    {
      id: 'documents',
      titleHi: 'प्रमाणपत्र एवं प्रिंट स्टूडियो',
      titleEn: 'Document & Print Studio',
      descHi: 'आधिकारिक पत्र और प्रमाणपत्र प्रिंट करें',
      descEn: 'Print official certificates and templates',
      icon: Printer,
      gradient: 'from-rose-700 to-[#0B1D51]',
    },
    {
      id: 'reports',
      titleHi: 'कक्षा एवं नामांकन रिपोर्ट्स',
      titleEn: 'Class & Academic Reports',
      descHi: 'उपस्थिति एवं परीक्षा मेरिट रिपोर्ट देखें',
      descEn: 'View class-wise attendance and exam summary reports',
      icon: FileSpreadsheet,
      gradient: 'from-teal-700 to-[#0018A8]',
    },
    {
      id: 'finance',
      titleHi: 'फीस एवं लेखा कक्ष',
      titleEn: 'Fee & Finance Desk',
      descHi: 'शुल्क रसीद एवं बकाया विवरण',
      descEn: 'Fee collection & dues records',
      icon: IndianRupee,
      gradient: 'from-amber-700 to-emerald-800',
    },
  ];

  const permittedCards = QUICK_MODULES.filter((m) => {
    if (!allowedModules.includes(m.id)) return false;
    if (m.id === 'attendance' && !canTakeAnyAttendance) return false;
    return true;
  });

  const openModuleSubMenu = (modId: ActiveTab, subId?: string) => {
    onNavigate(modId);
    if (subId) {
      dispatchModuleSubTab(modId, subId);
      setTimeout(() => dispatchModuleSubTab(modId, subId), 40);
    }
  };

  const openClassAttendance = (className: string, section?: string) => {
    onNavigate('attendance');
    const fire = () =>
      window.dispatchEvent(
        new CustomEvent('erp:select-subtab', {
          detail: { tab: 'attendance', subTab: 'register', className, section },
        })
      );
    fire();
    setTimeout(fire, 60);
  };

  const openClassMarksEntry = (className: string, subject?: string) => {
    onNavigate('exams');
    const fire = () =>
      window.dispatchEvent(
        new CustomEvent('erp:select-subtab', {
          detail: { tab: 'exams', subTab: 'marks', className, subject },
        })
      );
    fire();
    setTimeout(fire, 60);
  };

  const managementOfficialPhone =
    (coreDirectory.settings.phone || '').trim() ||
    (coreDirectory.websiteConfig?.whatsappInquiryPhone || '').trim() ||
    '';

  const buildStaffLeaveManagementWaUrl = (params: {
    teacherName: string;
    roleName: string;
    phone?: string;
    fromDate: string;
    toDate: string;
    reason: string;
  }) => {
    const schoolTitle =
      coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';
    const msg =
      `🚨 *स्टाफ अवकाश आवेदन अलर्ट (STAFF LEAVE REQUEST)*\n` +
      `🏫 *${schoolTitle}*\n\n` +
      `👤 *शिक्षक / स्टाफ:* ${params.teacherName} (${params.roleName})\n` +
      (params.phone ? `📞 *संपर्क नं.:* ${params.phone}\n` : '') +
      `📅 *अवकाश दिनांक:* ${params.fromDate} से ${params.toDate}\n` +
      `📝 *कारण (Reason):* ${params.reason}\n` +
      `⏳ *स्थिति:* स्वीकृति हेतु लंबित (Pending Super Admin / Admin Approval on ERP)\n\n` +
      `कृपया ERP पोर्टल (https://mmpsnagora.in) पर लॉगिन कर अवकाश स्वीकृत/अस्वीकृत करें। 🙏`;
    return buildWhatsAppUrl(managementOfficialPhone, msg);
  };

  const myLeaveRequests = useMemo(() => {
    const myId = currentTeacher?.id || member?.userId || '';
    const myName = (
      currentTeacher?.name ||
      member?.displayName ||
      user?.displayName ||
      ''
    )
      .trim()
      .toLowerCase();
    return academicOps.leaveRequests.filter(
      (lv) =>
        lv.applicantType === 'TEACHER' &&
        ((myId && lv.applicantId === myId) ||
          (myName && lv.applicantName.trim().toLowerCase() === myName))
    );
  }, [academicOps.leaveRequests, currentTeacher, member, user]);

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    const teacherName =
      currentTeacher?.name || member?.displayName || user?.displayName || 'Teacher';
    const roleLabel = currentTeacher?.designation || userRole;
    const item = {
      id: generateId('lv'),
      applicantType: 'TEACHER' as const,
      applicantId: currentTeacher?.id || member?.userId || 'teacher',
      applicantName: teacherName,
      applicantPhone: currentTeacher?.phone || '',
      classOrRole: roleLabel,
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

    const waUrl = buildStaffLeaveManagementWaUrl({
      teacherName,
      roleName: roleLabel,
      phone: currentTeacher?.phone,
      fromDate: leaveFrom,
      toDate: leaveTo,
      reason: leaveReason.trim(),
    });
    setLastLeaveWhatsAppUrl(waUrl);

    setLeaveReason('');
    setLeaveNotice(
      lang === 'hi'
        ? '✅ आपका अवकाश आवेदन सुपर एडमिन व एडमिन डैशबोर्ड पर अलर्ट के रूप में भेज दिया गया है और मैनेजमेंट के ऑफिशियल WhatsApp के लिए तैयार है!'
        : '✅ Your leave request alert has been sent to Super Admin & Admin and opened for Management Official WhatsApp!'
    );

    // Trigger anchor click to open Management Official WhatsApp
    try {
      const a = document.createElement('a');
      a.href = waUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // Fallback button is shown right in the notice card
    }
  };

  const displayLoginId =
    currentTeacher?.loginUsername ||
    currentTeacher?.employeeId ||
    member?.loginId ||
    member?.authEmailKey ||
    'TCH101';

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* =====================================================================
          1. TOP MAIN PAGE HERO: TEACHER PROFILE PHOTO + PROFILE INFO &
             OFFICIAL BILINGUAL (हिन्दी + ENGLISH) SCHOOL NOTICE BOARD
         ===================================================================== */}
      <div
        ref={overviewRef}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Left Column: Teacher Profile Photo & Complete Profile Information */}
        <div className="lg:col-span-6 bg-gradient-to-br from-[#061236] via-[#0B1D51] to-[#0018A8] text-white rounded-2xl p-5 shadow-lg border-2 border-amber-400/80 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="relative">
                {teacherPhoto ? (
                  <img
                    src={teacherPhoto}
                    alt={currentTeacher?.name || 'Teacher'}
                    className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl object-cover border-3 border-amber-400 shadow-md bg-white"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl bg-gradient-to-br from-amber-400 to-[#D90429] text-slate-950 font-black text-3xl flex flex-col items-center justify-center border-3 border-white shadow-md">
                    <UserIcon className="w-10 h-10 mb-1" />
                    <span className="text-[11px] font-extrabold">FACULTY</span>
                  </div>
                )}
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-black whitespace-nowrap shadow">
                  ID: {displayLoginId}
                </span>
              </div>
              {canEditTeacherProfile && (
                <label className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-amber-300/40 text-[10px] font-extrabold cursor-pointer transition-colors">
                  <Camera className="w-3 h-3" />
                  <span>
                    {photoUploading
                      ? '...'
                      : teacherPhoto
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
                      if (file) void handleTeacherPhotoUpload(file);
                    }}
                  />
                </label>
              )}
            </div>

            <div className="text-center sm:text-left space-y-1.5 min-w-0 flex-1 pt-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold">
                <Briefcase className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? 'शिक्षक प्रोफ़ाइल (Teacher Profile)'
                    : 'Faculty / Teacher Profile'}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {currentTeacher?.name || member?.displayName || user?.displayName || 'विद्यालय शिक्षक (Faculty)'}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-xs text-blue-100 pt-1">
                <div>
                  <span className="text-blue-300">पदनाम / Role:</span>{' '}
                  <strong className="text-amber-300">
                    {currentTeacher?.designation || member?.roleOrClass || userRole}
                  </strong>
                </div>
                <div>
                  <span className="text-blue-300">कर्मचारी कोड / ID:</span>{' '}
                  <strong className="font-mono text-white">
                    {currentTeacher?.employeeId || displayLoginId}
                  </strong>
                </div>
                {currentTeacher?.fatherOrHusbandName && (
                  <div>
                    <span className="text-blue-300">पिता / पति:</span>{' '}
                    <strong className="text-white">{currentTeacher.fatherOrHusbandName}</strong>
                  </div>
                )}
                {currentTeacher?.motherName && (
                  <div>
                    <span className="text-blue-300">माता का नाम:</span>{' '}
                    <strong className="text-white">{currentTeacher.motherName}</strong>
                  </div>
                )}
                {currentTeacher?.dob && (
                  <div>
                    <span className="text-blue-300">जन्मतिथि / DOB:</span>{' '}
                    <strong className="font-mono text-white">{currentTeacher.dob}</strong>
                  </div>
                )}
                {currentTeacher?.samagraId && (
                  <div>
                    <span className="text-blue-300">समग्र आईडी:</span>{' '}
                    <strong className="font-mono text-amber-200">{currentTeacher.samagraId}</strong>
                  </div>
                )}
                {currentTeacher?.aadharNo && (
                  <div>
                    <span className="text-blue-300">आधार नंबर:</span>{' '}
                    <strong className="font-mono text-white">{currentTeacher.aadharNo}</strong>
                  </div>
                )}
                <div>
                  <span className="text-blue-300">योग्यता / Qual:</span>{' '}
                  <strong className="text-white">
                    {currentTeacher?.qualification || 'B.Ed / Graduate'}
                  </strong>
                </div>
                <div>
                  <span className="text-blue-300">मोबाइल / Phone:</span>{' '}
                  <strong className="font-mono text-emerald-300">
                    {currentTeacher?.phone || 'Registered'}
                  </strong>
                </div>
                {currentTeacher?.email && (
                  <div className="sm:col-span-2 truncate">
                    <span className="text-blue-300">ईमेल / Email:</span>{' '}
                    <strong className="text-white">{currentTeacher.email}</strong>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <span className="text-blue-300">विषय / Subjects:</span>{' '}
                  <strong className="text-white">
                    {currentTeacher?.subjects && currentTeacher.subjects.length > 0
                      ? currentTeacher.subjects.join(', ')
                      : 'All Assigned Subjects'}
                  </strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-blue-300">आवंटित कक्षाएं / Classes:</span>{' '}
                  <strong className="text-amber-200">
                    {currentTeacher?.assignedClasses && currentTeacher.assignedClasses.length > 0
                      ? currentTeacher.assignedClasses.join(', ')
                      : 'All Assigned Classes'}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Self-Service Profile Edit & Password Change Controls (Super Admin Controlled) */}
          {currentTeacher && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
              <span className="inline-flex items-center gap-1 text-[10px] text-blue-200 font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>{lang === 'hi' ? 'खाता सुरक्षा (Super Admin नियंत्रित)' : 'Account Controls'}</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {canEditTeacherProfile ? (
                  <button
                    type="button"
                    onClick={openTeacherProfileEditor}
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

                {canChangeTeacherPassword ? (
                  <button
                    type="button"
                    onClick={openTeacherPasswordEditor}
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
                {canShowDashboardSub('bank_upi') && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDashboardSub('bank_upi');
                      bankPayoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-300 hover:bg-sky-200 text-slate-950 text-[11px] font-black cursor-pointer shadow-xs"
                  >
                    <Building2 className="w-3 h-3" />
                    <span>{lang === 'hi' ? 'बैंक / UPI / QR' : 'Bank / UPI / QR'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Profile Bottom Quick Stats Bar */}
          <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/15">
            <div className="bg-white/10 rounded-xl p-2.5 text-center">
              <span className="text-[10px] font-bold text-emerald-200 block">
                मेरी उपस्थिति / Attendance
              </span>
              <span className="text-lg sm:text-xl font-black font-mono text-emerald-300">
                {teacherAttendanceStats.percentage}%
              </span>
            </div>
            <div className="bg-white/10 rounded-xl p-2.5 text-center">
              <span className="text-[10px] font-bold text-amber-200 block">
                कुल छात्र / Students
              </span>
              <span className="text-lg sm:text-xl font-black font-mono text-white">
                {studentsData.students.length}
              </span>
            </div>
            <div className="bg-white/10 rounded-xl p-2.5 text-center">
              <span className="text-[10px] font-bold text-sky-200 block">
                सत्र / Session
              </span>
              <span className="text-sm sm:text-base font-black font-mono text-amber-300">
                {activeSession}
              </span>
            </div>
          </div>

          {/* Teacher Self-Service Profile Edit / Password Change Modal */}
          {teacherModalMode !== 'NONE' && currentTeacher && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 text-slate-900">
              <div className="w-full max-w-lg max-h-[92vh] bg-white rounded-2xl border-2 border-[#0B1D51] shadow-2xl overflow-hidden flex flex-col">
                <div className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
                  <h4 className="text-sm font-black flex items-center gap-2">
                    {teacherModalMode === 'PROFILE' ? (
                      <>
                        <Edit2 className="w-4 h-4 text-amber-300" />
                        <span>{lang === 'hi' ? 'शिक्षक प्रोफाइल अपडेट करें' : 'Update Faculty Profile'}</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4 text-emerald-300" />
                        <span>{lang === 'hi' ? 'शिक्षक पासवर्ड बदलें / रीसेट करें' : 'Change / Reset Faculty Password'}</span>
                      </>
                    )}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setTeacherModalMode('NONE')}
                    className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {teacherModalMode === 'PROFILE' && canEditTeacherProfile && (
                  <form
                    onSubmit={handleSaveTeacherProfile}
                    className="p-5 space-y-3 text-xs overflow-y-auto flex-1"
                  >
                    <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-[#0B1D51] font-semibold">
                      कर्मचारी कोड ({currentTeacher.employeeId || displayLoginId}) व पदनाम ({currentTeacher.designation || 'Teacher'}) एडमिन द्वारा नियंत्रित हैं। नीचे अपना नाम, पिता/पति/माता का नाम, समग्र आईडी, आधार, जन्मतिथि, ईमेल व मोबाइल नंबर अपडेट कर सकते हैं।
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-700 mb-1">
                          पूरा नाम (Full Name) *
                        </label>
                        <input
                          required
                          type="text"
                          value={editTeacherName}
                          onChange={(e) => setEditTeacherName(e.target.value)}
                          placeholder="शिक्षक का पूरा नाम"
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          पिता / पति का नाम (Father&apos;s / Husband&apos;s Name)
                        </label>
                        <input
                          type="text"
                          value={editTeacherFatherHusband}
                          onChange={(e) => setEditTeacherFatherHusband(e.target.value)}
                          placeholder="Father's / Husband's Name"
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          माता का नाम (Mother&apos;s Name)
                        </label>
                        <input
                          type="text"
                          value={editTeacherMother}
                          onChange={(e) => setEditTeacherMother(e.target.value)}
                          placeholder="Mother's Name"
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          जन्मतिथि (Date of Birth)
                        </label>
                        <input
                          type="date"
                          value={editTeacherDob}
                          onChange={(e) => setEditTeacherDob(e.target.value)}
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          रजिस्टर्ड मोबाइल नंबर (10 Digits) *
                        </label>
                        <input
                          required
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={editTeacherPhone}
                          onChange={(e) => setEditTeacherPhone(sanitizeMobile10(e.target.value))}
                          placeholder="10-digit Mobile No."
                          className={`w-full h-9 px-3 font-mono border rounded-lg ${
                            editTeacherPhone && !isValidMobile10(editTeacherPhone)
                              ? 'border-rose-500 bg-rose-50'
                              : 'border-slate-300'
                          }`}
                        />
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          बदलने पर यही नया लॉगिन मोबाइल नंबर बन जाएगा
                        </span>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          समग्र आईडी (Samagra ID — 9 अंक)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          value={editTeacherSamagra}
                          onChange={(e) => setEditTeacherSamagra(sanitizeSssm9(e.target.value))}
                          placeholder="9-digit Samagra ID"
                          className={`w-full h-9 px-3 font-mono border rounded-lg ${
                            editTeacherSamagra && !isValidSssm9(editTeacherSamagra)
                              ? 'border-rose-500 bg-rose-50'
                              : 'border-slate-300'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          आधार कार्ड नंबर (Aadhaar No. — 12 अंक)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={editTeacherAadhar}
                          onChange={(e) => setEditTeacherAadhar(sanitizeAadhaar12(e.target.value))}
                          placeholder="12-digit Aadhaar Number"
                          className={`w-full h-9 px-3 font-mono border rounded-lg ${
                            editTeacherAadhar && !isValidAadhaar12(editTeacherAadhar)
                              ? 'border-rose-500 bg-rose-50'
                              : 'border-slate-300'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          ईमेल आईडी (Email ID)
                        </label>
                        <input
                          type="email"
                          value={editTeacherEmail}
                          onChange={(e) => setEditTeacherEmail(e.target.value)}
                          placeholder="teacher@example.com"
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          योग्यता (Qualification)
                        </label>
                        <input
                          type="text"
                          value={editTeacherQual}
                          onChange={(e) => setEditTeacherQual(e.target.value)}
                          placeholder="e.g. M.Sc., B.Ed."
                          className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {teacherProfileErr && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                        ⚠️ {teacherProfileErr}
                      </div>
                    )}
                    {teacherProfileMsg && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                        {teacherProfileMsg}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setTeacherModalMode('NONE')}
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

                {teacherModalMode === 'PASSWORD' && canChangeTeacherPassword && (
                  <form
                    onSubmit={handleChangeTeacherPassword}
                    className="p-5 space-y-3 text-xs overflow-y-auto flex-1"
                  >
                    {/* Method Switcher: Registered Mobile Verification Code (Default) vs Current Password */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setPwdResetMethod('OTP');
                          setTeacherPwdErr(null);
                          setTeacherPwdMsg(null);
                        }}
                        className={`py-2 px-2 rounded-lg font-extrabold cursor-pointer transition-all ${
                          pwdResetMethod === 'OTP'
                            ? 'bg-[#0018A8] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        📱 मोबाइल वेरिफिकेशन कोड
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPwdResetMethod('CURRENT');
                          setTeacherPwdErr(null);
                          setTeacherPwdMsg(null);
                        }}
                        className={`py-2 px-2 rounded-lg font-extrabold cursor-pointer transition-all ${
                          pwdResetMethod === 'CURRENT'
                            ? 'bg-[#0B1D51] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        🔒 पुराने पासवर्ड से
                      </button>
                    </div>

                    {pwdResetMethod === 'OTP' ? (
                      <>
                        <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-[#0B1D51] font-semibold">
                          पुराना पासवर्ड भूल गए हों तो भी कोई बात नहीं — अपने रजिस्टर्ड मोबाइल नंबर (
                          <strong className="font-mono">
                            {maskedTeacherMobile || 'अपडेट करें'}
                          </strong>
                          ) पर 6 अंकों का वेरिफिकेशन कोड प्राप्त कर नया पासवर्ड सेट करें।
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            1. रजिस्टर्ड मोबाइल नंबर पुष्टि करें (Confirm 10-Digit Mobile) *
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={otpMobileInput}
                              onChange={(e) => setOtpMobileInput(sanitizeMobile10(e.target.value))}
                              placeholder="10 अंकों का रजिस्टर्ड मोबाइल डालें"
                              className="flex-1 h-9 px-3 font-mono border border-slate-300 rounded-lg"
                            />
                            <button
                              type="button"
                              disabled={otpResendCooldown > 0}
                              onClick={handleSendTeacherOtp}
                              className="px-3 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold cursor-pointer shrink-0"
                            >
                              {otpResendCooldown > 0
                                ? `पुनः भेजें (${otpResendCooldown}s)`
                                : generatedOtpCode
                                ? 'नया कोड भेजें'
                                : 'कोड भेजें (Send OTP)'}
                            </button>
                          </div>
                        </div>

                        {generatedOtpCode && (
                          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-extrabold text-emerald-900">
                                ✅ रजिस्टर्ड मोबाइल सत्यापित — 6 अंकों का वेरिफिकेशन कोड:
                              </span>
                              <span className="px-3 py-1 rounded-lg bg-white border-2 border-emerald-600 font-mono text-base font-black tracking-widest text-emerald-800">
                                {generatedOtpCode}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-emerald-800">
                              <span>यह कोड 5 मिनट तक मान्य है।</span>
                              {teacherOtpWhatsAppUrl && (
                                <a
                                  href={teacherOtpWhatsAppUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>WhatsApp पर कोड भेजें</span>
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            2. 6 अंकों का वेरिफिकेशन कोड दर्ज करें (Enter 6-Digit Code) *
                          </label>
                          <input
                            required
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otpEnteredCode}
                            onChange={(e) =>
                              setOtpEnteredCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="6-digit Verification Code"
                            className="w-full h-9 px-3 font-mono tracking-widest border border-slate-300 rounded-lg"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                          लॉगिन मोबाइल नंबर:{' '}
                          <strong className="font-mono">
                            {registeredTeacherMobile10 || displayLoginId}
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
                            value={curTeacherPwd}
                            onChange={(e) => setCurTeacherPwd(e.target.value)}
                            placeholder={`डिफ़ॉल्ट: ${DEFAULT_PORTAL_PASSWORD}`}
                            className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        नया पासवर्ड (New Password) *
                      </label>
                      <input
                        required
                        type="password"
                        value={newTeacherPwd}
                        onChange={(e) => setNewTeacherPwd(e.target.value)}
                        placeholder="कम से कम 6 अक्षर (e.g. Teacher@2026)"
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
                        value={confirmTeacherPwd}
                        onChange={(e) => setConfirmTeacherPwd(e.target.value)}
                        placeholder="नया पासवर्ड कन्फर्म करें"
                        className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    {teacherPwdErr && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                        ⚠️ {teacherPwdErr}
                      </div>
                    )}
                    {teacherPwdMsg && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                        {teacherPwdMsg}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setTeacherModalMode('NONE')}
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
        </div>

        {/* Right Column: Official School Notice Board in BOTH Hindi & English */}
        <div className="lg:col-span-6 bg-white rounded-2xl border-2 border-[#D90429]/80 shadow-md flex flex-col overflow-hidden">
          <div className="bg-gradient-to-r from-[#D90429] via-[#9B0620] to-[#0B1D51] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="w-5 h-5 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-black tracking-tight truncate">
                  विद्यालय से जारी सूचना / नोटिस (School Notice Board)
                </h2>
                <p className="text-[10px] text-amber-200 font-semibold">
                  हिंदी एवं English दोनों भाषाओं में आधिकारिक सूचनाएं
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[10px] font-black shrink-0">
              {bilingualNotices.length} NOTICES
            </span>
          </div>

          <div className="p-3.5 space-y-4 max-h-[460px] overflow-y-auto flex-1 bg-gradient-to-b from-amber-50/40 to-white">
            {bilingualNotices.map((n) => (
              <OfficialSchoolNoticeCard
                key={n.id}
                notice={n}
                settings={coreDirectory.settings}
                mediaCache={mediaCache}
                lang={lang}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Staff Mobile Auto Period Bell Control Bar */}
      <StaffMobileBellBar
        lang={lang}
        userRole={userRole}
        todaySlots={todayScheduleSlots}
        teacherName={currentTeacher?.name}
      />

      {/* =====================================================================
          1A. ASSIGNED CLASSES, SUBJECTS & CLASS TIMINGS (किस समय किस कक्षा में क्लास लेना है)
         ===================================================================== */}
      <div className="bg-white border-2 border-indigo-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#312E81] via-[#4338CA] to-[#6D28D9] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                {lang === 'hi'
                  ? '📚 मेरी आवंटित कक्षाएं, विषय एवं क्लास टाइमिंग (My Assigned Classes & Timings)'
                  : '📚 My Assigned Classes, Subjects & Class Timings'}
              </h2>
              <p className="text-[11px] text-indigo-100 font-medium">
                {todayWeekday === 'Sunday'
                  ? 'रविवार (Sunday — Weekly Off) · आपका साप्ताहिक शिक्षण शेड्यूल नीचे दिया गया है'
                  : `आज (${WEEKDAY_HI_LABELS[todayWeekday] || todayWeekday}) आपको किस समय किस कक्षा में पढ़ाना है`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
            <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/25 text-white">
              आज के पीरियड: {todayScheduleSlots.length}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950">
              कुल स्लॉट: {myScheduleSlots.length}
            </span>
            {currentTeacher && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    printSingleTeacherTimetable(
                      currentTeacher,
                      academicOps.timetableEntries,
                      coreDirectory.settings
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#1E1B4B] hover:bg-amber-100 cursor-pointer shadow-xs"
                  title="अपना टाइम-टेबल प्रिंट या PDF डाउनलोड करें"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'प्रिंट / PDF' : 'Print / PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportSingleTeacherTimetableExcel(
                      currentTeacher,
                      academicOps.timetableEntries,
                      coreDirectory.settings
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white cursor-pointer shadow-xs"
                  title="Excel (.xlsx) में टाइम-टेबल डाउनलोड करें"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {myScheduleSlots.length === 0 ? (
            <div className="p-5 rounded-xl bg-amber-50/70 border border-amber-200 text-center space-y-2">
              <p className="text-xs sm:text-sm font-extrabold text-amber-950">
                अभी एडमिन द्वारा आपकी क्लास टाइमिंग व कक्षा-विषय शेड्यूल आवंटित नहीं किया गया है।
              </p>
              <p className="text-xs text-amber-800">
                कृपया स्कूल एडमिन (Faculty → Assign Class) से अपनी कक्षाएं, विषय और समय आवंटित करवाएं। आवंटन होते ही यहाँ आपके सभी पीरियड का समय और सीधे हाजिरी/अंक भरने के बटन दिखने लगेंगे।
              </p>
              {((currentTeacher?.assignedClasses?.length || 0) > 0 ||
                (currentTeacher?.subjects?.length || 0) > 0) && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px]">
                  {(currentTeacher?.assignedClasses || []).map((cls) => (
                    <span
                      key={cls}
                      className="px-2.5 py-0.5 rounded bg-white border border-amber-300 text-amber-950 font-bold"
                    >
                      {cls}
                    </span>
                  ))}
                  {(currentTeacher?.subjects || []).map((sub) => (
                    <span
                      key={sub}
                      className="px-2.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold"
                    >
                      {sub}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(todayScheduleSlots.length > 0 ? todayScheduleSlots : myScheduleSlots).map((slot) => (
                <div
                  key={slot.id}
                  className="rounded-xl border-2 border-indigo-100 bg-gradient-to-br from-white via-indigo-50/30 to-purple-50/30 p-3.5 shadow-2xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0B1D51] text-white font-mono text-[10px] font-extrabold">
                        Period #{slot.periodNo}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-950 font-mono text-[11px] font-extrabold">
                        <Clock className="w-3 h-3 text-amber-700" />
                        {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                      </span>
                    </div>

                    <div>
                      <div className="text-base font-black text-[#0B1D51]">
                        {slot.className}{' '}
                        <span className="text-xs font-bold text-slate-600">
                          ({slot.section === 'ALL' ? 'All Sections' : `Section ${slot.section}`})
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-purple-800 flex items-center gap-1.5 mt-0.5">
                        <BookOpen className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>
                          {slot.subject === 'ALL' ? 'All Subjects (क्लास टीचर)' : slot.subject}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-semibold mt-1">
                        दिन: {WEEKDAY_HI_LABELS[slot.day] || slot.day}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-indigo-100">
                    {slot.canTakeAttendance && canTakeAnyAttendance && (
                      <button
                        type="button"
                        onClick={() =>
                          openClassAttendance(
                            slot.combinedClasses?.[0] || slot.className,
                            slot.section
                          )
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer shadow-2xs"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" />
                        <span>हाजिरी लें</span>
                      </button>
                    )}
                    {slot.canEnterMarks && allowedModules.includes('exams') && (
                      <button
                        type="button"
                        onClick={() => openClassMarksEntry(slot.className, slot.subject)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-[11px] font-extrabold cursor-pointer shadow-2xs"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>अंक भरें</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          1B. TEACHER'S OWN FULL-MONTH DAILY ATTENDANCE REGISTER (1–31 CALENDAR)
         ===================================================================== */}
      <div
        ref={myAttendanceRef}
        className="bg-white border border-emerald-200 rounded-2xl shadow-xs overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0B1D51] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Calendar className="w-5 h-5 text-emerald-200 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                {lang === 'hi'
                  ? 'मेरी पूर्ण मासिक दैनिक उपस्थिति (My Full-Month Daily Attendance)'
                  : 'My Full-Month Daily Attendance Register'}
              </h2>
              <p className="text-[11px] text-emerald-100 font-medium">
                {formatMonthLabel(attendanceMonth).hi} · {formatMonthLabel(attendanceMonth).en} — {currentTeacher?.name || member?.displayName || 'Teacher'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center bg-white/15 rounded-lg p-0.5 border border-white/25">
              <button
                type="button"
                onClick={() => shiftAttendanceMonth(-1)}
                title="Previous Month"
                className="p-1.5 rounded-md hover:bg-white/20 text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={attendanceMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    setAttendanceMonth(e.target.value);
                    setSelectedAttDate(null);
                  }
                }}
                className="bg-transparent text-white text-xs font-mono font-bold px-2 py-1 focus:outline-none [color-scheme:dark]"
              />
              <button
                type="button"
                onClick={() => shiftAttendanceMonth(1)}
                title="Next Month"
                className="p-1.5 rounded-md hover:bg-white/20 text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {attendanceMonth !== todayIso().slice(0, 7) && (
              <button
                type="button"
                onClick={() => {
                  setAttendanceMonth(todayIso().slice(0, 7));
                  setSelectedAttDate(null);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {lang === 'hi' ? 'चालू माह' : 'This Month'}
              </button>
            )}

            <button
              type="button"
              onClick={handleExportMyAttendanceExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'रंगीन Excel' : 'Color Excel'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (printableMyAttendanceRef.current) {
                  printElementWithStyles(
                    printableMyAttendanceRef.current,
                    `My_Attendance_${attendanceMonth}`,
                    { orientation: 'LANDSCAPE', perPage: 1 }
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-[#064E3B] text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
            </button>
          </div>
        </div>

        <div ref={printableMyAttendanceRef} className="p-4 sm:p-5 space-y-4">
          {/* Monthly Summary Bar (Clean tabular metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 border-b border-slate-200 pb-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-emerald-800">उपस्थित (P)</div>
              <div className="text-xl font-black font-mono tabular-nums text-emerald-900">
                {myMonthlyAttendance.present}
              </div>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-purple-800">अर्ध दिवस (HD)</div>
              <div className="text-xl font-black font-mono tabular-nums text-purple-950">
                {myMonthlyAttendance.halfDay}
              </div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-rose-800">अनुपस्थित (A)</div>
              <div className="text-xl font-black font-mono tabular-nums text-rose-900">
                {myMonthlyAttendance.absent}
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-amber-900">अवकाश (L)</div>
              <div className="text-xl font-black font-mono tabular-nums text-amber-950">
                {myMonthlyAttendance.leave}
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-blue-800">विलंब (Lt)</div>
              <div className="text-xl font-black font-mono tabular-nums text-blue-950">
                {myMonthlyAttendance.late}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-slate-700">रविवार / छुट्टी</div>
              <div className="text-xl font-black font-mono tabular-nums text-slate-900">
                {myMonthlyAttendance.sundays + myMonthlyAttendance.holidays}
              </div>
            </div>
            <div className="bg-[#0B1D51] text-white rounded-xl px-3 py-2.5">
              <div className="text-[11px] font-bold text-amber-300">मासिक प्रतिशत</div>
              <div className="text-xl font-black font-mono tabular-nums text-white">
                {myMonthlyAttendance.markedWorking > 0 ? `${myMonthlyAttendance.pct}%` : '—'}
              </div>
            </div>
          </div>

          {/* Full-Month Calendar Grid (Sun to Sat, 1 to 31) */}
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {[
                { en: 'Sun', hi: 'रवि', isSun: true },
                { en: 'Mon', hi: 'सोम', isSun: false },
                { en: 'Tue', hi: 'मंगल', isSun: false },
                { en: 'Wed', hi: 'बुध', isSun: false },
                { en: 'Thu', hi: 'गुरु', isSun: false },
                { en: 'Fri', hi: 'शुक्र', isSun: false },
                { en: 'Sat', hi: 'शनि', isSun: false },
              ].map((wd) => (
                <div
                  key={wd.en}
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                    wd.isSun
                      ? 'bg-rose-100 text-rose-900'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {lang === 'hi' ? `${wd.hi} (${wd.en})` : wd.en}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: myMonthlyAttendance.leadingBlankCells }).map((_, idx) => (
                <div
                  key={`blank-${idx}`}
                  className="min-h-[68px] rounded-xl bg-slate-50/50 border border-dashed border-slate-200/70"
                />
              ))}

              {myMonthlyAttendance.days.map((d) => {
                const isToday = d.isoDate === todayIso();
                const isSelected = selectedAttDate === d.isoDate;
                let cellStyle = 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';
                let codeLabel = '—';
                let statusDesc = lang === 'hi' ? 'दर्ज नहीं' : 'Not Marked';

                if (d.status === 'PRESENT') {
                  cellStyle = 'bg-emerald-100/90 border-emerald-400 text-emerald-950 hover:bg-emerald-100';
                  codeLabel = 'P';
                  statusDesc = lang === 'hi' ? 'उपस्थित' : 'Present';
                } else if (d.status === 'HALF_DAY') {
                  cellStyle = 'bg-purple-100/90 border-purple-400 text-purple-950 hover:bg-purple-100';
                  codeLabel = 'HD';
                  statusDesc = lang === 'hi' ? 'अर्ध दिवस' : 'Half Day';
                } else if (d.status === 'ABSENT') {
                  cellStyle = 'bg-rose-100/90 border-rose-400 text-rose-950 hover:bg-rose-100';
                  codeLabel = 'A';
                  statusDesc = lang === 'hi' ? 'अनुपस्थित' : 'Absent';
                } else if (d.status === 'LEAVE') {
                  cellStyle = 'bg-amber-100/90 border-amber-400 text-amber-950 hover:bg-amber-100';
                  codeLabel = 'L';
                  statusDesc = lang === 'hi' ? 'अवकाश' : 'Leave';
                } else if (d.status === 'LATE') {
                  cellStyle = 'bg-blue-100/90 border-blue-400 text-blue-950 hover:bg-blue-100';
                  codeLabel = 'Lt';
                  statusDesc = lang === 'hi' ? 'विलंब' : 'Late';
                } else if (d.isSunday) {
                  cellStyle = 'bg-pink-50 border-pink-200 text-rose-800 hover:bg-pink-100/70';
                  codeLabel = 'S';
                  statusDesc = lang === 'hi' ? 'रविवार' : 'Sunday';
                } else if (d.isHoliday) {
                  cellStyle = 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100/70';
                  codeLabel = 'H';
                  statusDesc = d.holidayLabel || (lang === 'hi' ? 'अवकाश' : 'Holiday');
                }

                return (
                  <button
                    key={d.isoDate}
                    type="button"
                    onClick={() => setSelectedAttDate(isSelected ? null : d.isoDate)}
                    title={`${d.isoDate} (${d.weekdayShort}) — ${statusDesc}${d.reason ? ` | कारण: ${d.reason}` : ''}${d.timings ? ` · ${d.timings}` : ''}`}
                    className={`min-h-[78px] sm:min-h-[88px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between gap-1 transition-all cursor-pointer ${cellStyle} ${
                      isToday ? 'ring-2 ring-[#0B1D51] ring-offset-1' : ''
                    } ${isSelected ? 'ring-2 ring-amber-500 shadow-sm' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="font-mono tabular-nums text-xs font-black">
                        {String(d.day).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-xs font-black">
                        {codeLabel}
                      </span>
                    </div>
                    <div className="w-full space-y-0.5">
                      <div className="text-[10px] font-extrabold leading-tight truncate w-full">
                        {statusDesc}
                      </div>
                      {d.reason && (
                        <div className="text-[9px] font-semibold leading-tight opacity-90 line-clamp-2 break-words bg-white/60 rounded px-1 py-0.5 border border-black/10">
                          {d.reason}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Details or Color Legend */}
          {selectedAttDate ? (() => {
            const picked = myMonthlyAttendance.days.find((d) => d.isoDate === selectedAttDate);
            if (!picked) return null;
            return (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-slate-800">
                  <span className="font-mono font-black text-[#0B1D51]">{picked.isoDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold">{picked.weekdayShort}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-extrabold">
                    {picked.status === 'HALF_DAY'
                      ? 'HALF DAY (अर्ध दिवस)'
                      : picked.status
                      ? picked.status
                      : picked.isSunday
                      ? 'Sunday (रविवार)'
                      : picked.isHoliday
                      ? picked.holidayLabel || 'School Holiday'
                      : 'Not Marked Yet (अभी दर्ज नहीं)'}
                  </span>
                  {picked.reason && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-900 font-bold">
                        कारण (Reason): {picked.reason}
                      </span>
                    </>
                  )}
                  {picked.leaveReason && picked.adminReason && picked.leaveReason !== picked.adminReason && (
                    <span className="text-[11px] text-sky-800 font-semibold">
                      (आवेदन: {picked.leaveReason})
                    </span>
                  )}
                  {picked.timings && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-600">{picked.timings}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAttDate(null)}
                  className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            );
          })() : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-semibold text-slate-600">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-emerald-800 font-bold">P = उपस्थित (Present)</span>
                <span aria-hidden="true">·</span>
                <span className="text-purple-800 font-bold">HD = अर्ध दिवस (Half Day)</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-800 font-bold">A = अनुपस्थित (Absent)</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-800 font-bold">L = अवकाश (Leave)</span>
                <span aria-hidden="true">·</span>
                <span className="text-blue-800 font-bold">Lt = विलंब (Late)</span>
                <span aria-hidden="true">·</span>
                <span className="text-pink-800 font-bold">S = रविवार</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-800 font-bold">H = छुट्टी (Holiday)</span>
              </div>
              {myMonthlyAttendance.markedWorking === 0 && (
                <span className="text-slate-500">
                  {lang === 'hi'
                    ? 'इस माह की स्टाफ उपस्थिति अभी स्कूल कार्यालय द्वारा दर्ज नहीं की गई है।'
                    : 'No staff attendance marked yet for this month.'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          2. DASHBOARD SUMMARY STRIP: ATTENDANCE, FEES/SALARY, EXAM RESULTS & HOMEWORK
         ===================================================================== */}
      {canShowDashboardSub('summary') && (() => {
        const showSummaryCard3 =
          canShowMySalary ||
          allowedModules.includes('finance') ||
          Boolean(currentTeacher && canShowDashboardSub('bank_upi'));
        return (
      <div ref={summaryRef} className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
            {canShowMySalary
              ? '📊 डैशबोर्ड सारांश — उपस्थिति, फीस/वेतन एवं परीक्षा परिणाम (Attendance, Fees & Exam Result Dashboard)'
              : '📊 डैशबोर्ड सारांश — उपस्थिति, परीक्षा परिणाम एवं शैक्षणिक विवरण (Attendance & Academic Dashboard)'}
          </h2>
          <span className="text-xs font-bold text-slate-600">
            बाएं ऊपर <strong className="text-[#0B1D51]">☰ मेनू</strong> बटन से सभी मेनू और सब-मेनू खोलें
          </span>
        </div>

        <div className={`grid grid-cols-1 sm:grid-cols-2 ${showSummaryCard3 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
          {/* Card 1: Attendance Summary */}
          <div className="bg-white border-2 border-emerald-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-800">
                  1. उपस्थिति (Attendance)
                </span>
                <CalendarCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="text-2xl font-black font-mono text-emerald-700 mt-1">
                {teacherAttendanceStats.percentage}%
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                मेरी उपस्थिति: {teacherAttendanceStats.present}/{teacherAttendanceStats.total} दिन · कुल छात्र उपस्थिति रिकॉर्ड: {academicOps.studentAttendance.length}
              </p>
            </div>
            {canTakeAnyAttendance && (
              <button
                type="button"
                onClick={() => openModuleSubMenu('attendance', 'register')}
                className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1"
              >
                <span>उपस्थिति रजिस्टर खोलें</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Card 2: Exam Results & Marks Summary */}
          <div className="bg-white border-2 border-rose-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#D90429]">
                  2. परीक्षा व रिजल्ट (Exam &amp; Result)
                </span>
                <Award className="w-5 h-5 text-[#D90429]" />
              </div>
              <div className="text-2xl font-black font-mono text-[#0B1D51] mt-1">
                {academicOps.exams.length} {lang === 'hi' ? 'परीक्षाएं' : 'Exams'}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                दर्ज प्राप्तांक (Marks Entries): {academicOps.examMarks.length} · प्रवेश पत्र व रिपोर्ट कार्ड तैयार
              </p>
            </div>
            {allowedModules.includes('exams') && (
              <button
                type="button"
                onClick={() => openModuleSubMenu('exams', 'results')}
                className="w-full py-1.5 px-3 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1"
              >
                <span>अंक एवं रिजल्ट खोलें</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Card 3: Fees & Salary Summary (strictly hides salary details when Admin sets showSalaryInPortal = false) */}
          {showSummaryCard3 && (
          <div className="bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            {canShowMySalary ? (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-amber-800">
                    3. वेतन व फीस (Salary &amp; Fees)
                  </span>
                  <IndianRupee className="w-5 h-5 text-amber-600" />
                </div>
                <div className="text-2xl font-black font-mono text-amber-700 mt-1">
                  {formatCurrency(totalSalaryPaid || currentTeacher?.salary || 0)}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  वेतन वाउचर: {teacherSalaries.length} · स्कूल फीस रसीदें: {financeData.feeRecords.length}
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-amber-800">
                    {allowedModules.includes('finance')
                      ? '3. फीस व बैंक विवरण (Fees & Bank)'
                      : '3. बैंक / UPI विवरण (Bank & UPI)'}
                  </span>
                  <Building2 className="w-5 h-5 text-amber-600" />
                </div>
                <div className="text-xl font-black font-mono text-amber-700 mt-1">
                  {allowedModules.includes('finance')
                    ? `${financeData.feeRecords.length} ${lang === 'hi' ? 'रसीदें' : 'Receipts'}`
                    : currentTeacher?.payoutDetails?.verificationStatus === 'VERIFIED'
                    ? lang === 'hi'
                      ? 'सत्यापित ✓'
                      : 'Verified ✓'
                    : currentTeacher?.payoutDetails?.verificationStatus === 'PENDING_VERIFICATION'
                    ? lang === 'hi'
                      ? 'सत्यापन लंबित'
                      : 'Pending'
                    : lang === 'hi'
                    ? 'अपडेट करें'
                    : 'Not Added'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {allowedModules.includes('finance')
                    ? `स्कूल फीस रसीदें: ${financeData.feeRecords.length}`
                    : lang === 'hi'
                    ? 'अपना बैंक खाता, UPI आईडी और QR विवरण सुरक्षित रखें'
                    : 'Manage your Bank Account, UPI ID & QR profile'}
                </p>
              </div>
            )}
            <div className="space-y-1.5">
              {(canShowMySalary || allowedModules.includes('finance')) && (
                <button
                  type="button"
                  onClick={() => {
                    if (allowedModules.includes('finance')) {
                      openModuleSubMenu('finance', 'collect');
                    } else {
                      scheduleRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1"
                >
                  <span>{canShowMySalary ? 'वेतन व फीस विवरण देखें' : 'फीस विवरण देखें'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {currentTeacher && canShowDashboardSub('bank_upi') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveDashboardSub('bank_upi');
                    bankPayoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>
                    {currentTeacher.payoutDetails?.verificationStatus === 'VERIFIED'
                      ? lang === 'hi'
                        ? 'बैंक/UPI सत्यापित ✓'
                        : 'Bank/UPI Verified ✓'
                      : lang === 'hi'
                      ? 'बैंक / UPI / QR जोड़ें'
                      : 'Add Bank / UPI / QR'}
                  </span>
                </button>
              )}
            </div>
          </div>
          )}

          {/* Card 4: Homework & Timetable Summary */}
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0018A8]">
                  {showSummaryCard3 ? '4.' : '3.'} गृहकार्य व समय-सारणी
                </span>
                <BookOpen className="w-5 h-5 text-[#0018A8]" />
              </div>
              <div className="text-2xl font-black font-mono text-[#0018A8] mt-1">
                {coreDirectory.homework.length} {lang === 'hi' ? 'होमवर्क' : 'Homework'}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                मेरे पीरियड्स: {myScheduleSlots.length} · कुल कक्षाएं: {coreDirectory.classes.length}
              </p>
            </div>
            {allowedModules.includes('academics') && (
              <button
                type="button"
                onClick={() => openModuleSubMenu('academics', 'homework')}
                className="w-full py-1.5 px-3 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1"
              >
                <span>होमवर्क व टाइम-टेबल खोलें</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
        );
      })()}

      {/* =====================================================================
          3. PERMITTED MODULES WITH COMPLETE MENU & SUB-MENU OPTIONS
         ===================================================================== */}
      {canShowDashboardSub('modules_menu') && permittedCards.length > 0 && (
      <div ref={modulesMenuRef} className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
            {lang === 'hi'
              ? '🗂️ आपके मेनू और सब-मेनू पैनल (Permitted Menus & Sub-Menus)'
              : '🗂️ Your Permitted Menus & Sub-Menus'}
          </h2>
          <span className="text-xs font-bold text-slate-600">
            Role: <strong className="font-mono text-[#D90429]">{userRole}</strong> · Active Sub-View:{' '}
            <strong className="font-mono text-[#0018A8]">{activeDashboardSub}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {permittedCards.map((card) => {
            const Icon = card.icon;
            const subItems = (MODULE_SUB_MENUS[card.id] || []).filter((sub) =>
              isSubTabAllowedForRole(userRole, accessControl.permissions, card.id, sub.id)
            );
            return (
              <div
                key={card.id}
                className="bg-white border-2 border-blue-200/90 hover:border-[#0018A8] rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shrink-0 shadow-xs`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => openModuleSubMenu(card.id)}
                      className="text-sm font-black text-[#0B1D51] hover:text-[#0018A8] text-left cursor-pointer"
                    >
                      {lang === 'hi' ? card.titleHi : card.titleEn}
                    </button>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {lang === 'hi' ? card.descHi : card.descEn}
                    </p>
                  </div>
                </div>

                {/* Direct Sub-Menu Buttons inside each Module Card */}
                {subItems.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                      {lang === 'hi' ? 'सब-मेनू विकल्प (Sub-Menus):' : 'Sub-Menu Options:'}
                    </span>
                    <div className="grid grid-cols-1 gap-1">
                      {subItems.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => openModuleSubMenu(card.id, sub.id)}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200/80 hover:border-blue-300 text-[11px] font-bold text-slate-800 hover:text-[#0018A8] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span className="truncate">
                            {lang === 'hi' ? sub.labelHi : sub.labelEn}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* =====================================================================
          4. BOTTOM SECTION: TEACHING TIMETABLE, SALARY RECORD & LEAVE APPLICATION
         ===================================================================== */}
      {(canShowDashboardSub('schedule') || canShowDashboardSub('leave')) && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {canShowDashboardSub('schedule') && (
        <div ref={scheduleRef} className={canShowDashboardSub('leave') ? 'lg:col-span-7 space-y-5' : 'lg:col-span-12 space-y-5'}>
          {/* Teacher Timetable */}
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0018A8]" />
                <span>
                  {lang === 'hi'
                    ? '⏰ मेरी संपूर्ण शिक्षण समय-सारणी (My Full Teaching Schedule)'
                    : '⏰ My Full Teaching Timetable'}
                </span>
              </h3>
              {currentTeacher && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      printSingleTeacherTimetable(
                        currentTeacher,
                        academicOps.timetableEntries,
                        coreDirectory.settings
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F2744] hover:bg-[#1E3A8A] text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'प्रिंट / PDF' : 'Print / PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportSingleTeacherTimetableExcel(
                        currentTeacher,
                        academicOps.timetableEntries,
                        coreDirectory.settings
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                </div>
              )}
            </div>
            {myScheduleSlots.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                अभी कोई क्लास टाइम-टेबल आवंटित नहीं किया गया है (No timetable periods assigned yet).
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="py-2 px-3">Day (दिन)</th>
                      <th className="py-2 px-3">Period</th>
                      <th className="py-2 px-3">Time (समय)</th>
                      <th className="py-2 px-3">Class</th>
                      <th className="py-2 px-3">Subject</th>
                      <th className="py-2 px-3 text-center">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myScheduleSlots.map((slot) => (
                      <tr key={slot.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3 font-semibold whitespace-nowrap">
                          {WEEKDAY_HI_LABELS[slot.day] || slot.day}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold">P-{slot.periodNo}</td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-indigo-900 font-semibold">
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                        </td>
                        <td className="py-2 px-3 font-bold text-[#D90429] whitespace-nowrap">
                          {slot.className}
                          {slot.section && slot.section !== 'ALL' ? `-${slot.section}` : ' (All)'}
                        </td>
                        <td className="py-2 px-3 font-bold text-[#0018A8]">
                          {slot.subject === 'ALL' ? 'All Subjects' : slot.subject}
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {slot.canTakeAttendance && canTakeAnyAttendance && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                हाजिरी
                              </span>
                            )}
                            {slot.canEnterMarks && allowedModules.includes('exams') && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                                अंक
                              </span>
                            )}
                            {!(slot.canTakeAttendance && canTakeAnyAttendance) &&
                              !(slot.canEnterMarks && allowedModules.includes('exams')) && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-500 text-[10px] font-semibold">
                                  सिर्फ देखें
                                </span>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Teacher Salary Slips (only shown when Admin enables showSalaryInPortal for this staff) */}
          {canShowMySalary && (() => {
            const myRunningBal = computeStaffRunningBalance({
              teacherId: currentTeacher?.id || member?.entityId,
              teacherName: currentTeacher?.name || member?.displayName,
              salaries: teacherSalaries,
            });
            return (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-700" />
                <span>
                  {lang === 'hi'
                    ? '💳 मेरा वेतन रिकॉर्ड (My Salary / Payroll Record)'
                    : '💳 My Salary & Payroll Record'}
                </span>
              </h3>
              {myRunningBal.dueBalance > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-rose-800 text-[11px] font-black">
                  बकाया (Due Balance): {formatCurrency(myRunningBal.dueBalance)}
                </span>
              )}
              {myRunningBal.advanceBalance > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-purple-100 border border-purple-300 text-purple-800 text-[11px] font-black">
                  एडवांस (Advance Balance): {formatCurrency(myRunningBal.advanceBalance)}
                </span>
              )}
            </div>
            {teacherSalaries.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                {lang === 'hi'
                  ? 'अभी कोई वेतन वाउचर जारी नहीं हुआ है।'
                  : 'No salary slips recorded yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="py-2 px-3">Voucher</th>
                      <th className="py-2 px-3">Month &amp; Details</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3 text-right">Paid / Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teacherSalaries.map((sal) => {
                      const absentDed = Number(sal.absentDeduction || 0);
                      const extraDed =
                        sal.extraDeduction !== undefined
                          ? Number(sal.extraDeduction)
                          : Math.max(0, Number(sal.deductions || 0) - absentDed);
                      const st = getSlipSettlement(sal);
                      const salInsts = getSalaryInstallments(sal);
                      return (
                      <tr key={sal.id}>
                        <td className="py-2 px-3 font-mono font-bold">{sal.voucherNo}</td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {sal.month} {sal.year}
                            </span>
                            {salInsts.length > 1 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 text-[9px] font-black">
                                {salInsts.length} किस्तें
                              </span>
                            )}
                          </div>
                          {(absentDed > 0 || extraDed > 0 || Number(sal.bonus || 0) > 0) && (
                            <div className="text-[10px] text-slate-500 mt-0.5 space-x-1">
                              <span>Fix: {formatCurrency(sal.basicSalary || 0)}</span>
                              {absentDed > 0 && (
                                <span className="text-rose-700 font-semibold">
                                  · Absent({sal.effectiveAbsentDays ?? sal.absentDays ?? 0}d): -{formatCurrency(absentDed)}
                                </span>
                              )}
                              {extraDed > 0 && (
                                <span className="text-rose-700 font-semibold">
                                  · Extra: -{formatCurrency(extraDed)}
                                </span>
                              )}
                              {Number(sal.bonus || 0) > 0 && (
                                <span className="text-emerald-700 font-semibold">
                                  · Bonus: +{formatCurrency(sal.bonus)}
                                </span>
                              )}
                            </div>
                          )}
                          {salInsts.length > 1 && (
                            <div className="mt-1 space-y-0.5 bg-emerald-50/70 border border-emerald-200 rounded px-1.5 py-1">
                              {salInsts.map((inst, idx) => (
                                <div
                                  key={inst.id}
                                  className="text-[10px] text-slate-700 flex items-center justify-between gap-2"
                                >
                                  <span>
                                    <strong className="text-emerald-900">किस्त #{idx + 1}:</strong>{' '}
                                    {inst.paymentDate} ({inst.paymentMode})
                                  </span>
                                  <span className="font-mono font-extrabold text-emerald-800">
                                    {formatCurrency(inst.amount)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {sal.paymentDescription && (
                            <div className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 mt-1">
                              📝 {sal.paymentDescription}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">{sal.paymentDate}</td>
                        <td className="py-2 px-3 text-right">
                          {sal.payableAmount !== undefined && st.payable !== st.paid && (
                            <div className="text-[10px] text-slate-600 font-semibold">
                              बना: {formatCurrency(st.payable)}
                            </div>
                          )}
                          <div className="font-mono font-black text-emerald-700">
                            {formatCurrency(st.paid)}
                          </div>
                          {st.dueBalance > 0 && (
                            <div className="text-[10px] font-extrabold text-rose-700">
                              बकाया (Due): {formatCurrency(st.dueBalance)}
                            </div>
                          )}
                          {st.advanceBalance > 0 && (
                            <div className="text-[10px] font-extrabold text-purple-700">
                              एडवांस (Adv): {formatCurrency(st.advanceBalance)}
                            </div>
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
            );
          })()}
        </div>
        )}

        {/* Right Column: Staff Leave Application */}
        {canShowDashboardSub('leave') && (
        <div ref={leaveRef} className={canShowDashboardSub('schedule') ? 'lg:col-span-5 space-y-5' : 'lg:col-span-12 space-y-5'}>
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#0B1D51]">
              {lang === 'hi'
                ? '✉️ शिक्षक अवकाश आवेदन (Apply for Staff Leave)'
                : '✉️ Apply for Staff Leave'}
            </h3>
            {leaveNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-xs font-bold text-emerald-900 space-y-2">
                <div className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span>{leaveNotice}</span>
                </div>
                {lastLeaveWhatsAppUrl && (
                  <a
                    href={lastLeaveWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi'
                        ? `📲 मैनेजमेंट के ऑफिशियल WhatsApp (${managementOfficialPhone || 'Official No.'}) पर भेजें`
                        : `📲 Send to Management Official WhatsApp (${managementOfficialPhone || 'Official No.'})`}
                    </span>
                  </a>
                )}
              </div>
            )}
            <form onSubmit={handleLeaveSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1">From Date</label>
                  <input
                    required
                    type="date"
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">To Date</label>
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
                <label className="block text-slate-600 mb-1">Reason</label>
                <textarea
                  required
                  rows={2}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder={
                    lang === 'hi' ? 'अवकाश का कारण लिखें...' : 'Enter leave reason...'
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#059669] text-white font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? 'अवकाश आवेदन भेजें + मैनेजमेंट WhatsApp अलर्ट'
                    : 'Submit Leave Request + Management WhatsApp Alert'}
                </span>
              </button>
            </form>

            {myLeaveRequests.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? '📋 मेरे अवकाश आवेदनों की स्थिति (My Leave Applications Status):'
                    : '📋 My Leave Applications Status:'}
                </p>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {myLeaveRequests.slice(0, 6).map((lv) => {
                    const waLink = buildStaffLeaveManagementWaUrl({
                      teacherName: lv.applicantName,
                      roleName: lv.classOrRole,
                      phone: lv.applicantPhone || currentTeacher?.phone,
                      fromDate: lv.fromDate,
                      toDate: lv.toDate,
                      reason: lv.reason,
                    });
                    return (
                      <div
                        key={lv.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-mono font-bold text-slate-900">
                            {lv.fromDate} → {lv.toDate}
                          </p>
                          <p className="text-[11px] text-slate-600">{lv.reason}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              lv.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : lv.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : 'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}
                          >
                            {lv.status === 'APPROVED'
                              ? '✅ APPROVED'
                              : lv.status === 'REJECTED'
                              ? '❌ REJECTED'
                              : '⏳ PENDING'}
                          </span>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold"
                          >
                            📲 WhatsApp
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {currentTeacher?.phone && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-slate-700 flex items-center justify-between">
              <span className="font-bold text-[#0B1D51]">पंजीकृत स्टाफ संपर्क नंबर:</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0018A8]">
                <Phone className="w-3.5 h-3.5" />
                {currentTeacher.phone}
              </span>
            </div>
          )}
        </div>
        )}
      </div>
      )}

      {/* =====================================================================
          5. SECURE BANK, UPI & QR CODE PAYOUT DETAILS (ANTI-FRAUD PROTECTED)
         ===================================================================== */}
      {currentTeacher && canShowDashboardSub('bank_upi') && (
        <div ref={bankPayoutRef} className="scroll-mt-20">
          <TeacherPayoutDetailsCard
            teacher={currentTeacher}
            onRequestPasswordChange={
              canChangeTeacherPassword ? openTeacherPasswordEditor : undefined
            }
          />
        </div>
      )}
    </div>
  );
};
