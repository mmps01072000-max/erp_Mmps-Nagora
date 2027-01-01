import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  Globe,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  Megaphone,
  Printer,
  QrCode,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CheckBullet,
  ShotLiveBusGpsScreen,
  ShotMultiPrintAndFinanceScreen,
  ShotSmartUiAndMobileApp,
} from './ManualVisualScreenshots';

export interface AdminManualShellProps {
  pageNum: number;
  totalPages: number;
  sectionTitle: string;
  children: React.ReactNode;
}

interface AdminManualCompletePagesProps {
  schoolName: string;
  renderPageShell: (props: AdminManualShellProps) => React.ReactNode;
}

const ModuleHeading: React.FC<{
  num: string;
  titleHi: string;
  titleEn: string;
  accentBg: string;
  icon: React.ReactNode;
}> = ({ num, titleHi, titleEn, accentBg, icon }) => (
  <div className="flex items-center justify-between gap-2 border-b-2 border-slate-200 pb-1.5">
    <div className="flex items-center gap-2 min-w-0">
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-white shrink-0 ${accentBg}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-[12.5px] font-black text-[#0B1D51] leading-tight">
          मॉड्यूल {num}: {titleHi}
        </h2>
        <div className="text-[9px] font-bold text-slate-500">{titleEn}</div>
      </div>
    </div>
    <span className="text-[8.5px] font-mono font-bold text-slate-500 shrink-0">
      Admin Sidebar → {num}
    </span>
  </div>
);

const SubTabCard: React.FC<{
  code: string;
  title: string;
  steps: string;
  tone?: string;
}> = ({ code, title, steps, tone = 'border-slate-200 bg-slate-50' }) => (
  <div className={`rounded-lg border p-2.5 space-y-1 ${tone}`}>
    <div className="flex items-center gap-1.5">
      <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-[#0B1D51] text-white text-[8.5px] font-mono font-black shrink-0">
        {code}
      </span>
      <div className="text-[10px] font-extrabold text-[#0B1D51] leading-tight">{title}</div>
    </div>
    <p className="text-[9.5px] text-slate-700 leading-snug">{steps}</p>
  </div>
);

export const AdminManualCompletePages: React.FC<AdminManualCompletePagesProps> = ({
  schoolName,
  renderPageShell,
}) => {
  const TOTAL = 14;

  return (
    <>
      {/* ====================================================================
          PAGE 3: MODULE 1 (DASHBOARD) & MODULE 2 (5-IN-1 SMART ADVANCED HUB)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 3,
        totalPages: TOTAL,
        sectionTitle: 'Module 1 & 2: Dashboard & Smart Hub',
        children: (
          <div className="space-y-3.5">
            {/* Module 1: Dashboard */}
            <div className="space-y-2">
              <ModuleHeading
                num="1"
                titleHi="मुख्य कमांड डैशबोर्ड एवं टॉप बार कंट्रोल"
                titleEn="Executive Dashboard, Quick Actions, Session, Backup & Cloud Sync"
                accentBg="bg-[#D90429]"
                icon={<LayoutDashboard className="w-3.5 h-3.5" />}
              />

              {/* Visual Mockup of Admin Dashboard */}
              <div className="rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
                <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white px-3 py-1.5 text-[9px] font-extrabold flex items-center justify-between">
                  <span>Executive Dashboard — Live School Overview</span>
                  <span className="font-mono text-[8px] text-amber-200">
                    Session: 2026-27 · Cloud Synced ✓ · PC Backup
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 space-y-2">
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="bg-white border border-blue-200 rounded-lg p-1.5">
                      <div className="text-[7.5px] font-bold text-slate-500">कुल छात्र (Students)</div>
                      <div className="text-[12px] font-mono font-black text-[#0018A8]">368</div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded-lg p-1.5">
                      <div className="text-[7.5px] font-bold text-slate-500">आज की उपस्थिति</div>
                      <div className="text-[12px] font-mono font-black text-emerald-700">86.4%</div>
                    </div>
                    <div className="bg-white border border-amber-200 rounded-lg p-1.5">
                      <div className="text-[7.5px] font-bold text-slate-500">आज की फीस जमा</div>
                      <div className="text-[12px] font-mono font-black text-amber-800">₹28,500</div>
                    </div>
                    <div className="bg-white border border-rose-200 rounded-lg p-1.5">
                      <div className="text-[7.5px] font-bold text-slate-500">Pending Leaves</div>
                      <div className="text-[12px] font-mono font-black text-[#D90429]">2 Alert</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 text-[8px] font-extrabold">
                    <span className="px-2 py-0.5 rounded bg-[#D90429] text-white">+ नया प्रवेश</span>
                    <span className="px-2 py-0.5 rounded bg-[#0018A8] text-white">₹ फीस जमा करें</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-700 text-white">✓ उपस्थिति भरें</span>
                    <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-white">परीक्षा / अंक</span>
                    <span className="px-2 py-0.5 rounded bg-amber-600 text-white">नोटिस जारी करें</span>
                    <span className="px-2 py-0.5 rounded bg-purple-700 text-white">दस्तावेज़ प्रिंट</span>
                  </div>
                </div>
              </div>

              <ul className="space-y-1">
                <CheckBullet>
                  <strong>1-Click Quick Shortcuts:</strong> डैशबोर्ड पर बने रंगीन बटन से सीधे <strong>नया प्रवेश, फीस जमा, दैनिक उपस्थिति, परीक्षा, गृहकार्य, स्टाफ व नोटिस</strong> खोलें।
                </CheckBullet>
                <CheckBullet>
                  <strong>Pending Staff Leave Alert Bar:</strong> किसी शिक्षक द्वारा अवकाश आवेदन भेजते ही ऊपर पीली पट्टी में तुरंत सूचना आती है — वहीं से <strong>Approve / Reject</strong> करें।
                </CheckBullet>
                <CheckBullet>
                  <strong>Top Bar Controls:</strong> सबसे ऊपर से <strong>शैक्षणिक सत्र (Session)</strong> बदलें, <strong>हिन्दी/English भाषा</strong> चुनें, <strong>ERP Theme</strong> बदलें, <strong>Cloud Sync</strong> जांचें और <strong>PC Backup (Export/Import JSON)</strong> लें।
                </CheckBullet>
              </ul>
            </div>

            {/* Module 2: 5-in-1 Smart Advanced Hub */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="2"
                titleHi="5-in-1 स्मार्ट एडवांस टूल्स हब (सभी 5 सब-मेनू)"
                titleEn="Smart Advanced Hub — Family Fee, Certificates, Question Paper, QR Gate Pass & WhatsApp"
                accentBg="bg-[#0018A8]"
                icon={<Sparkles className="w-3.5 h-3.5" />}
              />

              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="2.1"
                  title="परिवार व भाई-बहन संयुक्त फीस (Family & Sibling Fee)"
                  steps="अभिभावक का मोबाइल नंबर या नाम खोजें → परिवार के सभी जुड़े बच्चों की कुल फीस व बकाया एक स्क्रीन पर देखें → एक साथ राशि जमा कर संयुक्त रसीद प्रिंट करें।"
                  tone="border-amber-200 bg-amber-50/60"
                />
                <SubTabCard
                  code="2.2"
                  title="1-Click सर्टिफिकेट स्टूडियो (6 Types)"
                  steps="छात्र चुनें → Bonafide, Character, Fee Clearance, DOB, Study या Appreciation सर्टिफिकेट चुनें → तुरंत स्कूल लोगो व हस्ताक्षर सहित A4 PDF प्रिंट करें।"
                  tone="border-blue-200 bg-blue-50/60"
                />
                <SubTabCard
                  code="2.3"
                  title="स्मार्ट द्विभाषी प्रश्न-पत्र निर्माता (Question Paper Maker)"
                  steps="कक्षा, विषय, परीक्षा नाम, समय व पूर्णांक भरें → सेक्शन A/B/C के प्रश्न (हिन्दी/English) जोड़ें → ऑटो-फॉर्मेटेड प्रिंट-रेडी प्रश्न-पत्र PDF तैयार करें।"
                  tone="border-purple-200 bg-purple-50/60"
                />
                <SubTabCard
                  code="2.4"
                  title="QR सत्यापन व डिजिटल गेट-पास (QR Verify & Gate Pass)"
                  steps="किसी भी छात्र का अर्ध-दिवस (Half-Day) या आगंतुक का डिजिटल गेट-पास बनाएं। प्रिंट किए गए QR कोड को स्कैन कर असली प्रमाणपत्र/रसीद की सत्यता जांचें।"
                  tone="border-emerald-200 bg-emerald-50/60"
                />
                <div className="col-span-2">
                  <SubTabCard
                    code="2.5"
                    title="1-Click WhatsApp स्मार्ट केंद्र (WhatsApp Smart Center)"
                    steps="कक्षा या सभी अभिभावकों के लिए तैयार टेम्पलेट (फीस रिमाइंडर, अवकाश सूचना, परीक्षा समय-सारणी, PTM निमंत्रण, अनुपस्थिति अलर्ट) चुनें → हर अभिभावक के नंबर पर 1 क्लिक में व्यक्तिगत WhatsApp संदेश भेजें।"
                    tone="border-green-300 bg-green-50/70"
                  />
                </div>
              </div>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 4: MODULE 3 (STUDENTS MANAGEMENT — ALL 8 SUB-TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 4,
        totalPages: TOTAL,
        sectionTitle: 'Module 3: Students Management (All 8 Tabs)',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="3"
              titleHi="छात्र प्रबंधन प्रणाली (सभी 8 सब-मेनू की पूर्ण गाइड)"
              titleEn="Students Module — Directory, Bulk Edit, Siblings, Online Admissions, WhatsApp, TC, Promotion & Docs"
              accentBg="bg-[#0284C7]"
              icon={<Users className="w-3.5 h-3.5" />}
            />

            {/* Visual UI Screenshot of Students Module */}
            <div className="rounded-xl border border-sky-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-[#0284C7] text-white px-3 py-1.5 text-[9px] font-extrabold flex items-center justify-between">
                <span>Students Module Toolbar — Search · Class Filter · + Add Student · Excel Export</span>
                <span className="font-mono text-[8px] text-sky-100">8 Sub-Tabs</span>
              </div>
              <div className="p-2.5 bg-slate-50 space-y-2">
                <div className="flex flex-wrap gap-1 text-[7.5px] font-extrabold">
                  {[
                    '1. Student Directory',
                    '2. Bulk Edit All',
                    '3. Siblings Linker',
                    '4. Online Admissions',
                    '5. WhatsApp Hub',
                    '6. TC & Certs',
                    '7. Promotion & Roll No',
                    '8. Doc Checklist',
                  ].map((tab, idx) => (
                    <span
                      key={tab}
                      className={`px-2 py-0.5 rounded border ${
                        idx === 0
                          ? 'bg-[#0018A8] text-white border-[#0018A8]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {tab}
                    </span>
                  ))}
                </div>
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden text-[8px]">
                  <div className="grid grid-cols-12 bg-slate-100 px-2 py-1 font-bold text-slate-700 border-b border-slate-200">
                    <span className="col-span-2">SR / Roll</span>
                    <span className="col-span-3">Student & Father Name</span>
                    <span className="col-span-2">Class & Village</span>
                    <span className="col-span-2">Mobile / Samagra</span>
                    <span className="col-span-3 text-right">Actions (Edit / Photo / Password)</span>
                  </div>
                  <div className="grid grid-cols-12 px-2 py-1.5 items-center text-slate-800">
                    <span className="col-span-2 font-mono font-bold">SR-102 · #01</span>
                    <span className="col-span-3 font-bold">अयान खान (S/o इरफ़ान खान)</span>
                    <span className="col-span-2">Class 5-A · Nagora</span>
                    <span className="col-span-2 font-mono">98260XXXXX</span>
                    <span className="col-span-3 flex justify-end gap-1">
                      <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#0018A8] font-bold">Edit</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">Photo</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">Pass</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* All 8 Sub-Tabs Explained */}
            <div className="grid grid-cols-2 gap-2.5">
              <SubTabCard
                code="3.1"
                title="छात्र सूची (Student Directory — Add / Edit / Photo / Password)"
                steps="नया छात्र जोड़ने के लिए '+ Add Student' दबाएं → नाम, पिता/माता नाम, जन्मतिथि, कक्षा, सेक्शन, गाँव/रूट, मोबाइल, आधार (12 अंक), समग्र ID (9 अंक), जाति वर्ग (SC/ST/OBC/Gen), RTE स्थिति व फोटो भरकर Save करें। किसी छात्र का पोर्टल पासवर्ड रीसेट करने या विवरण बदलने हेतु Edit दबाएं।"
                tone="border-sky-200 bg-sky-50/50"
              />
              <SubTabCard
                code="3.2"
                title="बल्क एडिट टेबल (Bulk Edit All Details)"
                steps="एक ही कक्षा के सभी छात्रों के रोल नंबर, समग्र ID, आधार नंबर, मोबाइल नंबर, गाँव, फीस ग्रुप या सेक्शन को एक्सेल-जैसी टेबल में एक साथ टाइप करके 'Save All Changes' से 1 बार में अपडेट करें।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="3.3"
                title="भाई-बहन जोड़ें (Siblings Linker — Auto & Manual)"
                steps="एक ही परिवार के बच्चों को जोड़ने के लिए 'Auto-Link by Mobile' चलाएं या अलग-अलग मोबाइल होने पर मैनुअल रूप से भाई-बहनों को एक Family Group में लिंक करें — इससे संयुक्त फीस रसीद व अभिभावक पोर्टल में सभी बच्चे एक साथ दिखेंगे।"
                tone="border-indigo-200 bg-indigo-50/50"
              />
              <SubTabCard
                code="3.4"
                title="ऑनलाइन प्रवेश आवेदन (Online Admissions)"
                steps="स्कूल की वेबसाइट (www.mmpsnagora.in) पर अभिभावकों द्वारा भरे गए सभी एडमिशन फॉर्म यहाँ दिखते हैं। विवरण जांचें → 'Approve & Admit' दबाते ही छात्र सीधे मुख्य Student Directory में जुड़ जाता है।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
              <SubTabCard
                code="3.5"
                title="WhatsApp संदेश केंद्र (WhatsApp Msg Hub)"
                steps="कक्षा चुनें → अपना हिन्दी या अंग्रेज़ी संदेश लिखें (या रेडीमेड टेम्पलेट चुनें) → सूची के प्रत्येक अभिभावक के आगे दिए 'Send WhatsApp' बटन से तुरंत संदेश भेजें।"
                tone="border-green-200 bg-green-50/50"
              />
              <SubTabCard
                code="3.6"
                title="TC एवं प्रमाणपत्र (TC & Certificates)"
                steps="छात्र खोजें → Transfer Certificate (TC) जारी करने हेतु अंतिम कक्षा, परिणाम, कारण व तारीख भरें। TC जारी होते ही छात्र 'TC_ISSUED' में सुरक्षित हो जाता है और दाखिल-खारिज/TC पंजी में स्वतः दर्ज हो जाता है।"
                tone="border-rose-200 bg-rose-50/50"
              />
              <SubTabCard
                code="3.7"
                title="कक्षोन्नति व रोल नं. (Promotion & Roll No)"
                steps="नए शैक्षणिक सत्र में पुरानी कक्षा चुनें → पास हुए सभी छात्रों को टिक करें → अगली कक्षा चुनकर 'Promote Selected Students' दबाएं। साथ ही 'Auto-Assign Roll Numbers' से वर्णानुक्रम (A–Z) रोल नंबर 1 क्लिक में सेट करें।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <SubTabCard
                code="3.8"
                title="दस्तावेज़ चेकलिस्ट (Document Checklist)"
                steps="प्रत्येक छात्र के जमा/बकाया दस्तावेज़ों (आधार कार्ड, समग्र ID, जन्म प्रमाणपत्र, पिछली TC, मार्कशीट, पासपोर्ट फोटो, जाति/आय प्रमाणपत्र) पर टिक लगाकर ट्रैक करें और बकाया दस्तावेज़ सूची प्रिंट करें।"
                tone="border-purple-200 bg-purple-50/50"
              />
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 5: MODULE 4 (SMART ATTENDANCE — ALL 6 SUB-TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 5,
        totalPages: TOTAL,
        sectionTitle: 'Module 4: Smart Attendance & Auto 75–90%',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="4"
              titleHi="स्मार्ट उपस्थिति प्रबंधन (सभी 6 सब-मेनू — दैनिक, QR, स्टाफ, अवकाश व Auto 75–90%)"
              titleEn="Attendance Module — Class Register, QR Scanner, Staff HD/Late/Reason, Monthly Sheet, Holidays & Auto 75–90%"
              accentBg="bg-[#059669]"
              icon={<CalendarCheck className="w-3.5 h-3.5" />}
            />

            {/* Visual Mockup of Attendance Register & Auto 75-90% */}
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-7 rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-xs">
                <div className="bg-[#059669] text-white px-2.5 py-1 text-[8.5px] font-extrabold flex justify-between">
                  <span>Full-Month Day-by-Day Register (1–31) + Staff Reason</span>
                  <span>Excel / Print PDF</span>
                </div>
                <div className="p-2 space-y-1.5 text-[7.5px]">
                  <div className="grid grid-cols-8 gap-1 text-center font-mono font-bold">
                    <span className="col-span-2 text-left bg-slate-100 rounded px-1.5 py-0.5 text-slate-800">
                      स्टाफ / छात्र
                    </span>
                    <span className="bg-emerald-100 text-emerald-900 rounded py-0.5">01: P</span>
                    <span className="bg-rose-100 text-rose-900 rounded py-0.5">02: A</span>
                    <span className="bg-purple-100 text-purple-900 rounded py-0.5">03: HD</span>
                    <span className="bg-amber-100 text-amber-900 rounded py-0.5">04: Lt</span>
                    <span className="bg-sky-100 text-sky-900 rounded py-0.5">05: L</span>
                    <span className="bg-slate-200 text-slate-600 rounded py-0.5">06: SUN</span>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 rounded px-2 py-1 text-rose-950">
                    <strong>Staff Absent Reason Box:</strong> अनुपस्थित/अवकाश के दिन Admin कारण लिख/एडिट कर सकता है (Leave Application का कारण स्वतः भरता है और Teacher Portal में भी दिखता है)।
                  </div>
                </div>
              </div>
              <div className="col-span-5 rounded-xl border border-indigo-300 bg-white overflow-hidden shadow-xs">
                <div className="bg-gradient-to-r from-[#D90429] via-[#7C3AED] to-[#0018A8] text-white px-2.5 py-1 text-[8.5px] font-extrabold">
                  ⚡ 4.6 Auto 75%–90% Generator
                </div>
                <div className="p-2 space-y-1 text-[7.5px] text-slate-700">
                  <div className="flex justify-between font-bold bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5">
                    <span>माह / तारीख चुनें</span>
                    <span className="text-[#0018A8]">All / Class</span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded px-1.5 py-1 text-emerald-950 font-bold">
                    रविवार व घोषित छुट्टियाँ छोड़कर 75%–90% उपस्थिति सेव + लाइव वेरिफिकेशन टेबल!
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <SubTabCard
                code="4.1"
                title="दैनिक उपस्थिति रजिस्टर (Class Attendance Register)"
                steps="माह, कक्षा व सेक्शन चुनें। 'Month Grid (1–31)' में किसी भी तारीख के बॉक्स पर क्लिक कर P/A/L बदलें या 'All Present' से पूरी कक्षा को 1 क्लिक में उपस्थित करें → 'Save Changes' दबाएं। रंगीन Excel व Print PDF ऊपर से डाउनलोड करें।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
              <SubTabCard
                code="4.2"
                title="QR कार्ड स्कैनर (QR Check-in)"
                steps="मोबाइल कैमरा चालू करें या USB बारकोड स्कैनर से छात्र का Digital QR ID Card स्कैन करें (या Admission No टाइप करें) — छात्र की आज की उपस्थिति तुरंत PRESENT सेव हो जाएगी।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="4.3"
                title="शिक्षक / स्टाफ उपस्थिति (Half Day, Late & Reason)"
                steps="सभी शिक्षकों की मासिक या दैनिक उपस्थिति भरें: P (Present), A (Absent), HD (Half Day = 0.5 दिन), Lt (Late), L (Leave)। अनुपस्थित या आधे दिन पर क्लिक कर कारण (Reason) टाइप करें। यही डेटा सीधे Payroll वेतन गणना व Teacher Portal में दिखता है।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <SubTabCard
                code="4.4"
                title="मासिक उपस्थिति शीट (Monthly Attendance Report)"
                steps="Student या Staff चुनें → माह व कक्षा चुनें → प्रत्येक व्यक्ति के कुल कार्य दिवस, उपस्थित, अनुपस्थित, Half Day, Late व सटीक उपस्थिति प्रतिशत (%) देखें तथा रंगीन Excel (.xlsx) या A4 PDF प्रिंट निकालें।"
                tone="border-purple-200 bg-purple-50/50"
              />
              <SubTabCard
                code="4.5"
                title="विद्यालय अवकाश कैलेंडर (School Holiday Calendar)"
                steps="नया अवकाश जोड़ने हेतु हिन्दी/अंग्रेज़ी नाम, कब से–कब तक तारीख व श्रेणी भरकर Save करें। किसी भी पुराने अवकाश (जैसे Winter Holidays) के आगे Edit (✏️) दबाकर तारीखें बदलें या Delete (🗑️) करें — बदलाव Cloud में स्थायी रूप से सेव रहते हैं।"
                tone="border-rose-200 bg-rose-50/50"
              />
              <SubTabCard
                code="4.6"
                title="ऑटो उपस्थिति जनरेटर (Auto 75%–90% Attendance)"
                steps="कोई भी महीना (Current/Previous/Month Picker) या तारीख अवधि चुनें → सभी छात्र या विशेष कक्षा/सेक्शन चुनें → न्यूनतम (75%–89%) व अधिकतम (76%–90%) सेट कर 'जनरेट व सेव करें' दबाएं। नीचे तुरंत लाइव सत्यापन और रजिस्टर खोलने का बटन दिखता है।"
                tone="border-indigo-200 bg-indigo-50/50"
              />
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 6: MODULE 5 (FINANCE & FEE COUNTER) & MODULE 6 (SCHOOL ACCOUNTS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 6,
        totalPages: TOTAL,
        sectionTitle: 'Module 5 & 6: Finance, Receipts & Accounts',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="5"
              titleHi="फीस काउंटर, भाई-बहन रसीद, बकाया, खर्च व स्टाफ वेतन (सभी 6 सब-मेनू)"
              titleEn="Finance Module — Fee Counter with Payment Note/Hisab, Siblings Receipt, Dues, Fee Matrix, Expenses & Payroll"
              accentBg="bg-[#B45309]"
              icon={<IndianRupee className="w-3.5 h-3.5" />}
            />

            {/* Visual Mockup of Fee Counter with Payment Note/Hisab */}
            <div className="rounded-xl border border-amber-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-[#B45309] text-white px-3 py-1 text-[8.5px] font-extrabold flex justify-between">
                <span>Smart Fee Counter & Siblings Combined Receipt — With Parent Payment Note / पूरा हिसाब</span>
                <span>A4 / Thermal PDF · WhatsApp</span>
              </div>
              <div className="p-2.5 bg-slate-50 grid grid-cols-12 gap-2 text-[8px]">
                <div className="col-span-6 bg-white border border-slate-200 rounded-lg p-2 space-y-1">
                  <div className="font-bold text-[#0B1D51]">1. छात्र चुनें → राशि, छूट (Discount) व भुगतान माध्यम (Cash/UPI) भरें</div>
                  <div className="flex justify-between font-mono bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 text-emerald-900 font-bold">
                    <span>कुल: ₹8,500</span>
                    <span>जमा: ₹4,500</span>
                    <span>शेष: ₹4,000</span>
                  </div>
                </div>
                <div className="col-span-6 bg-amber-50 border border-amber-300 rounded-lg p-2 space-y-1">
                  <div className="font-extrabold text-amber-950">2. भुगतान नोट / अभिभावक का पूरा हिसाब (Payment Note Box):</div>
                  <div className="text-[7.5px] text-slate-800 bg-white border border-amber-200 rounded p-1">
                    "दिनांक 22/12/2026 को शाम 4:00 बजे पिताजी द्वारा ऑफिस में श्री इरफ़ान सर को ₹4,500 नकद जमा किए गए।" → यह PDF रसीद व WhatsApp टेक्स्ट के अंत में प्रिंट होता है।
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <SubTabCard
                code="5.1"
                title="स्मार्ट फीस काउंटर (Smart Fee Counter)"
                steps="छात्र खोजें → पिछली बकाया व चालू फीस देखें → जमा राशि, छूट, माध्यम (Cash/UPI/Bank) और नीचे 'भुगतान नोट / पूरा हिसाब' लिखकर 'Collect & Print' दबाएं। रसीद को A4/Thermal PDF में प्रिंट करें या WhatsApp भेजें।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <SubTabCard
                code="5.2"
                title="भाई-बहन संयुक्त रसीद (Siblings Combined Receipt)"
                steps="अभिभावक का नाम/मोबाइल चुनें → सभी सगे भाई-बहनों की अलग-अलग राशि एक ही फॉर्म में भरें → भुगतान नोट लिखें → एक संयुक्त रसीद जनरेट व प्रिंट करें।"
                tone="border-orange-200 bg-orange-50/50"
              />
              <SubTabCard
                code="5.3"
                title="गाँव कैटेगरी, बकाया व ड्यूज (Village Dues & Reminders)"
                steps="कक्षा या गाँव के अनुसार बकाया शुल्क (Defaulters) सूची देखें → डिमांड स्लिप (Demand Notice) प्रिंट करें, रंगीन Excel निकालें या 1 क्लिक में WhatsApp फीस रिमाइंडर भेजें।"
                tone="border-rose-200 bg-rose-50/50"
              />
              <SubTabCard
                code="5.4"
                title="गाँव × कक्षा फीस मास्टर (Village × Class Fee Matrix)"
                steps="प्रत्येक गाँव/बस रूट (Nagora, Palwada, Badagara आदि) और हर कक्षा (Nursery से 10th) की ट्यूशन व वाहन फीस एक बार सेट कर दें — पूरे स्कूल में फीस ऑटो-कैलकुलेट होगी।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="5.5"
                title="विद्यालय खर्च (School Expenses)"
                steps="बिजली बिल, डीजल, स्टेशनरी, मरम्मत या अन्य दैनिक खर्च की तारीख, मद, राशि व विवरण दर्ज कर वाउचर सेव करें।"
                tone="border-slate-200 bg-slate-50"
              />
              <SubTabCard
                code="5.6"
                title="स्टाफ वेतन (Staff Payroll & Salary Slip)"
                steps="माह चुनें → सिस्टम शिक्षक उपस्थिति (Absent व Half Day = 0.5 दिन) से ऑटो वेतन गणना करेगा → बोनस/कटौती जोड़कर 'Pay Salary' करें और Salary Slip प्रिंट करें।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
            </div>

            {/* Module 6: School Accounts Passbook */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="6"
                titleHi="संपूर्ण स्कूल खाता बही / पासबुक (सभी 4 सब-मेनू)"
                titleEn="School Accounts Passbook — A-to-Z Ledger, All Income, All Expenses & Monthly P&L"
                accentBg="bg-[#047857]"
                icon={<Wallet className="w-3.5 h-3.5" />}
              />
              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="6.1"
                  title="संपूर्ण A-Z पासबुक (All Entries Passbook)"
                  steps="बैंक पासबुक की तरह तारीखवार हर क्रेडिट (फीस/आय) और डेबिट (खर्च/वेतन) के साथ लाइव रनिंग बैलेंस देखें, तारीख फ़िल्टर लगाएं व Excel/PDF निकालें।"
                  tone="border-emerald-200 bg-emerald-50/50"
                />
                <SubTabCard
                  code="6.2–6.4"
                  title="आय रजिस्टर, खर्च रजिस्टर व मासिक लाभ-हानि (Monthly P&L)"
                  steps="6.2 में कुल फीस व अन्य आय (Other Income जोड़ें), 6.3 में कुल खर्च व वेतन, तथा 6.4 में हर महीने का शुद्ध लाभ/हानि (Net Surplus/Deficit) व मदवार ग्राफ देखें।"
                  tone="border-teal-200 bg-teal-50/50"
                />
              </div>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 7: MODULE 7 (EXAMS & RESULTS — ALL 7 SUB-TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 7,
        totalPages: TOTAL,
        sectionTitle: 'Module 7: Exams, Admit Cards & Report Cards',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="7"
              titleHi="परीक्षा प्रबंधन एवं प्रगति पत्रक (सभी 7 सब-मेनू की क्रमबद्ध गाइड)"
              titleEn="Exams Module — Exam Master, Date Sheet & Admit Cards, Room Attendance, Seating, Marks, Results & TC"
              accentBg="bg-[#6D28D9]"
              icon={<Award className="w-3.5 h-3.5" />}
            />

            {/* Visual Flow Diagram of Exam Pipeline */}
            <div className="rounded-xl border border-purple-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-[#6D28D9] text-white px-3 py-1.5 text-[9px] font-extrabold flex justify-between">
                <span>Complete Exam Workflow — Step 1 से Step 7 तक एक ही मॉड्यूल में</span>
                <span>1/2/3/4 per A4 Print & PDF</span>
              </div>
              <div className="p-2.5 bg-purple-50/40 grid grid-cols-7 gap-1 text-center text-[7.5px] font-extrabold">
                {[
                  '1. Exam Master',
                  '2. Date Sheet & Admit',
                  '3. Room Attend.',
                  '4. Seating Plan',
                  '5. Marks Entry',
                  '6. Report Card',
                  '7. TC / Cert',
                ].map((step) => (
                  <div
                    key={step}
                    className="bg-white border border-purple-200 rounded-lg py-1.5 px-1 text-purple-950 shadow-2xs"
                  >
                    {step}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <SubTabCard
                code="7.1"
                title="परीक्षा मास्टर (Exam Master)"
                steps="'+ Create Exam' दबाएं → परीक्षा का नाम (त्रैमासिक / अर्धवार्षिक / वार्षिक / Unit Test), शैक्षणिक सत्र, प्रारंभ–समाप्ति तिथि, अधिकतम अंक (जैसे 100) व उत्तीर्णांक (जैसे 33) सेट कर Save करें।"
                tone="border-purple-200 bg-purple-50/50"
              />
              <SubTabCard
                code="7.2"
                title="टाइम टेबल व प्रवेश पत्र (Date Sheet & Admit Cards)"
                steps="परीक्षा व कक्षा चुनें → प्रत्येक विषय की तारीख व समय (Time Slot) भरें। इसके बाद 'Generate Class Admit Cards' दबाएं और 1 A4 पेज पर 1, 2 या 4 प्रवेश पत्र फोटो व प्राचार्य हस्ताक्षर सहित प्रिंट/PDF डाउनलोड करें।"
                tone="border-indigo-200 bg-indigo-50/50"
              />
              <SubTabCard
                code="7.3"
                title="परीक्षा कक्ष उपस्थिति (Exam Room Attendance)"
                steps="परीक्षा दिवस पर कक्ष निरीक्षक (Invigilator) के लिए रोल नंबर, छात्र नाम, फोटो व हस्ताक्षर कॉलम वाली परीक्षा उपस्थिति शीट प्रिंट करें या पोर्टल पर Present/Absent दर्ज करें।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="7.4"
                title="सीटिंग प्लान व डेस्क स्लिप (Seating Plan & Desk Slips)"
                steps="कमरा संख्या व बेंच संख्या दर्ज करें → सिस्टम ऑटोमैटिक कक्षवार सीटिंग चार्ट और प्रत्येक छात्र की डेस्क पर चिपकाने वाली Roll No Desk Slips तैयार कर देगा।"
                tone="border-sky-200 bg-sky-50/50"
              />
              <SubTabCard
                code="7.5"
                title="अंक प्रविष्टि शीट (Marks Entry Sheet)"
                steps="परीक्षा, कक्षा व विषय चुनें → सूची में हर छात्र के प्राप्तांक (लिखित + प्रोजेक्ट/प्रैक्टिकल) भरें या अनुपस्थित (AB) चुनें → 'Save Marks' दबाते ही प्रतिशत, ग्रेड (A+/A/B/C/D) व Pass/Fail स्वतः गणना हो जाएगी।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
              <SubTabCard
                code="7.6"
                title="प्रगति पत्रक व मेरिट (Report Cards & Merit List)"
                steps="परीक्षा व कक्षा चुनें → सभी छात्रों की टॉपर मेरिट लिस्ट (Rank 1, 2, 3...) व संपूर्ण कक्षा गोश्वारा देखें। 'Print All Report Cards' से पूरी कक्षा के रंगीन द्विभाषी रिपोर्ट कार्ड PDF निकालें (Student Portal में भी स्वतः दिखेंगे)।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <div className="col-span-2">
                <SubTabCard
                  code="7.7"
                  title="TC एवं चरित्र प्रमाणपत्र (TC & Character Certificates)"
                  steps="वार्षिक परीक्षा परिणाम घोषित होने के बाद जो छात्र विद्यालय से स्थानांतरण चाहते हैं, उनके लिए सीधे यहीं से परीक्षा परिणाम सहित Transfer Certificate (TC) व Character Certificate जनरेट व प्रिंट करें।"
                  tone="border-rose-200 bg-rose-50/50"
                />
              </div>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 8: MODULE 8 (FACULTY & STAFF) & MODULE 9 (ACADEMICS — ALL 6 TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 8,
        totalPages: TOTAL,
        sectionTitle: 'Module 8 & 9: Faculty & Academics',
        children: (
          <div className="space-y-3">
            {/* Module 8: Faculty */}
            <div className="space-y-2">
              <ModuleHeading
                num="8"
                titleHi="शिक्षक एवं स्टाफ प्रबंधन (Faculty & Staff Directory)"
                titleEn="Faculty Module — Add/Edit Staff, Login Credentials, Photo, Salary, Class Teacher & Staff ID"
                accentBg="bg-[#0018A8]"
                icon={<Briefcase className="w-3.5 h-3.5" />}
              />
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-1.5">
                <ul className="space-y-1">
                  <CheckBullet>
                    <strong>नया शिक्षक/स्टाफ जोड़ना:</strong> '+ Add Teacher/Staff' दबाएं → नाम, पद (TGT/PRT/Principal/Driver/Peon), 10-अंकों का मोबाइल नंबर, Employee ID, विषय, योग्यता, मासिक वेतन, आधार/समग्र/बैंक खाता व पासपोर्ट फोटो भरकर Save करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>Teacher Login ID व Password बनाना/रीसेट करना:</strong> शिक्षक का रजिस्टर्ड मोबाइल नंबर ही उनका Login ID होता है और डिफ़ॉल्ट पासवर्ड <code className="font-mono font-bold">Mmps@123</code> रहता है। एडिट से कभी भी पासवर्ड रीसेट करें।
                  </CheckBullet>
                  <CheckBullet>
                    <strong>स्टाफ सूची प्रिंट व Excel:</strong> पूरे स्टाफ की रंगीन डायरेक्टरी Excel में डाउनलोड करें और स्टाफ के लिए डिजिटल ID कार्ड प्रिंट करें।
                  </CheckBullet>
                </ul>
              </div>
            </div>

            {/* Module 9: Academics — All 6 Sub-Tabs */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="9"
                titleHi="शैक्षणिक प्रबंधन प्रणाली (Academics — सभी 6 सब-मेनू)"
                titleEn="Academics Module — Sessions, Classes/Subjects, Timetable, Homework (PDF/JPG), Syllabus & PTM"
                accentBg="bg-[#0B1D51]"
                icon={<BookOpen className="w-3.5 h-3.5" />}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <SubTabCard
                  code="9.1"
                  title="शैक्षणिक सत्र मास्टर (Academic Sessions & Roll-Over)"
                  steps="नया शैक्षणिक सत्र (जैसे 2027-28) जोड़ें, प्रारंभ–समाप्ति तिथि तय करें और 'Set Active' से सत्र बदलें। सत्र रोल-ओवर टूल से नए सत्र की शुरुआत सुरक्षित तरीके से करें।"
                  tone="border-indigo-200 bg-indigo-50/50"
                />
                <SubTabCard
                  code="9.2"
                  title="कक्षाएं, वर्ग एवं विषय (Classes, Sections & Subjects)"
                  steps="Nursery, LKG, UKG से Class 10 तक की कक्षाएं, सेक्शन (A, B, C) और प्रत्येक कक्षा के विषय (Hindi, English, Maths, Science, Social, Sanskrit, Computer आदि) जोड़ें या संपादित करें।"
                  tone="border-blue-200 bg-blue-50/50"
                />
                <SubTabCard
                  code="9.3"
                  title="साप्ताहिक समय-सारणी (Weekly Class Timetable)"
                  steps="कक्षा व सेक्शन चुनें → सोमवार से शनिवार तक हर पीरियड (1 से 8) का समय, विषय व शिक्षक का नाम सेट करें। यही टाइमटेबल स्वतः Teacher Portal व Student Portal पर दिखने लगता है।"
                  tone="border-emerald-200 bg-emerald-50/50"
                />
                <SubTabCard
                  code="9.4"
                  title="गृहकार्य (Homework — PDF / Word / JPG Attachment)"
                  steps="कक्षा, विषय, दिनांक व गृहकार्य का विवरण लिखें → साथ में नोट्स की फोटो (JPG/PNG), PDF या Word फ़ाइल अटैच कर 'Publish Homework' दबाएं — सभी छात्रों के पोर्टल पर तुरंत उपलब्ध हो जाएगा।"
                  tone="border-amber-200 bg-amber-50/50"
                />
                <SubTabCard
                  code="9.5"
                  title="पाठ्यक्रम ट्रैकर (Syllabus & Lesson Planner)"
                  steps="कक्षा व विषय अनुसार अध्याय (Chapters) की सूची जोड़ें और उनके पूर्ण होने की स्थिति (Pending / In Progress / Completed %) को ट्रैक करें।"
                  tone="border-purple-200 bg-purple-50/50"
                />
                <SubTabCard
                  code="9.6"
                  title="PTM एवं शैक्षणिक कैलेंडर (PTM & Academic Events)"
                  steps="अभिभावक-शिक्षक बैठक (PTM), खेलकूद दिवस, सांस्कृतिक कार्यक्रम व वार्षिक उत्सव की तारीख व समय जोड़ें ताकि पूरा विद्यालय व अभिभावक समय पर सूचित रहें।"
                  tone="border-rose-200 bg-rose-50/50"
                />
              </div>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 9: MODULE 10 (SCHOOL OPERATIONS — ALL 6 SUB-TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 9,
        totalPages: TOTAL,
        sectionTitle: 'Module 10: School Operations (All 6 Tabs)',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="10"
              titleHi="विद्यालय संचालन एवं प्रशासन (Operations — सभी 6 सब-मेनू)"
              titleEn="Operations Module — Bilingual Notices, Transport, Library, Leave Requests, Visitor Gate Pass & Inventory"
              accentBg="bg-[#D97706]"
              icon={<Megaphone className="w-3.5 h-3.5" />}
            />

            {/* Visual Operations Strip */}
            <div className="rounded-xl border border-amber-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-[#D97706] text-white px-3 py-1.5 text-[9px] font-extrabold flex justify-between">
                <span>School Operations Command — सूचना, परिवहन, पुस्तकालय, अवकाश स्वीकृति, गेट पास व स्टॉक</span>
                <span>6 Sub-Modules</span>
              </div>
              <div className="p-2.5 bg-amber-50/40 grid grid-cols-3 gap-2 text-[8px]">
                <div className="bg-white border border-amber-200 rounded-lg p-1.5">
                  <div className="font-extrabold text-[#0B1D51]">📢 Official Notice Card</div>
                  <div className="text-slate-600">हिन्दी+अंग्रेज़ी में नोटिस सीधे वेबसाइट, Teacher व Student पोर्टल पर लाइव!</div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg p-1.5">
                  <div className="font-extrabold text-emerald-900">✅ Leave Approval Sync</div>
                  <div className="text-slate-600">अवकाश स्वीकृत करते ही कारण स्वतः Staff/Student Attendance में जुड़ता है!</div>
                </div>
                <div className="bg-white border border-blue-200 rounded-lg p-1.5">
                  <div className="font-extrabold text-[#0018A8]">🚌 Bus & Gate Pass</div>
                  <div className="text-slate-600">बस रूट मैपिंग, QR गेट पास व स्कूल फर्नीचर/लैब स्टॉक रजिस्टर।</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <SubTabCard
                code="10.1"
                title="द्विभाषी सूचना पटल (Bilingual Notice Board)"
                steps="नया नोटिस लिखते समय हिन्दी व अंग्रेज़ी शीर्षक और विवरण भरें → लक्षित वर्ग (ALL / TEACHERS / STUDENTS) चुनें → 'Important' टिक करें → Save दबाते ही नोटिस स्कूल लेटरहेड स्टाइल में वेबसाइट व सभी पोर्टल पर दिखने लगेगा।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <SubTabCard
                code="10.2"
                title="बस रूट एवं वाहन प्रबंधन (Transport & Bus Routes)"
                steps="स्कूल बस/वैन का नंबर, रूट का नाम, गाँव स्टॉप, ड्राइवर का नाम व मोबाइल नंबर दर्ज करें। छात्रों को उनके गाँव रूट से मैप करें व बस-वार छात्र सूची प्रिंट करें।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="10.3"
                title="पुस्तकालय प्रबंधन (Library Books & Issue/Return)"
                steps="पुस्तकालय की किताबों का नाम, लेखक, ISBN व कुल प्रतियाँ जोड़ें। किसी छात्र/शिक्षक को किताब जारी (Issue) करें, वापसी तिथि सेट करें और वापस आने पर 'Mark Returned' करें।"
                tone="border-purple-200 bg-purple-50/50"
              />
              <SubTabCard
                code="10.4"
                title="अवकाश आवेदन स्वीकृति (Leave Applications)"
                steps="शिक्षकों व छात्रों द्वारा पोर्टल से भेजे गए सभी Leave Requests यहाँ दिखते हैं। तारीख व कारण पढ़कर 'Approve' या 'Reject' दबाएं। शिक्षक अवकाश का कारण स्वतः Staff Attendance रजिस्टर में भर जाता है।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
              <SubTabCard
                code="10.5"
                title="आगंतुक एवं छात्र गेट पास (Visitor & Student Gate Pass)"
                steps="विद्यालय आने वाले अभिभावक/आगंतुक या समय से पहले घर जाने वाले छात्र का नाम, उद्देश्य, लेने आए व्यक्ति का नाम व मोबाइल भरें → तुरंत QR कोड युक्त प्रिंट-रेडी गेट पास निकालें।"
                tone="border-rose-200 bg-rose-50/50"
              />
              <SubTabCard
                code="10.6"
                title="स्टॉक एवं फर्नीचर रजिस्टर (School Inventory & Assets)"
                steps="विद्यालय की संपत्तियों (डेस्क-बेंच, कंप्यूटर, प्रोजेक्टर, पंखे, खेल सामग्री, साइंस लैब उपकरण) की संख्या, खरीद मूल्य, स्थिति व कक्ष स्थान का रिकॉर्ड रखें और ऑडिट हेतु Excel डाउनलोड करें।"
                tone="border-slate-200 bg-slate-50"
              />
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 10: MODULE 11 (PRO DOCUMENTS STUDIO — ALL 8 SUB-TABS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 10,
        totalPages: TOTAL,
        sectionTitle: 'Module 11: Pro Documents Studio (All 8 Tabs)',
        children: (
          <div className="space-y-3">
            <ModuleHeading
              num="11"
              titleHi="प्रो दस्तावेज़ एवं 16 प्रमाणपत्र स्टूडियो (सभी 8 सब-मेनू)"
              titleEn="Pro Documents Studio — Custom ID Card, Report Card, TC, 16 Certificates, Bulk Generator & WhatsApp Send"
              accentBg="bg-[#BE123C]"
              icon={<Printer className="w-3.5 h-3.5" />}
            />

            {/* Visual Mockup of Print / Multi-Up Studio */}
            <div className="rounded-xl border border-rose-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-gradient-to-r from-[#0B1D51] via-[#BE123C] to-[#0018A8] text-white px-3 py-1.5 text-[9px] font-extrabold flex justify-between">
                <span>Pro Print Engine — Portrait / Landscape · 1, 2, 3 या 4 प्रति A4 शीट · Cut Lines · HD PDF</span>
                <span>16+ Official Docs</span>
              </div>
              <div className="p-2.5 bg-rose-50/40 grid grid-cols-4 gap-1.5 text-center text-[7.5px] font-bold">
                <div className="bg-white border border-rose-200 rounded-lg p-1.5">
                  <QrCode className="w-4 h-4 mx-auto text-[#0018A8] mb-0.5" />
                  <div className="text-[#0B1D51]">Pro ID Cards</div>
                  <div className="text-[7px] text-slate-500">4 Cards / A4 Sheet</div>
                </div>
                <div className="bg-white border border-purple-200 rounded-lg p-1.5">
                  <Award className="w-4 h-4 mx-auto text-purple-700 mb-0.5" />
                  <div className="text-[#0B1D51]">Pro Report Cards</div>
                  <div className="text-[7px] text-slate-500">Custom Seal & Sign</div>
                </div>
                <div className="bg-white border border-amber-200 rounded-lg p-1.5">
                  <FileText className="w-4 h-4 mx-auto text-amber-700 mb-0.5" />
                  <div className="text-[#0B1D51]">Pro TC & 16 Certs</div>
                  <div className="text-[7px] text-slate-500">Bilingual Official</div>
                </div>
                <div className="bg-white border border-emerald-200 rounded-lg p-1.5">
                  <Share2 className="w-4 h-4 mx-auto text-emerald-700 mb-0.5" />
                  <div className="text-[#0B1D51]">Bulk WhatsApp Hub</div>
                  <div className="text-[7px] text-slate-500">PDF / JPEG Send</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <SubTabCard
                code="11.1"
                title="प्रो ID Card डिज़ाइनर (Pro ID Card Designer)"
                steps="रंग, बॉर्डर, स्कूल लोगो, QR कोड व छात्र फोटो के साथ कस्टम ID कार्ड डिज़ाइन करें। 1 A4 शीट पर 4 या 8 कार्ड कट-लाइन सहित प्रिंट करें या पूरी कक्षा का PDF डाउनलोड करें।"
                tone="border-blue-200 bg-blue-50/50"
              />
              <SubTabCard
                code="11.2"
                title="प्रो Report Card डिज़ाइनर (Pro Report Card)"
                steps="अपनी पसंद का हेडर, प्राचार्य की मुहर/हस्ताक्षर, उपस्थिति सारांश व ग्रेडिंग पैमाना चुनकर आकर्षक प्रगति पत्रक तैयार व प्रिंट करें।"
                tone="border-purple-200 bg-purple-50/50"
              />
              <SubTabCard
                code="11.3"
                title="प्रो TC डिज़ाइनर (Official Transfer Certificate)"
                steps="म.प्र. शिक्षा विभाग मानकों के अनुसार Scholar No, जन्मतिथि (शब्दों व अंकों में), प्रवेश तिथि, अंतिम कक्षा व आचरण सहित आधिकारिक TC डिज़ाइन व प्रिंट करें।"
                tone="border-rose-200 bg-rose-50/50"
              />
              <SubTabCard
                code="11.4"
                title="सभी 16 प्रमाणपत्र स्टूडियो (All 16 Certificates)"
                steps="Bonafide, Character, Study, Fee Clearance, DOB, Income/Caste Verification, No Dues, Migration, Sport/Merit Appreciation, Parent Letter आदि 16 तैयार दस्तावेज़ 1 क्लिक में बनाएं।"
                tone="border-amber-200 bg-amber-50/50"
              />
              <SubTabCard
                code="11.5"
                title="कक्षावार बल्क जनरेटर (Bulk Class Generator)"
                steps="पूरी कक्षा चुनें → दस्तावेज़ का प्रकार (ID Card / Admit Card / Report Card / Bonafide) चुनें → 1 A4 पर 1, 2, 3 या 4 सेट कर पूरी कक्षा की एक साथ Multi-Page PDF डाउनलोड करें।"
                tone="border-emerald-200 bg-emerald-50/50"
              />
              <SubTabCard
                code="11.6"
                title="कस्टम टेम्पलेट बिल्डर (Custom Template Builder)"
                steps="यदि स्कूल का कोई नया विशेष पत्र या प्रमाणपत्र चाहिए, तो अपना कस्टम शीर्षक, मुख्य पैराग्राफ व छात्र वेरिएबल ({studentName}, {fatherName}, {className}) जोड़कर नया टेम्पलेट सेव करें।"
                tone="border-indigo-200 bg-indigo-50/50"
              />
              <SubTabCard
                code="11.7"
                title="जारी प्रमाणपत्र रजिस्टर (Issued Document Register)"
                steps="अब तक किस छात्र को कौन-सा प्रमाणपत्र किस तारीख व सीरियल नंबर पर जारी किया गया — इसका पूरा डिजिटल रिकॉर्ड यहाँ सुरक्षित रहता है।"
                tone="border-slate-200 bg-slate-50"
              />
              <SubTabCard
                code="11.8"
                title="बल्क PDF/JPEG भेजें (Bulk WhatsApp Send Hub)"
                steps="पूरी कक्षा के ID कार्ड, रिपोर्ट कार्ड, एडमिट कार्ड या प्रमाणपत्र को उच्च गुणवत्ता वाले PDF/JPEG में बदलकर सीधे हर अभिभावक के WhatsApp नंबर पर भेजें।"
                tone="border-green-200 bg-green-50/50"
              />
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 11: MODULE 12 (MP GOVT REGISTERS) & MODULE 13 (COLORFUL EXCEL REPORTS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 11,
        totalPages: TOTAL,
        sectionTitle: 'Module 12 & 13: MP Govt Registers & Reports',
        children: (
          <div className="space-y-3">
            {/* Module 12: MP Govt Registers */}
            <div className="space-y-2">
              <ModuleHeading
                num="12"
                titleHi="म.प्र. शासकीय पंजियाँ एवं प्रपत्र (MP Govt Registers — सभी 7 पंजी)"
                titleEn="MP Govt Registers — Panjika-01, Panjika-02, Samagra/Scholarship, U-DISE+, RTE 25%, RSKMP & BEO/DEO"
                accentBg="bg-[#065F46]"
                icon={<Landmark className="w-3.5 h-3.5" />}
              />
              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="12.1"
                  title="दाखिल-खारिज पंजी (Scholar Register — Panjika-01)"
                  steps="विद्यालय के सभी प्रवेशित छात्रों का स्थायी दाखिल-खारिज रिकॉर्ड (SR No, प्रवेश तिथि, जन्मतिथि, जाति, पिता/माता नाम, पिछला विद्यालय, TC विवरण) सीधे सरकारी फॉर्मेट में प्रिंट व Excel निकालें।"
                  tone="border-emerald-200 bg-emerald-50/50"
                />
                <SubTabCard
                  code="12.2"
                  title="TC निर्गमन पंजी (TC Issue Register — Panjika-02)"
                  steps="जिन छात्रों को TC जारी की गई है, उनकी क्रम संख्या, TC नंबर, जारी तिथि व अंतिम कक्षा का स्थायी सरकारी रजिस्टर तैयार मिलता है।"
                  tone="border-teal-200 bg-teal-50/50"
                />
                <SubTabCard
                  code="12.3"
                  title="समग्र व छात्रवृत्ति पंजी (Shiksha Portal Register)"
                  steps="सभी छात्रों की 9-अंकों की समग्र ID, परिवार ID, आधार, बैंक खाता, IFSC व जाति वर्ग अनुसार छात्रवृत्ति पात्रता सूची तैयार कर शिक्षा पोर्टल अपलोड हेतु Excel निकालें।"
                  tone="border-blue-200 bg-blue-50/50"
                />
                <SubTabCard
                  code="12.4"
                  title="U-DISE+ नामांकन प्रपत्र (कक्षा × जाति × लिंग मैट्रिक्स)"
                  steps="प्रत्येक कक्षा में SC, ST, OBC व General वर्ग के बालक (Boys), बालिका (Girls) व कुल योग की ऑटो-गिनती तालिका — U-DISE+ पोर्टल भरने के लिए 100% तैयार!"
                  tone="border-indigo-200 bg-indigo-50/50"
                />
                <SubTabCard
                  code="12.5"
                  title="RTE 25% प्रवेश व प्रतिपूर्ति प्रपत्र"
                  steps="RTE कोटा के अंतर्गत प्रवेशित सभी छात्रों की अलग सूची, उपस्थिति % और शासन से प्रतिपूर्ति (Reimbursement) क्लेम फॉर्म प्रिंट व Excel में निकालें।"
                  tone="border-amber-200 bg-amber-50/50"
                />
                <SubTabCard
                  code="12.6–7"
                  title="RSKMP वार्षिक गोश्वारा व BEO/DEO शाला निरीक्षण प्रपत्र"
                  steps="12.6 में कक्षावार उत्तीर्ण/अनुत्तीर्ण/ग्रेड सारांश (RSKMP Goswara) तथा 12.7 में BEO/DEO निरीक्षण अधिकारी के लिए स्कूल का पूरा एक-पृष्ठ सांख्यिकी प्रपत्र तैयार मिलता है।"
                  tone="border-rose-200 bg-rose-50/50"
                />
              </div>
            </div>

            {/* Module 13: Smart Reports & Colorful Excel */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="13"
                titleHi="स्मार्ट रिपोर्ट्स एवं रंगीन प्रिंट-रेडी Excel डाउनलोड (सभी 8 रिपोर्ट्स)"
                titleEn="Reports Module — Exact Screen-Matched Colorful Print-Ready Excel (.xlsx) & A4 PDF"
                accentBg="bg-[#1D4ED8]"
                icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
              />
              <div className="rounded-xl border border-blue-300 bg-blue-50/50 p-2.5 space-y-1.5">
                <div className="text-[9.5px] font-extrabold text-[#0B1D51]">
                  रंगीन Excel विशेषता: सिस्टम की हर Excel (.xlsx) फ़ाइल ठीक वैसे ही रंगीन हेडर, बॉर्डर व रो-कलर में डाउनलोड होती है जैसा स्क्रीन पर दिखता है — सीधे रंगीन प्रिंट निकालें!
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  <CheckBullet><strong>13.1 नामांकन व जाति वर्ग:</strong> कक्षावार SC/ST/OBC/Gen व लिंग रिपोर्ट।</CheckBullet>
                  <CheckBullet><strong>13.2 बकाया शुल्क (Fee Dues):</strong> कुल देय, जमा व शेष बकाया सूची।</CheckBullet>
                  <CheckBullet><strong>13.3 गाँव-वार छात्र व शुल्क:</strong> प्रत्येक गाँव से आने वाले बच्चों का विवरण।</CheckBullet>
                  <CheckBullet><strong>13.4 भाई-बहन (Siblings):</strong> एक ही परिवार के सभी जुड़े बच्चों की रिपोर्ट।</CheckBullet>
                  <CheckBullet><strong>13.5 उपस्थिति (Attendance):</strong> छात्र व स्टाफ मासिक उपस्थिति विश्लेषण।</CheckBullet>
                  <CheckBullet><strong>13.6 समग्र/आधार ऑडिट:</strong> किन छात्रों का आधार या समग्र ID छूटा है।</CheckBullet>
                  <CheckBullet><strong>13.7 परीक्षा मेरिट व टॉपर्स:</strong> कक्षावार प्रथम, द्वितीय व तृतीय स्थान सूची।</CheckBullet>
                  <CheckBullet><strong>13.8 कस्टम मास्टर शीट:</strong> अपनी पसंद के कॉलम चुनकर कस्टम Excel बनाएं।</CheckBullet>
                </div>
              </div>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 12: MODULE 14 (WEBSITE), MODULE 15 (FB/IG ADS), MODULE 16–17 (ADMIN CENTER & SCHOOLS)
         ==================================================================== */}
      {renderPageShell({
        pageNum: 12,
        totalPages: TOTAL,
        sectionTitle: 'Module 14–17: Website, FB/IG Ads & Admin Center',
        children: (
          <div className="space-y-3">
            {/* Module 14: Website Settings */}
            <div className="space-y-1.5">
              <ModuleHeading
                num="14"
                titleHi="आधिकारिक स्कूल वेबसाइट सेटिंग व थीम्स (सभी 5 सब-मेनू)"
                titleEn="Website Settings — Admission Banner, Themes, About/Principal Message, Achievements & Live Preview"
                accentBg="bg-[#7C3AED]"
                icon={<Globe className="w-3.5 h-3.5" />}
              />
              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="14.1–2"
                  title="एडमिशन बैनर, हीरो व वेबसाइट/ERP थीम्स"
                  steps="14.1 में 'Admissions Open' बैनर टेक्स्ट, स्क्रॉलिंग न्यूज़ टिकर व सत्र बदलें। 14.2 में अपनी पसंद की वेबसाइट कलर थीम व ERP सिस्टम थीम 1 क्लिक में लागू करें।"
                  tone="border-purple-200 bg-purple-50/50"
                />
                <SubTabCard
                  code="14.3–5"
                  title="प्राचार्य संदेश, उपलब्धियां व लाइव वेबसाइट प्रीव्यू"
                  steps="14.3 में विद्यालय परिचय व प्राचार्य संदेश/फोटो अपडेट करें, 14.4 में शैक्षणिक विभाग व उपलब्धियाँ जोड़ें और 14.5 में संपर्क नंबर, पता (PIN 454001) व लाइव वेबसाइट देखें।"
                  tone="border-indigo-200 bg-indigo-50/50"
                />
              </div>
            </div>

            {/* Module 15: Social Promotion Studio */}
            <div className="space-y-1.5">
              <ModuleHeading
                num="15"
                titleHi="Facebook & Instagram स्कूल प्रचार स्टूडियो (सभी 4 सब-मेनू)"
                titleEn="Social Promotion Studio — HD Ad Posters, Captions/Hashtags, Meta Pixel Leads & Meta Ads Guide"
                accentBg="bg-[#D90429]"
                icon={<Share2 className="w-3.5 h-3.5" />}
              />
              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="15.1–2"
                  title="HD विज्ञापन पोस्टर स्टूडियो व एड कॉपी/लिंक्स"
                  steps="15.1 में Facebook Post, Instagram Story व Banner साइज के HD पोस्टर स्कूल नाम, फोटो व Admission Open ऑफर के साथ PNG में डाउनलोड करें। 15.2 से तैयार हिन्दी/English कैप्शन, हैशटैग व डायरेक्ट एडमिशन लिंक कॉपी करें।"
                  tone="border-rose-200 bg-rose-50/50"
                />
                <SubTabCard
                  code="15.3–4"
                  title="Meta Pixel, एड कैंपेन लीड्स व स्टेप-बाय-स्टेप Ad गाइड"
                  steps="15.3 में अपना Facebook Meta Pixel ID जोड़ें ताकि FB/Instagram विज्ञापन से आने वाले हर अभिभावक की लीड सीधे ERP में ट्रैक हो। 15.4 में बदनावर/धार क्षेत्र में सस्ते और असरदार FB/IG विज्ञापन चलाने की पूरी विधि पढ़ें।"
                  tone="border-pink-200 bg-pink-50/50"
                />
              </div>
            </div>

            {/* Module 16 & 17: Admin Center & Multi-School */}
            <div className="space-y-1.5">
              <ModuleHeading
                num="16–17"
                titleHi="एडमिन सेंटर, रोल परमिशन व मल्टी-स्कूल प्रबंधन (Admin Center & Schools)"
                titleEn="Admin Center (Profile, PIN, Permissions Matrix, Cloud Sync) & Super Admin Multi-School Control"
                accentBg="bg-[#0B1D51]"
                icon={<ShieldCheck className="w-3.5 h-3.5" />}
              />
              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="16"
                  title="Admin Center (स्कूल प्रोफ़ाइल, सुरक्षा व रोल परमिशन)"
                  steps="यहाँ से स्कूल का नाम, पिन कोड 454001, लोगो, प्राचार्य हस्ताक्षर/मुहर, Admin Security PIN और सबसे महत्वपूर्ण — Teacher, Accountant व Student के लिए हर मॉड्यूल व सब-मेनू की अनुमति (ON/OFF) नियंत्रित करें।"
                  tone="border-slate-300 bg-slate-50"
                />
                <SubTabCard
                  code="17"
                  title="Multi-School (Super Admin) एवं डेटा सुरक्षा चेकलिस्ट"
                  steps="Super Admin एक ही सिस्टम से एक से अधिक स्कूल शाखाओं का संचालन व स्विच कर सकता है। हर सप्ताह के अंत में ऊपर बार से 'PC Backup (JSON)' डाउनलोड कर सुरक्षित रखना श्रेष्ठ अभ्यास है।"
                  tone="border-blue-200 bg-blue-50/50"
                />
              </div>
            </div>

            {/* Final Admin Quick Master Reference Strip */}
            <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[10.5px] font-black text-emerald-950 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-700" />
                  <span>दैनिक Admin कार्य सूची (Daily Admin Routine Checklist)</span>
                </div>
                <p className="text-[9px] text-emerald-900 leading-snug">
                  <strong>सुबह:</strong> Pending Leaves व Online Admissions जांचें → Staff/Student Attendance देखें → <strong>दोपहर:</strong> फीस जमा (Payment Note सहित) व आवश्यक प्रमाणपत्र प्रिंट करें → <strong>शाम:</strong> Accounts Passbook में दिन की कुल आय-व्यय मिलाएं, Cloud Sync ✓ जांचें और सुरक्षित Logout करें।
                </p>
              </div>
              <Calendar className="w-8 h-8 text-emerald-700 shrink-0" />
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 13: MULTI-PRINTING ENGINE, INCOME/EXPENSE DASHBOARD & LIVE BUS GPS
         ==================================================================== */}
      {renderPageShell({
        pageNum: 13,
        totalPages: TOTAL,
        sectionTitle: 'Module 18–19: Multi-Printing, Finance & Live Bus GPS',
        children: (
          <div className="space-y-3.5">
            {/* Multi-Printing & Financial Dashboard */}
            <div className="space-y-2">
              <ModuleHeading
                num="18"
                titleHi="मल्टी-प्रिंटिंग इंजन (1 से 8 प्रति A4 पेज) व आय-व्यय फाइनेंस डैशबोर्ड"
                titleEn="Multi-Up Printing for ID Cards, Admit Cards, Demand Slips, Receipts & Financial Performance Reports"
                accentBg="bg-[#0018A8]"
                icon={<Printer className="w-3.5 h-3.5" />}
              />

              <ShotMultiPrintAndFinanceScreen />

              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="18.1"
                  title="ID Card, Admit Card व Demand Slip मल्टी-प्रिंट"
                  steps="किसी भी प्रिंट प्रीव्यू में ऊपर दिए 1/2/4/6/8 प्रति पेज विकल्प को चुनें → Orientation (Portrait/Landscape) व Cut Lines सेट करें → एक ही A4 पेपर पर कई छात्रों के कार्ड/स्लिप एकदम सटीक साइज में प्रिंट या PDF सेव करें।"
                  tone="border-blue-200 bg-blue-50/50"
                />
                <SubTabCard
                  code="18.2"
                  title="Income & Expense Dashboard + ग्लॉसी रंगीन सब-मेनू"
                  steps="Accounts मॉड्यूल में आय-व्यय ग्राफ़, डबल-साइडेड कैशबुक, वाउचर व ट्रायल बैलेंस की रंगीन रिपोर्ट प्रिंट करें। हर मुख्य मेनू के अंदर रंगीन ग्लॉसी सब-मेनू टैब्स से काम बेहद तेज़ होता है।"
                  tone="border-emerald-200 bg-emerald-50/50"
                />
              </div>
            </div>

            {/* Live Bus GPS Tracking */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="19"
                titleHi="लाइव स्कूल बस GPS ट्रैकिंग प्रणाली (Admin + Driver + Parents)"
                titleEn="Real-Time School Bus GPS Tracker — Driver Mobile Link, Route Monitoring & Parent Live Map"
                accentBg="bg-[#B45309]"
                icon={<Bus className="w-3.5 h-3.5" />}
              />

              <ShotLiveBusGpsScreen role="ADMIN" />

              <ul className="space-y-1">
                <CheckBullet>
                  <strong>वाहन व रूट सेटअप:</strong> <strong>Operations → Transport</strong> में बस नंबर, रूट, स्टॉप नाम और ड्राइवर का मोबाइल नंबर दर्ज करें।
                </CheckBullet>
                <CheckBullet>
                  <strong>ड्राइवर मोबाइल GPS लिंक:</strong> ड्राइवर को सीधे <code className="font-mono font-bold">/?portal=bus_driver</code> लिंक भेजें। ड्राइवर मोबाइल में GPS चालू कर <strong>Start Trip</strong> दबाएगा — हर कुछ सेकंड में बस की सटीक लोकेशन व स्पीड क्लाउड पर अपडेट होगी।
                </CheckBullet>
                <CheckBullet>
                  <strong>Admin व Parents लाइव मैप:</strong> स्कूल Admin एक स्क्रीन पर सभी बसों को और अभिभावक अपने Student Portal (Tab 7) में अपने बच्चे की बस को Google Map पर लाइव देख सकते हैं।
                </CheckBullet>
              </ul>
            </div>
          </div>
        ),
      })}

      {/* ====================================================================
          PAGE 14: SMART UI CONTROLS, ANDROID PLAY STORE APP & MIGRATION GUIDE
         ==================================================================== */}
      {renderPageShell({
        pageNum: 14,
        totalPages: TOTAL,
        sectionTitle: 'Module 20: Smart UI, Android App & Hosting Migration',
        children: (
          <div className="space-y-3.5">
            {/* Smart UI + Mobile App */}
            <div className="space-y-2">
              <ModuleHeading
                num="20"
                titleHi="Day / Dark Mode, Movable Live Watch, ब्रांडिंग कंट्रोल व Android मोबाइल ऐप"
                titleEn="Theme Switcher, Draggable Calendar Watch, Logo Stretch Slider, PWA & Google Play Store TWA"
                accentBg="bg-[#047857]"
                icon={<Smartphone className="w-3.5 h-3.5" />}
              />

              <ShotSmartUiAndMobileApp role="ADMIN" schoolName={schoolName} />

              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="20.1"
                  title="Day / Dark Mode व Movable Live Calendar Watch"
                  steps="टॉप बार में 1 क्लिक से Day या Dark Mode बदलें (A4 प्रिंट हमेशा सफ़ेद पेज में रहेंगे)। Live Calendar Watch को माउस/टच से स्क्रीन की किसी भी खाली जगह पर ड्रैग, लॉक, मिनीमाइज़ या रीसेट करें — यह Admin, Staff व Students सभी लॉगिन पर दिखती है।"
                  tone="border-slate-300 bg-slate-50"
                />
                <SubTabCard
                  code="20.2"
                  title="Logo Size / Stretch व Super Admin School Selector"
                  steps="बाएँ Sidebar मेनू के अंदर Logo Size / Stretch कंट्रोल से स्कूल नाम व लोगो का साइज सेट करें। मल्टी-स्कूल स्विच करने का School Selector अब Super Admin Control Center और Login Screen पर उपलब्ध है।"
                  tone="border-indigo-200 bg-indigo-50/50"
                />
              </div>
            </div>

            {/* Android App Play Store & Cloud Migration */}
            <div className="space-y-2 pt-1">
              <ModuleHeading
                num="21"
                titleHi="Android App (Play Store अपलोड) व नई होस्टिंग/डोमेन माइग्रेशन सारांश"
                titleEn="PWABuilder (.AAB/.APK), Digital Asset Links, Play Console & GitHub/Hostinger/Firebase Setup"
                accentBg="bg-[#D90429]"
                icon={<Globe className="w-3.5 h-3.5" />}
              />

              <div className="grid grid-cols-2 gap-2">
                <SubTabCard
                  code="21.1"
                  title="Android Play Store App (PWABuilder + TWA)"
                  steps="pwabuilder.com पर अपना https:// डोमेन डालकर Package ID (in.mmpsnagora.www.twa) से .aab व .apk डाउनलोड करें → Google Play Console में 512×512 Icon, 1024×500 Graphic व Privacy Policy के साथ अपलोड करें → Play App Signing SHA-256 को public/.well-known/assetlinks.json में जोड़ दें। हर वेब अपडेट ऐप में अपने-आप सिंक होगा!"
                  tone="border-emerald-200 bg-emerald-50/50"
                />
                <SubTabCard
                  code="21.2"
                  title="GitHub, ZIP Backup, Hostinger व Firebase सेटअप"
                  steps="Super Admin Control Center के अंदर 'Setup & Migration Guide' सेक्शन में GitHub → Netlify/Vercel/Render, ZIP → Hostinger (public_html + .htaccess), DNS/SSL और Firebase Authorized Domains की संपूर्ण कॉपी-पेस्ट गाइड व PDF डाउनलोड बटन हमेशा उपलब्ध है।"
                  tone="border-amber-200 bg-amber-50/60"
                />
              </div>

              <div className="rounded-xl border-2 border-[#0B1D51]/30 bg-blue-50/70 p-2.5 text-[9.5px] text-slate-800 leading-snug">
                <strong>लाइफटाइम डेटा व कोड सुरक्षा के 3 सुनहरे नियम:</strong> ① हर बड़े बदलाव के बाद <strong>Push to GitHub</strong> करें व <strong>ZIP Backup</strong> सेव रखें। ② साप्ताहिक <strong>PC Backup (.JSON)</strong> डाउनलोड करें। ③ नया डोमेन जोड़ने पर <strong>Firebase Console → Authentication → Authorized Domains</strong> में उस डोमेन को जोड़ना कभी न भूलें।
              </div>
            </div>
          </div>
        ),
      })}
    </>
  );
};
