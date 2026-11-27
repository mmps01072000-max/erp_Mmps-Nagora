import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DEFAULT_SCHOOL_CREST } from '../lib/mediaUtils';
import { SUPER_ADMIN_EMAIL } from '../lib/firebase';
import { t } from '../lib/i18n';
import { PWAInstallButton } from './PWAControls';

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
    accessControl,
    signInWithIdPin,
    resetSuperAdminPin,
    signOut,
  } = useErp();

  const [portalLoginMode, setPortalLoginMode] = useState<'ADMIN' | 'TEACHER' | 'STUDENT'>('ADMIN');
  const [loginId, setLoginId] = useState(SUPER_ADMIN_EMAIL);
  const [pinCode, setPinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Student & Teacher Selector State on Login Screen
  const [selectedStudentClass, setSelectedStudentClass] = useState<string>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedTeacherKey, setSelectedTeacherKey] = useState<string>('');

  const [showPinReset, setShowPinReset] = useState(false);
  const [resetEmailVerify, setResetEmailVerify] = useState(SUPER_ADMIN_EMAIL);
  const [newResetPin, setNewResetPin] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Build available student list & class filter options for Student Login
  const activeStudents = useMemo(
    () => studentsData.students.filter((s) => s.status !== 'INACTIVE'),
    [studentsData.students]
  );

  const studentClasses = useMemo(() => {
    const classSet = new Set<string>();
    coreDirectory.classes.forEach((c) => {
      if (c.name) classSet.add(c.name);
    });
    activeStudents.forEach((s) => {
      if (s.className) classSet.add(s.className);
    });
    return Array.from(classSet);
  }, [coreDirectory.classes, activeStudents]);

  const filteredStudents = useMemo(() => {
    if (selectedStudentClass === 'ALL') return activeStudents;
    return activeStudents.filter((s) => s.className === selectedStudentClass);
  }, [activeStudents, selectedStudentClass]);

  // Helper to resolve a student's login ID and default/configured PIN
  const getStudentCredentialsInfo = (stuId: string) => {
    const stu = activeStudents.find((s) => s.id === stuId);
    if (!stu) return { loginHandle: 'STU101', defaultPin: '1234', label: '' };
    const cred = accessControl.credentials.find(
      (c) =>
        c.isActive &&
        c.entityType === 'STUDENT' &&
        (c.entityId === stu.id ||
          c.username.trim().toLowerCase() === (stu.admissionNo || '').trim().toLowerCase())
    );
    const loginHandle = cred?.username || stu.admissionNo || `STU${stu.id.slice(-4)}`;
    const phoneTail = (stu.guardianPhone || '').replace(/\D/g, '').slice(-4) || '1234';
    const defaultPin = cred?.password || phoneTail;
    return {
      loginHandle,
      defaultPin,
      phoneTail,
      label: `${stu.firstName} ${stu.lastName} (${stu.className}-${stu.section})`,
    };
  };

  // Build available teacher list for Teacher Login
  const teacherOptions = useMemo(() => {
    const list: Array<{
      key: string;
      name: string;
      loginHandle: string;
      defaultPin: string;
      designation: string;
    }> = [];
    const seenIds = new Set<string>();

    coreDirectory.teachers
      .filter((tItem) => tItem.isActive !== false)
      .forEach((tItem, idx) => {
        const cred = accessControl.credentials.find(
          (c) =>
            c.isActive &&
            c.entityType === 'TEACHER' &&
            (c.entityId === tItem.id ||
              c.username.trim().toLowerCase() === (tItem.loginUsername || '').trim().toLowerCase())
        );
        const loginHandle =
          cred?.username || tItem.loginUsername || tItem.employeeId || `TCH${101 + idx}`;
        const phoneTail = (tItem.phone || '').replace(/\D/g, '').slice(-4) || '1234';
        const defaultPin = cred?.password || tItem.loginPassword || phoneTail;
        seenIds.add(tItem.id);
        list.push({
          key: tItem.id,
          name: tItem.name,
          loginHandle,
          defaultPin,
          designation: tItem.designation || 'Teacher',
        });
      });

    accessControl.credentials
      .filter((c) => c.isActive && c.entityType === 'TEACHER' && !seenIds.has(c.entityId))
      .forEach((c) => {
        list.push({
          key: c.id,
          name: c.name,
          loginHandle: c.username,
          defaultPin: c.password || '1234',
          designation: c.roleOrClass || 'Teacher',
        });
      });

    if (list.length === 0) {
      list.push({
        key: 'default_tch',
        name: 'विद्यालय शिक्षक (Default Teacher)',
        loginHandle: 'TCH101',
        defaultPin: '1234',
        designation: 'Faculty / Teacher',
      });
    }
    return list;
  }, [coreDirectory.teachers, accessControl.credentials]);

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResetNotice(null);
    try {
      await signInWithIdPin(loginId, pinCode, portalLoginMode, activeSchoolId);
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

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-64 mx-auto mb-5 p-2 bg-white rounded-xl border border-slate-100">
            <img
              src={DEFAULT_SCHOOL_CREST}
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
            Connecting to school ERP workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    const activeStuInfo = selectedStudentId ? getStudentCredentialsInfo(selectedStudentId) : null;
    const activeTchInfo =
      teacherOptions.find((tOpt) => tOpt.key === selectedTeacherKey) || teacherOptions[0];

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 md:p-6">
        <div className="flex items-center justify-between gap-2 max-w-5xl w-full mx-auto">
          <PWAInstallButton lang={lang} />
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
                    src={DEFAULT_SCHOOL_CREST}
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
                    <span>Super Admin, Faculty / Teacher Portal &amp; Student / Parent Portal</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                    <span>Admissions, QR ID Cards, Fee Receipts, Admit Cards &amp; Report Cards</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                    <span>Multi-School SaaS Ready • 100% Isolated School Databases</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-white/15 mt-8 text-xs text-blue-200 flex items-center justify-between">
                <span className="font-semibold text-white">Standalone Website &amp; Mobile PWA</span>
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

              {/* Multi-School Selector Dropdown on Login Card */}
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
                  <span className="font-mono text-[10px] text-[#0018A8] bg-white px-1.5 py-0.5 rounded border border-amber-200">
                    {schoolsRegistry.length} {lang === 'hi' ? 'विद्यालय' : 'Schools'}
                  </span>
                </label>
                <select
                  value={activeSchoolId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    switchActiveSchool(nextId);
                    const foundSchool = schoolsRegistry.find((s) => s.id === nextId);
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

              {/* 3-Tab Portal Selector: Admin | Teacher | Student */}
              <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 border border-slate-200 rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setPortalLoginMode('ADMIN');
                    setLoginId(SUPER_ADMIN_EMAIL);
                    setPinCode('');
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    portalLoginMode === 'ADMIN'
                      ? 'bg-[#0B1D51] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'hi' ? '👑 एडमिन' : '👑 Admin'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPortalLoginMode('TEACHER');
                    const firstTch = teacherOptions[0];
                    if (firstTch) {
                      setSelectedTeacherKey(firstTch.key);
                      setLoginId(firstTch.loginHandle);
                      setPinCode(firstTch.defaultPin);
                    } else {
                      setLoginId('TCH101');
                      setPinCode('1234');
                    }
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
                    setPortalLoginMode('STUDENT');
                    const firstStu = filteredStudents[0] || activeStudents[0];
                    if (firstStu) {
                      setSelectedStudentId(firstStu.id);
                      const info = getStudentCredentialsInfo(firstStu.id);
                      setLoginId(info.loginHandle);
                      setPinCode(info.defaultPin);
                    } else {
                      setLoginId('');
                      setPinCode('1234');
                    }
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    portalLoginMode === 'STUDENT'
                      ? 'bg-[#D90429] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'hi' ? '🎓 छात्र पोर्टल' : '🎓 Student'}
                </button>
              </div>

              {authError && (
                <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
                  {authError}
                </div>
              )}

              {resetNotice && (
                <div className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                  {resetNotice}
                </div>
              )}

              <form onSubmit={handleDirectLogin} className="space-y-3.5">
                {/* STUDENT PORTAL SELECTOR: Select Class -> Select Student Name */}
                {portalLoginMode === 'STUDENT' && (
                  <div className="p-3 rounded-xl bg-rose-50/80 border-2 border-rose-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D90429]">
                        <GraduationCap className="w-4 h-4" />
                        <span>
                          {lang === 'hi'
                            ? 'यहाँ से अपनी कक्षा और छात्र का नाम चुनें:'
                            : 'Select Class & Student Name:'}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-rose-200 text-slate-700">
                        {filteredStudents.length} {lang === 'hi' ? 'छात्र' : 'Students'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      {/* Class Filter */}
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? '1. कक्षा चुनें (Class)' : '1. Select Class'}
                        </label>
                        <select
                          value={selectedStudentClass}
                          onChange={(e) => {
                            const nextCls = e.target.value;
                            setSelectedStudentClass(nextCls);
                            const nextList =
                              nextCls === 'ALL'
                                ? activeStudents
                                : activeStudents.filter((s) => s.className === nextCls);
                            if (nextList[0]) {
                              setSelectedStudentId(nextList[0].id);
                              const info = getStudentCredentialsInfo(nextList[0].id);
                              setLoginId(info.loginHandle);
                              setPinCode(info.defaultPin);
                            }
                          }}
                          className="w-full h-9 px-2.5 text-xs font-bold bg-white border border-rose-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#D90429]"
                        >
                          <option value="ALL">
                            {lang === 'hi' ? 'सभी कक्षाएं (All Classes)' : 'All Classes'}
                          </option>
                          {studentClasses.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Student Dropdown */}
                      <div className="sm:col-span-7">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'hi' ? '2. छात्र चुनें (Select Student)' : '2. Select Student'}
                        </label>
                        <select
                          value={selectedStudentId}
                          onChange={(e) => {
                            const stuId = e.target.value;
                            setSelectedStudentId(stuId);
                            if (stuId) {
                              const info = getStudentCredentialsInfo(stuId);
                              setLoginId(info.loginHandle);
                              setPinCode(info.defaultPin);
                            }
                          }}
                          className="w-full h-9 px-2.5 text-xs font-bold bg-white border border-rose-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#D90429]"
                        >
                          <option value="">
                            {lang === 'hi'
                              ? '-- छात्र का नाम चुनें --'
                              : '-- Choose Student Name --'}
                          </option>
                          {filteredStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.firstName} {s.lastName} ({s.className}-{s.section}) • Adm:{' '}
                              {s.admissionNo || `STU${s.id.slice(-4)}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {activeStuInfo && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-700">
                        <span>
                          ID: <strong className="font-mono text-[#0018A8]">{activeStuInfo.loginHandle}</strong> ·{' '}
                          {lang === 'hi' ? 'पिन:' : 'PIN:'}{' '}
                          <strong className="font-mono text-[#D90429]">{activeStuInfo.defaultPin}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginId(activeStuInfo.loginHandle);
                            setPinCode(activeStuInfo.defaultPin);
                          }}
                          className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[10px] font-bold cursor-pointer"
                        >
                          {lang === 'hi' ? 'ID व पिन भरें' : 'Fill ID & PIN'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* TEACHER PORTAL SELECTOR: Select Teacher from List */}
                {portalLoginMode === 'TEACHER' && (
                  <div className="p-3 rounded-xl bg-blue-50/80 border-2 border-blue-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0018A8]">
                        <Briefcase className="w-4 h-4" />
                        <span>
                          {lang === 'hi'
                            ? 'यहाँ से शिक्षक / स्टाफ का नाम चुनें:'
                            : 'Select Teacher / Staff Name:'}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-blue-200 text-slate-700">
                        {lang === 'hi' ? 'शिक्षक पोर्टल' : 'Teacher Portal'}
                      </span>
                    </div>

                    <div>
                      <select
                        value={selectedTeacherKey}
                        onChange={(e) => {
                          const key = e.target.value;
                          setSelectedTeacherKey(key);
                          const found = teacherOptions.find((tOpt) => tOpt.key === key);
                          if (found) {
                            setLoginId(found.loginHandle);
                            setPinCode(found.defaultPin);
                          }
                        }}
                        className="w-full h-9 px-2.5 text-xs font-bold bg-white border border-blue-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0018A8]"
                      >
                        {teacherOptions.map((tOpt) => (
                          <option key={tOpt.key} value={tOpt.key}>
                            {tOpt.name} ({tOpt.designation}) • ID: {tOpt.loginHandle}
                          </option>
                        ))}
                      </select>
                    </div>

                    {activeTchInfo && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-700">
                        <span>
                          ID: <strong className="font-mono text-[#0018A8]">{activeTchInfo.loginHandle}</strong> ·{' '}
                          {lang === 'hi' ? 'पिन:' : 'PIN:'}{' '}
                          <strong className="font-mono text-[#D90429]">{activeTchInfo.defaultPin}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginId(activeTchInfo.loginHandle);
                            setPinCode(activeTchInfo.defaultPin);
                          }}
                          className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[10px] font-bold cursor-pointer"
                        >
                          {lang === 'hi' ? 'ID व पिन भरें' : 'Fill ID & PIN'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {portalLoginMode === 'STUDENT'
                      ? lang === 'hi'
                        ? 'छात्र लॉगिन आईडी / प्रवेश क्र. (Student Login ID / Admission No)'
                        : 'Student Login ID / Admission No'
                      : portalLoginMode === 'TEACHER'
                      ? lang === 'hi'
                        ? 'शिक्षक लॉगिन आईडी / स्टाफ कोड (Teacher Login ID)'
                        : 'Teacher Login ID / Staff Username'
                      : lang === 'hi'
                      ? 'सुपर एडमिन ईमेल / आईडी (Admin Email / ID)'
                      : 'Super Admin Email / Login ID'}
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder={
                        portalLoginMode === 'STUDENT'
                          ? lang === 'hi'
                            ? 'ऊपर से छात्र चुनें या प्रवेश क्र. डालें'
                            : 'Select student above or enter Admission No'
                          : portalLoginMode === 'TEACHER'
                          ? lang === 'hi'
                            ? 'ऊपर से शिक्षक चुनें या TCH101 डालें'
                            : 'Select teacher above or enter TCH101'
                          : 'mmps55864@gmail.com'
                      }
                      className="w-full h-10 pl-10 pr-3.5 text-sm font-medium border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {lang === 'hi' ? 'सुरक्षा पिन / पासवर्ड (Access PIN / Password)' : 'Access PIN / Password'}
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
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder={
                        portalLoginMode === 'STUDENT'
                          ? lang === 'hi'
                            ? 'मोबाइल के अंतिम 4 अंक या 1234 या छात्र पासवर्ड'
                            : 'Last 4 digits of mobile or 1234 or password'
                          : portalLoginMode === 'TEACHER'
                          ? lang === 'hi'
                            ? 'शिक्षक पासवर्ड या मोबाइल के अंतिम 4 अंक या 1234'
                            : 'Teacher password or last 4 digits of mobile or 1234'
                          : lang === 'hi'
                          ? 'अपना 4+ अंकों का एडमिन पिन डालें'
                          : 'Enter your 4+ digit Admin PIN'
                      }
                      className="w-full h-10 pl-10 pr-3.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {portalLoginMode === 'STUDENT'
                      ? lang === 'hi'
                        ? 'ऊपर सूची से अपना नाम चुनें और लॉगिन बटन दबाएं (पिन स्वतः भर जाएगा या मोबाइल के अंतिम 4 अंक / 1234 डालें)।'
                        : 'Select your name from the dropdown above and click Login.'
                      : portalLoginMode === 'TEACHER'
                      ? lang === 'hi'
                        ? 'ऊपर सूची से शिक्षक चुनें और लॉगिन बटन दबाएं (सुपर एडमिन द्वारा अनुमत मॉड्यूल्स खुलेंगे)।'
                        : 'Select teacher from the dropdown above and click Login.'
                      : lang === 'hi'
                      ? 'पहली बार लॉगिन करते समय आप जो पिन डालेंगे, वही आपके लैपटॉप के लिए सेट हो जाएगा।'
                      : 'On first sign-in on this device, the PIN you enter will be saved as your Admin PIN.'}
                  </p>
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

              {showPinReset && (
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

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between gap-4">
                <span>Super Admin ID: <strong className="text-slate-800">{SUPER_ADMIN_EMAIL}</strong></span>
                <span className="font-mono text-[#0018A8] font-semibold">DIRECT LOGIN</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 font-medium">
          <span className="text-[#D90429] font-bold">MADANI MEMORIAL</span>{' '}
          <span className="text-[#0018A8] font-bold">PUBLIC SCHOOL</span> · Nagora, Badnawar, Dhar (M.P.)
        </p>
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
