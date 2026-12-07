import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  IndianRupee,
  Megaphone,
  Phone,
  Printer,
  Send,
  User as UserIcon,
  Users,
  Video,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { formatCurrency, generateId, resolveMediaUri, todayIso } from '../../lib/mediaUtils';
import { ActiveTab, Notice } from '../../types/erp';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { dispatchModuleSubTab, MODULE_SUB_MENUS, SubTabSelectEventDetail } from '../Layout';
import { OfficialSchoolNoticeCard } from '../OfficialSchoolNoticeCard';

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
    uploadMediaPhoto,
  } = useErp();

  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);
  const [lastLeaveWhatsAppUrl, setLastLeaveWhatsAppUrl] = useState<string | null>(null);
  const [activeDashboardSub, setActiveDashboardSub] = useState<string>('overview');
  const [photoUploading, setPhotoUploading] = useState(false);

  const overviewRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const modulesMenuRef = useRef<HTMLDivElement>(null);
  const scheduleRef = useRef<HTMLDivElement>(null);
  const leaveRef = useRef<HTMLDivElement>(null);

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

  // Resolve logged-in Teacher record
  const currentTeacher = useMemo(() => {
    const list = coreDirectory.teachers;
    const entityId = (member?.entityId || '').trim();
    const loginId = (member?.loginId || member?.authEmailKey || '').trim().toLowerCase();
    const dispName = (member?.displayName || user?.displayName || '').trim().toLowerCase();

    return (
      list.find((t) => entityId && t.id === entityId) ||
      list.find((t) => loginId && (t.loginUsername || '').trim().toLowerCase() === loginId) ||
      list.find((t) => loginId && (t.employeeId || '').trim().toLowerCase() === loginId) ||
      list.find((t) => loginId && (t.email || '').trim().toLowerCase() === loginId) ||
      list.find((t) => dispName && t.name.trim().toLowerCase() === dispName) ||
      null
    );
  }, [coreDirectory.teachers, member, user]);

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

  const handleTeacherPhotoUpload = async (file: File) => {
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
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const leave = records.filter((r) => r.status === 'LEAVE').length;
    const percentage = total > 0 ? Math.round((present / total) * 1000) / 10 : 100;

    return { records, total, present, absent, leave, percentage };
  }, [academicOps.teacherAttendance, currentTeacher, member]);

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

  // Teacher's Timetable Periods
  const myTimetable = useMemo(() => {
    const tName = (currentTeacher?.name || member?.displayName || '').trim().toLowerCase();
    if (!tName) return academicOps.timetableEntries.slice(0, 8);
    const matched = academicOps.timetableEntries.filter((tt) =>
      tt.teacherName.trim().toLowerCase().includes(tName)
    );
    return matched.length > 0 ? matched : academicOps.timetableEntries.slice(0, 6);
  }, [academicOps.timetableEntries, currentTeacher, member]);

  // Allowed modules from Super Admin permissions matrix
  const allowedModules = useMemo(() => {
    return (
      accessControl.permissions?.[userRole] || [
        'dashboard',
        'attendance',
        'exams',
        'academics',
        'operations',
      ]
    );
  }, [accessControl.permissions, userRole]);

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

  const permittedCards = QUICK_MODULES.filter((m) => allowedModules.includes(m.id));

  const openModuleSubMenu = (modId: ActiveTab, subId?: string) => {
    onNavigate(modId);
    if (subId) {
      dispatchModuleSubTab(modId, subId);
      setTimeout(() => dispatchModuleSubTab(modId, subId), 40);
    }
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

      {/* =====================================================================
          2. DASHBOARD SUMMARY STRIP: ATTENDANCE, FEES/SALARY, EXAM RESULTS & HOMEWORK
         ===================================================================== */}
      <div ref={summaryRef} className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
            📊 डैशबोर्ड सारांश — उपस्थिति, फीस/वेतन एवं परीक्षा परिणाम (Attendance, Fees &amp; Exam Result Dashboard)
          </h2>
          <span className="text-xs font-bold text-slate-600">
            बाएं ऊपर <strong className="text-[#0B1D51]">☰ मेनू</strong> बटन से सभी मेनू और सब-मेनू खोलें
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            {allowedModules.includes('attendance') && (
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

          {/* Card 3: Fees & Salary Summary */}
          <div className="bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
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
              <span>वेतन व फीस विवरण देखें</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card 4: Homework & Timetable Summary */}
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0018A8]">
                  4. गृहकार्य व समय-सारणी
                </span>
                <BookOpen className="w-5 h-5 text-[#0018A8]" />
              </div>
              <div className="text-2xl font-black font-mono text-[#0018A8] mt-1">
                {coreDirectory.homework.length} {lang === 'hi' ? 'होमवर्क' : 'Homework'}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                मेरे पीरियड्स: {myTimetable.length} · कुल कक्षाएं: {coreDirectory.classes.length}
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

      {/* =====================================================================
          3. PERMITTED MODULES WITH COMPLETE MENU & SUB-MENU OPTIONS
         ===================================================================== */}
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
            const subItems = (MODULE_SUB_MENUS[card.id] || []).filter(
              (sub) =>
                userRole === 'SUPER_ADMIN' ||
                !allowedModules.includes(`!sub:${card.id}:${sub.id}`)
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

      {/* =====================================================================
          4. BOTTOM SECTION: TEACHING TIMETABLE, SALARY RECORD & LEAVE APPLICATION
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div ref={scheduleRef} className="lg:col-span-7 space-y-5">
          {/* Teacher Timetable */}
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0018A8]" />
              <span>
                {lang === 'hi'
                  ? '⏰ मेरी शिक्षण समय-सारणी (My Teaching Schedule)'
                  : '⏰ My Teaching Timetable'}
              </span>
            </h3>
            {myTimetable.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No timetable periods assigned yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="py-2 px-3">Day</th>
                      <th className="py-2 px-3">Period</th>
                      <th className="py-2 px-3">Time</th>
                      <th className="py-2 px-3">Class</th>
                      <th className="py-2 px-3">Subject</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myTimetable.map((tt) => (
                      <tr key={tt.id}>
                        <td className="py-2 px-3 font-semibold">{tt.day}</td>
                        <td className="py-2 px-3 font-mono">#{tt.periodNo}</td>
                        <td className="py-2 px-3 font-mono">
                          {tt.startTime} - {tt.endTime}
                        </td>
                        <td className="py-2 px-3 font-bold text-[#D90429]">
                          {tt.className}-{tt.section}
                        </td>
                        <td className="py-2 px-3 font-bold text-[#0018A8]">{tt.subject}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Teacher Salary Slips */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-emerald-700" />
              <span>
                {lang === 'hi'
                  ? '💳 मेरा वेतन रिकॉर्ड (My Salary / Payroll Record)'
                  : '💳 My Salary & Payroll Record'}
              </span>
            </h3>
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
                      <th className="py-2 px-3">Month</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3 text-right">Net Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teacherSalaries.map((sal) => (
                      <tr key={sal.id}>
                        <td className="py-2 px-3 font-mono font-bold">{sal.voucherNo}</td>
                        <td className="py-2 px-3">
                          {sal.month} {sal.year}
                        </td>
                        <td className="py-2 px-3 font-mono">{sal.paymentDate}</td>
                        <td className="py-2 px-3 text-right font-mono font-black text-emerald-700">
                          {formatCurrency(sal.netPaid)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Staff Leave Application */}
        <div ref={leaveRef} className="lg:col-span-5 space-y-5">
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
      </div>
    </div>
  );
};
