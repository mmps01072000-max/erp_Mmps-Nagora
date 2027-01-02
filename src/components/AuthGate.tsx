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
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../lib/mediaUtils';
import { getBannerImgStyle, resolveBrandSizing } from '../lib/brandSizingUtils';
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
import { PublicWebsiteShowcase } from './PublicWebsiteShowcase';
import { LiveCalendarWatch } from './LiveCalendarWatch';
import { websiteSoundEngine } from '../lib/websiteSoundEngine';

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
  const roundSchoolLogo =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  const [expandedOldNoticeId, setExpandedOldNoticeId] = useState<string | null>(null);
  const [showAllOldNotices, setShowAllOldNotices] = useState(false);

  const publicNotices = useMemo(() => {
    const list = (coreDirectory.notices || []).filter(
      (n) => !n.targetRole || n.targetRole === 'ALL' || n.targetRole === 'STUDENT'
    );
    const source = list.length > 0 ? list : DEFAULT_PUBLIC_NOTICES;
    return [...source].sort((a, b) => {
      const da = String(a.date || '').trim();
      const db = String(b.date || '').trim();
      if (da !== db) return db.localeCompare(da);
      return 0;
    });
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
      <div className="min-h-screen mmps-cashbook-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white/95 border-2 border-[#d6c29d] rounded-2xl overflow-hidden text-center shadow-xl">
          <div className="h-2 bg-gradient-to-r from-[#5e1410] via-[#f5c46b] to-[#b54513]" />
          <div className="p-8">
            <div className="w-16 h-16 mx-auto mb-3 rounded-full p-1 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-md">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                <img
                  src={roundSchoolLogo}
                  alt="School Logo"
                  className="w-full h-full rounded-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div className="w-64 mx-auto mb-4 p-2.5 bg-white rounded-xl border-2 border-[#e7d4ae] shadow-xs">
              <img
                src={schoolLogo}
                alt="Madani Memorial Public School"
                className="w-full h-16 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="w-10 h-10 mx-auto mb-2.5 rounded-full bg-gradient-to-br from-[#8c1d18] to-[#c95615] border-2 border-[#f5c46b] flex items-center justify-center shadow-md">
              <RefreshCw className="w-4 h-4 text-amber-200 animate-spin" />
            </div>
            <p className="text-xs text-[#6d4c3d] mt-1 font-semibold">
              Connecting to school website &amp; ERP portal...
            </p>
          </div>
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

      const handleShowcaseNavigate = (
        slug: 'about' | 'notices' | 'academics' | 'facilities' | 'admission' | 'verify' | 'contact'
      ) => {
        const refMap = {
          about: aboutRef,
          notices: noticesRef,
          academics: academicsRef,
          facilities: facilitiesRef,
          admission: admissionFormRef,
          verify: verifySectionRef,
          contact: contactRef,
        };
        navigateWebsiteSection(slug, refMap[slug]);
      };

      return (
        <div
          className={`min-h-screen ${webTheme.pageBg} ${webTheme.fontClass} flex flex-col`}
        >
          {/* 1–2. Grand Royal Header, Tactile 3D Buttons, Golden Nav Bar, Sound Controls, Crimson Marquee & Auto-Scrolling Showcase */}
          <PublicWebsiteShowcase
            lang={lang}
            setLang={setLang}
            schoolLogo={schoolLogo || DEFAULT_SCHOOL_CREST}
            roundLogo={roundSchoolLogo}
            displayHeaderTitle={displayHeaderTitle}
            displayHeaderAddress={displayHeaderAddress}
            settings={s}
            webConfig={webConfig}
            webTheme={webTheme}
            publicNotices={publicNotices}
            villageCount={villageRoutes.length}
            onOpenLogin={openLoginScreen}
            onOpenManuals={() => setManualModalOpen(true)}
            onNavigateSection={handleShowcaseNavigate}
          />

          {/* 3. Hero Banner Section */}
          {webConfig.showHeroSection !== false && (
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
                      ? webConfig.portalPromptHi ||
                        '🔐 अपने पोर्टल में लॉगिन करने के लिए नीचे चुनें (Click to Open Login Screen):'
                      : webConfig.portalPromptEn || '🔐 Select Your Portal to Sign In:'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        websiteSoundEngine.playClick('primary');
                        openLoginScreen('STUDENT');
                      }}
                      className="mmps-btn-3d flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-b from-[#E11D48] via-[#D90429] to-[#9F1239] text-white text-left border border-rose-200/40 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black">
                          {lang === 'hi'
                            ? webConfig.studentPortalBtnTitleHi || 'छात्र / अभिभावक लॉगिन'
                            : webConfig.studentPortalBtnTitleEn || 'Student / Parent Login'}
                        </div>
                        <div className="text-[11px] text-rose-100 truncate">
                          {lang === 'hi'
                            ? webConfig.studentPortalBtnSubHi || 'फीस, रिजल्ट, प्रवेश पत्र, ID'
                            : webConfig.studentPortalBtnSubEn || 'Fees, Result, Admit Card'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        websiteSoundEngine.playClick('primary');
                        openLoginScreen('TEACHER');
                      }}
                      className="mmps-btn-3d flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-b from-[#2563EB] via-[#0018A8] to-[#1E3A8A] text-white text-left border border-sky-200/40 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <Briefcase className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black">
                          {lang === 'hi'
                            ? webConfig.teacherPortalBtnTitleHi || 'शिक्षक / स्टाफ लॉगिन'
                            : webConfig.teacherPortalBtnTitleEn || 'Teacher / Staff Login'}
                        </div>
                        <div className="text-[11px] text-blue-100 truncate">
                          {lang === 'hi'
                            ? webConfig.teacherPortalBtnSubHi || 'उपस्थिति, अंक व होमवर्क'
                            : webConfig.teacherPortalBtnSubEn || 'Attendance, Marks & Diary'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        websiteSoundEngine.playClick('primary');
                        openLoginScreen('ADMIN');
                      }}
                      className="mmps-btn-3d flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-b from-amber-400 via-amber-500 to-orange-600 text-slate-950 text-left border border-yellow-200 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-950/90 text-amber-300 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-slate-950">
                          {lang === 'hi'
                            ? webConfig.adminPortalBtnTitleHi || 'एडमिन / प्राचार्य लॉगिन'
                            : webConfig.adminPortalBtnTitleEn || 'Admin / Principal Login'}
                        </div>
                        <div className="text-[11px] text-slate-900 font-semibold truncate">
                          {lang === 'hi'
                            ? webConfig.adminPortalBtnSubHi || 'विद्यालय प्रबंधन नियंत्रण'
                            : webConfig.adminPortalBtnSubEn || 'Full School ERP Control'}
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
                      {webConfig.metric2Value || '100% Digital'}
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi'
                        ? webConfig.metric2LabelHi || 'QR उपस्थिति व ऑनलाइन पोर्टल'
                        : webConfig.metric2LabelEn || 'QR ID & Live Parent Portal'}
                    </div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                    <div className="text-xl sm:text-2xl font-black text-rose-300 font-mono">
                      {villageRoutes.length}+ Routes
                    </div>
                    <div className="text-[11px] opacity-90 font-semibold">
                      {lang === 'hi'
                        ? webConfig.metric3LabelHi || 'ग्रामीण बस व वाहन सुविधा'
                        : webConfig.metric3LabelEn || 'Safe Village Transport'}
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

              {/* Right 5 Cols: Official Round Crest + Two-Color School Name Showcase Card */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white text-slate-900 rounded-2xl p-5 shadow-2xl border-3 border-amber-400 space-y-4">
                  <div className="bg-gradient-to-r from-blue-50 via-white to-rose-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-center gap-3">
                    <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-b from-amber-300 to-amber-600 shrink-0 shadow-sm">
                      <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                        <img
                          src={roundSchoolLogo}
                          alt={`${schoolTitleEn} Logo`}
                          className="w-full h-full rounded-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    <img
                      src={schoolLogo}
                      alt={schoolTitleEn}
                      style={{
                        height: '82px',
                        objectFit: brandSizing.websiteFitMode === 'STRETCH' ? 'fill' : 'contain',
                      }}
                      className="w-full min-w-0 flex-1"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="text-center space-y-1">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#0B1D51] text-amber-300 text-[10px] font-black uppercase tracking-wider">
                      {webConfig.crestTagline || s.tagLine || 'Knowledge · Character · Excellence'}
                    </span>
                    {lang === 'hi' && (
                      <h3 className={`text-base font-black ${webTheme.sectionHeadingColor}`}>
                        {displayHeaderTitle}
                      </h3>
                    )}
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
                        {webConfig.boardMediumText || s.affiliationBoard || 'MPBSE / Hindi & English'}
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
          )}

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
                          ? webConfig.noticeBoardTitleHi ||
                            '📢 विद्यालय सूचना पटल एवं नवीनतम घोषणाएं (Official School Notice Board)'
                          : webConfig.noticeBoardTitleEn ||
                            '📢 Official School Notice Board & Latest Announcements'}
                      </h2>
                      <p className="text-[11px] text-amber-200">
                        {lang === 'hi'
                          ? webConfig.noticeBoardSubHi ||
                            'प्रशासन द्वारा जारी सभी महत्वपूर्ण सूचनाएं हिंदी एवं अंग्रेजी में'
                          : webConfig.noticeBoardSubEn ||
                            'Live circulars and announcements issued by the school administration'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 font-mono text-xs font-black">
                    LIVE UPDATES
                  </span>
                </div>

                <div className="p-4 sm:p-5 space-y-5 bg-gradient-to-b from-amber-50/40 to-white">
                  {/* Featured Latest Notice Only */}
                  {publicNotices[0] && (
                    <div className="max-w-4xl mx-auto space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#D90429] text-white text-[11px] font-black uppercase tracking-wide shadow-2xs">
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>
                            {lang === 'hi' ? 'नवीनतम सूचना (Latest Notice)' : 'Latest Official Notice'}
                          </span>
                        </span>
                        <span className="text-xs font-bold text-slate-500 font-mono">
                          {formatDateDMY(publicNotices[0].date)}
                        </span>
                      </div>
                      <OfficialSchoolNoticeCard
                        key={publicNotices[0].id}
                        notice={publicNotices[0]}
                        settings={s}
                        mediaCache={mediaCache}
                        lang={lang}
                      />
                    </div>
                  )}

                  {/* Minimized Compact List for All Older Notices */}
                  {publicNotices.length > 1 && (() => {
                    const olderNotices = publicNotices.slice(1);
                    const visibleOlder = showAllOldNotices
                      ? olderNotices
                      : olderNotices.slice(0, 6);
                    return (
                      <div className="max-w-4xl mx-auto rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#0B1D51] shrink-0" />
                            <h3 className="text-xs sm:text-sm font-black text-[#0B1D51]">
                              {lang === 'hi'
                                ? `पुरानी सूचनाओं की सूची (${olderNotices.length})`
                                : `Previous Notices Archive (${olderNotices.length})`}
                            </h3>
                          </div>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {lang === 'hi'
                              ? 'पढ़ने के लिए किसी भी सूचना पर क्लिक करें'
                              : 'Click any notice to expand & read'}
                          </span>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {visibleOlder.map((n, idx) => {
                            const isOpen = expandedOldNoticeId === n.id;
                            const title =
                              lang === 'hi'
                                ? n.titleHi || n.titleEn
                                : n.titleEn || n.titleHi;
                            return (
                              <div key={n.id} className="transition-colors">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedOldNoticeId((prev) => (prev === n.id ? null : n.id))
                                  }
                                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-amber-50/70 transition-colors ${
                                    isOpen ? 'bg-amber-50/80' : 'bg-white'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <span className="text-[11px] font-mono font-bold text-slate-400 shrink-0 w-5">
                                      {idx + 1}.
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0B1D51] font-mono text-[10.5px] font-bold shrink-0">
                                      {formatDateDMY(n.date)}
                                    </span>
                                    {n.isImportant && (
                                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-[#D90429] text-[10px] font-black uppercase shrink-0">
                                        {lang === 'hi' ? 'अति आवश्यक' : 'IMPORTANT'}
                                      </span>
                                    )}
                                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                      {title}
                                    </span>
                                  </div>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-bold text-[#0B1D51] shrink-0">
                                    <span>
                                      {isOpen
                                        ? lang === 'hi'
                                          ? 'बंद करें'
                                          : 'Minimize'
                                        : lang === 'hi'
                                        ? 'देखें'
                                        : 'View'}
                                    </span>
                                    {isOpen ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                </button>

                                {isOpen && (
                                  <div className="p-3 sm:p-4 bg-slate-50/80 border-t border-slate-200">
                                    <OfficialSchoolNoticeCard
                                      notice={n}
                                      settings={s}
                                      mediaCache={mediaCache}
                                      lang={lang}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {olderNotices.length > 6 && (
                          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-center">
                            <button
                              type="button"
                              onClick={() => setShowAllOldNotices((v) => !v)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-xs font-extrabold text-[#0B1D51] cursor-pointer"
                            >
                              {showAllOldNotices ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'hi'
                                      ? 'कम सूचनाएँ दिखाएँ'
                                      : 'Show Fewer Notices'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'hi'
                                      ? `सभी ${olderNotices.length} पुरानी सूचनाएँ देखें`
                                      : `View All ${olderNotices.length} Previous Notices`}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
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
                      {lang === 'hi'
                        ? webConfig.parentServicesBadgeHi || 'डिजिटल पैरेंट एवं छात्र सेवाएं'
                        : webConfig.parentServicesBadgeEn || 'Online Student & Parent Services'}
                    </span>
                    <h2 className={`text-xl sm:text-2xl font-black ${webTheme.sectionHeadingColor}`}>
                      {lang === 'hi'
                        ? webConfig.parentServicesTitleHi ||
                          'घर बैठे मोबाइल पर देखें बच्चे की पूरी प्रगति रिपोर्ट'
                        : webConfig.parentServicesTitleEn ||
                          'Track Your Child’s Complete Progress 24×7 Online'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {lang === 'hi'
                        ? webConfig.parentServicesDescHi ||
                          'हमारी वेबसाइट पर प्रत्येक छात्र को एक सुरक्षित लॉगिन आईडी (Login ID) और पासवर्ड दिया गया है, जिससे अभिभावक ये सभी सुविधाएं ऑनलाइन देख सकते हैं:'
                        : webConfig.parentServicesDescEn ||
                          'Every student is provided a personal Login ID and Password to access real-time school records from home:'}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {(webConfig.parentServices || []).map((srv, srvIdx) => {
                        const icons = [
                          <CalendarCheck key="ic0" className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />,
                          <IndianRupee key="ic1" className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />,
                          <FileText key="ic2" className="w-5 h-5 text-[#0018A8] shrink-0 mt-0.5" />,
                          <Award key="ic3" className="w-5 h-5 text-[#D90429] shrink-0 mt-0.5" />,
                        ];
                        return (
                          <div
                            key={srv.id || srvIdx}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5"
                          >
                            {icons[srvIdx % icons.length]}
                            <div>
                              <div className="text-xs font-extrabold text-slate-900">
                                {lang === 'hi' ? srv.titleHi : srv.titleEn}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {lang === 'hi' ? srv.descHi : srv.descEn}
                              </div>
                            </div>
                          </div>
                        );
                      })}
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
          {webConfig.showVerificationSection !== false && (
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
                        ? webConfig.verifySectionBadgeHi ||
                          'आधिकारिक ऑनलाइन रिकॉर्ड सत्यापन (Official Document & QR Verification)'
                        : webConfig.verifySectionBadgeEn ||
                          'Official Public Document, TC & Fee Receipt Verification'}
                    </span>
                  </div>
                  <h3 className={`text-base sm:text-lg font-black ${webTheme.sectionHeadingColor}`}>
                    {lang === 'hi'
                      ? webConfig.verifySectionTitleHi ||
                        'प्रवेश क्रमांक (Adm No), TC नं., फीस रसीद नं. या प्रमाण-पत्र क्रमांक से सत्यता जाँचें'
                      : webConfig.verifySectionTitleEn ||
                        'Verify Student Admission No, TC No, Fee Receipt No, or Certificate Ref No'}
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
          )}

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
                      ? webConfig.contactSectionTitleHi || 'संपर्क एवं विद्यालय पता (Contact Us)'
                      : webConfig.contactSectionTitleEn || 'School Office & Contact Details'}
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
                          {webConfig.contactEmailOverride || s.email || SUPER_ADMIN_EMAIL}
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
                <div className="w-11 h-11 rounded-full bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs overflow-hidden">
                  <img
                    src={roundSchoolLogo}
                    alt={`${schoolTitleEn} Logo`}
                    className="w-full h-full rounded-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="bg-white rounded-lg px-2 py-1 border border-amber-300/80 shadow-xs shrink-0">
                  <img
                    src={schoolLogo}
                    alt={schoolTitleEn}
                    className="h-8 w-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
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
    // SCREEN B: ROYAL HERITAGE STRICT ID & PASSWORD LOGIN SCREEN
    // =========================================================================
    const loginWebConfig = getMergedWebsiteConfig(
      coreDirectory.websiteConfig,
      s.activeAcademicYear || '2026-27'
    );
    const loginSchoolNameHi =
      currentSchoolTenant?.schoolName ||
      loginWebConfig.headerTitleHi ||
      'मदनी मेमोरियल पब्लिक स्कूल';
    const loginSchoolNameEn =
      currentSchoolTenant?.schoolName ||
      loginWebConfig.headerTitleEn ||
      'Madani Memorial Public School';

    return (
      <div className="min-h-screen mmps-cashbook-canvas mmps-royal-erp-shell flex flex-col justify-between p-3 sm:p-5 relative overflow-hidden">
        {/* Subtle decorative royal golden sparkles matching Cashbook & ERP */}
        <span
          aria-hidden="true"
          className="pointer-events-none select-none hidden sm:block absolute top-28 left-8 text-amber-400/50 text-lg"
        >
          ✦
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none select-none hidden sm:block absolute bottom-20 right-10 text-amber-500/40 text-xl"
        >
          ✦
        </span>

        {/* 1. ROYAL HERITAGE TOP HEADER BAR (Matches Cashbook & Website) */}
        <header className="relative z-10 w-full max-w-5xl mx-auto mmps-cashbook-header rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3 border-2 border-[#f5c46b]/60 shadow-lg text-white">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  websiteSoundEngine.playClick('nav');
                  navigateWebsiteSection('');
                }}
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold text-[#4a1806] bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] border border-[#fff2bf] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#7a1e14]" />
                <span>
                  {lang === 'hi' ? 'मुख्य वेबसाइट' : 'School Website'}
                </span>
              </button>

              <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-amber-200/30">
                <div className="w-8 h-8 rounded-full bg-white border border-[#f5c46b] p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
                  <img
                    src={roundSchoolLogo}
                    alt="School Logo"
                    className="w-full h-full rounded-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="leading-tight">
                  <p className="text-[11px] font-black tracking-wide text-amber-200 uppercase">
                    {lang === 'hi' ? 'सुरक्षित ईआरपी लॉगिन पोर्टल' : 'SECURE ERP LOGIN PORTAL'}
                  </p>
                  <p className="text-[10px] font-semibold text-amber-100/85">
                    {lang === 'hi'
                      ? `सत्र: ${s.activeAcademicYear || '2026-27'}`
                      : `Session: ${s.activeAcademicYear || '2026-27'}`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {loginWebConfig.showErpClock !== false && (
                <div className="hidden md:block">
                  <LiveCalendarWatch
                    styleId={loginWebConfig.erpClockStyle || 'ROYAL_ANALOG'}
                    lang={lang}
                    use24Hour={Boolean(loginWebConfig.clockUse24Hour)}
                    showSeconds={loginWebConfig.clockShowSeconds !== false}
                    compact
                    allowQuickCycle
                  />
                </div>
              )}

              <PWAInstallButton lang={lang} />

              <button
                type="button"
                onClick={() => {
                  websiteSoundEngine.playClick('nav');
                  window.location.href = '/?portal=bus_driver';
                }}
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold text-white bg-gradient-to-b from-[#22c55e] via-[#15803d] to-[#14532d] border border-[#86efac]/70 cursor-pointer whitespace-nowrap"
              >
                <Bus className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>{lang === 'hi' ? 'बस ड्राइवर ऐप' : 'Bus Driver App'}</span>
              </button>

              {/* Royal HI | EN Pill Toggle matching Cashbook Header */}
              <div className="inline-flex items-center p-0.5 rounded-full bg-[#3f0c09]/80 border border-[#f5c46b]/60 shadow-inner">
                <button
                  type="button"
                  onClick={() => {
                    websiteSoundEngine.playClick('nav');
                    setLang('hi');
                  }}
                  className={`mmps-no-3d px-2.5 py-1 text-[11px] font-black rounded-full transition-all cursor-pointer whitespace-nowrap ${
                    lang === 'hi'
                      ? 'bg-gradient-to-b from-[#ffe28a] to-[#e09d1f] text-[#4a1806] shadow-xs'
                      : 'text-amber-100/80 hover:text-white'
                  }`}
                >
                  HI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    websiteSoundEngine.playClick('nav');
                    setLang('en');
                  }}
                  className={`mmps-no-3d px-2.5 py-1 text-[11px] font-black rounded-full transition-all cursor-pointer whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-gradient-to-b from-[#ffe28a] to-[#e09d1f] text-[#4a1806] shadow-xs'
                      : 'text-amber-100/80 hover:text-white'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* 2. MAIN ROYAL HERITAGE LOGIN CARD */}
        <main className="relative z-10 w-full max-w-5xl mx-auto my-4">
          <div className="bg-white/95 border-2 border-[#d6c29d] rounded-2xl overflow-hidden shadow-xl">
            {/* Royal Gold & Crimson Top Accent Ribbon */}
            <div className="h-2 bg-gradient-to-r from-[#5e1410] via-[#f5c46b] to-[#b54513]" />

            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* LEFT PANEL: ROYAL MAROON-SAFFRON HERITAGE SCHOOL SHOWCASE */}
              <div className="md:col-span-5 mmps-cashbook-header relative overflow-hidden text-white p-6 sm:p-8 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-[#d6c29d]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 mmps-royal-lattice opacity-60"
                />

                <div className="relative z-10">
                  {/* Official Round Crest Logo Seal + Permanent Two-Color School Name Branding Plaque */}
                  <div className="flex flex-col items-center gap-3 mb-5">
                    <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-lg">
                      <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                        <img
                          src={roundSchoolLogo}
                          alt="School Crest Logo"
                          className="w-full h-full rounded-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>

                    <div
                      style={{ width: `${brandSizing.loginWidthPct}%` }}
                      className="bg-white/98 rounded-2xl px-2 py-1.5 shadow-lg border-2 border-[#f5c46b] ring-2 ring-[#f5c46b]/30 max-w-full"
                    >
                      <img
                        src={schoolLogo}
                        alt="Madani Memorial Public School — Nagora, Badnawar, Dhar (M.P.)"
                        style={getBannerImgStyle(
                          brandSizing.loginFitMode,
                          brandSizing.loginHeightPx
                        )}
                        className="block"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3f0c09]/70 border border-[#f5c46b]/60 text-[11px] font-bold text-amber-200 mb-2.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {lang === 'hi'
                        ? `आधिकारिक विद्यालय ईआरपी • सत्र ${s.activeAcademicYear || '2026-27'}`
                        : `Official School ERP • Session ${s.activeAcademicYear || '2026-27'}`}
                    </span>
                  </div>

                  <h1 className="sr-only">{lang === 'hi' ? loginSchoolNameHi : loginSchoolNameEn}</h1>
                  {lang === 'hi' && (
                    <p className="text-base sm:text-lg font-extrabold tracking-tight leading-snug text-amber-50 drop-shadow-xs font-royal-hi">
                      {loginSchoolNameHi}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm text-amber-100/90 mt-1.5 font-medium flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>
                      {currentSchoolTenant?.address
                        ? `${currentSchoolTenant.address}${currentSchoolTenant.district ? `, ${currentSchoolTenant.district}` : ''}`
                        : lang === 'hi'
                        ? 'नगोरा, बदनावर, जिला धार (म.प्र.)'
                        : 'Nagora, Badnawar, Dist. Dhar (Madhya Pradesh)'}
                    </span>
                  </p>

                  {/* 3 Mini Stitched Royal Feature Cards (Cashbook DNA) */}
                  <div className="grid grid-cols-3 gap-2 mt-5">
                    <div className="mmps-stitched-kpi rounded-xl px-2 py-2.5 text-center bg-gradient-to-br from-[#0e7490] to-[#155e75] shadow-md">
                      <ShieldCheck className="w-4 h-4 text-amber-200 mx-auto mb-1" />
                      <p className="text-[10px] font-extrabold text-white leading-tight">
                        {lang === 'hi' ? '100% सुरक्षित' : '100% Secure'}
                      </p>
                    </div>
                    <div className="mmps-stitched-kpi rounded-xl px-2 py-2.5 text-center bg-gradient-to-br from-[#15803d] to-[#166534] shadow-md">
                      <Award className="w-4 h-4 text-amber-200 mx-auto mb-1" />
                      <p className="text-[10px] font-extrabold text-white leading-tight">
                        {lang === 'hi' ? 'ऑनलाइन रिपोर्ट' : 'Live Reports'}
                      </p>
                    </div>
                    <div className="mmps-stitched-kpi rounded-xl px-2 py-2.5 text-center bg-gradient-to-br from-[#d97706] to-[#b45309] shadow-md">
                      <Clock className="w-4 h-4 text-amber-100 mx-auto mb-1" />
                      <p className="text-[10px] font-extrabold text-white leading-tight">
                        {lang === 'hi' ? '24×7 क्लाउड' : '24×7 Cloud'}
                      </p>
                    </div>
                  </div>

                  {/* Key Portal Highlights */}
                  <div className="mt-5 space-y-2.5 text-xs text-amber-50/95 bg-[#3f0c09]/45 rounded-xl p-3.5 border border-[#f5c46b]/35">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'hi'
                          ? 'सुरक्षित व्यक्तिगत लॉगिन — केवल अपनी विशिष्ट ID एवं पासवर्ड से प्रवेश'
                          : 'Secure Personal Login — Access strictly with your assigned ID & Password'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'hi'
                          ? 'छात्र उपस्थिति, फीस रसीद, प्रवेश पत्र एवं प्रगति पत्रक'
                          : 'Attendance, Fee Receipts, Admit Cards & Report Cards'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'hi'
                          ? '24×7 लाइव क्लाउड सिंक (https://mmpsnagora.in)'
                          : '24×7 Live Cloud Sync on https://mmpsnagora.in'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Left Footer Return 3D Button & School Code */}
                <div className="relative z-10 pt-5 border-t border-[#f5c46b]/35 mt-6 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      navigateWebsiteSection('');
                    }}
                    className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold text-[#4a1806] bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] border border-[#fff2bf] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi' ? 'वेबसाइट होमपेज खोलें' : 'Visit Website Home'}
                    </span>
                  </button>
                  <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#3f0c09]/70 border border-[#f5c46b]/50 text-amber-200">
                    {activeSchoolId}
                  </span>
                </div>
              </div>

              {/* RIGHT PANEL: ROYAL HERITAGE LOGIN FORM + WEBSITE 3D GLOSSY BUTTONS */}
              <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-center bg-gradient-to-b from-[#fffdf8] via-white to-[#fdf9ef]">
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[#c95615] text-sm leading-none">◆</span>
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#b54513]">
                      {t(lang, 'desktopErp')}
                    </p>
                  </div>
                  <h2
                    className={`text-xl sm:text-2xl font-extrabold text-[#7a1e14] leading-tight ${
                      lang === 'hi' ? 'font-royal-hi' : 'font-royal-en'
                    }`}
                  >
                    {lang === 'hi'
                      ? 'एडमिन, शिक्षक एवं छात्र पोर्टल लॉगिन'
                      : 'Admin, Teacher & Student Portal Login'}
                  </h2>
                </div>

                {/* Multi-School Selector Dropdown on Login Screen */}
                {schoolsRegistry.length >= 1 && (
                  <div className="mb-4 p-3 rounded-xl bg-[#fff8e6] dark:bg-slate-800/90 border-2 border-[#e5c175] dark:border-amber-500/50">
                    <label className="flex items-center justify-between text-[11px] font-extrabold text-[#7a1e14] dark:text-amber-300 mb-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#c95615] dark:text-amber-400" />
                        <span>
                          {lang === 'hi'
                            ? '🏫 अपना विद्यालय चुनें (Select School):'
                            : '🏫 Select Your School:'}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono text-[#9b2615] dark:text-amber-200">
                        {schoolsRegistry.length}{' '}
                        {lang === 'hi' ? 'विद्यालय' : schoolsRegistry.length > 1 ? 'Schools' : 'School'}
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
                      className="w-full h-9 px-3 text-xs font-extrabold bg-white dark:bg-slate-900 border-2 border-[#dfbe79] dark:border-slate-600 rounded-xl text-[#4a1806] dark:text-slate-100 focus:outline-none focus:border-[#9b2615] cursor-pointer"
                    >
                      {schoolsRegistry.map((sch, idx) => (
                        <option key={sch.id} value={sch.id}>
                          #{idx + 1} {sch.schoolName} ({sch.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* 3-TAB WEBSITE-STYLE 3D GLOSSY PORTAL SELECTOR: Student | Teacher | Admin */}
                <div className="grid grid-cols-3 gap-2 p-2 bg-[#f8efe0] border-2 border-[#e2cfa9] rounded-2xl mb-4 shadow-inner">
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      setPortalLoginMode('STUDENT');
                      setLoginId('');
                      setPinCode('');
                      setLocalLoginError(null);
                      setShowPinReset(false);
                      setShowTeacherOtpReset(false);
                      setBrowserRoute('/login/student');
                    }}
                    className={`mmps-no-3d py-2.5 px-2 rounded-full text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      portalLoginMode === 'STUDENT'
                        ? 'mmps-btn-3d-sm bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] text-white border border-[#fca5a5]/80 ring-2 ring-amber-300/80'
                        : 'bg-white/90 text-[#6d3b1e] border border-[#e3cba0] hover:bg-[#fff7e6]'
                    }`}
                  >
                    <span>{lang === 'hi' ? '🎓 छात्र पोर्टल' : '🎓 Student'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      setPortalLoginMode('TEACHER');
                      setLoginId('');
                      setPinCode('');
                      setLocalLoginError(null);
                      setShowPinReset(false);
                      setShowTeacherOtpReset(false);
                      setBrowserRoute('/login/teacher');
                    }}
                    className={`mmps-no-3d py-2.5 px-2 rounded-full text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      portalLoginMode === 'TEACHER'
                        ? 'mmps-btn-3d-sm bg-gradient-to-b from-[#3b82f6] via-[#1d4ed8] to-[#1e3a8a] text-white border border-[#93c5fd]/80 ring-2 ring-amber-300/80'
                        : 'bg-white/90 text-[#6d3b1e] border border-[#e3cba0] hover:bg-[#fff7e6]'
                    }`}
                  >
                    <span>{lang === 'hi' ? '👨‍🏫 शिक्षक' : '👨‍🏫 Teacher'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      setPortalLoginMode('ADMIN');
                      setLoginId('');
                      setPinCode('');
                      setLocalLoginError(null);
                      setShowPinReset(false);
                      setShowTeacherOtpReset(false);
                      setBrowserRoute('/login/admin');
                    }}
                    className={`mmps-no-3d py-2.5 px-2 rounded-full text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      portalLoginMode === 'ADMIN'
                        ? 'mmps-btn-3d-sm bg-gradient-to-b from-[#b54513] via-[#8c1d18] to-[#5e1410] text-amber-100 border border-[#f5c46b]/85 ring-2 ring-amber-300/80'
                        : 'bg-white/90 text-[#6d3b1e] border border-[#e3cba0] hover:bg-[#fff7e6]'
                    }`}
                  >
                    <span>{lang === 'hi' ? '👑 एडमिन' : '👑 Admin'}</span>
                  </button>
                </div>

                {(authError || localLoginError) && (
                  <div className="mb-3 p-3 rounded-xl bg-red-50 border-2 border-red-300 text-xs text-red-800 font-bold shadow-2xs">
                    ⚠️ {localLoginError || authError}
                  </div>
                )}

                {resetNotice && (
                  <div className="mb-3 p-3 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-xs text-emerald-800 font-bold shadow-2xs">
                    ✅ {resetNotice}
                  </div>
                )}

                {/* Strict ID & Password Form (No Class/Student/Teacher Public Dropdowns) */}
                <form onSubmit={handleDirectLogin} className="space-y-4">
                  <div
                    className={`p-3 rounded-xl border-2 text-xs font-semibold flex items-start gap-2 ${
                      portalLoginMode === 'STUDENT'
                        ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                        : portalLoginMode === 'TEACHER'
                        ? 'bg-blue-50/80 border-blue-200 text-blue-950'
                        : 'bg-[#fff7e5] border-[#e6c37a] text-[#5e1410]'
                    }`}
                  >
                    <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#b54513]" />
                    <span>
                      {portalLoginMode === 'STUDENT'
                        ? lang === 'hi'
                          ? 'विद्यार्थी पोर्टल लॉगिन: कृपया अपना रजिस्टर्ड 10 अंकों का मोबाइल नंबर और पासवर्ड (डिफ़ॉल्ट: Mmps@123) दर्ज करें।'
                          : 'Student Portal Login: Please enter your Registered 10-digit Mobile Number and Password (Default: Mmps@123).'
                        : portalLoginMode === 'TEACHER'
                        ? lang === 'hi'
                          ? 'शिक्षक पोर्टल लॉगिन: कृपया अपना रजिस्टर्ड 10 अंकों का मोबाइल नंबर और पासवर्ड (डिफ़ॉल्ट: Mmps@123) दर्ज करें।'
                          : 'Teacher Portal Login: Please enter your Registered 10-digit Mobile Number and Password (Default: Mmps@123).'
                        : lang === 'hi'
                        ? 'कृपया अधिकृत सुपर एडमिन लॉगिन आईडी / ईमेल और सुरक्षा पिन दर्ज करें।'
                        : 'Please enter the authorized Super Admin Login ID / Email and Security PIN.'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#5e1410] mb-1.5">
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
                      <UserCheck className="w-4 h-4 text-[#b54513] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                        className="w-full h-11 pl-10 pr-3.5 text-sm font-semibold text-slate-900 bg-white border-2 border-[#e2cfa9] rounded-xl focus:outline-none focus:border-[#9b2615] focus:ring-2 focus:ring-amber-200/70 transition-all shadow-2xs"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5 gap-2">
                      <label className="block text-xs font-extrabold text-[#5e1410]">
                        {lang === 'hi'
                          ? 'पासवर्ड / सुरक्षा पिन (Password / Access PIN) *'
                          : 'Password / Access PIN *'}
                      </label>
                      {portalLoginMode === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => {
                            websiteSoundEngine.playClick('nav');
                            setShowPinReset((prev) => !prev);
                            setResetNotice(null);
                          }}
                          className="mmps-no-3d text-[11px] font-extrabold text-[#b54513] hover:text-[#7a1e14] hover:underline cursor-pointer"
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
                            websiteSoundEngine.playClick('nav');
                            setShowTeacherOtpReset((prev) => !prev);
                            setTchResetMobile(sanitizeMobile10(loginId));
                            setTchResetOtpCode(null);
                            setTchResetOtpInput('');
                            setTchResetNewPwd('');
                            setTchResetConfirmPwd('');
                            setTchResetErr(null);
                            setResetNotice(null);
                          }}
                          className="mmps-no-3d text-[11px] font-extrabold text-[#1d4ed8] hover:underline cursor-pointer"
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
                      <KeyRound className="w-4 h-4 text-[#b54513] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                        className="w-full h-11 pl-10 pr-3.5 text-sm font-mono font-semibold text-slate-900 bg-white border-2 border-[#e2cfa9] rounded-xl focus:outline-none focus:border-[#9b2615] focus:ring-2 focus:ring-amber-200/70 transition-all shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* HERO WEBSITE-STYLE 3D GLOSSY SUBMIT BUTTON */}
                  <button
                    type="submit"
                    disabled={submitting}
                    onClick={() => websiteSoundEngine.playClick('primary')}
                    className={`mmps-btn-3d mmps-no-3d w-full h-12 rounded-full text-sm font-extrabold tracking-wide cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 ${
                      portalLoginMode === 'STUDENT'
                        ? 'bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] text-white border border-[#fca5a5]/85'
                        : portalLoginMode === 'TEACHER'
                        ? 'bg-gradient-to-b from-[#3b82f6] via-[#1d4ed8] to-[#1e3a8a] text-white border border-[#93c5fd]/85'
                        : 'bg-gradient-to-b from-[#c95615] via-[#9b2615] to-[#5e1410] text-amber-50 border border-[#f5c46b]/85'
                    }`}
                  >
                    <span>
                      {submitting
                        ? lang === 'hi'
                          ? 'लॉगिन हो रहा है...'
                          : 'Signing In...'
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
                    </span>
                  </button>
                </form>

                {showPinReset && portalLoginMode === 'ADMIN' && (
                  <form
                    onSubmit={handlePinResetSubmit}
                    className="mt-4 p-4 rounded-2xl bg-[#fff8e6] border-2 border-[#e5c175] space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#7a1e14]">
                        {lang === 'hi'
                          ? 'सुपर एडमिन पिन रीसेट (Reset Super Admin PIN)'
                          : 'Reset Super Admin PIN'}
                      </span>
                      <span className="text-[10px] font-mono font-black text-[#7a1e14] bg-amber-200/80 border border-amber-400 px-2 py-0.5 rounded-full">
                        SUPER ADMIN
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#5e1410] mb-1">
                        {lang === 'hi' ? 'सुपर एडमिन ईमेल पुष्टि करें' : 'Confirm Super Admin Email'}
                      </label>
                      <input
                        required
                        type="email"
                        value={resetEmailVerify}
                        onChange={(e) => setResetEmailVerify(e.target.value)}
                        placeholder={SUPER_ADMIN_EMAIL}
                        className="w-full h-9 px-3 text-xs font-mono border-2 border-[#e2cfa9] rounded-xl bg-white focus:outline-none focus:border-[#9b2615]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#5e1410] mb-1">
                        {lang === 'hi'
                          ? 'नया पिन / पासवर्ड सेट करें (4+ अंक)'
                          : 'New Access PIN / Password (4+ chars)'}
                      </label>
                      <input
                        required
                        type="text"
                        value={newResetPin}
                        onChange={(e) => setNewResetPin(e.target.value)}
                        placeholder={lang === 'hi' ? 'नया पिन दर्ज करें' : 'Enter new PIN'}
                        className="w-full h-9 px-3 text-xs font-mono border-2 border-[#e2cfa9] rounded-xl bg-white focus:outline-none focus:border-[#9b2615]"
                      />
                    </div>
                    <button
                      type="submit"
                      onClick={() => websiteSoundEngine.playClick('primary')}
                      className="mmps-btn-3d-sm mmps-no-3d w-full h-10 rounded-full bg-gradient-to-b from-[#c95615] via-[#9b2615] to-[#5e1410] text-amber-50 border border-[#f5c46b]/80 text-xs font-extrabold cursor-pointer"
                    >
                      {lang === 'hi' ? 'नया पिन सेव करें (Save New PIN)' : 'Save New Super Admin PIN'}
                    </button>
                  </form>
                )}

                {showTeacherOtpReset && portalLoginMode === 'TEACHER' && allowTeacherSelfPwdReset && (
                  <form
                    onSubmit={handleTeacherOtpResetSubmit}
                    className="mt-4 p-4 rounded-2xl bg-[#f3f8ff] border-2 border-[#93c5fd] space-y-3 text-xs shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#1e3a8a]">
                        📱 शिक्षक पासवर्ड रीसेट (मोबाइल वेरिफिकेशन कोड)
                      </span>
                      <span className="text-[10px] font-mono text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full font-black">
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
                          className="flex-1 h-9 px-3 text-xs font-mono border-2 border-blue-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          disabled={tchResetCooldown > 0}
                          onClick={() => {
                            websiteSoundEngine.playClick('primary');
                            handleSendTeacherLoginOtp();
                          }}
                          className="mmps-btn-3d-sm mmps-no-3d px-3.5 h-9 rounded-full bg-gradient-to-b from-[#22c55e] via-[#15803d] to-[#14532d] border border-[#86efac]/70 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0"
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
                      <div className="p-2.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 space-y-1.5">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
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
                        className="w-full h-9 px-3 text-xs font-mono tracking-widest border-2 border-blue-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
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
                          className="w-full h-9 px-3 text-xs font-mono border-2 border-blue-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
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
                          className="w-full h-9 px-3 text-xs font-mono border-2 border-blue-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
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
                      onClick={() => websiteSoundEngine.playClick('primary')}
                      className="mmps-btn-3d-sm mmps-no-3d w-full h-10 rounded-full bg-gradient-to-b from-[#3b82f6] via-[#1d4ed8] to-[#1e3a8a] border border-[#93c5fd]/80 text-white text-xs font-extrabold cursor-pointer"
                    >
                      🔑 वेरिफाई कर नया पासवर्ड सेव करें
                    </button>
                  </form>
                )}

                <div className="mt-6 pt-4 border-t border-[#e8d9bb] text-xs flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      setGuestScreen('WEBSITE');
                    }}
                    className="mmps-no-3d font-extrabold text-[#9b2615] hover:text-[#5e1410] hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? '← मुख्य वेबसाइट पर लौटें' : '← Return to School Website'}
                  </button>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fff3d6] border border-[#e5c175] font-mono text-[10px] text-[#7a1e14] font-black">
                    <ShieldCheck className="w-3 h-3 text-[#b54513]" />
                    SECURE ID LOGIN
                  </span>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* 3. ROYAL HERITAGE FOOTER LINE */}
        <footer className="relative z-10 text-center py-1">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-white/95 border border-[#dfc99e] text-xs text-[#6d4c3d] font-semibold shadow-2xs">
            <img
              src={roundSchoolLogo}
              alt="Logo"
              className="w-5 h-5 rounded-full object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-[#D90429] font-black">MADANI MEMORIAL</span>
            <span className="text-[#0018A8] font-black">PUBLIC SCHOOL</span>
            <span>· Nagora, Badnawar, Dhar (M.P.)</span>
          </div>
        </footer>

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
      <div className="min-h-screen mmps-cashbook-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white/95 border-2 border-[#d6c29d] rounded-2xl overflow-hidden shadow-xl">
          <div className="h-2 bg-gradient-to-r from-[#5e1410] via-[#f5c46b] to-[#b54513]" />
          <div className="p-8">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#dc2626] to-[#991b1b] border-2 border-[#fca5a5] flex items-center justify-center shrink-0 shadow-md">
                <ShieldAlert className="w-5 h-5 text-amber-100" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold text-[#7a1e14]">{t(lang, 'unauthorizedTitle')}</h2>
                <p className="text-sm text-[#5c4033] mt-2 leading-relaxed">
                  {t(lang, 'unauthorizedBody')}
                </p>
                <div className="mt-4 p-3 rounded-xl bg-[#fff8e6] border border-[#e5c175] text-xs text-[#5e1410]">
                  Signed in as: <span className="font-mono font-bold text-[#7a1e14]">{user.email}</span>
                </div>
                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      signOut();
                    }}
                    className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] border border-[#fca5a5]/80 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t(lang, 'signOut')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
