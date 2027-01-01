import React from 'react';
import {
  Bus,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  FileText,
  Globe,
  IndianRupee,
  KeyRound,
  Lock,
  MapPin,
  Moon,
  Move,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  User,
  Users,
} from 'lucide-react';

export type ManualRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

interface CommonShotProps {
  websiteUrl: string;
  schoolName: string;
  schoolLogo: string;
  role: ManualRole;
}

const CalloutPin: React.FC<{ num: string | number; className?: string }> = ({ num, className = '' }) => (
  <span
    className={`inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#D90429] text-white text-[10px] font-black shadow-sm border border-white shrink-0 ${className}`}
  >
    {num}
  </span>
);

/**
 * Screenshot 1: Copy Full School Website Link from WhatsApp/SMS -> Open Google Chrome -> Paste & Go
 */
export const ShotCopyPasteChrome: React.FC<{ websiteUrl: string; schoolName: string }> = ({
  websiteUrl,
  schoolName,
}) => {
  const shortHost = websiteUrl.replace(/^https?:\/\//i, '');
  return (
    <div className="grid grid-cols-12 gap-2.5">
      {/* Left: Mobile WhatsApp / SMS Copy Link */}
      <div className="col-span-5 rounded-xl border border-slate-300 bg-slate-900 p-2 shadow-xs">
        <div className="flex items-center justify-between px-1.5 pb-1 text-[9px] text-slate-300 font-mono">
          <span>9:30 AM</span>
          <span className="font-bold text-emerald-300">WhatsApp / SMS</span>
          <span>5G 100%</span>
        </div>
        <div className="rounded-lg bg-[#ECE5DD] p-2 space-y-2">
          <div className="bg-[#075E54] text-white rounded-md px-2 py-1 text-[9px] font-bold flex items-center gap-1.5">
            <Smartphone className="w-3 h-3 text-emerald-200" />
            <span className="truncate">{schoolName} Official Group</span>
          </div>
          <div className="bg-white rounded-lg p-2 border border-slate-200 shadow-2xs space-y-1.5 relative">
            <div className="text-[9px] font-bold text-slate-800 leading-tight">
              नमस्ते! स्कूल पोर्टल खोलने के लिए नीचे दिया गया लिंक कॉपी करें:
            </div>
            <div className="p-1.5 rounded bg-blue-50 border border-blue-300 text-[8.5px] font-mono text-[#0018A8] break-all leading-tight flex items-start gap-1">
              <CalloutPin num={1} />
              <span>{websiteUrl}</span>
            </div>
            <div className="flex items-center justify-end gap-1 pt-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-white text-[8.5px] font-bold">
                <Copy className="w-2.5 h-2.5 text-amber-300" />
                Copy Link (लिंक कॉपी करें)
              </span>
            </div>
          </div>
          <div className="text-[8px] font-semibold text-slate-700 text-center bg-amber-100/90 border border-amber-300 rounded px-1.5 py-1">
            लिंक पर 2 सेकंड दबाकर रखें (Long Press) → <strong>Copy</strong> चुनें
          </div>
        </div>
      </div>

      {/* Right: Google Chrome Address Bar Paste & Go */}
      <div className="col-span-7 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs flex flex-col">
        {/* Chrome Tab Strip */}
        <div className="bg-slate-200 px-2.5 pt-1.5 pb-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <div className="ml-1.5 bg-white rounded-t-md px-2.5 py-0.5 text-[9px] font-bold text-slate-800 flex items-center gap-1 border border-b-0 border-slate-300">
              <Globe className="w-3 h-3 text-[#0018A8]" />
              <span>Google Chrome — New Tab</span>
            </div>
          </div>
          <span className="text-[8.5px] font-bold text-slate-600">Chrome Browser</span>
        </div>

        {/* Chrome Address Bar */}
        <div className="bg-white border-b border-slate-200 px-2.5 py-2 space-y-2">
          <div className="flex items-center gap-1.5">
            <CalloutPin num={2} />
            <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-100 border-2 border-[#0018A8] text-[9px] font-mono text-slate-900">
              <Lock className="w-3 h-3 text-emerald-700 shrink-0" />
              <span className="truncate font-bold">{shortHost}</span>
            </div>
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0018A8] text-white text-[9px] font-extrabold shrink-0">
              <CalloutPin num={3} className="w-4 h-4 text-[8px]" />
              <span>Go / Enter ↵</span>
            </div>
          </div>

          {/* Paste Popup Bubble */}
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-blue-50 border border-blue-200 text-[8.5px] text-blue-950">
            <span>
              <strong>Paste करें:</strong> Chrome के ऊपर वाले Search/Address Box में क्लिक करें → <strong>Paste</strong> दबाएं → <strong>Enter / Go</strong> करें।
            </span>
          </div>
        </div>

        {/* Chrome Install App / Home Screen Tip */}
        <div className="p-2.5 bg-slate-50 flex-1 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-2">
            <div className="flex items-center gap-2">
              <CalloutPin num={4} />
              <div>
                <div className="text-[9.5px] font-extrabold text-[#0B1D51]">
                  मोबाइल में App की तरह सेव करें (Install App / Add to Home Screen)
                </div>
                <div className="text-[8.5px] text-slate-600">
                  वेबसाइट खुलने के बाद ऊपर दाईं ओर <strong>⋮ (3 Dots) → Add to Home screen</strong> या <strong>Install App</strong> बटन दबाएं।
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[8px] font-bold">
            <div className="bg-emerald-50 border border-emerald-200 rounded p-1 text-emerald-900">
              1. लिंक कॉपी करें
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded p-1 text-[#0018A8]">
              2. Chrome में Paste करें
            </div>
            <div className="bg-amber-50 border border-amber-300 rounded p-1 text-amber-950">
              3. वेबसाइट खुल जाएगी
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Screenshot 2: Official School Website -> Portal Login Screen (Tailored per Role)
 */
export const ShotWebsiteAndLogin: React.FC<CommonShotProps> = ({
  websiteUrl,
  schoolName,
  schoolLogo,
  role,
}) => {
  const roleConfig =
    role === 'ADMIN'
      ? {
          tabLabel: 'Admin / Principal',
          idLabel: 'Admin Login ID / Email',
          idValue: 'mmps55864@gmail.com',
          pwdLabel: 'Security PIN (पिन कोड)',
          pwdValue: '••••••',
          btnLabel: 'Sign In to Admin ERP',
          hint: 'पिन भूलने पर नीचे "Forgot / Reset PIN" से रीसेट करें',
          accent: 'bg-[#0B1D51]',
        }
      : role === 'TEACHER'
      ? {
          tabLabel: 'Teacher / Staff',
          idLabel: 'Registered Mobile No / Employee ID',
          idValue: '98260XXXXX (10-digit Mobile)',
          pwdLabel: 'Portal Password (डिफ़ॉल्ट: Mmps@123)',
          pwdValue: '••••••••',
          btnLabel: 'Sign In to Teacher Portal',
          hint: 'पासवर्ड भूलने पर "Forgot Password (Mobile OTP)" उपयोग करें',
          accent: 'bg-[#047857]',
        }
      : {
          tabLabel: 'Student / Parent',
          idLabel: 'Registered Mobile No / Admission No',
          idValue: '98260XXXXX या Admission No.',
          pwdLabel: 'Portal Password (डिफ़ॉल्ट: Mmps@123)',
          pwdValue: '••••••••',
          btnLabel: 'Sign In to Student Portal',
          hint: 'पहली बार लॉगिन के बाद अपना पासवर्ड बदलना सुरक्षित रहता है',
          accent: 'bg-[#0018A8]',
        };

  return (
    <div className="grid grid-cols-12 gap-2.5">
      {/* Left: Public Website Top Banner + Portal Login CTA */}
      <div className="col-span-5 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs flex flex-col">
        <div className="bg-slate-100 border-b border-slate-200 px-2 py-1 text-[8px] font-mono text-slate-600 truncate">
          🔒 {websiteUrl}
        </div>
        <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white px-2.5 py-2 flex items-center gap-2">
          <img
            src={schoolLogo}
            alt="School Logo"
            className="w-8 h-8 rounded-full bg-white p-0.5 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[9.5px] font-black leading-tight truncate">{schoolName}</div>
            <div className="text-[7.5px] text-amber-200 truncate">Nagora, Badnawar, Dist. Dhar (M.P.) - 454001</div>
          </div>
        </div>
        <div className="p-2.5 space-y-2 flex-1 bg-slate-50">
          <div className="text-[8.5px] font-bold text-slate-700">
            होमपेज पर ऊपर दाईं ओर या नीचे दिए 3 लॉगिन बॉक्स में से अपना पोर्टल चुनें:
          </div>
          <div className="flex items-center gap-1.5">
            <CalloutPin num={1} />
            <div className="flex-1 bg-[#D90429] text-white rounded-md px-2 py-1 text-[8.5px] font-extrabold text-center shadow-2xs">
              🔐 ERP पोर्टल लॉगिन (Portal Login)
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1 pt-1">
            {(['STUDENT', 'TEACHER', 'ADMIN'] as ManualRole[]).map((r) => {
              const active = r === role;
              return (
                <div
                  key={r}
                  className={`rounded-md p-1.5 text-center border text-[7.5px] font-extrabold ${
                    active
                      ? 'bg-[#0018A8] text-white border-[#0018A8] ring-2 ring-amber-400'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {r === 'STUDENT' ? 'Student' : r === 'TEACHER' ? 'Teacher' : 'Admin'}
                  {active && <div className="text-[7px] text-amber-300 mt-0.5">✓ चुनें</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Exact Login Screen Card */}
      <div className="col-span-7 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
        <div className="h-1.5 bg-gradient-to-r from-[#D90429] via-[#7B0D69] to-[#0018A8]" />
        <div className="p-2.5 space-y-2">
          {/* 3 Role Tabs */}
          <div className="flex items-center gap-1.5">
            <CalloutPin num={2} />
            <div className="flex-1 grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
              {(['STUDENT', 'TEACHER', 'ADMIN'] as ManualRole[]).map((r) => (
                <div
                  key={r}
                  className={`text-center py-1 rounded text-[8.5px] font-extrabold ${
                    r === role ? `${roleConfig.accent} text-white shadow-2xs` : 'text-slate-600'
                  }`}
                >
                  {r === 'STUDENT' ? 'Student / Parent' : r === 'TEACHER' ? 'Teacher' : 'Admin'}
                </div>
              ))}
            </div>
          </div>

          {/* Login Inputs */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex items-center gap-1 text-[8px] font-bold text-slate-700 mb-0.5">
                <CalloutPin num={3} className="w-4 h-4 text-[8px]" />
                <span>{roleConfig.idLabel}</span>
              </div>
              <div className="px-2 py-1.5 rounded-md border border-slate-300 bg-slate-50 text-[8.5px] font-mono text-slate-900">
                {roleConfig.idValue}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-[8px] font-bold text-slate-700 mb-0.5">
                <CalloutPin num={4} className="w-4 h-4 text-[8px]" />
                <span>{roleConfig.pwdLabel}</span>
              </div>
              <div className="px-2 py-1.5 rounded-md border border-slate-300 bg-slate-50 text-[8.5px] font-mono text-slate-900">
                {roleConfig.pwdValue}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="text-[8px] text-slate-600 font-semibold">{roleConfig.hint}</div>
            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-[9px] font-extrabold shrink-0 ${roleConfig.accent}`}>
              <CalloutPin num={5} className="w-4 h-4 text-[8px]" />
              <span>{roleConfig.btnLabel}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Screenshot 3: Profile Edit & Photo Change (Role-Specific Visual UI)
 */
export const ShotProfileAndPhoto: React.FC<{ role: ManualRole; schoolLogo: string }> = ({
  role,
  schoolLogo,
}) => {
  if (role === 'ADMIN') {
    return (
      <div className="rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
        <div className="bg-[#0B1D51] text-white px-3 py-1.5 text-[9.5px] font-extrabold flex items-center justify-between">
          <span>Admin Center & Website Settings — स्कूल प्रोफ़ाइल, लोगो व प्राचार्य फोटो अपडेट</span>
          <span className="text-amber-300 font-mono text-[8.5px]">Sidebar → Admin Center / Website</span>
        </div>
        <div className="p-3 grid grid-cols-12 gap-3 bg-slate-50">
          <div className="col-span-5 bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative">
                <img
                  src={schoolLogo}
                  alt="School Crest"
                  className="w-12 h-12 rounded-lg border border-slate-300 bg-white p-1 object-contain"
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#D90429] text-white flex items-center justify-center border border-white">
                  <Camera className="w-3 h-3" />
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-[9px] font-extrabold text-[#0B1D51]">
                  <CalloutPin num={1} className="w-4 h-4 text-[8px]" />
                  <span>Logo / Principal Photo बदलें</span>
                </div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[8px] font-bold text-[#0018A8]">
                  <Upload className="w-2.5 h-2.5" />
                  Upload JPG / PNG Photo
                </div>
              </div>
            </div>
            <div className="text-[8px] text-slate-600">
              <strong>School Logo</strong>, <strong>Principal Signature</strong> व <strong>Banner Photos</strong> अपलोड करते ही सभी रसीद, ID Card व वेबसाइट पर अपडेट हो जाते हैं।
            </div>
          </div>

          <div className="col-span-7 bg-white border border-slate-200 rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-center gap-1 text-[9px] font-extrabold text-[#0B1D51]">
              <CalloutPin num={2} className="w-4 h-4 text-[8px]" />
              <span>विद्यालय विवरण संपादित करें (Edit School Profile)</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[8px]">
              <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
                <div className="text-slate-500">School Name</div>
                <div className="font-bold text-slate-900">Madani Memorial Public School</div>
              </div>
              <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
                <div className="text-slate-500">PIN Code & District</div>
                <div className="font-bold text-slate-900">Nagora, Badnawar, Dhar - 454001</div>
              </div>
              <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
                <div className="text-slate-500">Phone / WhatsApp</div>
                <div className="font-bold text-slate-900">98260-XXXXX</div>
              </div>
              <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
                <div className="text-slate-500">UDISE / DISE Code</div>
                <div className="font-bold text-slate-900">2325021XXXXX</div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-1.5 pt-1">
              <CalloutPin num={3} className="w-4 h-4 text-[8px]" />
              <span className="px-3 py-1 rounded-md bg-emerald-600 text-white text-[8.5px] font-extrabold">
                Save School Profile (Cloud में सेव करें)
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isTeacher = role === 'TEACHER';
  return (
    <div className="rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
      <div
        className={`${
          isTeacher ? 'bg-[#047857]' : 'bg-[#0018A8]'
        } text-white px-3 py-1.5 text-[9.5px] font-extrabold flex items-center justify-between`}
      >
        <span>
          {isTeacher
            ? 'Teacher Portal → 1. प्रोफ़ाइल व फोटो अपडेट (My Profile & Photo)'
            : 'Student Portal → 1.2 मेरी संपूर्ण प्रोफ़ाइल व फोटो (My Profile & Photo)'}
        </span>
        <span className="text-amber-200 font-mono text-[8.5px]">Live Cloud Sync</span>
      </div>
      <div className="p-3 grid grid-cols-12 gap-3 bg-slate-50">
        {/* Left: Avatar with Camera Button */}
        <div className="col-span-5 bg-white border border-slate-200 rounded-lg p-2.5 flex flex-col items-center text-center space-y-2">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 border-2 border-blue-200 flex items-center justify-center text-slate-500">
              <User className="w-9 h-9" />
            </div>
            <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#D90429] text-white flex items-center justify-center border-2 border-white shadow-sm">
              <Camera className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[9px] font-extrabold text-[#0B1D51]">
            <CalloutPin num={1} className="w-4 h-4 text-[8px]" />
            <span>फोटो पर Camera आइकन दबाएं</span>
          </div>
          <div className="text-[8px] text-slate-600 leading-snug">
            मोबाइल गैलरी या कैमरा से पासपोर्ट फोटो चुनें → फोटो अपने-आप क्रॉप व Cloud पर सेव होकर{' '}
            <strong>{isTeacher ? 'स्टाफ प्रोफ़ाइल' : 'डिजिटल ID कार्ड व प्रोफ़ाइल'}</strong> में दिखने लगेगा।
          </div>
        </div>

        {/* Right: Edit Profile Form */}
        <div className="col-span-7 bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-[9px] font-extrabold text-[#0B1D51]">
              <CalloutPin num={2} className="w-4 h-4 text-[8px]" />
              <span>"Edit Profile / प्रोफ़ाइल संपादित करें" बटन दबाएं</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[8px] font-bold text-[#0018A8]">
              ✏️ Edit Profile
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[8px]">
            <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
              <div className="text-slate-500">{isTeacher ? 'Teacher Name & Post' : 'Student & Father Name'}</div>
              <div className="font-bold text-slate-900">
                {isTeacher ? 'श्री राजेश शर्मा (TGT)' : 'अयान खान (पिता: इरफ़ान खान)'}
              </div>
            </div>
            <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
              <div className="text-slate-500">Mobile Number (10-Digit)</div>
              <div className="font-bold text-slate-900">98260-XXXXX</div>
            </div>
            <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
              <div className="text-slate-500">Aadhaar (12-Digit) / Samagra ID</div>
              <div className="font-bold text-slate-900">XXXX-XXXX-4521 / 123456789</div>
            </div>
            <div className="border border-slate-200 rounded px-2 py-1 bg-slate-50">
              <div className="text-slate-500">{isTeacher ? 'Qualification & Address' : 'Village / Address'}</div>
              <div className="font-bold text-slate-900">
                {isTeacher ? 'M.Sc, B.Ed · Nagora' : 'ग्राम नगोरा, तह. बदनावर'}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[7.5px] text-slate-500">
              *यदि एडिट लॉक हो तो Admin Permission से चालू कराएं
            </span>
            <div className="inline-flex items-center gap-1">
              <CalloutPin num={3} className="w-4 h-4 text-[8px]" />
              <span className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[8.5px] font-extrabold">
                Save Changes (सेव करें)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Screenshot 4: Password / PIN Change & Security Controls
 */
export const ShotPasswordChange: React.FC<{ role: ManualRole }> = ({ role }) => {
  const isAdmin = role === 'ADMIN';
  return (
    <div className="grid grid-cols-12 gap-2.5">
      {/* Left: Password / PIN Change Dialog */}
      <div className="col-span-7 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
        <div className="bg-slate-900 text-white px-3 py-1.5 text-[9px] font-extrabold flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-amber-300" />
          <span>
            {isAdmin
              ? 'Admin Center → Security PIN / पासवर्ड बदलें'
              : 'Change Password / पासवर्ड बदलें (My Profile में बटन)'}
          </span>
        </div>
        <div className="p-2.5 space-y-2 bg-slate-50">
          <div className="grid grid-cols-3 gap-1.5 text-[8px]">
            <div className="bg-white border border-slate-300 rounded-md p-1.5">
              <div className="flex items-center gap-1 font-bold text-slate-700 mb-0.5">
                <CalloutPin num={1} className="w-3.5 h-3.5 text-[7.5px]" />
                <span>{isAdmin ? 'Old PIN' : 'पुराना पासवर्ड'}</span>
              </div>
              <div className="font-mono text-slate-500">{isAdmin ? '••••' : 'Mmps@123'}</div>
            </div>
            <div className="bg-white border border-blue-400 rounded-md p-1.5">
              <div className="flex items-center gap-1 font-bold text-[#0018A8] mb-0.5">
                <CalloutPin num={2} className="w-3.5 h-3.5 text-[7.5px]" />
                <span>{isAdmin ? 'New PIN' : 'नया पासवर्ड'}</span>
              </div>
              <div className="font-mono text-slate-900 font-bold">MyPass@2026</div>
            </div>
            <div className="bg-white border border-blue-400 rounded-md p-1.5">
              <div className="flex items-center gap-1 font-bold text-[#0018A8] mb-0.5">
                <CalloutPin num={3} className="w-3.5 h-3.5 text-[7.5px]" />
                <span>Confirm</span>
              </div>
              <div className="font-mono text-slate-900 font-bold">MyPass@2026</div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[8px] text-slate-600">
              {isAdmin
                ? 'कम से कम 4–6 अंकों का मजबूत PIN रखें।'
                : 'कम से कम 6 अक्षर (अक्षर + अंक) का सुरक्षित पासवर्ड बनाएं।'}
            </span>
            <div className="inline-flex items-center gap-1">
              <CalloutPin num={4} className="w-4 h-4 text-[8px]" />
              <span className="px-2.5 py-1 rounded-md bg-[#0018A8] text-white text-[8.5px] font-extrabold">
                Update Password ✓
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Extra Role-Specific Security/Feature Panel */}
      <div className="col-span-5 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs flex flex-col">
        <div className="bg-amber-100 border-b border-amber-300 px-2.5 py-1.5 text-[9px] font-extrabold text-amber-950 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-800" />
          <span>
            {isAdmin
              ? 'Role Permissions & Access Control'
              : role === 'TEACHER'
              ? 'Forgot Password (Mobile OTP)'
              : 'Family / Sibling Switcher & QR ID'}
          </span>
        </div>
        <div className="p-2.5 text-[8.5px] text-slate-700 space-y-1.5 flex-1">
          {isAdmin ? (
            <>
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-2 py-1">
                <span className="font-bold">Teacher Module Access</span>
                <span className="text-emerald-700 font-black">ON / OFF</span>
              </div>
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-2 py-1">
                <span className="font-bold">Allow Photo & Profile Edit</span>
                <span className="text-emerald-700 font-black">Toggle</span>
              </div>
              <div className="text-[7.5px] text-slate-600">
                Admin Center से आप तय कर सकते हैं कि Teacher/Student कौन-से मॉड्यूल और एडिट विकल्प देख सकें।
              </div>
            </>
          ) : role === 'TEACHER' ? (
            <>
              <div className="font-bold text-slate-900">पासवर्ड भूल जाने पर क्या करें?</div>
              <div className="text-[8px] leading-snug">
                1. लॉगिन स्क्रीन पर <strong>Forgot Password</strong> चुनें।
                <br />
                2. अपना रजिस्टर्ड 10 अंकों का मोबाइल नंबर डालें।
                <br />
                3. <strong>6-अंकों का Verification Code</strong> प्राप्त कर तुरंत नया पासवर्ड सेट करें।
              </div>
            </>
          ) : (
            <>
              <div className="font-bold text-slate-900">एक ही मोबाइल से सभी भाई-बहन देखें!</div>
              <div className="text-[8px] leading-snug">
                यदि एक ही अभिभावक के 2 या अधिक बच्चे स्कूल में पढ़ते हैं, तो ऊपर दिए{' '}
                <strong>"Switch Child / भाई-बहन बदलें"</strong> बटन से बिना लॉगआउट किए सभी बच्चों की फीस व रिपोर्ट देखें।
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Admin Modules Collage 1: Students, Attendance (Auto 75-90%), Finance & Fee Receipt Note
 */
export const ShotAdminCoreModules: React.FC = () => (
  <div className="grid grid-cols-3 gap-2">
    {/* Card 1: Students */}
    <div className="rounded-lg border border-sky-300 bg-white overflow-hidden">
      <div className="bg-[#0284C7] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <Users className="w-3 h-3" />
        <span>Students & Admissions</span>
      </div>
      <div className="p-2 space-y-1.5 text-[7.5px]">
        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-slate-500">
          <Search className="w-2.5 h-2.5" /> Search Name / Mobile / SR No...
        </div>
        <div className="space-y-0.5 font-semibold text-slate-800">
          <div className="flex justify-between bg-sky-50 px-1.5 py-0.5 rounded">
            <span>1. Add / Edit Student</span>
            <span className="text-sky-700">✓</span>
          </div>
          <div className="flex justify-between bg-slate-50 px-1.5 py-0.5 rounded">
            <span>2. Bulk Edit Table</span>
            <span className="text-sky-700">✓</span>
          </div>
          <div className="flex justify-between bg-slate-50 px-1.5 py-0.5 rounded">
            <span>3. Siblings Linker</span>
            <span className="text-sky-700">✓</span>
          </div>
          <div className="flex justify-between bg-slate-50 px-1.5 py-0.5 rounded">
            <span>4. Online Admissions</span>
            <span className="text-sky-700">✓</span>
          </div>
        </div>
      </div>
    </div>

    {/* Card 2: Attendance */}
    <div className="rounded-lg border border-emerald-300 bg-white overflow-hidden">
      <div className="bg-[#059669] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <CheckCircle2 className="w-3 h-3" />
        <span>Attendance & Auto 75–90%</span>
      </div>
      <div className="p-2 space-y-1.5 text-[7.5px]">
        <div className="grid grid-cols-6 gap-0.5 text-center font-mono font-bold text-[7px]">
          <span className="bg-emerald-100 text-emerald-900 rounded py-0.5">P</span>
          <span className="bg-rose-100 text-rose-900 rounded py-0.5">A</span>
          <span className="bg-purple-100 text-purple-900 rounded py-0.5">HD</span>
          <span className="bg-amber-100 text-amber-900 rounded py-0.5">Lt</span>
          <span className="bg-sky-100 text-sky-900 rounded py-0.5">L</span>
          <span className="bg-slate-200 text-slate-600 rounded py-0.5">SUN</span>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded p-1 text-indigo-950 font-bold">
          ⚡ Auto 75%–90% Generator
          <div className="text-[7px] font-normal text-indigo-800">रविवार व छुट्टियां छोड़कर ऑटो उपस्थिति</div>
        </div>
        <div className="text-[7px] text-slate-600">
          QR स्कैनर · स्टाफ उपस्थिति (कारण सहित) · अवकाश कैलेंडर
        </div>
      </div>
    </div>

    {/* Card 3: Finance */}
    <div className="rounded-lg border border-amber-300 bg-white overflow-hidden">
      <div className="bg-[#B45309] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <IndianRupee className="w-3 h-3" />
        <span>Fees & Combined Receipt</span>
      </div>
      <div className="p-2 space-y-1 text-[7.5px]">
        <div className="flex justify-between font-bold text-slate-800 border-b border-slate-200 pb-0.5">
          <span>रसीद क्र.: REC-1042</span>
          <span className="text-emerald-700 font-mono">₹4,500</span>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded p-1 text-[7px] text-amber-950">
          <strong>भुगतान नोट / पूरा हिसाब:</strong> पिताजी द्वारा नकद ₹4,500 ऑफिस में जमा।
        </div>
        <div className="flex gap-1 pt-0.5">
          <span className="flex-1 text-center bg-[#0018A8] text-white rounded py-0.5 font-bold">Print PDF</span>
          <span className="flex-1 text-center bg-emerald-600 text-white rounded py-0.5 font-bold">WhatsApp</span>
        </div>
      </div>
    </div>
  </div>
);

/**
 * Admin Modules Collage 2: Exams, Pro Documents & MP Govt Registers, Colorful Excel & FB/Insta Ads
 */
export const ShotAdminAdvancedModules: React.FC = () => (
  <div className="grid grid-cols-3 gap-2">
    <div className="rounded-lg border border-purple-300 bg-white overflow-hidden">
      <div className="bg-[#6D28D9] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <FileText className="w-3 h-3" />
        <span>Exams & Report Cards</span>
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">1. Exam Master & Date Sheet</div>
        <div>2. Admit Cards & Seating Plan</div>
        <div>3. Marks Entry Sheet (कक्षावार)</div>
        <div className="bg-purple-50 border border-purple-200 rounded px-1.5 py-0.5 font-bold text-purple-900">
          4. Report Card & Toppers Merit PDF
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-rose-300 bg-white overflow-hidden">
      <div className="bg-[#BE123C] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <Printer className="w-3 h-3" />
        <span>Pro Docs & MP Registers</span>
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• ID Card, TC & 16 Certificates</div>
        <div>• दाखिल-खारिज पंजी (Panjika-01)</div>
        <div>• U-DISE+, RTE 25% & RSKMP</div>
        <div className="bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5 font-bold text-rose-900">
          • 1-Click Bulk Class PDF / Print
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-indigo-300 bg-white overflow-hidden">
      <div className="bg-[#1D4ED8] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <FileSpreadsheet className="w-3 h-3" />
        <span>Excel Reports & FB/IG Ads</span>
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• Color Print-Ready Excel (.xlsx)</div>
        <div>• Passbook (Income & Expense)</div>
        <div>• Website Themes & Notices</div>
        <div className="bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 font-bold text-[#0018A8]">
          • HD FB/Instagram Ad Poster Studio
        </div>
      </div>
    </div>
  </div>
);

/**
 * Teacher Screenshot: Monthly Daily Attendance Calendar + Absent Leave Reason + Leave Application
 */
export const ShotTeacherAttendanceAndLeave: React.FC = () => (
  <div className="grid grid-cols-12 gap-2.5">
    {/* Full Month Calendar with P / A / HD / Lt + Reason */}
    <div className="col-span-7 rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#047857] text-white px-2.5 py-1.5 text-[9px] font-extrabold flex items-center justify-between">
        <span>मेरी मासिक दैनिक उपस्थिति (My Monthly Attendance Calendar)</span>
        <span className="bg-white/20 px-1.5 py-0.5 rounded text-[8px]">Excel / Print</span>
      </div>
      <div className="p-2 space-y-1.5">
        <div className="grid grid-cols-7 gap-1 text-center text-[7.5px] font-bold">
          {[
            { d: '01', s: 'P', c: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
            { d: '02', s: 'P', c: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
            { d: '03', s: 'HD', c: 'bg-purple-100 text-purple-900 border-purple-300', r: 'निजी कार्य' },
            { d: '04', s: 'A', c: 'bg-rose-100 text-rose-900 border-rose-300', r: 'बुखार अवकाश' },
            { d: '05', s: 'Lt', c: 'bg-amber-100 text-amber-900 border-amber-300' },
            { d: '06', s: 'SUN', c: 'bg-slate-200 text-slate-600 border-slate-300' },
            { d: '07', s: 'P', c: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
          ].map((box) => (
            <div key={box.d} className={`rounded border p-1 ${box.c}`}>
              <div className="text-[7px] opacity-75">{box.d}</div>
              <div className="font-black text-[9px]">{box.s}</div>
              {box.r && <div className="text-[6px] truncate leading-tight mt-0.5">{box.r}</div>}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 text-[7.5px] bg-slate-50 border border-slate-200 rounded px-2 py-1">
          <span>
            <strong>P</strong>=उपस्थित · <strong>A</strong>=अनुपस्थित · <strong>HD</strong>=Half Day · <strong>Lt</strong>=Late
          </span>
          <span className="text-rose-800 font-bold">बॉक्स में कारण (Reason) भी दिखता है!</span>
        </div>
      </div>
    </div>

    {/* Apply Leave Form */}
    <div className="col-span-5 rounded-xl border border-amber-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#B45309] text-white px-2.5 py-1.5 text-[9px] font-extrabold">
        5. अवकाश आवेदन (Apply Leave)
      </div>
      <div className="p-2 space-y-1.5 text-[8px]">
        <div className="grid grid-cols-2 gap-1">
          <div className="border border-slate-200 rounded px-1.5 py-1 bg-slate-50">
            <div className="text-[7px] text-slate-500">From Date</div>
            <div className="font-mono font-bold">2026-12-24</div>
          </div>
          <div className="border border-slate-200 rounded px-1.5 py-1 bg-slate-50">
            <div className="text-[7px] text-slate-500">To Date</div>
            <div className="font-mono font-bold">2026-12-25</div>
          </div>
        </div>
        <div className="border border-slate-200 rounded px-1.5 py-1 bg-slate-50">
          <div className="text-[7px] text-slate-500">कारण (Reason)</div>
          <div className="font-semibold text-slate-800">पारिवारिक कार्य हेतु 2 दिन का अवकाश</div>
        </div>
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[7px] text-emerald-800 font-bold">WhatsApp Notify ✓</span>
          <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-white text-[8px] font-extrabold">
            Submit Leave
          </span>
        </div>
      </div>
    </div>
  </div>
);

/**
 * Teacher Screenshot 2: Timetable, Salary, Homework & Allowed Modules
 */
export const ShotTeacherAcademicModules: React.FC = () => (
  <div className="grid grid-cols-3 gap-2">
    <div className="rounded-lg border border-blue-300 bg-white overflow-hidden">
      <div className="bg-[#0018A8] text-white px-2 py-1 text-[8.5px] font-extrabold">
        समय-सारणी व वेतन (Salary)
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• दैनिक पीरियड व कक्षा सूची</div>
        <div>• मासिक वेतन रिकॉर्ड (Paid/Due)</div>
        <div className="bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 font-bold text-emerald-900">
          • Salary Slip Print / Download
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-emerald-300 bg-white overflow-hidden">
      <div className="bg-[#059669] text-white px-2 py-1 text-[8.5px] font-extrabold">
        गृहकार्य व छात्र उपस्थिति
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• कक्षा चुनें → P/A मार्क → Save</div>
        <div>• Homework में PDF/JPG/Word जोड़ें</div>
        <div className="bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 font-bold text-[#0018A8]">
          • सीधे Student Portal पर दिखेगा
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-purple-300 bg-white overflow-hidden">
      <div className="bg-[#6D28D9] text-white px-2 py-1 text-[8.5px] font-extrabold">
        परीक्षा अंक व नोटिस बोर्ड
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• Marks Entry (विषयवार अंक भरें)</div>
        <div>• Syllabus / Lesson Planner</div>
        <div className="bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 font-bold text-amber-950">
          • स्कूल के आधिकारिक नोटिस पढ़ें
        </div>
      </div>
    </div>
  </div>
);

/**
 * Student Screenshot 1: Attendance % Summary & Fee Ledger + Printable Receipt with Parent Note
 */
export const ShotStudentAttendanceAndFees: React.FC = () => (
  <div className="grid grid-cols-12 gap-2.5">
    <div className="col-span-6 rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#059669] text-white px-2.5 py-1.5 text-[9px] font-extrabold">
        2. उपस्थिति व प्रतिशत (Attendance Summary)
      </div>
      <div className="p-2 space-y-1.5 text-[8px]">
        <div className="grid grid-cols-3 gap-1 text-center">
          <div className="bg-emerald-50 border border-emerald-200 rounded p-1">
            <div className="text-[7px] text-slate-600">उपस्थित (P)</div>
            <div className="font-mono font-black text-emerald-800 text-[10px]">118</div>
          </div>
          <div className="bg-rose-50 border border-rose-200 rounded p-1">
            <div className="text-[7px] text-slate-600">अनुपस्थित (A)</div>
            <div className="font-mono font-black text-rose-800 text-[10px]">19</div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded p-1">
            <div className="text-[7px] text-slate-600">प्रतिशत (%)</div>
            <div className="font-mono font-black text-[#0018A8] text-[10px]">86.1%</div>
          </div>
        </div>
        <div className="text-[7.5px] text-slate-600">
          मासिक सारांश व तारीखवार दैनिक लॉग (P/A/Leave/Holiday) कभी भी देखें।
        </div>
      </div>
    </div>

    <div className="col-span-6 rounded-xl border border-amber-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#B45309] text-white px-2.5 py-1.5 text-[9px] font-extrabold">
        3. फीस खाता व रसीद प्रिंट (Fees & Receipts)
      </div>
      <div className="p-2 space-y-1 text-[8px]">
        <div className="flex justify-between font-mono font-bold bg-slate-50 border border-slate-200 rounded px-2 py-1">
          <span>कुल फीस: ₹8,500</span>
          <span className="text-emerald-700">जमा: ₹6,000</span>
          <span className="text-rose-700">बकाया: ₹2,500</span>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded px-1.5 py-1 text-[7px] text-amber-950">
          <strong>Payment Note / हिसाब:</strong> रसीद के नीचे पूरा भुगतान विवरण दिखता है।
        </div>
        <div className="flex justify-end">
          <span className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[7.5px] font-bold">
            🖨️ Print / Download Fee Receipt PDF
          </span>
        </div>
      </div>
    </div>
  </div>
);

/**
 * Student Screenshot 2: Digital QR ID Card, Admit Card, Report Card & Homework
 */
export const ShotStudentExamsAndHomework: React.FC = () => (
  <div className="grid grid-cols-3 gap-2">
    <div className="rounded-lg border border-blue-300 bg-white overflow-hidden">
      <div className="bg-[#0B1D51] text-white px-2 py-1 text-[8.5px] font-extrabold flex items-center gap-1">
        <QrCode className="w-3 h-3 text-amber-300" />
        <span>Digital QR ID Card</span>
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• छात्र फोटो + QR सत्यापन कोड</div>
        <div>• कक्षा, रोल नं., मोबाइल व पता</div>
        <div className="bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 font-bold text-[#0018A8]">
          • 1-Click Print / Save PDF
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-purple-300 bg-white overflow-hidden">
      <div className="bg-[#6D28D9] text-white px-2 py-1 text-[8.5px] font-extrabold">
        प्रवेश पत्र व प्रगति पत्रक
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• Tab 4: Exam Admit Card & Dates</div>
        <div>• Tab 5: Report Card (अंक व ग्रेड)</div>
        <div className="bg-purple-50 border border-purple-200 rounded px-1.5 py-0.5 font-bold text-purple-900">
          • घर बैठे PDF डाउनलोड / प्रिंट करें
        </div>
      </div>
    </div>

    <div className="rounded-lg border border-emerald-300 bg-white overflow-hidden">
      <div className="bg-[#047857] text-white px-2 py-1 text-[8.5px] font-extrabold">
        गृहकार्य, समय-सारणी व अवकाश
      </div>
      <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
        <div className="font-bold text-slate-900">• दैनिक Homework PDF/JPG डाउनलोड</div>
        <div>• साप्ताहिक कक्षा Timetable</div>
        <div className="bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 font-bold text-emerald-900">
          • ऑनलाइन अवकाश (Leave) भेजें
        </div>
      </div>
    </div>
  </div>
);

/**
 * New Visual Screen A: Day/Dark Mode, Movable Live Calendar Watch & Mobile PWA Install
 */
export const ShotSmartUiAndMobileApp: React.FC<{ role: ManualRole; schoolName: string }> = ({
  role,
  schoolName,
}) => (
  <div className="grid grid-cols-12 gap-2.5">
    {/* Left: Day/Dark Mode + Movable Watch */}
    <div className="col-span-7 rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-slate-900 text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center justify-between">
        <span className="inline-flex items-center gap-1">
          <Moon className="w-3 h-3 text-amber-300" />
          <span>Day / Dark Mode &amp; Movable Live Calendar Watch</span>
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[7.5px] text-amber-200">
          <Sun className="w-2.5 h-2.5" /> Day / Dark
        </span>
      </div>
      <div className="p-2.5 bg-slate-50 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
            <div className="flex items-center gap-1 text-[8px] font-black text-[#0B1D51]">
              <CalloutPin num={1} className="w-3.5 h-3.5 text-[7.5px]" />
              <span>Day / Dark Mode टॉगल</span>
            </div>
            <div className="flex items-center gap-1 text-[7.5px]">
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-300">
                ☀️ Day Mode
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-200 font-bold">
                🌙 Dark Mode
              </span>
            </div>
            <div className="text-[7px] text-slate-600 leading-tight">
              प्रिंट दस्तावेज़ (A4 Sheet) हमेशा साफ सफ़ेद पेज में ही प्रिंट होते हैं।
            </div>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2 space-y-1">
            <div className="flex items-center gap-1 text-[8px] font-black text-[#0018A8]">
              <CalloutPin num={2} className="w-3.5 h-3.5 text-[7.5px]" />
              <span>Movable Live Watch</span>
            </div>
            <div className="rounded bg-white border border-blue-300 px-1.5 py-1 flex items-center justify-between text-[7.5px]">
              <span className="inline-flex items-center gap-1 font-mono font-black text-[#0B1D51]">
                <Move className="w-2.5 h-2.5 text-[#D90429]" />
                10:15:42 AM
              </span>
              <span className="text-[6.5px] font-bold text-slate-500">Drag · Lock · Cal</span>
            </div>
            <div className="text-[7px] text-slate-600 leading-tight">
              माउस/टच से कहीं भी खाली जगह पर सेट, लॉक या मिनीमाइज़ करें।
            </div>
          </div>
        </div>
        {role === 'ADMIN' && (
          <div className="rounded-lg border border-indigo-200 bg-white px-2 py-1.5 flex items-center justify-between text-[7.5px]">
            <span className="font-bold text-[#0B1D51]">
              Sidebar में <strong>Logo Size / Stretch Slider</strong> से स्कूल नाम व लोगो का साइज बड़ा-छोटा करें
            </span>
            <span className="font-mono font-black text-[#0018A8]">80% — 160%</span>
          </div>
        )}
      </div>
    </div>

    {/* Right: Mobile App Install (PWA / Android TWA) */}
    <div className="col-span-5 rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-xs flex flex-col">
      <div className="bg-[#047857] text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center gap-1.5">
        <Smartphone className="w-3.5 h-3.5 text-amber-300" />
        <span>Mobile App (Android &amp; iPhone)</span>
      </div>
      <div className="p-2.5 bg-emerald-50/40 space-y-1.5 text-[7.5px] text-slate-700 flex-1">
        <div className="flex items-center gap-1.5 bg-white border border-emerald-200 rounded-lg p-1.5">
          <CalloutPin num={3} className="w-4 h-4 text-[8px]" />
          <div className="leading-tight">
            <div className="font-black text-slate-900">Chrome → ⋮ → Install App</div>
            <div className="text-[7px] text-slate-600">
              {schoolName} आइकन होम स्क्रीन पर सेव करें
            </div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-1.5 leading-tight">
          <div className="font-bold text-[#0B1D51]">Android Play Store App (TWA):</div>
          <div className="text-[7px] text-slate-600">
            Package: <span className="font-mono font-bold">in.mmpsnagora.www.twa</span> · हर वेब अपडेट अपने-आप ऐप में सिंक!
          </div>
        </div>
      </div>
    </div>
  </div>
);

/**
 * New Visual Screen B: Live Bus GPS Tracking (Driver + Admin + Parent/Student)
 */
export const ShotLiveBusGpsScreen: React.FC<{ role: ManualRole }> = ({ role }) => (
  <div className="grid grid-cols-12 gap-2.5">
    <div className="col-span-7 rounded-xl border border-amber-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#B45309] text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center justify-between">
        <span className="inline-flex items-center gap-1">
          <Bus className="w-3.5 h-3.5 text-amber-200" />
          <span>लाइव स्कूल बस GPS ट्रैकिंग मैप (Real-Time Location)</span>
        </span>
        <span className="font-mono text-[7.5px] text-amber-100">GPS LIVE · 5s Sync</span>
      </div>
      <div className="p-2.5 bg-amber-50/40 space-y-1.5">
        <div className="rounded-lg border border-amber-200 bg-white p-2 flex items-center justify-between gap-2 text-[7.5px]">
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <MapPin className="w-3.5 h-3.5" />
            </span>
            <div>
              <div className="font-black text-slate-900">Bus #01 · Nagora — Badnawar Route</div>
              <div className="text-slate-600">Driver: राजू पाटीदार · 98260-XXXXX · Speed: 32 km/h</div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold shrink-0">
            On Route ✓
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[7.5px]">
          <div className="bg-white border border-slate-200 rounded p-1">
            <div className="text-slate-500">अगला स्टॉप</div>
            <div className="font-bold text-[#0B1D51]">नगोरा चौराहा</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-1">
            <div className="text-slate-500">अनुमानित समय</div>
            <div className="font-mono font-black text-emerald-700">~6 मिनट</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-1">
            <div className="text-slate-500">दिशा / लिंक</div>
            <div className="font-mono font-bold text-[#0018A8]">
              {role === 'ADMIN' ? '?portal=bus_driver' : 'Tab 7 · Live Map'}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div className="col-span-5 rounded-xl border border-blue-300 bg-white overflow-hidden shadow-xs flex flex-col">
      <div className="bg-[#0B1D51] text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-amber-300" />
        <span>
          {role === 'ADMIN'
            ? 'ड्राइवर GPS पोर्टल कैसे चलाएं?'
            : 'अभिभावक बस कैसे ट्रैक करें?'}
        </span>
      </div>
      <div className="p-2.5 text-[7.5px] text-slate-700 space-y-1 flex-1 leading-snug">
        {role === 'ADMIN' ? (
          <>
            <div><strong>1.</strong> Operations → Transport में वाहन व ड्राइवर नंबर जोड़ें।</div>
            <div><strong>2.</strong> ड्राइवर को <span className="font-mono font-bold">/?portal=bus_driver</span> लिंक WhatsApp करें।</div>
            <div><strong>3.</strong> ड्राइवर मोबाइल में GPS ON कर <strong>Start Trip</strong> दबाएगा → Admin व Parents मैप पर लाइव बस देखेंगे।</div>
          </>
        ) : (
          <>
            <div><strong>1.</strong> Student Portal के बाएँ मेनू में <strong>Tab 7: लाइव बस ट्रैकिंग</strong> खोलें।</div>
            <div><strong>2.</strong> अपनी स्कूल बस चुनते ही Google Map पर बस की ताज़ा लोकेशन, स्पीड व स्टॉप दिखेंगे।</div>
            <div><strong>3.</strong> आप सीधे <strong>Call Driver</strong> बटन से ड्राइवर को कॉल भी कर सकते हैं।</div>
          </>
        )}
      </div>
    </div>
  </div>
);

/**
 * New Visual Screen C: Multi-Printing Engine (1/2/4/6/8-Up A4) & Income/Expense Financial Dashboard
 */
export const ShotMultiPrintAndFinanceScreen: React.FC = () => (
  <div className="grid grid-cols-12 gap-2.5">
    <div className="col-span-6 rounded-xl border border-indigo-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-[#0018A8] text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center justify-between">
        <span className="inline-flex items-center gap-1">
          <Printer className="w-3.5 h-3.5 text-amber-300" />
          <span>Multi-Printing Engine (1 से 8 प्रति A4 पेज)</span>
        </span>
        <span className="font-mono text-[7.5px] text-amber-200">Cut Lines ✓</span>
      </div>
      <div className="p-2.5 bg-slate-50 space-y-1.5 text-[7.5px]">
        <div className="flex flex-wrap gap-1 font-mono font-black">
          {['1 / Page', '2 / Page', '4 / Page', '6 / Page', '8 / Page'].map((mode, idx) => (
            <span
              key={mode}
              className={`px-1.5 py-0.5 rounded border ${
                idx === 2
                  ? 'bg-[#D90429] text-white border-[#D90429]'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              {mode}
            </span>
          ))}
        </div>
        <div className="text-slate-700 leading-snug">
          <strong>Student/Staff ID Cards, Admit Cards, Fee Demand Slips, Receipts</strong> व <strong>Reports</strong> को 1 क्लिक में एक ही A4 पेज पर 2, 4, 6 या 8 कॉपी (कैंची की कट-लाइन सहित) प्रिंट या PDF सेव करें — कागज़ व समय दोनों की भारी बचत!
        </div>
      </div>
    </div>

    <div className="col-span-6 rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-xs">
      <div className="bg-emerald-800 text-white px-2.5 py-1.5 text-[8.5px] font-extrabold flex items-center justify-between">
        <span className="inline-flex items-center gap-1">
          <IndianRupee className="w-3.5 h-3.5 text-amber-300" />
          <span>Income &amp; Expenses Financial Dashboard</span>
        </span>
        <span className="font-mono text-[7.5px] text-emerald-200">Glossy Sub-Menus</span>
      </div>
      <div className="p-2.5 bg-emerald-50/40 space-y-1.5 text-[7.5px]">
        <div className="grid grid-cols-3 gap-1 text-center font-mono">
          <div className="bg-white border border-emerald-200 rounded p-1">
            <div className="text-[6.5px] text-slate-500">कुल आय (Income)</div>
            <div className="font-black text-emerald-700">₹12,45,000</div>
          </div>
          <div className="bg-white border border-rose-200 rounded p-1">
            <div className="text-[6.5px] text-slate-500">कुल व्यय (Expense)</div>
            <div className="font-black text-rose-700">₹7,82,400</div>
          </div>
          <div className="bg-white border border-blue-200 rounded p-1">
            <div className="text-[6.5px] text-slate-500">शुद्ध बचत (Net)</div>
            <div className="font-black text-[#0018A8]">₹4,62,600</div>
          </div>
        </div>
        <div className="text-slate-700 leading-snug">
          डबल-साइडेड कैशबुक, ट्रायल बैलेंस, वाउचर, आय-व्यय ग्राफ़ व मल्टी-प्रिंट रिपोर्ट्स — सभी मॉड्यूल में रंगीन ग्लॉसी सब-मेनू टैब्स के साथ।
        </div>
      </div>
    </div>
  </div>
);

export const CheckBullet: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <li className="flex items-start gap-1.5 text-[10.5px] text-slate-800 leading-snug">
    <span className="mt-0.5 w-3.5 h-3.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
      <Check className="w-2.5 h-2.5" />
    </span>
    <span>{children}</span>
  </li>
);
