import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Printer,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import { DEFAULT_SCHOOL_CREST, resolveDocumentLogo } from '../../lib/mediaUtils';
import { printExactA4Sheets, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import {
  CheckBullet,
  ManualRole,
  ShotCopyPasteChrome,
  ShotLiveBusGpsScreen,
  ShotPasswordChange,
  ShotProfileAndPhoto,
  ShotSmartUiAndMobileApp,
  ShotStudentAttendanceAndFees,
  ShotStudentExamsAndHomework,
  ShotTeacherAcademicModules,
  ShotTeacherAttendanceAndLeave,
  ShotWebsiteAndLogin,
} from './ManualVisualScreenshots';
import { AdminManualCompletePages } from './AdminManualCompletePages';

interface UserManualPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRole?: ManualRole;
  /** If true (e.g. inside Student Portal), focuses only on allowed role tabs or shows all 3 if false */
  restrictToRole?: ManualRole;
}

const ROLE_META: Record<
  ManualRole,
  {
    titleHi: string;
    titleEn: string;
    fileName: string;
    subtitleHi: string;
    badgeBg: string;
    headerGradient: string;
    totalPages: number;
  }
> = {
  ADMIN: {
    titleHi: 'Super Admin / Principal संपूर्ण यूज़र मैनुअल',
    titleEn: 'Super Admin & Principal Complete User Manual',
    fileName: 'MMPS_SuperAdmin_Complete_User_Manual_Hindi_English',
    subtitleHi: 'सभी 21 मॉड्यूल्स, मल्टी-प्रिंटिंग, लाइव बस GPS, Day/Dark Mode, Movable Watch, Android Play Store ऐप व होस्टिंग माइग्रेशन की A-to-Z गाइड',
    badgeBg: 'bg-[#0B1D51] text-white',
    headerGradient: 'from-[#0B1D51] via-[#0018A8] to-[#D90429]',
    totalPages: 14,
  },
  TEACHER: {
    titleHi: 'Teacher / Staff संपूर्ण यूज़र मैनुअल',
    titleEn: 'Teacher & Staff Complete User Manual',
    fileName: 'MMPS_Teacher_Staff_User_Manual_Hindi_English',
    subtitleHi: 'मोबाइल ऐप इंस्टॉल, लॉगिन, प्रोफ़ाइल व पासवर्ड, मासिक उपस्थिति, अवकाश, वेतन पर्ची, छात्र हाजिरी, गृहकार्य, अंक प्रविष्टि, Dark Mode व Live Watch गाइड',
    badgeBg: 'bg-[#047857] text-white',
    headerGradient: 'from-[#064E3B] via-[#047857] to-[#0D9488]',
    totalPages: 4,
  },
  STUDENT: {
    titleHi: 'Student & Parent संपूर्ण यूज़र मैनुअल',
    titleEn: 'Student & Parent Complete User Manual',
    fileName: 'MMPS_Student_Parent_User_Manual_Hindi_English',
    subtitleHi: 'मोबाइल ऐप इंस्टॉल, लॉगिन, प्रोफ़ाइल व QR ID कार्ड, उपस्थिति, फीस रसीद, एडमिट/रिपोर्ट कार्ड, गृहकार्य, लाइव बस GPS ट्रैकिंग, भाई-बहन स्विच व Dark Mode गाइड',
    badgeBg: 'bg-[#0018A8] text-white',
    headerGradient: 'from-[#0B1D51] via-[#1D4ED8] to-[#0284C7]',
    totalPages: 4,
  },
};

