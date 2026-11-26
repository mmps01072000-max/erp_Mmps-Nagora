import React, { useState } from 'react';
import { ShieldAlert, LogOut, RefreshCw, CheckCircle2, KeyRound, UserCheck } from 'lucide-react';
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
    signInWithIdPin,
    resetSuperAdminPin,
    signOut,
  } = useErp();

  const [portalLoginMode, setPortalLoginMode] = useState<'ADMIN' | 'TEACHER' | 'STUDENT'>('ADMIN');
  const [loginId, setLoginId] = useState(SUPER_ADMIN_EMAIL);
  const [pinCode, setPinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showPinReset, setShowPinReset] = useState(false);
  const [resetEmailVerify, setResetEmailVerify] = useState(SUPER_ADMIN_EMAIL);
  const [newResetPin, setNewResetPin] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResetNotice(null);
    try {
      await signInWithIdPin(loginId, pinCode);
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
                  {lang === 'hi' ? 'मदनी मेमोरियल पब्लिक स्कूल' : 'Madani Memorial Public School'}
                </h1>
                <p className="text-sm text-blue-100 mt-1.5 font-medium">
                  {lang === 'hi' ? 'नगोरा, बदनावर, जिला धार (म.प्र.)' : 'Nagora, Badnawar, Dist. Dhar (Madhya Pradesh)'}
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
                    <span>Bilingual English &amp; हिन्दी School Administration</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-white/15 mt-8 text-xs text-blue-200 flex items-center justify-between">
                <span className="font-semibold text-white">Standalone Website &amp; Mobile PWA</span>
                <span className="font-mono text-[11px] text-rose-300">mmps_nagora</span>
              </div>
            </div>

            <div className="md:col-span-6 p-6 md:p-10 flex flex-col justify-center bg-white">
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D90429] mb-1">
                  {t(lang, 'desktopErp')}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'एडमिन, शिक्षक एवं छात्र पोर्टल लॉगिन'
                    : 'Admin, Teacher & Student Portal Login'}
                </h2>
              </div>

              {/* 3-Tab Portal Selector: Admin | Teacher | Student */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-xl mb-5">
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
                    if (loginId === SUPER_ADMIN_EMAIL) setLoginId('');
                    setPinCode('');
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
                    if (loginId === SUPER_ADMIN_EMAIL) setLoginId('');
                    setPinCode('');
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
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
                  {authError}
                </div>
              )}

              {resetNotice && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                  {resetNotice}
                </div>
              )}

              <form onSubmit={handleDirectLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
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
                            ? 'प्रवेश क्र. या Student Login ID डालें (उदा. ADM-101)'
                            : 'Enter Admission No or Student Login ID'
                          : portalLoginMode === 'TEACHER'
                          ? lang === 'hi'
                            ? 'शिक्षक लॉगिन आईडी डालें (उदा. TCH101)'
                            : 'Enter Teacher Login ID'
                          : 'mmps55864@gmail.com'
                      }
                      className="w-full h-11 pl-10 pr-3.5 text-sm font-medium border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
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
                      type="password"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder={
                        portalLoginMode === 'STUDENT'
                          ? lang === 'hi'
                            ? 'छात्र पासवर्ड या MMPS@मोबाइल के अंतिम 4 अंक'
                            : 'Student Password or MMPS@last 4 digits of mobile'
                          : lang === 'hi'
                          ? 'अपना 4+ अंकों का पिन / पासवर्ड डालें'
                          : 'Enter your 4+ digit PIN / Password'
                      }
                      className="w-full h-11 pl-10 pr-3.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-[#0018A8]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {portalLoginMode === 'STUDENT'
                      ? lang === 'hi'
                        ? 'छात्र पोर्टल में अपनी उपस्थिति %, फीस रसीदें, प्रवेश पत्र, रिपोर्ट कार्ड और होमवर्क देखें।'
                        : 'View your attendance %, fee receipts, admit card, report card & homework.'
                      : portalLoginMode === 'TEACHER'
                      ? lang === 'hi'
                        ? 'शिक्षक पोर्टल में सुपर एडमिन द्वारा अनुमत मॉड्यूल्स (अटेंडेंस, अंक, होमवर्क) खुलेंगे।'
                        : 'Sign in to access Teacher Portal and modules permitted by Super Admin.'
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
