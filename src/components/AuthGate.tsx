import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldAlert,
  LogOut,
  RefreshCw,
  CheckCircle2,
  KeyRound,
  UserCheck,
  GraduationCap,
  Briefcase,
  Building2,
  MapPin,
  Phone,
  Mail,
  BookOpen,
  Award,
  Bus,
  Megaphone,
  CalendarCheck,
  FileText,
  FileCheck2,
  Download,
  ExternalLink,
  Video,
  IdCard,
  IndianRupee,
  Send,
  ArrowLeft,
  Lock,
  Sparkles,
  Users,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DEFAULT_SCHOOL_CREST, generateId, resolveMediaUri, todayIso } from '../lib/mediaUtils';
import { SUPER_ADMIN_EMAIL } from '../lib/firebase';
import { t } from '../lib/i18n';
import {
  getBrowserRouteSegments,
  setBrowserRoute,
} from '../lib/routeUtils';
import { PWAInstallButton } from './PWAControls';
import { UserManualPdfModal } from './manual/UserManualPdfModal';
import { AdmissionRequest, DEFAULT_PORTAL_PERMISSIONS, Notice } from '../types/erp';
import { OfficialSchoolNoticeCard } from './OfficialSchoolNoticeCard';
import { getMergedWebsiteConfig, WEBSITE_THEMES } from '../lib/websiteThemeUtils';
import { isValidMobile10, sanitizeMobile10 } from '../lib/validationUtils';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import {
  captureUtmFromUrl,
  getStoredUtmAttribution,
  initMetaPixel,
  trackMetaLeadEvent,
} from '../lib/metaPixelUtils';