const ManualPageShell: React.FC<{
  pageNum: number;
  totalPages: number;
  role: ManualRole;
  sectionTitle: string;
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  schoolLogo: string;
  websiteUrl: string;
  children: React.ReactNode;
}> = ({
  pageNum,
  totalPages,
  role,
  sectionTitle,
  schoolName,
  schoolAddress,
  schoolPhone,
  schoolLogo,
  websiteUrl,
  children,
}) => {
  const meta = ROLE_META[role];
  return (
    <div
      className="mmps-a4-page-sheet bg-white border border-slate-300 shadow-sm mx-auto mb-6 overflow-hidden flex flex-col justify-between"
      data-precomposed-sheet="true"
      style={{ width: '780px', minHeight: '1085px' }}
    >
      <div>
        {/* Page Header Ribbon */}
        <div className={`bg-gradient-to-r ${meta.headerGradient} text-white px-5 py-3 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={schoolLogo}
              alt={schoolName}
              className="w-11 h-11 rounded-full bg-white p-1 object-contain shrink-0 border border-white/40"
            />
            <div className="min-w-0">
              <div className="text-[13px] font-black tracking-tight leading-tight truncate">
                {schoolName}
              </div>
              <div className="text-[9.5px] text-amber-200 font-semibold truncate">
                {schoolAddress}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10.5px] font-black uppercase tracking-wide text-white">
              {meta.titleEn}
            </div>
            <div className="text-[9px] text-amber-200 font-bold">
              {sectionTitle} · Page {pageNum} / {totalPages}
            </div>
          </div>
        </div>

        {/* Page Body */}
        <div className="p-5 space-y-4">{children}</div>
      </div>

      {/* Page Footer */}
      <div className="border-t border-slate-200 bg-slate-50 px-5 py-2 flex items-center justify-between text-[9px] text-slate-600 font-semibold">
        <span className="truncate">
          {schoolName} · Helpline: {schoolPhone || 'School Office'}
        </span>
        <span className="font-mono text-[#0018A8] truncate mx-2">{websiteUrl}</span>
        <span className="font-mono font-bold text-slate-800 shrink-0">
          Page {pageNum} of {totalPages}
        </span>
      </div>
    </div>
  );
};

export const UserManualPdfModal: React.FC<UserManualPdfModalProps> = ({
  isOpen,
  onClose,
  initialRole = 'ADMIN',
  restrictToRole,
}) => {
  const { coreDirectory, mediaCache, activeSession } = useErp();

  const liveBrowserUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
      return window.location.origin;
    }
    return 'https://www.mmpsnagora.in';
  }, []);

  const configuredDomain = 'https://www.mmpsnagora.in';

  const [activeRole, setActiveRole] = useState<ManualRole>(restrictToRole || initialRole);
  const [websiteUrl, setWebsiteUrl] = useState<string>(configuredDomain);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [busyRole, setBusyRole] = useState<ManualRole | 'PRINT' | null>(null);

  const manualStageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveRole(restrictToRole || initialRole);
    }
  }, [isOpen, initialRole, restrictToRole]);

  if (!isOpen) return null;

  const schoolName =
    coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';
  const pinCode = coreDirectory.settings.pinCode || '454001';
  const rawAddr =
    coreDirectory.settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)';
  const schoolAddress = rawAddr.includes(pinCode) ? rawAddr : `${rawAddr} - ${pinCode}`;
  const schoolPhone = coreDirectory.settings.phone || 'School Office';
  const schoolLogo =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_SCHOOL_CREST;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(websiteUrl.trim());
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const handleDownloadSeparatePdf = async (targetRole: ManualRole) => {
    if (busyRole) return;
    setBusyRole(targetRole);
    try {
      if (activeRole !== targetRole) {
        setActiveRole(targetRole);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 140)))
        );
      }
      if (manualStageRef.current) {
        const meta = ROLE_META[targetRole];
        await saveElementToPdf(manualStageRef.current, meta.fileName, {
          orientation: 'PORTRAIT',
          perPage: 1,
          fontScale: 'NORMAL',
          marginPreset: 'TIGHT',
          duplicateSingle: false,
        });
      }
    } finally {
      setBusyRole(null);
    }
  };

  const handleDownloadActiveJpeg = async () => {
    if (busyRole || !manualStageRef.current) return;
    setBusyRole('PRINT');
    try {
      const meta = ROLE_META[activeRole];
      await saveElementToJpeg(manualStageRef.current, meta.fileName, {
        orientation: 'PORTRAIT',
        perPage: 1,
        fontScale: 'NORMAL',
        marginPreset: 'TIGHT',
        duplicateSingle: false,
      });
    } finally {
      setBusyRole(null);
    }
  };

  const handlePrintActive = async () => {
    if (busyRole || !manualStageRef.current) return;
    setBusyRole('PRINT');
    try {
      const meta = ROLE_META[activeRole];
      await printExactA4Sheets(manualStageRef.current, meta.fileName, {
        orientation: 'PORTRAIT',
        perPage: 1,
        fontScale: 'NORMAL',
        marginPreset: 'TIGHT',
        duplicateSingle: false,
      });
    } finally {
      setBusyRole(null);
    }
  };

  const visibleRoles: ManualRole[] = restrictToRole
    ? [restrictToRole]
    : ['ADMIN', 'TEACHER', 'STUDENT'];

  const activeMeta = ROLE_META[activeRole];

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 no-print">
      <div className="bg-white border border-slate-300 rounded-2xl w-full max-w-6xl max-h-[95vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Studio Toolbar */}
        <div className="bg-[#0B1D51] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold leading-tight truncate">
                School ERP User Manuals (PDF with Screenshots)
              </h2>
              <p className="text-[11px] text-blue-200 truncate">
                Admin, Teacher और Student तीनों यूज़र्स के लिए अलग-अलग चित्रों सहित A4 PDF गाइड डाउनलोड करें
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!restrictToRole ? (
              <>
                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleDownloadSeparatePdf('ADMIN')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{busyRole === 'ADMIN' ? 'तैयार हो रहा है...' : 'Admin PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleDownloadSeparatePdf('TEACHER')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{busyRole === 'TEACHER' ? 'तैयार हो रहा है...' : 'Teacher PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleDownloadSeparatePdf('STUDENT')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{busyRole === 'STUDENT' ? 'तैयार हो रहा है...' : 'Student PDF'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busyRole !== null}
                onClick={() => void handleDownloadSeparatePdf(restrictToRole)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{busyRole ? 'PDF बन रही है...' : 'Download User Manual PDF'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={busyRole !== null}
              onClick={() => void handleDownloadActiveJpeg()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>HD JPEG</span>
            </button>

            <button
              type="button"
              disabled={busyRole !== null}
              onClick={() => void handlePrintActive()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{busyRole === 'PRINT' ? 'Printing...' : 'Print A4'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close manual"
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Role Tabs + Editable Full School Website URL Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Role Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl">
            {visibleRoles.map((r) => {
              const Icon =
                r === 'ADMIN' ? ShieldCheck : r === 'TEACHER' ? Users : GraduationCap;
              const isAct = activeRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveRole(r)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    isAct
                      ? 'bg-[#0B1D51] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>
                    {r === 'ADMIN'
                      ? '1. Super Admin Manual (14 Pages)'
                      : r === 'TEACHER'
                      ? '2. Teacher / Staff Manual (4 Pages)'
                      : '3. Student / Parent Manual (4 Pages)'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Website URL Control (embeds into Chrome Screenshots & QR Code) */}
          <div className="flex flex-wrap items-center gap-1.5 flex-1 max-w-xl">
            <div className="flex items-center gap-1.5 flex-1 min-w-[220px] bg-white border border-slate-300 rounded-lg px-2.5 py-1">
              <Globe className="w-3.5 h-3.5 text-[#0018A8] shrink-0" />
              <input
                type="text"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                aria-label="Full School Website URL"
                className="w-full text-xs font-mono text-slate-900 focus:outline-none"
                placeholder="https://..."
              />
            </div>
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0018A8] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Copied!' : 'Copy Link'}</span>
            </button>
            {configuredDomain !== liveBrowserUrl && (
              <button
                type="button"
                onClick={() =>
                  setWebsiteUrl((prev) =>
                    prev === liveBrowserUrl ? configuredDomain : liveBrowserUrl
                  )
                }
                className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap"
              >
                {websiteUrl === liveBrowserUrl ? 'Use Domain Link' : 'Use Live App Link'}
              </button>
            )}
          </div>
        </div>

        {/* Scrollable A4 Document Preview Stage */}
        <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-6">
          <div ref={manualStageRef} className="mx-auto">
            {/* ==============================================================
                PAGE 1 (COMMON FOR ALL 3 ROLES, CUSTOMIZED PER ROLE):
                Cover + Website Link & QR + Copy/Paste in Chrome + Login
               ============================================================== */}
            <ManualPageShell
              pageNum={1}
              totalPages={activeMeta.totalPages}
              role={activeRole}
              sectionTitle="Step 1–3: Website, Chrome & Login"
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              schoolPhone={schoolPhone}
              schoolLogo={schoolLogo}
              websiteUrl={websiteUrl}
            >
              {/* Cover Intro Strip with Scannable QR Code */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-4">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-slate-500">
                    Official Digital Portal Guide · Session {activeSession} · Hindi + English
                  </div>
                  <h1 className="text-lg font-black text-[#0B1D51] leading-tight">
                    {activeMeta.titleHi} ({activeMeta.titleEn})
                  </h1>
                  <p className="text-[10.5px] text-slate-700 leading-snug">
                    {activeMeta.subtitleHi}
                  </p>
                  <div className="pt-1 flex items-center gap-2">
                    <span className="text-[9.5px] font-bold text-slate-600">
                      स्कूल वेबसाइट लिंक:
                    </span>
                    <span className="font-mono text-[9.5px] font-bold text-[#0018A8] bg-white border border-blue-200 rounded px-2 py-0.5 break-all">
                      {websiteUrl}
                    </span>
                  </div>
                </div>
                <div className="bg-white border border-slate-300 rounded-xl p-2 text-center shrink-0">
                  <QRCodeSVG value={websiteUrl || 'https://www.mmpsnagora.in'} size={66} level="M" />
                  <div className="text-[7.5px] font-extrabold text-[#0B1D51] mt-1">
                    Scan to Open Site
                  </div>
                </div>
              </div>

              {/* STEP 1 & 2: Copy School Link -> Open Chrome -> Paste */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h2 className="text-[13px] font-black text-[#0B1D51]">
                    चरण 1 व 2: स्कूल वेबसाइट लिंक कॉपी करके Google Chrome में खोलें (Copy Link → Paste in Chrome)
                  </h2>
                  <span className="text-[9px] font-bold text-slate-500">Mobile / Laptop / PC</span>
                </div>

                <ShotCopyPasteChrome websiteUrl={websiteUrl} schoolName={schoolName} />

                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 pt-1">
                  <CheckBullet>
                    <strong>① लिंक कॉपी करें:</strong> WhatsApp/SMS में मिले स्कूल के पूरे वेबसाइट लिंक पर 2 सेकंड दबाकर <strong>Copy</strong> करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>② Chrome में Paste करें:</strong> मोबाइल/कंप्यूटर में <strong>Google Chrome</strong> खोलें, ऊपर Address Bar पर क्लिक कर <strong>Paste</strong> करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>③ Enter / Go दबाएं:</strong> कीबोर्ड पर <strong>Go / Enter</strong> दबाते ही <strong>{schoolName}</strong> की वेबसाइट खुल जाएगी।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>④ App की तरह सेव करें:</strong> Chrome में <strong>⋮ (3 Dots) → Add to Home screen</strong> या ऊपर दिखने वाला <strong>Install App</strong> बटन दबाएं।
                  </CheckBullet>
                </ul>
              </div>

              {/* STEP 3: Open Portal Login & Sign In */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h2 className="text-[13px] font-black text-[#0B1D51]">
                    चरण 3:{' '}
                    {activeRole === 'ADMIN'
                      ? 'Admin / Principal पोर्टल में लॉगिन कैसे करें (Admin Login)'
                      : activeRole === 'TEACHER'
                      ? 'Teacher / Staff पोर्टल में लॉगिन कैसे करें (Teacher Login)'
                      : 'Student / Parent पोर्टल में लॉगिन कैसे करें (Student Login)'}
                  </h2>
                  <span className="text-[9px] font-bold text-slate-500">Secure Portal Access</span>
                </div>

                <ShotWebsiteAndLogin
                  websiteUrl={websiteUrl}
                  schoolName={schoolName}
                  schoolLogo={schoolLogo}
                  role={activeRole}
                />

                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 pt-1">
                  <CheckBullet>
                    <strong>① Portal Login खोलें:</strong> वेबसाइट के होमपेज पर ऊपर दाईं ओर या नीचे दिए <strong>ERP पोर्टल लॉगिन</strong> बटन पर क्लिक करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>② सही टैब चुनें:</strong> लॉगिन बॉक्स में सबसे ऊपर{' '}
                    <strong>
                      {activeRole === 'ADMIN'
                        ? 'Admin'
                        : activeRole === 'TEACHER'
                        ? 'Teacher'
                        : 'Student / Parent'}
                    </strong>{' '}
                    टैब पर क्लिक करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>③ ID व पासवर्ड भरें:</strong>{' '}
                    {activeRole === 'ADMIN'
                      ? 'अपना Admin Email/Login ID और Security PIN दर्ज करें।'
                      : activeRole === 'TEACHER'
                      ? 'अपना रजिस्टर्ड 10-अंकों का मोबाइल नंबर (या Employee ID) व पासवर्ड (डिफ़ॉल्ट: Mmps@123) भरें।'
                      : 'अपना रजिस्टर्ड 10-अंकों का मोबाइल नंबर (या Admission No) व पासवर्ड (डिफ़ॉल्ट: Mmps@123) भरें।'}
                  </CheckBullet>
                  <CheckBullet>
                    <strong>④ Sign In दबाएं:</strong> लॉगिन बटन दबाते ही आपका व्यक्तिगत डैशबोर्ड खुल जाएगा। काम पूरा होने पर ऊपर दाईं ओर से <strong>Logout</strong> करें।
                  </CheckBullet>
                </ul>
              </div>
            </ManualPageShell>

            {/* ==============================================================
                PAGE 2 (COMMON STRUCTURE, ROLE-SPECIFIC CONTENT):
                Step 4: Profile Edit & Photo Change | Step 5: Password / PIN Change
               ============================================================== */}
            <ManualPageShell
              pageNum={2}
              totalPages={activeMeta.totalPages}
              role={activeRole}
              sectionTitle="Step 4–5: Profile, Photo & Password"
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              schoolPhone={schoolPhone}
              schoolLogo={schoolLogo}
              websiteUrl={websiteUrl}
            >
              {/* STEP 4: Profile Edit & Photo Change */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                    चरण 4:{' '}
                    {activeRole === 'ADMIN'
                      ? 'स्कूल प्रोफ़ाइल एडिट, लोगो व प्राचार्य फोटो कैसे बदलें (School Profile & Logo/Photo)'
                      : activeRole === 'TEACHER'
                      ? 'शिक्षक प्रोफ़ाइल एडिट और फोटो कैसे बदलें (Teacher Profile Edit & Photo Change)'
                      : 'छात्र प्रोफ़ाइल एडिट, फोटो बदलें व डिजिटल QR ID कार्ड (Profile Edit & Photo Change)'}
                  </h2>
                  <span className="text-[9px] font-bold text-slate-500">Cloud Auto-Sync</span>
                </div>

                <ShotProfileAndPhoto role={activeRole} schoolLogo={schoolLogo} />

                <ul className="space-y-1.5 pt-1">
                  {activeRole === 'ADMIN' ? (
                    <>
                      <CheckBullet>
                        <strong>स्कूल नाम, पता व पिन कोड (454001) बदलना:</strong> बाएँ मेनू से <strong>Admin Center → School Profile</strong> या <strong>Website Settings</strong> खोलें। स्कूल नाम, पूरा पता, पिन कोड, फोन, UDISE कोड व सेशन अपडेट कर <strong>Save</strong> दबाएं।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>School Logo, Principal Photo व हस्ताक्षर (Signature) बदलना:</strong> फोटो/लोगो के पास दिए <strong>Upload Photo / Camera</strong> बटन पर क्लिक कर नई JPG/PNG फ़ाइल चुनें। यह सभी रसीदों, ID कार्ड, रिपोर्ट कार्ड व वेबसाइट पर तुरंत अपडेट हो जाएगा।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>बच्चों या शिक्षकों की फोटो अपडेट करना:</strong> Admin किसी भी छात्र (<strong>Students → Edit / Bulk Edit</strong>) या शिक्षक (<strong>Faculty → Edit</strong>) की प्रोफ़ाइल खोलकर कभी भी फोटो और विवरण बदल सकता है।
                      </CheckBullet>
                    </>
                  ) : activeRole === 'TEACHER' ? (
                    <>
                      <CheckBullet>
                        <strong>① अपनी फोटो बदलें (Change Photo):</strong> Teacher Dashboard के सबसे ऊपर अपनी प्रोफ़ाइल फोटो पर दिख रहे लाल <strong>Camera (📷)</strong> आइकन पर क्लिक करें → मोबाइल गैलरी या कैमरे से साफ पासपोर्ट फोटो चुनें → फोटो अपने-आप सेव हो जाएगी।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>② प्रोफ़ाइल संपादित करें (Edit Profile):</strong> प्रोफ़ाइल कार्ड में दिए <strong>"Edit Profile / प्रोफ़ाइल संपादित करें"</strong> बटन पर क्लिक करें। यहाँ आप अपना मोबाइल नंबर, ईमेल, योग्यता (Qualification), आधार नं., समग्र ID, बैंक विवरण व पता अपडेट कर सकते हैं।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>③ Save Changes:</strong> बदलाव करने के बाद हरे रंग का <strong>Save Changes</strong> बटन दबाएं। (नोट: यदि एडिट बटन लॉक दिखे तो स्कूल Admin से Permission चालू करवाएं।)
                      </CheckBullet>
                    </>
                  ) : (
                    <>
                      <CheckBullet>
                        <strong>① छात्र की फोटो बदलें (Change Photo):</strong> लॉगिन के बाद <strong>Tab 1 → 1.2 मेरी संपूर्ण प्रोफ़ाइल (My Profile)</strong> खोलें। छात्र की फोटो पर बने <strong>Camera (📷)</strong> बटन पर क्लिक कर गैलरी से नई पासपोर्ट फोटो अपलोड करें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>② विवरण एडिट करें (Edit Profile):</strong> <strong>"Edit Profile"</strong> बटन दबाकर छात्र/माता-पिता का मोबाइल नंबर, पता, आधार नंबर या समग्र ID सुधारकर <strong>Save Changes</strong> पर क्लिक करें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>③ डिजिटल QR ID कार्ड (Tab 1.3):</strong> नई फोटो अपडेट होते ही आपके <strong>Digital QR ID Card</strong> में अपने-आप जुड़ जाती है, जिसे आप 1-क्लिक में <strong>Print / PDF डाउनलोड</strong> कर सकते हैं।
                      </CheckBullet>
                    </>
                  )}
                </ul>
              </div>

              {/* STEP 5: Password / PIN Change */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                    चरण 5:{' '}
                    {activeRole === 'ADMIN'
                      ? 'Admin PIN / पासवर्ड बदलना एवं Staff/Student Permissions नियंत्रण'
                      : activeRole === 'TEACHER'
                      ? 'पासवर्ड बदलना (Change Password) एवं भूलने पर OTP रीसेट'
                      : 'पासवर्ड बदलना (Change Password) एवं भाई-बहन (Siblings) स्विच करना'}
                  </h2>
                  <span className="text-[9px] font-bold text-slate-500">Account Security</span>
                </div>

                <ShotPasswordChange role={activeRole} />

                <ul className="space-y-1.5 pt-1">
                  {activeRole === 'ADMIN' ? (
                    <>
                      <CheckBullet>
                        <strong>Admin PIN बदलना:</strong> <strong>Admin Center → Security & Access</strong> में जाएं → पुराना PIN दर्ज करें → नया 4 से 6 अंकों का PIN दो बार भरें → <strong>Update PIN</strong> दबाएं।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>Teacher व Student को कौन-से मॉड्यूल दिखेंगे (Role Permissions):</strong> Admin Center के <strong>Permissions Matrix</strong> में हर मॉड्यूल के सामने टिक (ON/OFF) लगाकर तय करें कि Teacher केवल अनुमति प्राप्त मॉड्यूल ही देख सकें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>Teacher/Student पासवर्ड रीसेट:</strong> यदि कोई शिक्षक या अभिभावक पासवर्ड भूल जाए तो Admin <strong>Faculty / Students</strong> सूची से उनका पासवर्ड एक क्लिक में रीसेट कर सकता है।
                      </CheckBullet>
                    </>
                  ) : activeRole === 'TEACHER' ? (
                    <>
                      <CheckBullet>
                        <strong>① पासवर्ड बदलें:</strong> प्रोफ़ाइल कार्ड के दाईं ओर दिए <strong>"Change Password / पासवर्ड बदलें"</strong> बटन पर क्लिक करें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>② नया पासवर्ड सेट करें:</strong> पहले बॉक्स में पुराना पासवर्ड (डिफ़ॉल्ट: <code className="font-mono font-bold">Mmps@123</code>), दूसरे में नया मजबूत पासवर्ड और तीसरे में वही पासवर्ड दोबारा लिखकर <strong>Update Password</strong> दबाएं।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>③ पासवर्ड भूल जाने पर (Mobile OTP):</strong> लॉगिन पेज पर <strong>"Forgot Password"</strong> दबाएं → अपना रजिस्टर्ड मोबाइल नंबर डालें → 6-अंकों का कोड भरकर नया पासवर्ड बना लें।
                      </CheckBullet>
                    </>
                  ) : (
                    <>
                      <CheckBullet>
                        <strong>① पासवर्ड बदलें:</strong> पहले लॉगिन के बाद सुरक्षा के लिए <strong>"Change Password / पासवर्ड बदलें"</strong> बटन दबाएं → पुराना पासवर्ड (<code className="font-mono font-bold">Mmps@123</code>) व नया पासवर्ड दो बार लिखकर <strong>Update Password</strong> करें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>② सभी भाई-बहन एक साथ देखें (Sibling Switcher):</strong> यदि एक ही मोबाइल नंबर पर 2 या अधिक बच्चे पंजीकृत हैं, तो ऊपर दिए <strong>Switch Child / परिवार डैशबोर्ड</strong> बटन से एक साथ सभी बच्चों की फीस व उपस्थिति देखें।
                      </CheckBullet>
                      <CheckBullet>
                        <strong>③ पासवर्ड भूल जाने पर:</strong> कृपया विद्यालय कार्यालय (Admin) से संपर्क कर अपना पासवर्ड पुनः रीसेट करवा लें।
                      </CheckBullet>
                    </>
                  )}
                </ul>
              </div>

              {/* Helpful Security Note Box + Admin 21-Module Quick Index */}
              {activeRole === 'ADMIN' ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-black text-[#0B1D51]">
                    विषय-सूची (Complete 21-Module Super Admin Manual Index — Page 3 से Page 14):
                  </div>
                  <div className="grid grid-cols-3 gap-x-3 gap-y-0.5 text-[8.5px] font-bold text-slate-800">
                    <span>• Page 3: 1. Dashboard &amp; 2. Smart Hub</span>
                    <span>• Page 4: 3. Students (All 8 Tabs)</span>
                    <span>• Page 5: 4. Attendance &amp; Auto 75–90%</span>
                    <span>• Page 6: 5. Finance &amp; 6. Passbook</span>
                    <span>• Page 7: 7. Exams &amp; Report Cards</span>
                    <span>• Page 8: 8. Faculty &amp; 9. Academics</span>
                    <span>• Page 9: 10. Operations (6 Tabs)</span>
                    <span>• Page 10: 11. Pro Documents (8 Tabs)</span>
                    <span>• Page 11: 12. MP Govt &amp; 13. Reports</span>
                    <span className="col-span-3">
                      • Page 12: 14. Website Settings, 15. FB/Instagram Ads Promotion, 16. Admin Center Permissions &amp; 17. Multi-School Backup
                    </span>
                    <span className="col-span-3 text-[#0018A8]">
                      • Page 13–14: 18. Multi-Printing &amp; Finance Dashboard, 19. Live Bus GPS Tracking, 20. Day/Dark Mode &amp; Movable Watch, 21. Android Play Store App &amp; Hosting Migration
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[10px] text-amber-950 leading-snug">
                  <strong>महत्वपूर्ण सुरक्षा सुझाव (Security Tip):</strong> अपना लॉगिन पासवर्ड/PIN किसी अनजान व्यक्ति से साझा न करें। यदि आप किसी साझा कंप्यूटर या दूसरे के मोबाइल पर लॉगिन करते हैं, तो काम समाप्त होने के बाद ऊपर दाईं ओर लाल <strong>Logout (लॉगआउट)</strong> बटन ज़रूर दबाएं।
                </div>
              )}
            </ManualPageShell>

            {/* ==============================================================
                ROLE-SPECIFIC REMAINING PAGES (ALL OTHER MODULES)
               ============================================================== */}
            {activeRole === 'ADMIN' && (
              <AdminManualCompletePages
                schoolName={schoolName}
                renderPageShell={({ pageNum, totalPages, sectionTitle, children }) => (
                  <ManualPageShell
                    key={`admin_p_${pageNum}`}
                    pageNum={pageNum}
                    totalPages={totalPages}
                    role="ADMIN"
                    sectionTitle={sectionTitle}
                    schoolName={schoolName}
                    schoolAddress={schoolAddress}
                    schoolPhone={schoolPhone}
                    schoolLogo={schoolLogo}
                    websiteUrl={websiteUrl}
                  >
                    {children}
                  </ManualPageShell>
                )}
              />
            )}

            {activeRole === 'TEACHER' && (
              <>
              <ManualPageShell
                pageNum={3}
                totalPages={4}
                role="TEACHER"
                sectionTitle="Step 6–7: Attendance, Leave & All Modules"
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolPhone={schoolPhone}
                schoolLogo={schoolLogo}
                websiteUrl={websiteUrl}
              >
                <div className="space-y-3">
                  <div className="border-b border-slate-200 pb-1">
                    <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                      चरण 6: मेरी मासिक दैनिक उपस्थिति कैलेंडर व अवकाश आवेदन (My Monthly Attendance & Leave)
                    </h2>
                  </div>

                  <ShotTeacherAttendanceAndLeave />

                  <ul className="space-y-1.5">
                    <CheckBullet>
                      <strong>पूरी मासिक उपस्थिति दिन-प्रतिदिन देखें:</strong> डैशबोर्ड पर अपना महीना चुनें — प्रत्येक तारीख के बॉक्स में <strong>P (उपस्थित), A (अनुपस्थित), HD (Half Day), Lt (Late), L (Leave)</strong> व <strong>रविवार/छुट्टी</strong> रंगीन बैज में दिखते हैं।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>अनुपस्थिति का कारण (Reason) देखें:</strong> जिस दिन आप अवकाश या अनुपस्थित रहे, उस दिन के बॉक्स में आपके द्वारा लिखा गया या Admin द्वारा दर्ज किया गया <strong>कारण (Reason)</strong> सीधे दिखाई देता है।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>रंगीन Excel व प्रिंट डाउनलोड:</strong> कैलेंडर के ऊपर दिए <strong>Excel (.xlsx)</strong> या <strong>Print</strong> बटन से अपनी पूरी मासिक हाजिरी शीट रंगीन फॉर्मेट में डाउनलोड करें।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>ऑनलाइन अवकाश आवेदन (Apply Leave):</strong> सेक्शन <strong>5. अवकाश आवेदन</strong> में <strong>From Date, To Date</strong> व <strong>कारण (Reason)</strong> भरकर <strong>Submit Leave</strong> दबाएं। आप तुरंत प्रधानाचार्य को <strong>WhatsApp सूचना</strong> भी भेज सकते हैं।
                    </CheckBullet>
                  </ul>

                  <div className="border-b border-slate-200 pb-1 pt-1">
                    <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                      चरण 7: शिक्षक के अन्य सभी उपयोगी मॉड्यूल्स (Timetable, Salary, Homework, Attendance & Marks)
                    </h2>
                  </div>

                  <ShotTeacherAcademicModules />

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                      <div className="text-[10.5px] font-black text-[#0018A8]">
                        1. समय-सारणी, वेतन रिकॉर्ड व स्कूल नोटिस
                      </div>
                      <p className="text-[9.5px] text-slate-700 leading-snug">
                        <strong>सेक्शन 1 (Notices):</strong> विद्यालय के सभी महत्वपूर्ण द्विभाषी नोटिस पढ़ें। <strong>सेक्शन 4 (Schedule & Salary):</strong> अपनी कक्षा समय-सारणी व मासिक वेतन भुगतान का विवरण एवं Salary Slip देखें।
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                      <div className="text-[10.5px] font-black text-[#059669]">
                        2. अधिकृत मॉड्यूल्स (Admin द्वारा अनुमत कार्य)
                      </div>
                      <p className="text-[9.5px] text-slate-700 leading-snug">
                        बाएँ मेनू में Admin द्वारा अनुमत मॉड्यूल्स दिखेंगे: <strong>छात्र उपस्थिति रजिस्टर</strong> भरना, <strong>गृहकार्य (PDF/JPG/Word)</strong> अपलोड करना, <strong>परीक्षा अंक प्रविष्टि (Marks Entry)</strong> व <strong>Syllabus अपडेट</strong> करना।
                      </p>
                    </div>
                  </div>
                </div>
              </ManualPageShell>

              {/* TEACHER PAGE 4: Deep Classroom Workflow, Mobile App, Dark Mode & Movable Watch */}
              <ManualPageShell
                pageNum={4}
                totalPages={4}
                role="TEACHER"
                sectionTitle="Step 8–9: Deep Classroom Modules, Mobile App & Smart UI"
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolPhone={schoolPhone}
                schoolLogo={schoolLogo}
                websiteUrl={websiteUrl}
              >
                <div className="space-y-3">
                  <div className="border-b border-slate-200 pb-1">
                    <h2 className="text-[13px] font-black text-[#0B1D51]">
                      चरण 8: मोबाइल ऐप (PWA) इंस्टॉल, Day/Dark Mode एवं Movable Live Calendar Watch
                    </h2>
                  </div>

                  <ShotSmartUiAndMobileApp role="TEACHER" schoolName={schoolName} />

                  <div className="border-b border-slate-200 pb-1 pt-1">
                    <h2 className="text-[13px] font-black text-[#0B1D51]">
                      चरण 9: कक्षा के सभी मॉड्यूल्स का विस्तृत स्टेप-बाय-स्टेप उपयोग (All Staff Workflows)
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 space-y-1">
                      <div className="text-[10px] font-black text-emerald-900">
                        1. छात्र दैनिक उपस्थिति (Student Attendance)
                      </div>
                      <p className="text-[9px] text-slate-700 leading-snug">
                        बाएँ मेनू से <strong>Attendance</strong> खोलें → कक्षा व तारीख चुनें → हर छात्र के आगे <strong>P / A / L</strong> मार्क करें (या एक क्लिक में Mark All Present कर केवल अनुपस्थित चुनें) → <strong>Save Attendance</strong> दबाएं।
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 space-y-1">
                      <div className="text-[10px] font-black text-[#0018A8]">
                        2. गृहकार्य व सिलेबस (Homework &amp; Syllabus)
                      </div>
                      <p className="text-[9px] text-slate-700 leading-snug">
                        <strong>Academics → Homework</strong> में कक्षा, विषय व विवरण लिखें, फोटो/PDF/Word फ़ाइल संलग्न कर <strong>Publish</strong> करें — यह तुरंत सभी छात्रों के Student Portal पर पहुँच जाएगा।
                      </p>
                    </div>
                    <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-2.5 space-y-1">
                      <div className="text-[10px] font-black text-purple-900">
                        3. परीक्षा अंक प्रविष्टि व प्रश्न-पत्र (Exams &amp; Marks)
                      </div>
                      <p className="text-[9px] text-slate-700 leading-snug">
                        <strong>Exams → Marks Entry</strong> में परीक्षा व कक्षा चुनकर विषयवार अंक भरें → सिस्टम अपने-आप कुल योग, प्रतिशत, ग्रेड व रैंक निकालकर रिपोर्ट कार्ड तैयार कर देगा।
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 space-y-1">
                      <div className="text-[10px] font-black text-amber-950">
                        4. स्मार्ट UI व मोबाइल ऐप टिप्स (Staff Pro Tips)
                      </div>
                      <p className="text-[9px] text-slate-700 leading-snug">
                        ऊपर बार से <strong>Day / Dark Mode</strong> बदलें, <strong>Live Calendar Watch</strong> को ड्रैग कर खाली जगह पर लॉक करें और Chrome के <strong>Install App</strong> से सीधे होम स्क्रीन से पोर्टल चलाएं।
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-2.5 text-[9.5px] text-emerald-950 leading-snug">
                    <strong>दैनिक शिक्षक रूटीन:</strong> सुबह कक्षा की उपस्थिति सेव करें → दोपहर में विषयवार गृहकार्य अपलोड करें → अपनी मासिक उपस्थिति, समय-सारणी व वेतन पर्ची (अनुमत होने पर) डैशबोर्ड पर देखें → शाम को सुरक्षित Logout करें।
                  </div>
                </div>
              </ManualPageShell>
              </>
            )}

            {activeRole === 'STUDENT' && (
              <>
              <ManualPageShell
                pageNum={3}
                totalPages={4}
                role="STUDENT"
                sectionTitle="Step 6–7: Attendance, Fees, Exams & Homework"
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolPhone={schoolPhone}
                schoolLogo={schoolLogo}
                websiteUrl={websiteUrl}
              >
                <div className="space-y-3">
                  <div className="border-b border-slate-200 pb-1">
                    <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                      चरण 6: उपस्थिति (Attendance %) एवं फीस खाता व रसीद प्रिंट (Fees &amp; Receipts)
                    </h2>
                  </div>

                  <ShotStudentAttendanceAndFees />

                  <ul className="space-y-1.5">
                    <CheckBullet>
                      <strong>Tab 2 — उपस्थिति व प्रतिशत (%):</strong> यहाँ छात्र की कुल उपस्थिति (Present), अनुपस्थिति (Absent), कुल प्रतिशत (%) तथा <strong>मासिक (Month-wise) व तारीखवार दैनिक रजिस्टर</strong> देख सकते हैं।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>Tab 3 — फीस खाता व रसीदें (Fees &amp; Receipts):</strong> कुल वार्षिक फीस, अब तक जमा राशि और शेष बकाया (Pending Dues) स्पष्ट दिखता है। किसी भी जमा रसीद पर क्लिक कर <strong>Print / PDF डाउनलोड</strong> करें — रसीद के नीचे <strong>भुगतान नोट / पूरा हिसाब</strong> भी दिखेगा।
                    </CheckBullet>
                  </ul>

                  <div className="border-b border-slate-200 pb-1 pt-1">
                    <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                      चरण 7: डिजिटल ID कार्ड, परीक्षा प्रवेश पत्र, रिपोर्ट कार्ड, गृहकार्य व अवकाश आवेदन
                    </h2>
                  </div>

                  <ShotStudentExamsAndHomework />

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                      <div className="text-[10.5px] font-black text-[#6D28D9]">
                        Tab 4 व 5: परीक्षा प्रवेश पत्र व प्रगति पत्रक (Admit &amp; Report Card)
                      </div>
                      <p className="text-[9.5px] text-slate-700 leading-snug">
                        <strong>Tab 4 (Admit Card):</strong> आगामी परीक्षा की तारीख, समय-सारणी और फोटो सहित प्रवेश पत्र 1 क्लिक में <strong>PDF डाउनलोड/प्रिंट</strong> करें। <strong>Tab 5 (Report Card):</strong> परीक्षा परिणाम, विषयवार अंक, ग्रेड व रैंक देखें।
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                      <div className="text-[10.5px] font-black text-[#047857]">
                        Tab 6: गृहकार्य (Homework), समय-सारणी, नोटिस व अवकाश
                      </div>
                      <p className="text-[9.5px] text-slate-700 leading-snug">
                        शिक्षकों द्वारा भेजा गया <strong>दैनिक गृहकार्य (PDF / फोटो / Word)</strong> खोलें या डाउनलोड करें, साप्ताहिक कक्षा समय-सारणी (Timetable) देखें, स्कूल नोटिस पढ़ें और घर बैठे <strong>ऑनलाइन अवकाश आवेदन (Leave Request)</strong> भेजें।
                      </p>
                    </div>
                  </div>
                </div>
              </ManualPageShell>

              {/* STUDENT & PARENT PAGE 4: Live Bus GPS Tracking, Siblings Hub, Mobile App & Smart UI */}
              <ManualPageShell
                pageNum={4}
                totalPages={4}
                role="STUDENT"
                sectionTitle="Step 8–9: Live Bus GPS, Mobile App & Smart Tools"
                schoolName={schoolName}
                schoolAddress={schoolAddress}
                schoolPhone={schoolPhone}
                schoolLogo={schoolLogo}
                websiteUrl={websiteUrl}
              >
                <div className="space-y-3">
                  <div className="border-b border-slate-200 pb-1">
                    <h2 className="text-[13px] font-black text-[#0B1D51]">
                      चरण 8: Tab 7 — लाइव स्कूल बस GPS ट्रैकिंग (Live Bus Tracking on Map)
                    </h2>
                  </div>

                  <ShotLiveBusGpsScreen role="STUDENT" />

                  <div className="border-b border-slate-200 pb-1 pt-1">
                    <h2 className="text-[13px] font-black text-[#0B1D51]">
                      चरण 9: मोबाइल ऐप इंस्टॉल, Day/Dark Mode, Movable Watch व परिवार डैशबोर्ड
                    </h2>
                  </div>

                  <ShotSmartUiAndMobileApp role="STUDENT" schoolName={schoolName} />

                  <ul className="space-y-1.5">
                    <CheckBullet>
                      <strong>मोबाइल में School App इंस्टॉल करें:</strong> Android Chrome में <strong>⋮ → Install App / Add to Home screen</strong> (या iPhone Safari में <strong>Share → Add to Home Screen</strong>) दबाएं — अब हर बार लिंक खोजे बिना 1 टच में पोर्टल खुलेगा।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>Day / Dark Mode और Movable Live Watch:</strong> ऊपर हेडर से कभी भी <strong>Day / Dark Mode</strong> चुनें। स्क्रीन पर दिखने वाली <strong>Live Calendar Watch</strong> को उंगली/माउस से किसी भी खाली जगह पर ड्रैग कर सेट, लॉक या मिनीमाइज़ कर सकते हैं।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>रंगीन ग्लॉसी सब-मेनू व परिवार (Siblings) डैशबोर्ड:</strong> हर मुख्य टैब के अंदर रंगीन ग्लॉसी सब-मेनू बटन दिए गए हैं। एक ही मोबाइल नंबर से जुड़े सभी भाई-बहनों की फीस, हाजिरी व रिजल्ट एक साथ <strong>Combined Family Dashboard</strong> में देखें।
                    </CheckBullet>
                  </ul>

                  <div className="rounded-xl border border-blue-300 bg-blue-50 p-2.5 text-[9.5px] text-[#0B1D51] leading-snug">
                    <strong>अभिभावक सहायता (Parent Helpline):</strong> किसी भी लॉगिन, पासवर्ड रीसेट, फीस रसीद या बस रूट सहायता के लिए स्कूल कार्यालय ({schoolPhone || 'School Office'}) से संपर्क करें।
                  </div>
                </div>
              </ManualPageShell>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
