import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  IndianRupee,
  Megaphone,
  Phone,
  Printer,
  Send,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { formatCurrency, generateId, resolveMediaUri, todayIso } from '../../lib/mediaUtils';
import { ActiveTab } from '../../types/erp';

interface TeacherPortalDashboardProps {
  onNavigate: (tab: ActiveTab) => void;
}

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
    updateAcademicOps,
  } = useErp();

  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);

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
    undefined
  );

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
    return accessControl.permissions?.[userRole] || [
      'dashboard',
      'attendance',
      'exams',
      'academics',
      'operations',
    ];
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

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    const item = {
      id: generateId('lv'),
      applicantType: 'TEACHER' as const,
      applicantId: currentTeacher?.id || member?.userId || 'teacher',
      applicantName:
        currentTeacher?.name || member?.displayName || user?.displayName || 'Teacher',
      classOrRole: currentTeacher?.designation || userRole,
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
    setLeaveReason('');
    setLeaveNotice(
      lang === 'hi'
        ? '✅ आपका अवकाश आवेदन प्राचार्य / सुपर एडमिन को भेज दिया गया है।'
        : '✅ Your leave application has been sent to the Principal / Super Admin.'
    );
    setTimeout(() => setLeaveNotice(null), 5000);
  };

  const displayLoginId =
    currentTeacher?.loginUsername ||
    currentTeacher?.employeeId ||
    member?.loginId ||
    member?.authEmailKey ||
    'STAFF-ID';

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Teacher Profile & Attendance % Hero Card */}
      <div className="bg-gradient-to-r from-[#1E1B4B] via-[#0B1D51] to-[#0018A8] text-white rounded-2xl p-5 sm:p-6 shadow-lg border-2 border-amber-400/70">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-4">
            {teacherPhoto ? (
              <img
                src={teacherPhoto}
                alt={currentTeacher?.name || 'Teacher'}
                className="w-24 h-28 rounded-2xl object-cover border-3 border-amber-400 shadow-md bg-white shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-24 h-28 rounded-2xl bg-gradient-to-br from-amber-400 to-[#D90429] text-slate-950 font-black text-3xl flex flex-col items-center justify-center border-3 border-white shadow-md shrink-0">
                <UserIcon className="w-10 h-10 mb-1" />
                <span className="text-[11px] font-extrabold">FACULTY</span>
              </div>
            )}

            <div className="text-center sm:text-left space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold">
                <Briefcase className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi' ? 'शिक्षक / स्टाफ पोर्टल' : 'Faculty / Teacher Portal'} · ID:{' '}
                  <strong className="font-mono text-white">{displayLoginId}</strong>
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {currentTeacher?.name || member?.displayName || user?.displayName || 'Faculty Member'}
              </h1>
              <p className="text-xs sm:text-sm text-blue-100 font-semibold">
                {lang === 'hi' ? 'पदनाम:' : 'Designation:'}{' '}
                <strong className="text-amber-300">
                  {currentTeacher?.designation || member?.roleOrClass || userRole}
                </strong>
                {currentTeacher?.qualification ? ` · ${currentTeacher.qualification}` : ''}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-[11px] text-blue-200">
                {currentTeacher?.subjects && currentTeacher.subjects.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded bg-white/10 font-bold text-white">
                    {lang === 'hi' ? 'विषय:' : 'Subjects:'} {currentTeacher.subjects.join(', ')}
                  </span>
                )}
                {currentTeacher?.assignedClasses && currentTeacher.assignedClasses.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded bg-white/10 font-bold text-amber-200">
                    {lang === 'hi' ? 'कक्षाएं:' : 'Classes:'}{' '}
                    {currentTeacher.assignedClasses.join(', ')}
                  </span>
                )}
                {currentTeacher?.phone && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 font-mono">
                    <Phone className="w-3 h-3 text-emerald-300" />
                    {currentTeacher.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Teacher KPIs: My Attendance %, Total Students, Permitted Modules */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white/12 border border-emerald-400/40 rounded-xl p-3.5">
              <span className="text-[11px] font-bold text-emerald-200 block">
                {lang === 'hi' ? 'मेरी उपस्थिति %' : 'My Attendance %'}
              </span>
              <div className="text-2xl font-black font-mono text-emerald-300 my-1">
                {teacherAttendanceStats.percentage}%
              </div>
              <p className="text-[11px] text-blue-100">
                {lang === 'hi' ? 'उपस्थित:' : 'Present:'} {teacherAttendanceStats.present} /{' '}
                {teacherAttendanceStats.total}
              </p>
            </div>

            <div className="bg-white/12 border border-amber-400/40 rounded-xl p-3.5">
              <span className="text-[11px] font-bold text-amber-200 block">
                {lang === 'hi' ? 'कुल नामांकित छात्र' : 'Active Students'}
              </span>
              <div className="text-2xl font-black font-mono text-white my-1">
                {studentsData.students.length}
              </div>
              <p className="text-[11px] text-blue-100">
                {lang === 'hi' ? 'सत्र' : 'Session'} {activeSession}
              </p>
            </div>

            <div className="bg-white/12 border border-sky-400/40 rounded-xl p-3.5">
              <span className="text-[11px] font-bold text-sky-200 block">
                {lang === 'hi' ? 'अधिकृत मॉड्यूल्स' : 'Allowed Modules'}
              </span>
              <div className="text-2xl font-black font-mono text-amber-300 my-1">
                {permittedCards.length}
              </div>
              <p className="text-[11px] text-blue-100">
                {lang === 'hi' ? 'सुपर एडमिन द्वारा अनुमत' : 'Granted by Admin'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Super Admin Permitted Modules Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-black text-[#0B1D51]">
            {lang === 'hi'
              ? '🎯 आपके लिए अधिकृत कार्य पैनल (Modules Allowed by Super Admin)'
              : '🎯 Your Permitted Work Modules (Configured by Super Admin)'}
          </h2>
          <span className="text-xs font-bold text-slate-600">
            Role: <strong className="font-mono text-[#D90429]">{userRole}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {permittedCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group bg-white hover:bg-blue-50/40 border-2 border-blue-200/80 hover:border-[#0018A8] rounded-2xl p-4 text-left transition-all shadow-xs hover:shadow-md cursor-pointer flex items-start gap-3.5"
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shrink-0 shadow-xs`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-[#0B1D51] group-hover:text-[#0018A8]">
                    {lang === 'hi' ? card.titleHi : card.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {lang === 'hi' ? card.descHi : card.descEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom 2-Column Section: My Class Schedule + Leave Application & Salary History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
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

        {/* Right Column: Staff Leave Application & School Notices */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#0B1D51]">
              {lang === 'hi'
                ? '✉️ शिक्षक अवकाश आवेदन (Apply for Staff Leave)'
                : '✉️ Apply for Staff Leave'}
            </h3>
            {leaveNotice && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{leaveNotice}</span>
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
                className="w-full h-9 rounded-xl bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi' ? 'अवकाश आवेदन भेजें' : 'Submit Staff Leave Request'}
                </span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-amber-300 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#D90429]" />
              <span>
                {lang === 'hi' ? '📢 स्टाफ एवं विद्यालय सूचनाएं' : '📢 Staff & School Notices'}
              </span>
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {coreDirectory.notices.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-[#D90429]">
                    <span>{lang === 'hi' ? n.titleHi || n.titleEn : n.titleEn || n.titleHi}</span>
                    <span className="font-mono text-[11px] text-slate-500">{n.date}</span>
                  </div>
                  <p className="text-slate-700">
                    {lang === 'hi' ? n.contentHi || n.contentEn : n.contentEn || n.contentHi}
                  </p>
                </div>
              ))}
              {coreDirectory.notices.length === 0 && (
                <p className="text-slate-500 text-center py-4">No notices published yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
