import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Globe,
  GraduationCap,
  Printer,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import { DEFAULT_SCHOOL_CREST, resolveDocumentLogo } from '../../lib/mediaUtils';
import { printExactA4Sheets, saveElementToPdf } from '../../lib/printUtils';
import {
  CheckBullet,
  ManualRole,
  ShotAdminAdvancedModules,
  ShotAdminCoreModules,
  ShotCopyPasteChrome,
  ShotPasswordChange,
  ShotProfileAndPhoto,
  ShotStudentAttendanceAndFees,
  ShotStudentExamsAndHomework,
  ShotTeacherAcademicModules,
  ShotTeacherAttendanceAndLeave,
  ShotWebsiteAndLogin,
} from './ManualVisualScreenshots';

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
    titleHi: 'Admin / Principal यूज़र मैनुअल',
    titleEn: 'Admin & Principal User Manual',
    fileName: 'MMPS_Admin_User_Manual_Hindi_English',
    subtitleHi: 'वेबसाइट लिंक, Chrome लॉगिन, स्कूल प्रोफ़ाइल, फोटो/लोगो, PIN सुरक्षा एवं सभी 16 ERP मॉड्यूल्स की संपूर्ण गाइड',
    badgeBg: 'bg-[#0B1D51] text-white',
    headerGradient: 'from-[#0B1D51] via-[#0018A8] to-[#D90429]',
    totalPages: 4,
  },
  TEACHER: {
    titleHi: 'Teacher / Staff यूज़र मैनुअल',
    titleEn: 'Teacher & Staff User Manual',
    fileName: 'MMPS_Teacher_User_Manual_Hindi_English',
    subtitleHi: 'वेबसाइट लिंक, Chrome लॉगिन, प्रोफ़ाइल एडिट, फोटो व पासवर्ड बदलाव, मासिक उपस्थिति, अवकाश व सभी मॉड्यूल्स गाइड',
    badgeBg: 'bg-[#047857] text-white',
    headerGradient: 'from-[#064E3B] via-[#047857] to-[#0D9488]',
    totalPages: 3,
  },
  STUDENT: {
    titleHi: 'Student & Parent यूज़र मैनुअल',
    titleEn: 'Student & Parent User Manual',
    fileName: 'MMPS_Student_Parent_User_Manual_Hindi_English',
    subtitleHi: 'वेबसाइट लिंक, Chrome लॉगिन, छात्र प्रोफ़ाइल व फोटो बदलाव, पासवर्ड बदलें, उपस्थिति, फीस रसीद, एडमिट/रिपोर्ट कार्ड व गृहकार्य गाइड',
    badgeBg: 'bg-[#0018A8] text-white',
    headerGradient: 'from-[#0B1D51] via-[#1D4ED8] to-[#0284C7]',
    totalPages: 3,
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
                      ? '1. Admin Manual (4 Pages)'
                      : r === 'TEACHER'
                      ? '2. Teacher Manual (3 Pages)'
                      : '3. Student / Parent Manual (3 Pages)'}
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

              {/* Helpful Security Note Box */}
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[10px] text-amber-950 leading-snug">
                <strong>महत्वपूर्ण सुरक्षा सुझाव (Security Tip):</strong> अपना लॉगिन पासवर्ड/PIN किसी अनजान व्यक्ति से साझा न करें। यदि आप किसी साझा कंप्यूटर या दूसरे के मोबाइल पर लॉगिन करते हैं, तो काम समाप्त होने के बाद ऊपर दाईं ओर लाल <strong>Logout (लॉगआउट)</strong> बटन ज़रूर दबाएं।
              </div>
            </ManualPageShell>

            {/* ==============================================================
                ROLE-SPECIFIC REMAINING PAGES (ALL OTHER MODULES)
               ============================================================== */}
            {activeRole === 'ADMIN' && (
              <>
                {/* ADMIN PAGE 3: Core Daily Operations Modules */}
                <ManualPageShell
                  pageNum={3}
                  totalPages={4}
                  role="ADMIN"
                  sectionTitle="Step 6: Core Daily Admin Modules"
                  schoolName={schoolName}
                  schoolAddress={schoolAddress}
                  schoolPhone={schoolPhone}
                  schoolLogo={schoolLogo}
                  websiteUrl={websiteUrl}
                >
                  <div className="space-y-2.5">
                    <div className="border-b border-slate-200 pb-1">
                      <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                        चरण 6: Admin के मुख्य दैनिक मॉड्यूल्स का उपयोग (Core Daily ERP Modules)
                      </h2>
                    </div>

                    <ShotAdminCoreModules />

                    <div className="grid grid-cols-1 gap-2.5 pt-1">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11.5px] font-black text-[#0B1D51]">
                          1. Executive Dashboard व 5-in-1 Smart Hub (मुख्य डैशबोर्ड व स्मार्ट टूल्स)
                        </div>
                        <p className="text-[10px] text-slate-700 leading-snug">
                          लॉगिन करते ही कुल छात्र, आज की उपस्थिति, आज का फीस कलेक्शन व बकाया का लाइव सारांश दिखता है। <strong>Smart Hub</strong> में एक ही जगह <strong>Family/Sibling Fee, 1-Click 6 Certificates, द्विभाषी Question Paper Maker, QR Gate Pass</strong> और <strong>1-Click WhatsApp Center</strong> मिलते हैं।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11.5px] font-black text-[#0284C7]">
                          2. Students (छात्र प्रबंधन — Directory, Bulk Edit, Siblings, Online Admissions, Promotion)
                        </div>
                        <ul className="space-y-1">
                          <CheckBullet>
                            <strong>नया प्रवेश / एडिट:</strong> "+ Add Student" से नया छात्र जोड़ें या किसी भी छात्र पर क्लिक कर फोटो, आधार, समग्र ID, गाँव व फीस ग्रुप बदलें।
                          </CheckBullet>
                          <CheckBullet>
                            <strong>Bulk Edit व Siblings Linker:</strong> पूरी कक्षा का डेटा एक साथ एक्सेल-जैसी टेबल में सुधारें और सगे भाई-बहनों को आपस में लिंक करें।
                          </CheckBullet>
                          <CheckBullet>
                            <strong>Online Admissions व Promotion:</strong> वेबसाइट से आए ऑनलाइन फॉर्म को 1 क्लिक में एडमिशन दें और नए सत्र में बच्चों को अगली कक्षा में प्रमोट करें।
                          </CheckBullet>
                        </ul>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11.5px] font-black text-[#059669]">
                          3. Smart Attendance (दैनिक उपस्थिति, Staff Half-Day/Late/Reason, Holidays व Auto 75%–90%)
                        </div>
                        <ul className="space-y-1">
                          <CheckBullet>
                            <strong>Class Register व QR Scanner:</strong> पूरे महीने के 1–31 दिन की टेबल में P/A/L लगाएं या QR ID कार्ड स्कैन कर तुरंत हाजिरी लगाएं।
                          </CheckBullet>
                          <CheckBullet>
                            <strong>Staff Attendance:</strong> शिक्षकों के लिए <strong>Present, Absent, Half Day (HD), Late (Lt)</strong> व <strong>Leave</strong> चुनें और अनुपस्थिति का <strong>कारण (Reason)</strong> लिखें (जो शिक्षक के पोर्टल पर भी दिखेगा)।
                          </CheckBullet>
                          <CheckBullet>
                            <strong>Holiday Calendar व Auto 75%–90%:</strong> छुट्टियाँ सेट करें और <strong>Auto 75%–90%</strong> से रविवार व छुट्टियाँ छोड़कर सभी छात्रों या किसी कक्षा की ऑटो उपस्थिति 1 क्लिक में जनरेट करें।
                          </CheckBullet>
                        </ul>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11.5px] font-black text-[#B45309]">
                          4. Finance (फीस काउंटर, भाई-बहन संयुक्त रसीद, भुगतान नोट/हिसाब) व School Accounts (पासबुक)
                        </div>
                        <ul className="space-y-1">
                          <CheckBullet>
                            <strong>Smart Fee Counter व Siblings Receipt:</strong> छात्र चुनें, जमा राशि डालें और नीचे दिए <strong>"भुगतान नोट / अभिभावक का पूरा हिसाब"</strong> बॉक्स में भुगतान का स्थान, समय व व्यक्ति का नाम लिखें — यह PDF रसीद व WhatsApp संदेश के अंत में साफ प्रिंट होगा।
                          </CheckBullet>
                          <CheckBullet>
                            <strong>Village × Class Fee Matrix, Dues, Expenses व Payroll:</strong> गाँव व कक्षा अनुसार फीस दरें सेट करें, बकाया सूची देखें, स्कूल खर्च व स्टाफ वेतन (Salary Slip) बनाएं तथा <strong>Accounts Passbook</strong> में कुल आय-व्यय व मासिक लाभ-हानि देखें।
                          </CheckBullet>
                        </ul>
                      </div>
                    </div>
                  </div>
                </ManualPageShell>

                {/* ADMIN PAGE 4: Academic, Documents, Govt Registers, Excel Reports & Promotion */}
                <ManualPageShell
                  pageNum={4}
                  totalPages={4}
                  role="ADMIN"
                  sectionTitle="Step 7: Exams, Docs, Govt & Promotion"
                  schoolName={schoolName}
                  schoolAddress={schoolAddress}
                  schoolPhone={schoolPhone}
                  schoolLogo={schoolLogo}
                  websiteUrl={websiteUrl}
                >
                  <div className="space-y-2.5">
                    <div className="border-b border-slate-200 pb-1">
                      <h2 className="text-[13.5px] font-black text-[#0B1D51]">
                        चरण 7: परीक्षा, दस्तावेज़, म.प्र. शासकीय पंजी, रंगीन Excel रिपोर्ट्स व सोशल मीडिया प्रचार
                      </h2>
                    </div>

                    <ShotAdminAdvancedModules />

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#6D28D9]">
                          5. Exams & Results (परीक्षा व प्रगति पत्रक)
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          <strong>Exam Master</strong> में परीक्षा बनाएं → <strong>Date Sheet व Admit Card</strong> प्रिंट करें → <strong>Seating Plan</strong> निकालें → <strong>Marks Entry</strong> में विषयवार अंक भरें → 1 क्लिक में <strong>Report Cards व Toppers Merit List</strong> (PDF/Print) तैयार करें।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#0B1D51]">
                          6. Faculty, Academics & Operations
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          <strong>Faculty:</strong> स्टाफ जोड़ें व लॉगिन दें। <strong>Academics:</strong> सेशन, कक्षा/विषय, साप्ताहिक Timetable, Homework (PDF/JPG), Syllabus व PTM। <strong>Operations:</strong> द्विभाषी Notices, बस रूट (Transport), Library, Leave Approval, Visitor Gate Pass व Inventory।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#BE123C]">
                          7. Pro Documents Studio (ID Card, Report Card, TC, 16 Certificates)
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          कस्टम <strong>ID Card, Report Card, Transfer Certificate (TC), Bonafide, Character, Fee Clearance</strong> आदि 16 प्रमाणपत्र एक छात्र या पूरी कक्षा के लिए एक साथ (1, 2, 3 या 4 प्रति A4) प्रिंट व WhatsApp PDF भेजें।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#047857]">
                          8. MP Govt Registers (म.प्र. शासकीय पंजियाँ)
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          <strong>दाखिल-खारिज पंजी (Panjika-01), TC निर्गमन पंजी (Panjika-02), समग्र/छात्रवृत्ति पंजी, U-DISE+ नामांकन प्रपत्र, RTE 25% प्रतिपूर्ति, RSKMP गोश्वारा</strong> व <strong>BEO/DEO निरीक्षण प्रपत्र</strong> सीधे प्रिंट व Excel में निकालें।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#1D4ED8]">
                          9. Reports (रंगीन प्रिंट-रेडी Excel डाउनलोड)
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          जाति वर्ग, बकाया शुल्क, गाँव-वार, भाई-बहन, उपस्थिति, समग्र/आधार ऑडिट व परीक्षा मेरिट की सभी रिपोर्ट्स <strong>उसी रंगीन डिज़ाइन में Excel (.xlsx)</strong> डाउनलोड होती हैं ताकि रंगीन प्रिंट साफ निकले।
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <div className="text-[11px] font-black text-[#D90429]">
                          10. Website Settings & FB/Instagram Promotion
                        </div>
                        <p className="text-[9.5px] text-slate-700 leading-snug">
                          <strong>Website Settings</strong> से स्कूल वेबसाइट की थीम, एडमिशन बैनर, फोटो गैलरी व नोटिस अपडेट करें। <strong>Promotion Studio</strong> से Facebook/Instagram के लिए HD पोस्टर, एड कॉपी, हैशटैग व Meta Pixel लीड ट्रैकिंग चलाएं।
                        </p>
                      </div>
                    </div>

                    {/* Backup & Cloud Sync Quick Box */}
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 space-y-1">
                      <div className="text-[10.5px] font-black text-emerald-950">
                        Cloud Sync, Backup एवं हेल्पलाइन (Data Safety Checklist)
                      </div>
                      <p className="text-[9.5px] text-emerald-900 leading-snug">
                        आपका पूरा डेटा सुरक्षित रूप से Cloud से सिंक होता है। किसी भी बड़े अपडेट के बाद ऊपर दिए <strong>Backup / Export</strong> विकल्प से लोकल बैकअप भी रखा जा सकता है। नए शिक्षकों व अभिभावकों को ऊपर दिए <strong>Teacher PDF</strong> व <strong>Student PDF</strong> मैनुअल WhatsApp ग्रुप में भेजें।
                      </p>
                    </div>
                  </div>
                </ManualPageShell>
              </>
            )}

            {activeRole === 'TEACHER' && (
              <ManualPageShell
                pageNum={3}
                totalPages={3}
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
            )}

            {activeRole === 'STUDENT' && (
              <ManualPageShell
                pageNum={3}
                totalPages={3}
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
                      चरण 6: उपस्थिति (Attendance %) एवं फीस खाता व रसीद प्रिंट (Fees & Receipts)
                    </h2>
                  </div>

                  <ShotStudentAttendanceAndFees />

                  <ul className="space-y-1.5">
                    <CheckBullet>
                      <strong>Tab 2 — उपस्थिति व प्रतिशत (%):</strong> यहाँ छात्र की कुल उपस्थिति (Present), अनुपस्थिति (Absent), कुल प्रतिशत (%) तथा <strong>मासिक (Month-wise) व तारीखवार दैनिक रजिस्टर</strong> देख सकते हैं।
                    </CheckBullet>
                    <CheckBullet>
                      <strong>Tab 3 — फीस खाता व रसीदें (Fees & Receipts):</strong> कुल वार्षिक फीस, अब तक जमा राशि और शेष बकाया (Pending Dues) स्पष्ट दिखता है। किसी भी जमा रसीद पर क्लिक कर <strong>Print / PDF डाउनलोड</strong> करें — रसीद के नीचे <strong>भुगतान नोट / पूरा हिसाब</strong> भी दिखेगा।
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
                        Tab 4 व 5: परीक्षा प्रवेश पत्र व प्रगति पत्रक (Admit & Report Card)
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