const DEFAULT_PUBLIC_NOTICES: Notice[] = [
  {
    id: 'pub_notice_1',
    titleHi: 'नवीन शैक्षणिक सत्र 2026-27 में प्रवेश प्रारंभ (नर्सरी से कक्षा 10वीं तक)',
    titleEn: 'Admissions Open for Academic Session 2026-27 (Nursery to Class 10th)',
    contentHi:
      'मदनी मेमोरियल पब्लिक स्कूल, नगोरा में सत्र 2026-27 के लिए प्रवेश प्रारंभ हैं। अभिभावक वेबसाइट के माध्यम से ऑनलाइन प्रवेश पूछताछ (Online Admission Form) भर सकते हैं या विद्यालय कार्यालय में संपर्क कर सकते हैं।',
    contentEn:
      'Admissions are now open at Madani Memorial Public School, Nagora for Session 2026-27. Parents can submit the Online Admission Inquiry form right on this website or visit the school office.',
    date: todayIso(),
    targetRole: 'ALL',
    isImportant: true,
  },
  {
    id: 'pub_notice_2',
    titleHi: 'छात्र एवं अभिभावक डिजिटल पोर्टल सुविधा उपलब्ध (https://mmpsnagora.in)',
    titleEn: '24×7 Student & Parent Digital ERP Portal Live on https://mmpsnagora.in',
    contentHi:
      'अभिभावक एवं विद्यार्थी अपने विशिष्ट लॉगिन आईडी (Admission No) और पासवर्ड से लॉगिन करके उपस्थिति (%), फीस रसीद, बकाया विवरण, परीक्षा प्रवेश पत्र (Admit Card), रिपोर्ट कार्ड एवं गृहकार्य कभी भी देख सकते हैं।',
    contentEn:
      'Parents and students can log in using their specific Login ID (Admission No) and Password to check attendance %, fee receipts, pending dues, exam admit cards, report cards, and daily homework.',
    date: todayIso(),
    targetRole: 'ALL',
    isImportant: false,
  },
];

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    authLoading,
    authError,
    unauthorizedAccount,
    lang,
    setLang,
    activeSchoolId,
    schoolsRegistry,
    currentSchoolTenant,
    switchActiveSchool,
    coreDirectory,
    studentsData,
    financeData,
    accessControl,
    mediaCache,
    updateCoreDirectory,
    updateStudentsData,
    updateAccessControl,
    signInWithIdPin,
    resetSuperAdminPin,
    signOut,
  } = useErp();

  // When !user, default to showing the Official Public School Website first ('WEBSITE'),
  // or restore 'LOGIN' if the browser URL is /login/student, /login/teacher, or /login/admin
  const [guestScreen, setGuestScreen] = useState<'WEBSITE' | 'LOGIN'>(() => {
    const segs = getBrowserRouteSegments();
    return segs[0] === 'login' ? 'LOGIN' : 'WEBSITE';
  });

  const [portalLoginMode, setPortalLoginMode] = useState<'ADMIN' | 'TEACHER' | 'STUDENT'>(() => {
    const segs = getBrowserRouteSegments();
    if (segs[0] === 'login') {
      if (segs[1] === 'admin') return 'ADMIN';
      if (segs[1] === 'teacher') return 'TEACHER';
    }
    return 'STUDENT';
  });
  const [loginId, setLoginId] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showPinReset, setShowPinReset] = useState(false);
  const [resetEmailVerify, setResetEmailVerify] = useState(SUPER_ADMIN_EMAIL);
  const [newResetPin, setNewResetPin] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [localLoginError, setLocalLoginError] = useState<string | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // Teacher Login Forgot Password via Registered Mobile 6-Digit Verification Code
  const [showTeacherOtpReset, setShowTeacherOtpReset] = useState(false);
  const [tchResetMobile, setTchResetMobile] = useState('');
  const [tchResetTeacherId, setTchResetTeacherId] = useState<string | null>(null);
  const [tchResetTeacherName, setTchResetTeacherName] = useState('');
  const [tchResetOtpCode, setTchResetOtpCode] = useState<string | null>(null);
  const [tchResetOtpExpiry, setTchResetOtpExpiry] = useState<number>(0);
  const [tchResetCooldown, setTchResetCooldown] = useState<number>(0);
  const [tchResetOtpInput, setTchResetOtpInput] = useState('');
  const [tchResetNewPwd, setTchResetNewPwd] = useState('');
  const [tchResetConfirmPwd, setTchResetConfirmPwd] = useState('');
  const [tchResetErr, setTchResetErr] = useState<string | null>(null);

  useEffect(() => {
    if (tchResetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setTchResetCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tchResetCooldown]);

  const allowTeacherSelfPwdReset = Boolean(
    (accessControl?.portalPermissions || DEFAULT_PORTAL_PERMISSIONS).allowTeacherPasswordChange ??
      DEFAULT_PORTAL_PERMISSIONS.allowTeacherPasswordChange
  );

  // Sync browser Back/Forward with Website vs Login Screen
  useEffect(() => {
    if (user) return;
    const onPopState = () => {
      const segs = getBrowserRouteSegments();
      if (segs[0] === 'login') {
        setGuestScreen('LOGIN');
        if (segs[1] === 'admin') setPortalLoginMode('ADMIN');
        else if (segs[1] === 'teacher') setPortalLoginMode('TEACHER');
        else setPortalLoginMode('STUDENT');
      } else {
        setGuestScreen('WEBSITE');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user]);

  // Public Website Section Refs for smooth navigation
  const aboutRef = useRef<HTMLDivElement>(null);
  const noticesRef = useRef<HTMLDivElement>(null);
  const academicsRef = useRef<HTMLDivElement>(null);
  const facilitiesRef = useRef<HTMLDivElement>(null);
  const admissionFormRef = useRef<HTMLDivElement>(null);
  const verifySectionRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);

  // Public Document / QR Verification State (supports ?verify=CODE from printed QR codes)
  const [publicVerifyCode, setPublicVerifyCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('verify') || '';
    } catch {
      return '';
    }
  });

  // Online Admission Inquiry Form State (saves directly to studentsData.admissionRequests)
  const [inqStudentName, setInqStudentName] = useState('');
  const [inqFatherName, setInqFatherName] = useState('');
  const [inqMotherName, setInqMotherName] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqClass, setInqClass] = useState('Class 1');
  const [inqVillage, setInqVillage] = useState('Nagora');
  const [inqDob, setInqDob] = useState('');
  const [inqGender, setInqGender] = useState('Male');
  const [inqPrevSchool, setInqPrevSchool] = useState('');
  const [inqNotes, setInqNotes] = useState('');
  const [inquirySubmittedNo, setInquirySubmittedNo] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  const publicNotices = useMemo(() => {
    const list = (coreDirectory.notices || []).filter(
      (n) => !n.targetRole || n.targetRole === 'ALL' || n.targetRole === 'STUDENT'
    );
    return list.length > 0 ? list : DEFAULT_PUBLIC_NOTICES;
  }, [coreDirectory.notices]);

  const classOptions = useMemo(() => {
    if (coreDirectory.classes && coreDirectory.classes.length > 0) {
      return coreDirectory.classes.map((c) => c.name);
    }
    return [
      'Nursery',
      'LKG',
      'UKG',
      'Class 1',
      'Class 2',
      'Class 3',
      'Class 4',
      'Class 5',
      'Class 6',
      'Class 7',
      'Class 8',
      'Class 9',
      'Class 10',
    ];
  }, [coreDirectory.classes]);

  const villageRoutes = useMemo(() => {
    if (coreDirectory.routeFeeGroups && coreDirectory.routeFeeGroups.length > 0) {
      return coreDirectory.routeFeeGroups.map((g) => g.name);
    }
    return ['Nagora', 'Palwada', 'Badagara', 'Nogawa', 'Babarda'];
  }, [coreDirectory.routeFeeGroups]);

  const openLoginScreen = (mode: 'ADMIN' | 'TEACHER' | 'STUDENT') => {
    setPortalLoginMode(mode);
    setResetNotice(null);
    setLocalLoginError(null);
    setShowPinReset(false);
    if (mode === 'ADMIN') {
      setLoginId(currentSchoolTenant?.adminLoginId || SUPER_ADMIN_EMAIL);
      setPinCode('');
    } else {
      setLoginId('');
      setPinCode('');
    }
    setGuestScreen('LOGIN');
    setBrowserRoute(`/login/${mode.toLowerCase()}`);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateWebsiteSection = (
    slug: string,
    targetRef?: React.RefObject<HTMLDivElement | null>
  ) => {
    setGuestScreen('WEBSITE');
    setBrowserRoute(slug ? `/website/${slug}` : '/');
    if (targetRef?.current) {
      targetRef.current.scrollIntoView({ behavior: 'smooth' });
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResetNotice(null);
    setLocalLoginError(null);
    let timedOut = false;
    try {
      await Promise.race([
        signInWithIdPin(loginId.trim(), pinCode.trim(), portalLoginMode, activeSchoolId),
        new Promise<void>((resolve) =>
          setTimeout(() => {
            timedOut = true;
            resolve();
          }, 15_000)
        ),
      ]);
      if (timedOut) {
        setLocalLoginError(
          lang === 'hi'
            ? 'इंटरनेट कनेक्शन धीमा होने के कारण लॉगिन में समय लग रहा है। कृपया नेटवर्क जांचकर दोबारा प्रयास करें।'
            : 'Login is taking too long due to a slow network. Please check your internet and try again.'
        );
      }
    } catch (err) {
      setLocalLoginError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'लॉगिन में समस्या आई, कृपया दोबारा प्रयास करें।'
          : 'Login failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePinResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (resetEmailVerify.trim().toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
      setResetNotice(
        lang === 'hi'
          ? `कृपया अधिकृत सुपर एडमिन ईमेल (${SUPER_ADMIN_EMAIL}) दर्ज करें।`
          : `Please enter the authorized Super Admin email (${SUPER_ADMIN_EMAIL}).`
      );
      return;
    }
    if (newResetPin.trim().length < 4) {
      setResetNotice(
        lang === 'hi'
          ? 'नया पिन कम से कम 4 अंकों या अक्षरों का होना चाहिए।'
          : 'New PIN must be at least 4 characters long.'
      );
      return;
    }
    resetSuperAdminPin(newResetPin.trim());
    setPinCode(newResetPin.trim());
    setLoginId(SUPER_ADMIN_EMAIL);
    setShowPinReset(false);
    setNewResetPin('');
    setResetNotice(
      lang === 'hi'
        ? 'सुपर एडमिन पिन सफलतापूर्वक रीसेट हो गया है! अब लॉगिन बटन दबाएं।'
        : 'Super Admin PIN reset successfully! Click Login to continue.'
    );
  };

  const handleSendTeacherLoginOtp = () => {
    setTchResetErr(null);
    if (!allowTeacherSelfPwdReset) {
      setTchResetErr('Super Admin द्वारा शिक्षक पासवर्ड रीसेट की अनुमति बंद है।');
      return;
    }
    const mob10 = sanitizeMobile10(tchResetMobile);
    if (!isValidMobile10(mob10)) {
      setTchResetErr('कृपया अपना सही 10 अंकों का रजिस्टर्ड मोबाइल नंबर दर्ज करें।');
      return;
    }
    const matchedTeacher = coreDirectory.teachers.find(
      (tch) =>
        sanitizeMobile10(tch.phone) === mob10 ||
        sanitizeMobile10(tch.loginUsername || '') === mob10
    );
    if (!matchedTeacher) {
      setTchResetErr(
        `मोबाइल नंबर ${mob10} किसी भी रजिस्टर्ड शिक्षक के खाते से मेल नहीं खाता।`
      );
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setTchResetTeacherId(matchedTeacher.id);
    setTchResetTeacherName(matchedTeacher.name);
    setTchResetOtpCode(code);
    setTchResetOtpExpiry(Date.now() + 5 * 60 * 1000);
    setTchResetCooldown(30);
    setTchResetOtpInput('');
  };

  const handleTeacherOtpResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTchResetErr(null);
    if (!allowTeacherSelfPwdReset) {
      setTchResetErr('Super Admin द्वारा शिक्षक पासवर्ड रीसेट की अनुमति बंद है।');
      return;
    }
    const mob10 = sanitizeMobile10(tchResetMobile);
    if (!tchResetOtpCode || !tchResetTeacherId) {
      setTchResetErr('कृपया पहले रजिस्टर्ड मोबाइल नंबर डालकर 6 अंकों का वेरिफिकेशन कोड प्राप्त करें।');
      return;
    }
    if (Date.now() > tchResetOtpExpiry) {
      setTchResetErr('वेरिफिकेशन कोड की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया कोड प्राप्त करें।');
      return;
    }
    if (tchResetOtpInput.trim() !== tchResetOtpCode) {
      setTchResetErr('वेरिफिकेशन कोड (OTP) गलत है। कृपया सही 6 अंकों का कोड दर्ज करें।');
      return;
    }
    const nextPwd = tchResetNewPwd.trim();
    if (nextPwd.length < 6) {
      setTchResetErr('नया पासवर्ड कम से कम 6 अक्षरों (characters) का होना चाहिए।');
      return;
    }
    if (nextPwd !== tchResetConfirmPwd.trim()) {
      setTchResetErr('नया पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खा रहे हैं।');
      return;
    }

    const matchedTeacher = coreDirectory.teachers.find((tch) => tch.id === tchResetTeacherId);
    if (!matchedTeacher) {
      setTchResetErr('शिक्षक रिकॉर्ड नहीं मिला। कृपया पुनः प्रयास करें।');
      return;
    }

    const nowIso = new Date().toISOString();
    updateAccessControl((prev) => {
      const idx = prev.credentials.findIndex(
        (c) => c.entityType === 'TEACHER' && c.entityId === matchedTeacher.id
      );
      const nextCreds = [...prev.credentials];
      if (idx >= 0) {
        nextCreds[idx] = {
          ...nextCreds[idx],
          username: mob10,
          password: nextPwd,
          isActive: true,
          updatedAt: nowIso,
        };
      } else {
        nextCreds.unshift({
          id: generateId('cred'),
          entityType: 'TEACHER',
          entityId: matchedTeacher.id,
          name: matchedTeacher.name,
          username: mob10,
          password: nextPwd,
          roleOrClass: matchedTeacher.designation || 'TEACHER',
          isActive: true,
          updatedAt: nowIso,
        });
      }
      return { ...prev, credentials: nextCreds, updatedAt: nowIso };
    });

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((tch) =>
        tch.id === matchedTeacher.id
          ? { ...tch, loginUsername: mob10, loginPassword: nextPwd }
          : tch
      ),
    }));

    setLoginId(mob10);
    setPinCode(nextPwd);
    setShowTeacherOtpReset(false);
    setTchResetOtpCode(null);
    setTchResetOtpInput('');
    setTchResetNewPwd('');
    setTchResetConfirmPwd('');
    setResetNotice(
      lang === 'hi'
        ? `✅ ${matchedTeacher.name} का नया पासवर्ड सेट हो गया है! अब लॉगिन बटन दबाएं।`
        : `✅ New password set for ${matchedTeacher.name}! Click Login to continue.`
    );
  };

  useEffect(() => {
    captureUtmFromUrl();
    const pixelId = coreDirectory.websiteConfig?.socialPromotion?.metaPixelId;
    if (pixelId) {
      initMetaPixel(pixelId);
    }
    if (typeof window !== 'undefined' && window.location.hash === '#admission-form') {
      setTimeout(() => {
        admissionFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }
  }, [coreDirectory.websiteConfig?.socialPromotion?.metaPixelId]);

  const handlePublicAdmissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError(null);
    if (!inqStudentName.trim() || !inqPhone.trim()) return;
    if (!isValidMobile10(inqPhone.trim())) {
      setInquiryError(
        lang === 'hi'
          ? `त्रुटि: मोबाइल नंबर ठीक 10 अंकों का होना चाहिए (अभी ${inqPhone.trim().length} अंक हैं — 9 या 11 अंक मान्य नहीं हैं)।`
          : `Error: Mobile number must be an exact 10-digit valid Indian mobile number (currently ${inqPhone.trim().length} digits).`
      );
      return;
    }
    const utm = captureUtmFromUrl() || getStoredUtmAttribution();
    const reqNo = `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    const newReq: AdmissionRequest = {
      id: generateId('admreq'),
      requestNo: reqNo,
      studentName: inqStudentName.trim(),
      fatherName: inqFatherName.trim(),
      motherName: inqMotherName.trim(),
      guardianPhone: inqPhone.trim(),
      whatsappPhone: inqPhone.trim(),
      dob: inqDob || todayIso(),
      gender: inqGender,
      applyingClass: inqClass,
      villageCategory: inqVillage,
      address: `${inqVillage}, Tehsil Badnawar, Dist. Dhar (M.P.)`,
      previousSchool: inqPrevSchool.trim(),
      notes: inqNotes.trim(),
      source: utm?.inferredSource || 'ONLINE_PORTAL',
      ...(utm?.utmSource ? { utmSource: utm.utmSource } : {}),
      ...(utm?.utmCampaign ? { utmCampaign: utm.utmCampaign } : {}),
      status: 'NEW',
      submittedAt: todayIso(),
    };
    updateStudentsData((prev) => ({
      ...prev,
      admissionRequests: [newReq, ...(prev.admissionRequests || [])],
    }));
    trackMetaLeadEvent({
      content_name: `Admission Inquiry - ${inqClass}`,
      content_category: 'School Admission',
      campaign: utm?.utmCampaign,
    });
    setInquirySubmittedNo(reqNo);
    setInqStudentName('');
    setInqFatherName('');
    setInqMotherName('');
    setInqPhone('');
    setInqPrevSchool('');
    setInqNotes('');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-64 mx-auto mb-5 p-2 bg-white rounded-xl border border-slate-100">
            <img
              src={schoolLogo}
              alt="Madani Memorial Public School"
              className="w-full h-16 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="w-10 h-10 mx-auto mb-3 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center">
            <RefreshCw className="w-5 h-5 text-[#0018A8] animate-spin" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Madani Memorial Public School
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Connecting to school website &amp; ERP portal...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    const s = coreDirectory.settings;
    const schoolTitleEn =
      currentSchoolTenant?.schoolName || s.schoolName || 'Madani Memorial Public School';
    const schoolAddressText =
      s.address && s.district
        ? `${s.address}, Dist. ${s.district} (${s.state || 'M.P.'}) - ${s.pinCode || '454001'}`
        : 'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001';

    // =========================================================================
    // SCREEN A: OFFICIAL PUBLIC SCHOOL WEBSITE (Default on https://mmpsnagora.in)
    // =========================================================================
    if (guestScreen === 'WEBSITE') {
      const webConfig = getMergedWebsiteConfig(
        coreDirectory.websiteConfig,
        s.activeAcademicYear || '2026-27'
      );
      const webTheme =
        WEBSITE_THEMES[webConfig.websiteTheme] || WEBSITE_THEMES.ROYAL_NAVY_CRIMSON;

      const displayHeaderTitle =
        lang === 'hi'
          ? webConfig.headerTitleHi || 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा'
          : webConfig.headerTitleEn || schoolTitleEn.toUpperCase();

      const displayHeaderAddress =
        lang === 'hi'
          ? webConfig.headerAddressHi || 'नगोरा, तहसील बदनावर, जिला धार (मध्य प्रदेश) - 454001'
          : webConfig.headerAddressEn || schoolAddressText;

      return (
        <div
          className={`min-h-screen ${webTheme.pageBg} ${webTheme.fontClass} flex flex-col`}
        >
          {/* 1. Top Royal School Identity Announcement Ribbon */}
          <div className={`${webTheme.topRibbonBg} px-3 sm:px-6 py-2 text-xs`}>
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {webConfig.admissionOpenEnabled
                      ? lang === 'hi'
                        ? webConfig.topBannerTextHi
                        : webConfig.topBannerTextEn
                      : lang === 'hi'
                      ? `शैक्षणिक सत्र ${webConfig.admissionSessionLabel} — आधिकारिक विद्यालय पोर्टल`
                      : `Academic Session ${webConfig.admissionSessionLabel} — Official School Portal`}
                  </span>
                </span>
                <span className="hidden md:inline opacity-60">|</span>
                <span className="hidden md:inline-flex items-center gap-1 opacity-90">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  <span>{displayHeaderAddress}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'hi' ? 'यूज़र मैनुअल (PDF)' : 'User Manuals (PDF)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/?portal=bus_driver';
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Bus className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'hi' ? 'बस ड्राइवर ऐप' : 'Bus Driver App'}</span>
                </button>
                <PWAInstallButton lang={lang} />
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-white/15 border border-white/20 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLang('hi')}
                    className={`px-2.5 py-1 text-[11px] font-extrabold rounded-md cursor-pointer ${
                      lang === 'hi' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    हिन्दी
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1 text-[11px] font-extrabold rounded-md cursor-pointer ${
                      lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 1B. Live Announcement Ticker Strip (if configured) */}
          {(webConfig.marqueeTickerHi || webConfig.marqueeTickerEn) && (
            <div className="bg-amber-100/90 border-b border-amber-300 text-amber-950 px-3 sm:px-6 py-1.5 text-[11px] font-extrabold">
              <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto whitespace-nowrap">
                <span className="px-2 py-0.5 rounded bg-[#D90429] text-white text-[10px] font-black shrink-0">
                  {lang === 'hi' ? 'ताज़ा अपडेट' : 'ANNOUNCEMENT'}
                </span>
                <span>
                  {lang === 'hi' ? webConfig.marqueeTickerHi : webConfig.marqueeTickerEn}
                </span>
              </div>
            </div>
          )}

          {/* 2. Sticky Official School Website Header & Navigation Bar */}
          <header
            className={`sticky top-0 z-40 ${webTheme.headerBg} backdrop-blur-md border-b-2 shadow-xs`}
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              {/* Brand Crest Logo + School Name */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="bg-white rounded-xl p-1.5 border-2 border-amber-400 shadow-xs shrink-0">
                  <img
                    src={schoolLogo}
                    alt={schoolTitleEn}
                    className="h-11 sm:h-13 w-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-red-50 text-[#D90429] border border-red-200 text-[10px] font-black uppercase tracking-wider">
                    {s.affiliationBoard || 'MPBSE / NCERT Recognized Institution'}
                  </span>
                  <h1
                    className={`text-base sm:text-xl font-black tracking-tight ${webTheme.headerTitleColor} truncate`}
                  >
                    {displayHeaderTitle}
                  </h1>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">
                    {displayHeaderAddress}
                  </p>
                </div>
              </div>

              {/* Navigation Links + ERP Portal Login CTA */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 ml-auto">
                {webConfig.showAboutSection && (
                  <button
                    type="button"
                    onClick={() => navigateWebsiteSection('about', aboutRef)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                  >
                    {lang === 'hi' ? 'विद्यालय परिचय' : 'About School'}
                  </button>
                )}
                {webConfig.showNoticeBoard && (
                  <button
                    type="button"
                    onClick={() => navigateWebsiteSection('notices', noticesRef)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                  >
                    {lang === 'hi' ? 'सूचना पटल' : 'Notices'}
                  </button>
                )}
                {webConfig.showAcademicWings && (
                  <button
                    type="button"
                    onClick={() => navigateWebsiteSection('academics', academicsRef)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                  >
                    {lang === 'hi' ? 'शिक्षा व कक्षाएं' : 'Academics'}
                  </button>
                )}
                {webConfig.showTransportStrip && (
                  <button
                    type="button"
                    onClick={() => navigateWebsiteSection('facilities', facilitiesRef)}
                    className="hidden sm:inline-block px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:text-[#0018A8] hover:bg-blue-50 cursor-pointer"
                  >
                    {lang === 'hi' ? 'सुविधाएं व बस रूट' : 'Facilities'}
                  </button>
                )}
                <a
                  href="/?portal=result"
                  className="px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-400 text-[#0B1D51] hover:bg-amber-200 text-xs font-black cursor-pointer"
                >
                  {lang === 'hi' ? '🎓 ऑनलाइन रिजल्ट' : '🎓 Online Result'}
                </a>
                <button
                  type="button"
                  onClick={() => navigateWebsiteSection('verify', verifySectionRef)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100 text-xs font-extrabold cursor-pointer"
                >
                  {lang === 'hi' ? '✅ TC / रसीद सत्यापन' : '✅ Verify Document'}
                </button>
                {webConfig.showAdmissionForm && (
                  <button
                    type="button"
                    onClick={() => navigateWebsiteSection('admission', admissionFormRef)}
                    className={`px-3 py-1.5 rounded-lg ${webTheme.secondaryBtnBg} text-xs font-black cursor-pointer shadow-2xs`}
                  >
                    {lang === 'hi' ? '📝 ऑनलाइन प्रवेश फॉर्म' : '📝 Online Admission'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openLoginScreen('STUDENT')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${webTheme.primaryBtnBg} hover:opacity-95 text-xs sm:text-sm font-black cursor-pointer shadow-md`}
                >
                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lang === 'hi' ? 'ERP पोर्टल लॉगिन (Login)' : 'ERP Portal Login'}</span>
                </button>
              </div>
            </div>
          </header>

          {/* 3. Hero Banner Section */}
          <section
            className={`relative ${webTheme.heroBg} overflow-hidden border-b-4 ${webTheme.heroBorder}`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left 7 Cols: School Mission, Highlights & Direct Portal Login Buttons */}
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300 text-xs font-extrabold">
                  <Award className="w-4 h-4" />
                  <span>
                    {lang === 'hi' ? webConfig.heroBadgeHi : webConfig.heroBadgeEn}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                  {lang === 'hi' ? (
                    <>
                      {webConfig.heroTitleHi}{' '}
                      <span className={webTheme.heroAccentText}>
                        {webConfig.heroTitleHighlightHi}
                      </span>
                    </>
                  ) : (
                    <>
                      {webConfig.heroTitleEn}{' '}
                      <span className={webTheme.heroAccentText}>
                        {webConfig.heroTitleHighlightEn}
                      </span>
                    </>
                  )}
                </h2>

                <p className="text-sm sm:text-base opacity-90 leading-relaxed max-w-2xl">
                  {lang === 'hi' ? webConfig.heroSubtitleHi : webConfig.heroSubtitleEn}
                </p>

                {/* 3 Direct Portal Login Cards on Website Hero */}
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {lang === 'hi'
                      ? '🔐 अपने पोर्टल में लॉगिन करने के लिए नीचे चुनें (Click to Open Login Screen):'
                      : '🔐 Select Your Portal to Sign In:'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => openLoginScreen('STUDENT')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-[#D90429] to-rose-700 hover:from-red-600 hover:to-rose-800 text-white text-left shadow-lg border border-white/20 cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black">
                          {lang === 'hi' ? 'छात्र / अभिभावक लॉगिन' : 'Student / Parent Login'}
                        </div>
                        <div className="text-[11px] text-rose-100 truncate">
                          {lang === 'hi' ? 'फीस, रिजल्ट, प्रवेश पत्र, ID' : 'Fees, Result, Admit Card'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLoginScreen('TEACHER')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-[#0018A8] to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white text-left shadow-lg border border-white/20 cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <Briefcase className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black">
                          {lang === 'hi' ? 'शिक्षक / स्टाफ लॉगिन' : 'Teacher / Staff Login'}
                        </div>
                        <div className="text-[11px] text-blue-100 truncate">
                          {lang === 'hi' ? 'उपस्थिति, अंक व होमवर्क' : 'Attendance, Marks & Diary'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLoginScreen('ADMIN')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-left shadow-lg border border-amber-400/60 cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-amber-300">
                          {lang === 'hi' ? 'एडमिन / प्राचार्य लॉगिन' : 'Admin / Principal Login'}
                        </div>
                        <div className="text-[11px] text-blue-100 truncate">
                          {lang === 'hi' ? 'विद्यालय प्रबंधन नियंत्रण' : 'Full School ERP Control'}
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Key Institutional Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
                  <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                    <div className="text-xl sm:text-2xl font-black text-amber-300 font-mono">
                      {webConfig.recognizedClassesText || 'Nursery – 10th'}
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi' ? 'मान्यता प्राप्त कक्षाएं' : 'Recognized Classes'}
                    </div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                    <div className="text-xl sm:text-2xl font-black text-emerald-300 font-mono">
                      100% Digital
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi' ? 'QR उपस्थिति व ऑनलाइन पोर्टल' : 'QR ID & Live Parent Portal'}
                    </div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                    <div className="text-xl sm:text-2xl font-black text-rose-300 font-mono">
                      {villageRoutes.length}+ Routes
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi' ? 'ग्रामीण बस व वाहन सुविधा' : 'Safe Village Transport'}
                    </div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                    <div className="text-xl sm:text-2xl font-black text-sky-300 font-mono">
                      {webConfig.admissionSessionLabel || s.activeAcademicYear || '2026-27'}
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi' ? 'चालू शैक्षणिक सत्र' : 'Active Academic Session'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Official Crest Showcase Card */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white text-slate-900 rounded-2xl p-5 shadow-2xl border-3 border-amber-400 space-y-4">
                  <div className="bg-gradient-to-r from-blue-50 via-white to-rose-50 rounded-xl p-4 border border-slate-200 flex items-center justify-center">
                    <img
                      src={schoolLogo}
                      alt={schoolTitleEn}
                      className="max-h-28 w-auto object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="text-center space-y-1">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#0B1D51] text-amber-300 text-[10px] font-black uppercase tracking-wider">
                      {s.tagLine || 'Knowledge · Character · Excellence'}
                    </span>
                    <h3 className={`text-lg font-black ${webTheme.sectionHeadingColor}`}>
                      {displayHeaderTitle}
                    </h3>
                    <p className="text-xs font-bold text-[#D90429]">{displayHeaderAddress}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-bold">
                        {lang === 'hi' ? 'विद्यालय समय (School Timing)' : 'School Hours'}
                      </span>
                      <strong className="text-[#0B1D51] font-extrabold flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-[#D90429]" />
                        <span>{webConfig.schoolTimingText || '8:00 AM – 2:30 PM'}</span>
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-bold">
                        {lang === 'hi' ? 'माध्यम व बोर्ड (Board)' : 'Board & Medium'}
                      </span>
                      <strong className="text-[#0018A8] font-extrabold block mt-0.5">
                        {s.affiliationBoard || 'MPBSE / Hindi & English'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openLoginScreen('STUDENT')}
                      className={`flex-1 py-2.5 px-4 rounded-xl ${webTheme.primaryBtnBg} text-xs font-black cursor-pointer shadow-sm text-center`}
                    >
                      {lang === 'hi' ? '🔐 पोर्टल लॉगिन खोलें' : '🔐 Open Portal Login'}
                    </button>
                    {webConfig.showAdmissionForm && (
                      <button
                        type="button"
                        onClick={() =>
                          admissionFormRef.current?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className={`flex-1 py-2.5 px-4 rounded-xl ${webTheme.secondaryBtnBg} text-xs font-black cursor-pointer shadow-sm text-center`}
                      >
                        {lang === 'hi' ? '📝 प्रवेश पूछताछ फॉर्म' : '📝 Admission Form'}
                      </button>
                    )}
                  </div>
                  <a
                    href="/?portal=result"
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#D90429] to-[#B91C1C] hover:opacity-95 text-white text-xs font-black shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {lang === 'hi'
                        ? '🎓 ऑनलाइन परीक्षा परिणाम देखें / मार्कशीट डाउनलोड करें'
                        : '🎓 Check Online Exam Result / Download Marksheet'}
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Official Bilingual School Notice Board & Latest Announcements */}
          {webConfig.showNoticeBoard && (
            <section ref={noticesRef} className="py-10 px-4 sm:px-6 max-w-7xl mx-auto w-full">
              <div className="bg-white border-2 border-[#D90429]/80 rounded-2xl shadow-md overflow-hidden">
                <div className="bg-gradient-to-r from-[#D90429] via-[#9B0620] to-[#0B1D51] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Megaphone className="w-5 h-5 text-amber-300 shrink-0" />
                    <div>
                      <h2 className="text-sm sm:text-base font-black">
                        {lang === 'hi'
                          ? '📢 विद्यालय सूचना पटल एवं नवीनतम घोषणाएं (Official School Notice Board)'
                          : '📢 Official School Notice Board & Latest Announcements'}
                      </h2>
                      <p className="text-[11px] text-amber-200">
                        {lang === 'hi'
                          ? 'प्रशासन द्वारा जारी सभी महत्वपूर्ण सूचनाएं हिंदी एवं अंग्रेजी में'
                          : 'Live circulars and announcements issued by the school administration'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 font-mono text-xs font-black">
                    LIVE UPDATES
                  </span>
                </div>

                <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 bg-gradient-to-b from-amber-50/40 to-white">
                  {publicNotices.slice(0, 8).map((n) => (
                    <OfficialSchoolNoticeCard
                      key={n.id}
                      notice={n}
                      settings={s}
                      mediaCache={mediaCache}
                      lang={lang}
                    />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 5. About School, Vision & Digital Student/Parent Portal Services */}
          {webConfig.showAboutSection && (
            <section ref={aboutRef} className="py-6 px-4 sm:px-6 max-w-7xl mx-auto w-full space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left 6 Cols: About School */}
                <div
                  className={`lg:col-span-6 bg-white border-2 ${webTheme.cardBorderColor} rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4`}
                >
                  <div className="space-y-3">
                    <span className="px-2.5 py-1 rounded-md bg-blue-100 text-[#0018A8] text-xs font-black uppercase">
                      {lang === 'hi' ? webConfig.aboutBadgeHi : webConfig.aboutBadgeEn}
                    </span>
                    <h2 className={`text-xl sm:text-2xl font-black ${webTheme.sectionHeadingColor}`}>
                      {lang === 'hi' ? webConfig.aboutTitleHi : webConfig.aboutTitleEn}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {lang === 'hi' ? webConfig.aboutDescriptionHi : webConfig.aboutDescriptionEn}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      {webConfig.features.map((feat) => (
                        <div
                          key={feat.id}
                          className="flex items-start gap-2 p-2.5 rounded-xl bg-blue-50/60 border border-blue-200/70 text-xs font-bold text-[#0B1D51]"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                          <span>{lang === 'hi' ? feat.hi : feat.en}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={`p-4 rounded-xl ${webTheme.transportStripBg} flex flex-wrap items-center justify-between gap-3`}>
                    <div>
                      <div className="text-xs text-amber-300 font-extrabold">
                        {lang === 'hi' ? 'प्राचार्य / प्रबंधन संदेश' : "Principal's Desk"}
                        {s.principalName ? ` — ${s.principalName}` : ''}
                      </div>
                      <div className="text-xs sm:text-sm font-bold mt-0.5">
                        {lang === 'hi'
                          ? webConfig.principalMessageHi
                          : webConfig.principalMessageEn}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 6 Cols: Online Digital Facilities for Parents & Students */}
                <div className="lg:col-span-6 bg-white border-2 border-rose-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <span className="px-2.5 py-1 rounded-md bg-rose-100 text-[#D90429] text-xs font-black uppercase">
                      {lang === 'hi' ? 'डिजिटल पैरेंट एवं छात्र सेवाएं' : 'Online Student & Parent Services'}
                    </span>
                    <h2 className={`text-xl sm:text-2xl font-black ${webTheme.sectionHeadingColor}`}>
                      {lang === 'hi'
                        ? 'घर बैठे मोबाइल पर देखें बच्चे की पूरी प्रगति रिपोर्ट'
                        : 'Track Your Child’s Complete Progress 24×7 Online'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {lang === 'hi'
                        ? 'हमारी वेबसाइट https://mmpsnagora.in पर प्रत्येक छात्र को एक सुरक्षित लॉगिन आईडी (Login ID) और पासवर्ड दिया गया है, जिससे अभिभावक ये सभी सुविधाएं ऑनलाइन देख सकते हैं:'
                        : 'Every student is provided a personal Login ID and Password to access real-time school records from home:'}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                        <CalendarCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {lang === 'hi' ? '1. दैनिक उपस्थिति व प्रतिशत (%)' : '1. Daily Attendance & %'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {lang === 'hi'
                              ? 'प्रतिदिन व मासिक उपस्थिति का पूरा विवरण'
                              : 'Month-wise & daily attendance register'}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                        <IndianRupee className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {lang === 'hi' ? '2. फीस खाता एवं जमा रसीदें' : '2. Fee Ledger & Receipts'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {lang === 'hi'
                              ? 'जमा फीस की रसीद प्रिंट व शेष बकाया जानकारी'
                              : 'Download paid fee receipts & check balance'}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                        <FileText className="w-5 h-5 text-[#0018A8] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {lang === 'hi' ? '3. परीक्षा प्रवेश पत्र (Admit Card)' : '3. Exam Admit Card'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {lang === 'hi'
                              ? 'परीक्षा टाइम-टेबल व प्रवेश पत्र PDF डाउनलोड'
                              : 'Exam date-sheet & printable admit card'}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                        <Award className="w-5 h-5 text-[#D90429] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {lang === 'hi' ? '4. वार्षिक प्रगति पत्रक (Result)' : '4. Report Card & Result'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {lang === 'hi'
                              ? 'विषयवार अंक, ग्रेड व डिजिटल आईडी कार्ड'
                              : 'Subject-wise marks, grade & QR ID card'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openLoginScreen('STUDENT')}
                    className={`w-full py-3 px-4 rounded-xl ${webTheme.primaryBtnBg} hover:opacity-95 text-xs sm:text-sm font-black cursor-pointer shadow-md flex items-center justify-center gap-2`}
                  >
                    <IdCard className="w-4 h-4 text-amber-300" />
                    <span>
                      {lang === 'hi'
                        ? '🎓 छात्र / अभिभावक लॉगिन पेज खोलें (Student Portal Login)'
                        : '🎓 Open Student / Parent Login Screen'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 6. Academic Wings (Nursery to Class 10) & Village Bus Routes */}
          {(webConfig.showAcademicWings || webConfig.showTransportStrip) && (
            <section
              ref={academicsRef}
              className="py-8 px-4 sm:px-6 max-w-7xl mx-auto w-full space-y-6"
            >
              {webConfig.showAcademicWings && (
                <>
                  <div className="text-center max-w-3xl mx-auto space-y-1.5">
                    <span className="px-3 py-1 rounded-md bg-amber-100 text-amber-900 text-xs font-black uppercase">
                      {lang === 'hi' ? 'शैक्षणिक विभाग एवं पाठ्यक्रम' : 'Academic Wings & Curriculum'}
                    </span>
                    <h2 className={`text-xl sm:text-3xl font-black ${webTheme.sectionHeadingColor}`}>
                      {lang === 'hi'
                        ? webConfig.academicSectionTitleHi
                        : webConfig.academicSectionTitleEn}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {webConfig.academicWings.map((wing, idx) => {
                      const wingColors = [
                        'border-rose-300 bg-rose-50/50',
                        'border-blue-300 bg-blue-50/50',
                        'border-emerald-300 bg-emerald-50/50',
                        'border-amber-400 bg-amber-50/60',
                      ];
                      return (
                        <div
                          key={wing.id || idx}
                          className={`rounded-2xl border-2 p-5 space-y-2.5 shadow-2xs flex flex-col justify-between ${
                            wingColors[idx % wingColors.length]
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-[#0B1D51] text-amber-300 text-[10px] font-black">
                                {wing.badge}
                              </span>
                              <BookOpen className="w-4 h-4 text-[#D90429]" />
                            </div>
                            <h3 className={`text-base font-black ${webTheme.sectionHeadingColor}`}>
                              {lang === 'hi' ? wing.titleHi : wing.titleEn}
                            </h3>
                            <div className="text-xs font-extrabold text-[#D90429]">{wing.classes}</div>
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {lang === 'hi' ? wing.descHi : wing.descEn}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Facilities & Connected Villages Transport Strip */}
              {webConfig.showTransportStrip && (
                <div
                  ref={facilitiesRef}
                  className={`${webTheme.transportStripBg} rounded-2xl p-6 shadow-md border-2 border-amber-400/70 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center`}
                >
                  <div className="lg:col-span-7 space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-extrabold">
                      <Bus className="w-4 h-4" />
                      <span>
                        {lang === 'hi'
                          ? 'ग्रामीण बस एवं वाहन सुविधा (School Transport & Connected Villages)'
                          : 'Safe School Transport & Connected Villages'}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-black">
                      {lang === 'hi' ? webConfig.transportTitleHi : webConfig.transportTitleEn}
                    </h3>
                    <p className="text-xs opacity-90 leading-relaxed">
                      {lang === 'hi' ? webConfig.transportDescHi : webConfig.transportDescEn}
                    </p>
                  </div>
                  <div className="lg:col-span-5 flex flex-wrap gap-2">
                    {villageRoutes.map((vName) => (
                      <span
                        key={vName}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-amber-300/50 text-xs font-extrabold text-amber-200"
                      >
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        <span>{vName}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 6B. School Achievements, Board Merit & Campus Highlights Section */}
          {webConfig.showAchievementsSection && webConfig.achievements.length > 0 && (
            <section className="py-6 px-4 sm:px-6 max-w-7xl mx-auto w-full space-y-5">
              <div className="text-center max-w-3xl mx-auto space-y-1">
                <span className="px-3 py-1 rounded-md bg-rose-100 text-[#D90429] text-xs font-black uppercase">
                  {lang === 'hi' ? 'विद्यालय गौरव एवं उपलब्धियां' : 'Merit & Campus Highlights'}
                </span>
                <h2 className={`text-xl sm:text-2xl font-black ${webTheme.sectionHeadingColor}`}>
                  {lang === 'hi'
                    ? webConfig.achievementsTitleHi
                    : webConfig.achievementsTitleEn}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {webConfig.achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className={`bg-white rounded-2xl border-2 ${webTheme.cardBorderColor} p-5 shadow-xs space-y-2.5 flex flex-col justify-between`}
                  >
                    <div className="space-y-2">
                      <span className="inline-block px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        {ach.badgeText}
                      </span>
                      <h3 className={`text-base font-black ${webTheme.sectionHeadingColor}`}>
                        {lang === 'hi' ? ach.titleHi : ach.titleEn}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {lang === 'hi' ? ach.subtitleHi : ach.subtitleEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 6C. Official Public Document, TC & Fee Receipt QR Verification Strip */}
          <section
            ref={verifySectionRef}
            className="py-4 px-4 sm:px-6 max-w-7xl mx-auto w-full"
          >
            <div className="bg-white border-2 border-emerald-500 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-black uppercase">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {lang === 'hi'
                        ? 'आधिकारिक ऑनलाइन रिकॉर्ड सत्यापन (Official Document & QR Verification)'
                        : 'Official Public Document, TC & Fee Receipt Verification'}
                    </span>
                  </div>
                  <h3 className={`text-base sm:text-lg font-black ${webTheme.sectionHeadingColor}`}>
                    {lang === 'hi'
                      ? 'प्रवेश क्रमांक (Adm No), TC नं., फीस रसीद नं. या प्रमाण-पत्र क्रमांक से सत्यता जाँचें'
                      : 'Verify Student Admission No, TC No, Fee Receipt No, or Certificate Ref No'}
                  </h3>
                </div>

                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <input
                    type="text"
                    value={publicVerifyCode}
                    onChange={(e) => setPublicVerifyCode(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'उदा: ADM-101, RCPT-1, FAM-2026-0001 या MMPS/CERT/...'
                        : 'Enter Admission No / Receipt No / Certificate Ref No...'
                    }
                    className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:outline-none focus:border-emerald-600"
                  />
                  {publicVerifyCode && (
                    <button
                      type="button"
                      onClick={() => setPublicVerifyCode('')}
                      className="px-3 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>

              {publicVerifyCode.trim() !== '' && (() => {
                const q = publicVerifyCode.trim().toLowerCase();
                const matchedStu = studentsData.students.find(
                  (st) =>
                    st.admissionNo.toLowerCase() === q ||
                    (st.tcNo && st.tcNo.toLowerCase() === q) ||
                    (st.qrCodeToken && st.qrCodeToken.toLowerCase() === q) ||
                    st.sssmId === q
                );
                const matchedRcpt = financeData.feeRecords.find(
                  (r) => r.receiptNo.toLowerCase() === q
                );
                const issuedLogs = Array.isArray(coreDirectory.customTemplateConfigs?.issuedDocumentLogs)
                  ? (coreDirectory.customTemplateConfigs.issuedDocumentLogs as Array<{
                      refNo: string;
                      templateTitle: string;
                      recipientName: string;
                      recipientMeta: string;
                      issueDate: string;
                    }>)
                  : [];
                const matchedCert = issuedLogs.find((d) => d.refNo.toLowerCase() === q);

                if (matchedStu) {
                  return (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-xs space-y-1.5">
                      <div className="font-black text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>
                          {matchedStu.status === 'TC_ISSUED'
                            ? '✅ VERIFIED TRANSFER CERTIFICATE (TC RECORD) — MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'
                            : '✅ VERIFIED BONAFIDE STUDENT RECORD — MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-slate-800">
                        <p>
                          <strong>विद्यार्थी (Student):</strong> {matchedStu.firstName} {matchedStu.lastName}
                        </p>
                        <p>
                          <strong>कक्षा (Class):</strong> {matchedStu.className} ({matchedStu.section})
                        </p>
                        <p>
                          <strong>प्रवेश क्र. (Adm No):</strong>{' '}
                          <span className="font-mono font-bold">{matchedStu.admissionNo}</span>
                        </p>
                        <p>
                          <strong>पिता का नाम (Father):</strong> {matchedStu.fatherName || '—'}
                        </p>
                        <p>
                          <strong>स्थिति (Status):</strong>{' '}
                          <span className="font-bold text-emerald-700">{matchedStu.status || 'ACTIVE'}</span>
                        </p>
                        {matchedStu.tcNo && (
                          <p>
                            <strong>TC No / Date:</strong> {matchedStu.tcNo} ({matchedStu.tcIssueDate || '—'})
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }
                if (matchedRcpt) {
                  return (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-xs space-y-1.5">
                      <div className="font-black text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>
                          ✅ VERIFIED OFFICIAL FEE RECEIPT ({matchedRcpt.receiptNo}) — MADANI MEMORIAL PUBLIC SCHOOL
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 text-slate-800">
                        <p>
                          <strong>विद्यार्थी:</strong> {matchedRcpt.studentName}
                        </p>
                        <p>
                          <strong>कक्षा:</strong> {matchedRcpt.className}
                        </p>
                        <p>
                          <strong>जमा राशि:</strong>{' '}
                          <span className="font-mono font-extrabold text-emerald-800">
                            ₹ {matchedRcpt.amount}
                          </span>
                        </p>
                        <p>
                          <strong>दिनांक व माध्यम:</strong> {matchedRcpt.paymentDate} ({matchedRcpt.paymentMode})
                        </p>
                      </div>
                    </div>
                  );
                }
                if (matchedCert) {
                  return (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-xs space-y-1.5">
                      <div className="font-black text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>
                          ✅ VERIFIED OFFICIAL CERTIFICATE ({matchedCert.refNo}) — MADANI MEMORIAL PUBLIC SCHOOL
                        </span>
                      </div>
                      <p>
                        <strong>प्रमाण-पत्र:</strong> {matchedCert.templateTitle} | <strong>विद्यार्थी:</strong>{' '}
                        {matchedCert.recipientName} ({matchedCert.recipientMeta}) | <strong>दिनांक:</strong>{' '}
                        {matchedCert.issueDate}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                    {lang === 'hi'
                      ? 'इस क्रमांक का कोई रिकॉर्ड नहीं मिला। कृपया सही प्रवेश क्रमांक (Adm No), रसीद नंबर या प्रमाण-पत्र क्रमांक दर्ज करें।'
                      : 'No verified record found for this reference code. Please check the number and try again.'}
                  </div>
                );
              })()}
            </div>
          </section>

          {/* 7. Online Admission Inquiry Form & School Contact Info */}
          <section
            id="admission-form"
            ref={admissionFormRef}
            className="py-8 px-4 sm:px-6 max-w-7xl mx-auto w-full"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Cols: Interactive Online Admission Inquiry Form */}
              {webConfig.showAdmissionForm && (
                <div className="lg:col-span-7 bg-white border-2 border-[#0018A8] rounded-2xl p-6 shadow-md space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                        ONLINE ADMISSION INQUIRY {webConfig.admissionSessionLabel}
                      </span>
                      <h2 className={`text-lg sm:text-xl font-black ${webTheme.sectionHeadingColor} mt-1`}>
                        {lang === 'hi'
                          ? `📝 ${webConfig.admissionFormTitleHi} (${webConfig.admissionSessionLabel})`
                          : `📝 ${webConfig.admissionFormTitleEn} (${webConfig.admissionSessionLabel})`}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {lang === 'hi'
                          ? webConfig.admissionFormDescHi
                          : webConfig.admissionFormDescEn}
                      </p>
                    </div>
                  </div>

                  {inquiryError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                      {inquiryError}
                    </div>
                  )}

                  {inquirySubmittedNo && (
                    <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-1">
                      <div className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>
                          {lang === 'hi'
                            ? `धन्यवाद! आपका ऑनलाइन प्रवेश आवेदन सफलतापूर्वक दर्ज हो गया है।`
                            : 'Thank you! Your Online Admission Inquiry has been registered.'}
                        </span>
                      </div>
                      <p className="text-xs font-bold">
                        {lang === 'hi' ? 'आपका आवेदन क्रमांक (Request No): ' : 'Application Reference No: '}
                        <strong className="font-mono text-[#D90429]">{inquirySubmittedNo}</strong>
                      </p>
                    </div>
                  )}

                  <form onSubmit={handlePublicAdmissionSubmit} className="space-y-3.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'विद्यार्थी का पूरा नाम (Student Name) *' : 'Student Full Name *'}
                        </label>
                        <input
                          required
                          value={inqStudentName}
                          onChange={(e) => setInqStudentName(e.target.value)}
                          placeholder={lang === 'hi' ? 'छात्र / छात्रा का नाम' : 'Enter student name'}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'प्रवेश हेतु कक्षा चुनें (Applying For Class) *' : 'Applying For Class *'}
                        </label>
                        <select
                          value={inqClass}
                          onChange={(e) => setInqClass(e.target.value)}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl bg-white font-bold focus:outline-none focus:border-[#0018A8]"
                        >
                          {classOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'पिता का नाम (Father’s Name) *' : "Father's Name *"}
                        </label>
                        <input
                          required
                          value={inqFatherName}
                          onChange={(e) => setInqFatherName(e.target.value)}
                          placeholder={lang === 'hi' ? 'पिता का नाम' : "Enter father's name"}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'माता का नाम (Mother’s Name)' : "Mother's Name"}
                        </label>
                        <input
                          value={inqMotherName}
                          onChange={(e) => setInqMotherName(e.target.value)}
                          placeholder={lang === 'hi' ? 'माता का नाम' : "Enter mother's name"}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block font-bold text-slate-700">
                            {lang === 'hi' ? 'अभिभावक मोबाइल (10 अंक) *' : 'Parent Mobile (10 Digits) *'}
                          </label>
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              inqPhone.length === 10
                                ? 'text-emerald-700'
                                : inqPhone.length > 0
                                ? 'text-red-600'
                                : 'text-slate-400'
                            }`}
                          >
                            {inqPhone.length}/10 {inqPhone.length === 10 ? '✓' : ''}
                          </span>
                        </div>
                        <input
                          required
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          minLength={10}
                          value={inqPhone}
                          onChange={(e) => setInqPhone(sanitizeMobile10(e.target.value))}
                          placeholder="10-digit Mobile Number"
                          className="w-full h-10 px-3 font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'गाँव / शहर चुनें (Village / Route)' : 'Village / Route'}
                        </label>
                        <select
                          value={inqVillage}
                          onChange={(e) => setInqVillage(e.target.value)}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl bg-white font-bold focus:outline-none focus:border-[#0018A8]"
                        >
                          {villageRoutes.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                          <option value="Other">Other Village / Town</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'जन्म तिथि (Date of Birth)' : 'Date of Birth'}
                        </label>
                        <input
                          type="date"
                          value={inqDob}
                          onChange={(e) => setInqDob(e.target.value)}
                          className="w-full h-10 px-3 font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'लिंग (Gender)' : 'Gender'}
                        </label>
                        <select
                          value={inqGender}
                          onChange={(e) => setInqGender(e.target.value)}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#0018A8]"
                        >
                          <option value="Male">Male / छात्र</option>
                          <option value="Female">Female / छात्रा</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'पूर्व विद्यालय का नाम (यदि हो)' : 'Previous School (if any)'}
                        </label>
                        <input
                          value={inqPrevSchool}
                          onChange={(e) => setInqPrevSchool(e.target.value)}
                          placeholder={lang === 'hi' ? 'पूर्व स्कूल का नाम' : 'Previous school name'}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? 'अन्य विवरण / संदेश' : 'Additional Remarks'}
                        </label>
                        <input
                          value={inqNotes}
                          onChange={(e) => setInqNotes(e.target.value)}
                          placeholder={lang === 'hi' ? 'कोई विशेष जानकारी...' : 'Any question or note...'}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className={`w-full h-11 rounded-xl ${webTheme.primaryBtnBg} hover:opacity-95 text-xs sm:text-sm font-black cursor-pointer shadow-md flex items-center justify-center gap-2`}
                    >
                      <Send className="w-4 h-4 text-amber-300" />
                      <span>
                        {lang === 'hi'
                          ? 'ऑनलाइन प्रवेश आवेदन जमा करें (Submit Admission Inquiry)'
                          : 'Submit Online Admission Inquiry'}
                      </span>
                    </button>
                  </form>
                </div>
              )}

              {/* Right 5 Cols: Contact Details, Campus Address & Quick Login Box */}
              <div
                ref={contactRef}
                className={webConfig.showAdmissionForm ? 'lg:col-span-5 space-y-4' : 'lg:col-span-12'}
              >
                <div className={`${webTheme.transportStripBg} rounded-2xl p-6 shadow-md border-2 border-amber-400/70 space-y-4`}>
                  <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                    CONTACT &amp; CAMPUS LOCATION
                  </span>
                  <h3 className="text-lg sm:text-xl font-black">
                    {lang === 'hi'
                      ? 'संपर्क एवं विद्यालय पता (Contact Us)'
                      : 'School Office & Contact Details'}
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15">
                      <MapPin className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold text-amber-200">
                          {lang === 'hi' ? 'विद्यालय का पता (Campus Address):' : 'Campus Address:'}
                        </div>
                        <div className="text-white font-semibold mt-0.5">{displayHeaderAddress}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15">
                      <Mail className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold text-amber-200">
                          {lang === 'hi' ? 'आधिकारिक ईमेल (Official Email):' : 'Official Email:'}
                        </div>
                        <div className="text-white font-mono font-bold mt-0.5">
                          {s.email || SUPER_ADMIN_EMAIL}
                        </div>
                      </div>
                    </div>

                    {(webConfig.whatsappInquiryPhone || s.phone) && (
                      <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15">
                        <Phone className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-extrabold text-amber-200">
                            {lang === 'hi' ? 'दूरभाष / हेल्पलाइन (Phone):' : 'Helpline Phone:'}
                          </div>
                          <div className="text-white font-mono font-bold mt-0.5">
                            {webConfig.whatsappInquiryPhone || s.phone}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15">
                      <Users className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold text-amber-200">
                          {lang === 'hi' ? 'कार्यालय समय (Office Hours):' : 'Office Visiting Hours:'}
                        </div>
                        <div className="text-white font-semibold mt-0.5">
                          {webConfig.officeTimingsText ||
                            (lang === 'hi'
                              ? 'सोमवार से शनिवार — प्रातः 8:00 बजे से दोपहर 3:00 बजे तक'
                              : 'Monday to Saturday — 8:00 AM to 3:00 PM')}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/15 space-y-2">
                    <div className="text-xs font-bold text-amber-300">
                      {lang === 'hi'
                        ? 'क्या आपके पास लॉगिन आईडी और पासवर्ड है?'
                        : 'Already have your School Login ID & Password?'}
                    </div>
                    <button
                      type="button"
                      onClick={() => openLoginScreen('STUDENT')}
                      className={`w-full py-3 px-4 rounded-xl ${webTheme.secondaryBtnBg} text-xs sm:text-sm font-black cursor-pointer shadow-sm`}
                    >
                      {lang === 'hi'
                        ? '🔐 ERP पोर्टल लॉगिन स्क्रीन खोलें (Go to Login)'
                        : '🔐 Go to ERP Portal Login Screen'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 8. Official Website Footer */}
          <footer className={`mt-auto ${webTheme.footerBg} border-t-4 py-6 px-4 sm:px-6 text-xs`}>
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={schoolLogo}
                  alt={schoolTitleEn}
                  className="h-9 w-auto rounded bg-white p-1 object-contain"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="font-black text-white">
                    {lang === 'hi' ? webConfig.footerCopyrightHi : webConfig.footerCopyrightEn}
                  </div>
                  <div className="text-[11px] opacity-80">{displayHeaderAddress}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {webConfig.socialPromotion?.facebookPageUrl && (
                  <a
                    href={webConfig.socialPromotion.facebookPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#1877F2]/90 hover:bg-[#1877F2] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Facebook</span>
                  </a>
                )}
                {webConfig.socialPromotion?.instagramHandle && (
                  <a
                    href={`https://www.instagram.com/${webConfig.socialPromotion.instagramHandle.replace(/^@+/, '')}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#E1306C]/90 hover:bg-[#E1306C] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Instagram</span>
                  </a>
                )}
                {webConfig.socialPromotion?.youtubeChannelUrl && (
                  <a
                    href={webConfig.socialPromotion.youtubeChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white font-semibold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>YouTube</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => openLoginScreen('STUDENT')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 font-extrabold cursor-pointer"
                >
                  Student Login
                </button>
                <button
                  type="button"
                  onClick={() => openLoginScreen('TEACHER')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 font-extrabold cursor-pointer"
                >
                  Teacher Login
                </button>
                <button
                  type="button"
                  onClick={() => openLoginScreen('ADMIN')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 font-extrabold cursor-pointer"
                >
                  Admin Login
                </button>
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold cursor-pointer"
                >
                  {lang === 'hi' ? 'यूज़र मैनुअल (PDF)' : 'User Manuals (PDF)'}
                </button>
              </div>
            </div>
          </footer>

          <UserManualPdfModal
            isOpen={manualModalOpen}
            onClose={() => setManualModalOpen(false)}
            initialRole="STUDENT"
          />
        </div>
      );
    }

    // =========================================================================
    // SCREEN B: STRICT ID & PASSWORD LOGIN SCREEN (No Public Student/Teacher Dropdowns)
    // =========================================================================
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateWebsiteSection('')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-4 h-4 text-amber-300" />
              <span>
                {lang === 'hi'
                  ? '← मुख्य स्कूल वेबसाइट पर वापस जाएं'
                  : '← Back to School Website'}
              </span>
            </button>
            <PWAInstallButton lang={lang} />
            <button
              type="button"
              onClick={() => {
                window.location.href = '/?portal=bus_driver';
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Bus className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{lang === 'hi' ? '🚌 बस ड्राइवर ऐप' : '🚌 Bus Driver App'}</span>
            </button>
            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>{lang === 'hi' ? 'यूज़र मैनुअल (PDF)' : 'User Manuals (PDF)'}</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg shadow-2xs">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lang === 'en' ? 'bg-[#0018A8] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lang === 'hi' ? 'bg-[#D90429] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <div className="w-full max-w-5xl mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm my-3">
          {/* Top Brand Ribbon in School Red & Royal Blue */}
          <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#7B0D69] to-[#0018A8]" />

          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 bg-gradient-to-br from-[#0B1D51] via-[#102A71] to-[#1D3B8B] text-white p-8 md:p-10 flex flex-col justify-between">
              <div>
                <div className="bg-white rounded-xl p-4 mb-6 shadow-md border border-white/20">
                  <img
                    src={schoolLogo}
                    alt="Madani Memorial Public School — Nagora, Badnawar, Dhar (M.P.)"
                    className="w-full h-24 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight leading-snug text-balance">
                  {currentSchoolTenant?.schoolName ||
                    (lang === 'hi' ? 'मदनी मेमोरियल पब्लिक स्कूल' : 'Madani Memorial Public School')}
                </h1>
                <p className="text-sm text-blue-100 mt-1.5 font-medium">
                  {currentSchoolTenant?.address
                    ? `${currentSchoolTenant.address}${currentSchoolTenant.district ? `, ${currentSchoolTenant.district}` : ''}`
                    : lang === 'hi'
                    ? 'नगोरा, बदनावर, जिला धार (म.प्र.)'
                    : 'Nagora, Badnawar, Dist. Dhar (Madhya Pradesh)'}
                </p>

                <div className="mt-6 space-y-2.5 text-xs text-blue-100">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'सुरक्षित व्यक्तिगत लॉगिन — केवल अपनी विशिष्ट ID एवं पासवर्ड से प्रवेश'
                        : 'Secure Personal Login — Access strictly with your assigned ID & Password'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'छात्र उपस्थिति, फीस रसीद, प्रवेश पत्र एवं प्रगति पत्रक'
                        : 'Attendance, Fee Receipts, Admit Cards & Report Cards'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? '24×7 लाइव क्लाउड सिंक (https://mmpsnagora.in)'
                        : '24×7 Live Cloud Sync on https://mmpsnagora.in'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-white/15 mt-8 text-xs text-blue-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigateWebsiteSection('')}
                  className="font-extrabold text-amber-300 hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? '← स्कूल वेबसाइट होमपेज खोलें' : '← Visit School Website Homepage'}
                </button>
                <span className="font-mono text-[11px] text-rose-300">{activeSchoolId}</span>
              </div>
            </div>

            <div className="md:col-span-6 p-6 md:p-10 flex flex-col justify-center bg-white">
              <div className="mb-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D90429] mb-1">
                  {t(lang, 'desktopErp')}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'एडमिन, शिक्षक एवं छात्र पोर्टल लॉगिन'
                    : 'Admin, Teacher & Student Portal Login'}
                </h2>
              </div>

              {/* Multi-School Selector Dropdown on Login Card (if multiple schools registered) */}
              {schoolsRegistry.length > 1 && (
                <div className="mb-3 p-2.5 rounded-xl bg-amber-50/90 border border-amber-300">
                  <label className="flex items-center justify-between text-[11px] font-extrabold text-[#0B1D51] mb-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#D90429]" />
                      <span>
                        {lang === 'hi'
                          ? '🏫 अपना विद्यालय चुनें (Select School):'
                          : '🏫 Select Your School:'}
                      </span>
                    </span>
                  </label>
                  <select
                    value={activeSchoolId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      switchActiveSchool(nextId);
                      const foundSchool = schoolsRegistry.find((sch) => sch.id === nextId);
                      if (foundSchool && portalLoginMode === 'ADMIN') {
                        setLoginId(foundSchool.adminLoginId);
                        setPinCode('');
                      }
                    }}
                    className="w-full h-9 px-2.5 text-xs font-extrabold bg-white border border-amber-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0018A8] cursor-pointer"
                  >
                    {schoolsRegistry.map((sch, idx) => (
                      <option key={sch.id} value={sch.id}>
                        #{idx + 1} {sch.schoolName} ({sch.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 3-Tab Portal Selector: Student | Teacher | Admin */}
              <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 border border-slate-200 rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setPortalLoginMode('STUDENT');
                    setLoginId('');
                    setPinCode('');
                    setLocalLoginError(null);
                    setShowPinReset(false);
                    setShowTeacherOtpReset(false);
                    setBrowserRoute('/login/student');
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    portalLoginMode === 'STUDENT'
                      ? 'bg-[#D90429] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'hi' ? '🎓 छात्र पोर्टल' : '🎓 Student'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPortalLoginMode('TEACHER');
                    setLoginId('');
                    setPinCode('');
                    setLocalLoginError(null);
                    setShowPinReset(false);
                    setShowTeacherOtpReset(false);
                    setBrowserRoute('/login/teacher');
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    portalLoginMode === 'TEACHER'
                      ? 'bg-[#0018A8] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'hi' ? '👨‍🏫 शिक्षक' : '👨‍🏫 Teacher'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPortalLoginMode('ADMIN');
                    setLoginId('');
                    setPinCode('');
                    setLocalLoginError(null);
                    setShowPinReset(false);
                    setShowTeacherOtpReset(false);
                    setBrowserRoute('/login/admin');
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    portalLoginMode === 'ADMIN'
                      ? 'bg-[#0B1D51] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'hi' ? '👑 एडमिन' : '👑 Admin'}
                </button>
              </div>

              {(authError || localLoginError) && (
                <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
                  {localLoginError || authError}
                </div>
              )}

              {resetNotice && (
                <div className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                  {resetNotice}
                </div>
              )}

              {/* Strict ID & Password Form (No Class/Student/Teacher Public Dropdowns) */}
              <form onSubmit={handleDirectLogin} className="space-y-4">
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-[#0B1D51] font-semibold">
                  {portalLoginMode === 'STUDENT'
                    ? lang === 'hi'
                      ? '🔒 विद्यार्थी पोर्टल लॉगिन: कृपया अपना रजिस्टर्ड 10 अंकों का मोबाइल नंबर और पासवर्ड (डिफ़ॉल्ट: Mmps@123) दर्ज करें।'
                      : '🔒 Student Portal Login: Please enter your Registered 10-digit Mobile Number and Password (Default: Mmps@123).'
                    : portalLoginMode === 'TEACHER'
                    ? lang === 'hi'
                      ? '🔒 शिक्षक पोर्टल लॉगिन: कृपया अपना रजिस्टर्ड 10 अंकों का मोबाइल नंबर और पासवर्ड (डिफ़ॉल्ट: Mmps@123) दर्ज करें।'
                      : '🔒 Teacher Portal Login: Please enter your Registered 10-digit Mobile Number and Password (Default: Mmps@123).'
                    : lang === 'hi'
                    ? '🔒 कृपया अधिकृत सुपर एडमिन लॉगिन आईडी / ईमेल और सुरक्षा पिन दर्ज करें।'
                    : '🔒 Please enter the authorized Super Admin Login ID / Email and Security PIN.'}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {portalLoginMode === 'STUDENT'
                      ? lang === 'hi'
                        ? 'रजिस्टर्ड मोबाइल नंबर (Registered Mobile Number) *'
                        : 'Registered Mobile Number (10 Digits) *'
                      : portalLoginMode === 'TEACHER'
                      ? lang === 'hi'
                        ? 'रजिस्टर्ड मोबाइल नंबर (Registered Mobile Number) *'
                        : 'Registered Mobile Number (10 Digits) *'
                      : lang === 'hi'
                      ? 'सुपर एडमिन ईमेल / आईडी (Admin Email / ID) *'
                      : 'Super Admin Email / Login ID *'}
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      autoComplete="username"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder={
                        portalLoginMode === 'STUDENT'
                          ? lang === 'hi'
                            ? '10 अंकों का रजिस्टर्ड मोबाइल नंबर डालें'
                            : 'Enter 10-digit Registered Mobile Number'
                          : portalLoginMode === 'TEACHER'
                          ? lang === 'hi'
                            ? '10 अंकों का रजिस्टर्ड मोबाइल नंबर डालें'
                            : 'Enter 10-digit Registered Mobile Number'
                          : lang === 'hi'
                          ? 'एडमिन ईमेल / लॉगिन आईडी डालें'
                          : 'Enter Admin Email / Login ID'
                      }
                      className="w-full h-10 pl-10 pr-3.5 text-sm font-medium border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {lang === 'hi'
                        ? 'पासवर्ड / सुरक्षा पिन (Password / Access PIN) *'
                        : 'Password / Access PIN *'}
                    </label>
                    {portalLoginMode === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPinReset((prev) => !prev);
                          setResetNotice(null);
                        }}
                        className="text-[11px] font-bold text-[#D90429] hover:underline cursor-pointer"
                      >
                        {showPinReset
                          ? lang === 'hi'
                            ? 'बंद करें (Close)'
                            : 'Close Reset'
                          : lang === 'hi'
                          ? 'पिन / पासवर्ड रीसेट करें? (Reset PIN)'
                          : 'Forgot / Reset PIN?'}
                      </button>
                    )}
                    {portalLoginMode === 'TEACHER' && allowTeacherSelfPwdReset && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowTeacherOtpReset((prev) => !prev);
                          setTchResetMobile(sanitizeMobile10(loginId));
                          setTchResetOtpCode(null);
                          setTchResetOtpInput('');
                          setTchResetNewPwd('');
                          setTchResetConfirmPwd('');
                          setTchResetErr(null);
                          setResetNotice(null);
                        }}
                        className="text-[11px] font-bold text-[#0018A8] hover:underline cursor-pointer"
                      >
                        {showTeacherOtpReset
                          ? lang === 'hi'
                            ? 'बंद करें (Close)'
                            : 'Close Reset'
                          : lang === 'hi'
                          ? 'पासवर्ड भूल गए? मोबाइल कोड से बदलें'
                          : 'Forgot Password? Reset via Mobile Code'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder={
                        portalLoginMode === 'STUDENT'
                          ? lang === 'hi'
                            ? 'पासवर्ड डालें (डिफ़ॉल्ट: Mmps@123)'
                            : 'Enter Password (Default: Mmps@123)'
                          : portalLoginMode === 'TEACHER'
                          ? lang === 'hi'
                            ? 'पासवर्ड डालें (डिफ़ॉल्ट: Mmps@123)'
                            : 'Enter Password (Default: Mmps@123)'
                          : lang === 'hi'
                          ? 'अपना एडमिन पिन / पासवर्ड डालें'
                          : 'Enter your Admin PIN / Password'
                      }
                      className="w-full h-10 pl-10 pr-3.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white text-sm font-bold transition-opacity cursor-pointer shadow-sm"
                >
                  {submitting
                    ? 'Signing In...'
                    : portalLoginMode === 'STUDENT'
                    ? lang === 'hi'
                      ? '🎓 छात्र पोर्टल में लॉगिन करें (Student Login)'
                      : '🎓 Login to Student Portal'
                    : portalLoginMode === 'TEACHER'
                    ? lang === 'hi'
                      ? '👨‍🏫 शिक्षक पोर्टल में लॉगिन करें (Teacher Login)'
                      : '👨‍🏫 Login to Teacher Portal'
                    : lang === 'hi'
                    ? '👑 एडमिन ईआरपी में लॉगिन करें (Admin Login)'
                    : '👑 Login to Admin ERP'}
                </button>
              </form>

              {showPinReset && portalLoginMode === 'ADMIN' && (
                <form
                  onSubmit={handlePinResetSubmit}
                  className="mt-4 p-4 rounded-xl bg-slate-50 border border-blue-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0B1D51]">
                      {lang === 'hi' ? 'सुपर एडमिन पिन रीसेट (Reset Super Admin PIN)' : 'Reset Super Admin PIN'}
                    </span>
                    <span className="text-[10px] font-mono text-[#0018A8] bg-blue-100 px-2 py-0.5 rounded">
                      SUPER ADMIN
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'hi' ? 'सुपर एडमिन ईमेल पुष्टि करें' : 'Confirm Super Admin Email'}
                    </label>
                    <input
                      required
                      type="email"
                      value={resetEmailVerify}
                      onChange={(e) => setResetEmailVerify(e.target.value)}
                      placeholder={SUPER_ADMIN_EMAIL}
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'hi' ? 'नया पिन / पासवर्ड सेट करें (4+ अंक)' : 'New Access PIN / Password (4+ chars)'}
                    </label>
                    <input
                      required
                      type="text"
                      value={newResetPin}
                      onChange={(e) => setNewResetPin(e.target.value)}
                      placeholder={lang === 'hi' ? 'नया पिन दर्ज करें' : 'Enter new PIN'}
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-9 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
                  >
                    {lang === 'hi' ? 'नया पिन सेव करें (Save New PIN)' : 'Save New Super Admin PIN'}
                  </button>
                </form>
              )}

              {showTeacherOtpReset && portalLoginMode === 'TEACHER' && allowTeacherSelfPwdReset && (
                <form
                  onSubmit={handleTeacherOtpResetSubmit}
                  className="mt-4 p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0B1D51]">
                      📱 शिक्षक पासवर्ड रीसेट (मोबाइल वेरिफिकेशन कोड)
                    </span>
                    <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded font-bold">
                      6-DIGIT OTP
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      1. रजिस्टर्ड 10 अंकों का मोबाइल नंबर *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={tchResetMobile}
                        onChange={(e) => setTchResetMobile(sanitizeMobile10(e.target.value))}
                        placeholder="10-digit Registered Mobile"
                        className="flex-1 h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        disabled={tchResetCooldown > 0}
                        onClick={handleSendTeacherLoginOtp}
                        className="px-3 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        {tchResetCooldown > 0
                          ? `पुनः (${tchResetCooldown}s)`
                          : tchResetOtpCode
                          ? 'नया कोड'
                          : 'कोड भेजें'}
                      </button>
                    </div>
                  </div>

                  {tchResetOtpCode && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-emerald-900">
                          ✅ {tchResetTeacherName} — वेरिफिकेशन कोड:
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-white border-2 border-emerald-600 font-mono text-sm font-black tracking-widest text-emerald-800">
                          {tchResetOtpCode}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-emerald-800">
                        <span>5 मिनट तक मान्य</span>
                        <a
                          href={buildWhatsAppUrl(
                            tchResetMobile,
                            `Madani Memorial Public School ERP\nशिक्षक पासवर्ड वेरिफिकेशन कोड (OTP): ${tchResetOtpCode}\nशिक्षक: ${tchResetTeacherName}\nयह कोड 5 मिनट तक मान्य है।`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                        >
                          <Send className="w-3 h-3" />
                          <span>WhatsApp पर भेजें</span>
                        </a>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      2. 6 अंकों का वेरिफिकेशन कोड डालें *
                    </label>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={tchResetOtpInput}
                      onChange={(e) =>
                        setTchResetOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="6-digit Code"
                      className="w-full h-9 px-3 text-xs font-mono tracking-widest border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        3. नया पासवर्ड (6+ अक्षर) *
                      </label>
                      <input
                        required
                        type="password"
                        value={tchResetNewPwd}
                        onChange={(e) => setTchResetNewPwd(e.target.value)}
                        placeholder="New Password"
                        className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        कन्फर्म पासवर्ड *
                      </label>
                      <input
                        required
                        type="password"
                        value={tchResetConfirmPwd}
                        onChange={(e) => setTchResetConfirmPwd(e.target.value)}
                        placeholder="Confirm Password"
                        className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  {tchResetErr && (
                    <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                      ⚠️ {tchResetErr}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full h-9 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
                  >
                    🔑 वेरिफाई कर नया पासवर्ड सेव करें
                  </button>
                </form>
              )}

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setGuestScreen('WEBSITE')}
                  className="font-bold text-[#0018A8] hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? '← मुख्य वेबसाइट पर लौटें' : '← Return to School Website'}
                </button>
                <span className="font-mono text-[#D90429] font-semibold">SECURE ID LOGIN</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 font-medium">
          <span className="text-[#D90429] font-bold">MADANI MEMORIAL</span>{' '}
          <span className="text-[#0018A8] font-bold">PUBLIC SCHOOL</span> · Nagora, Badnawar, Dhar (M.P.)
        </p>

        <UserManualPdfModal
          isOpen={manualModalOpen}
          onClose={() => setManualModalOpen(false)}
          initialRole={portalLoginMode}
        />
      </div>
    );
  }

  if (unauthorizedAccount) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-red-200 rounded-2xl p-8 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#D90429]" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-slate-900">{t(lang, 'unauthorizedTitle')}</h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {t(lang, 'unauthorizedBody')}
              </p>
              <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Signed in as: <span className="font-mono font-medium text-slate-900">{user.email}</span>
              </div>
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t(lang, 'signOut')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
