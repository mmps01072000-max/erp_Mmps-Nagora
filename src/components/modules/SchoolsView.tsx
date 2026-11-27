import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Edit2,
  ExternalLink,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { SchoolTenantDoc } from '../../types/erp';
import { generateId, todayIso } from '../../lib/mediaUtils';

export const SchoolsView: React.FC = () => {
  const {
    lang,
    activeSchoolId,
    schoolsRegistry,
    currentSchoolTenant,
    isMasterOwner,
    studentsData,
    coreDirectory,
    switchActiveSchool,
    saveSchoolTenant,
    deleteSchoolTenant,
  } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form fields for Add / Edit School
  const [schoolName, setSchoolName] = useState('');
  const [code, setCode] = useState('');
  const [tagLine, setTagLine] = useState('Knowledge · Character · Excellence');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('Dhar');
  const [state, setState] = useState('Madhya Pradesh');
  const [pinCode, setPinCode] = useState('454660');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [uDiseCode, setUDiseCode] = useState('');
  const [affiliationBoard, setAffiliationBoard] = useState('MPBSE / CBSE');
  const [principalName, setPrincipalName] = useState('');
  const [adminLoginId, setAdminLoginId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [planName, setPlanName] = useState('Annual ERP Plan');
  const [validUntil, setValidUntil] = useState('2027-03-31');

  const showNotice = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(null), 6000);
  };

  const generateLoginFromSchoolName = (nameVal: string, nextIndex: number) => {
    const slug = nameVal
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10);
    return slug ? `${slug}.admin` : `school${nextIndex}.admin`;
  };

  const openAddNewSchool = () => {
    const nextNum = schoolsRegistry.length + 1;
    setEditingSchoolId(null);
    setSchoolName('');
    setCode(`SCH-${String(nextNum).padStart(2, '0')}`);
    setTagLine('Knowledge · Character · Excellence');
    setAddress('');
    setDistrict('Dhar');
    setState('Madhya Pradesh');
    setPinCode('454660');
    setPhone('');
    setEmail('');
    setUDiseCode('');
    setAffiliationBoard('MPBSE / CBSE');
    setPrincipalName('');
    setAdminLoginId(`school${nextNum}.admin`);
    setAdminPassword(`SCH@${Math.floor(1000 + Math.random() * 8999)}`);
    setPlanName('Annual ERP License');
    setValidUntil('2027-03-31');
    setShowModal(true);
  };

  const openEditSchool = (sch: SchoolTenantDoc) => {
    setEditingSchoolId(sch.id);
    setSchoolName(sch.schoolName);
    setCode(sch.code);
    setTagLine(sch.tagLine || 'Knowledge · Character · Excellence');
    setAddress(sch.address);
    setDistrict(sch.district || 'Dhar');
    setState(sch.state || 'Madhya Pradesh');
    setPinCode(sch.pinCode || '');
    setPhone(sch.phone || '');
    setEmail(sch.email || '');
    setUDiseCode(sch.uDiseCode || '');
    setAffiliationBoard(sch.affiliationBoard || 'MPBSE / CBSE');
    setPrincipalName(sch.principalName || '');
    setAdminLoginId(sch.adminLoginId);
    setAdminPassword(sch.adminPassword);
    setPlanName(sch.planName || 'Annual ERP License');
    setValidUntil(sch.validUntil || '2027-03-31');
    setShowModal(true);
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || !adminLoginId.trim() || !adminPassword.trim()) return;

    const isNew = !editingSchoolId;
    const id = editingSchoolId || generateId('sch');
    const existing = schoolsRegistry.find((s) => s.id === id);

    const tenantObj: SchoolTenantDoc = {
      id,
      code: code.trim() || `SCH-${String(schoolsRegistry.length + 1).padStart(2, '0')}`,
      schoolName: schoolName.trim(),
      tagLine: tagLine.trim() || 'Knowledge · Character · Excellence',
      address: address.trim(),
      district: district.trim(),
      state: state.trim(),
      pinCode: pinCode.trim(),
      phone: phone.trim(),
      email: email.trim(),
      uDiseCode: uDiseCode.trim(),
      affiliationBoard: affiliationBoard.trim(),
      principalName: principalName.trim() || 'Principal / Director',
      adminLoginId: adminLoginId.trim(),
      adminPassword: adminPassword.trim(),
      isPrimary: existing?.isPrimary || id === 'mmps_nagora',
      isActive: existing ? existing.isActive : true,
      planName: planName.trim() || 'Annual ERP License',
      validUntil: validUntil.trim() || '2027-03-31',
      createdAt: existing?.createdAt || todayIso(),
    };

    await saveSchoolTenant(tenantObj, isNew);
    setShowModal(false);
    showNotice(
      isNew
        ? `🎉 नया विद्यालय "${tenantObj.schoolName}" सफलतापूर्वक जोड़ दिया गया है! इसका अलग डेटाबेस तैयार हो गया है। Login ID: ${tenantObj.adminLoginId} | Password: ${tenantObj.adminPassword}`
        : `✅ विद्यालय "${tenantObj.schoolName}" की जानकारी और Login ID/Password अपडेट हो गए हैं!`
    );
  };

  const handleCopyCredentials = (sch: SchoolTenantDoc) => {
    const url = window.location.origin;
    const text =
      `🏫 *${sch.schoolName} — School ERP Login Details*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `🌐 *Website Link:* ${url}\n` +
      `🏷️ *School Code:* ${sch.code}\n` +
      `👤 *Admin Login ID:* ${sch.adminLoginId}\n` +
      `🔑 *Password / PIN:* ${sch.adminPassword}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `लॉगिन स्क्रीन पर अपना विद्यालय "${sch.schoolName}" चुनें और ऊपर दी गई Login ID व Password से अपना स्कूल सॉफ्टवेयर संचालित करें।`;

    navigator.clipboard?.writeText(text);
    showNotice(
      `📋 "${sch.schoolName}" की लॉगिन डिटेल्स (Link, Login ID: ${sch.adminLoginId}, Password: ${sch.adminPassword}) कॉपी हो गई हैं! अब आप इसे WhatsApp पर भेज सकते हैं।`
    );
  };

  const handleToggleSchoolActive = async (sch: SchoolTenantDoc) => {
    if (sch.isPrimary) return;
    const updated: SchoolTenantDoc = {
      ...sch,
      isActive: !sch.isActive,
    };
    await saveSchoolTenant(updated, false);
    showNotice(
      updated.isActive
        ? `✅ "${sch.schoolName}" का लॉगिन एक्सेस चालू (Active) कर दिया गया है।`
        : `🔒 "${sch.schoolName}" का लॉगिन एक्सेस अस्थायी रूप से बंद (Suspended) कर दिया गया है।`
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Multi-School SaaS Master Hero Banner */}
      <div className="bg-gradient-to-r from-[#061236] via-[#0B1D51] to-[#132C7A] text-white rounded-2xl p-5 sm:p-6 shadow-lg border-2 border-amber-400/80">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
              <Building2 className="w-4 h-4" />
              <span>
                {lang === 'hi'
                  ? 'मल्टी-स्कूल मास्टर पैनल (Multi-School SaaS Control Center)'
                  : 'MULTI-SCHOOL SAAS MASTER CONTROL CENTER'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              {lang === 'hi'
                ? '🏫 विद्यालय प्रबंधन एवं नए स्कूल ID / Password जनरेटर (Schools Module)'
                : '🏫 Multi-School Management & School Admin Credential Generator'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 max-w-3xl">
              {lang === 'hi'
                ? 'यहाँ आपका मुख्य स्कूल "Madani Memorial Public School" (#1 Primary School) और आपके द्वारा जोड़े गए अन्य सभी स्कूल दिखते हैं। हर स्कूल का डेटा (छात्र, फीस, रसीदें, उपस्थिति, परीक्षा, शिक्षक) 100% अलग-अलग सुरक्षित रहता है।'
                : 'Manage your primary school "Madani Memorial Public School" along with additional client schools. Every school gets a 100% isolated database and dedicated Admin Login ID & Password.'}
            </p>
          </div>

          {isMasterOwner && (
            <button
              type="button"
              onClick={openAddNewSchool}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-xs sm:text-sm font-black inline-flex items-center gap-2 cursor-pointer shadow-lg shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>
                {lang === 'hi'
                  ? '+ नया स्कूल जोड़ें व ID/Password बनाएं'
                  : '+ Add New School & Generate Login'}
              </span>
            </button>
          )}
        </div>

        {/* Currently Active School Indicator Bar */}
        <div className="mt-4 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 bg-white/10 rounded-xl p-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-emerald-300 uppercase">
                {lang === 'hi'
                  ? 'अभी स्क्रीन पर खुला हुआ सक्रिय विद्यालय (Currently Active Workspace):'
                  : 'Currently Active School Workspace:'}
              </div>
              <div className="text-sm sm:text-base font-black text-white flex items-center gap-2 flex-wrap">
                <span>{currentSchoolTenant.schoolName}</span>
                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-mono font-black">
                  {currentSchoolTenant.code}
                </span>
                <span className="text-xs font-normal text-blue-200">
                  ({studentsData.students.length} {lang === 'hi' ? 'छात्र' : 'Students'} ·{' '}
                  {coreDirectory.teachers.length} {lang === 'hi' ? 'शिक्षक' : 'Teachers'})
                </span>
              </div>
            </div>
          </div>

          {activeSchoolId !== 'mmps_nagora' && (
            <button
              type="button"
              onClick={() => switchActiveSchool('mmps_nagora')}
              className="px-4 py-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {lang === 'hi'
                  ? 'वापस मुख्य स्कूल (Madani Memorial Public School) पर आएं'
                  : 'Switch Back to Madani Memorial Public School'}
              </span>
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-400 text-emerald-950 p-4 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-between gap-3 shadow-xs">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Registered Schools Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {schoolsRegistry.map((sch, idx) => {
          const isCurrent = sch.id === activeSchoolId;
          return (
            <div
              key={sch.id}
              className={`rounded-2xl border-2 p-5 shadow-sm transition-all flex flex-col justify-between space-y-4 ${
                isCurrent
                  ? 'bg-gradient-to-br from-blue-50/90 via-white to-amber-50/60 border-[#0018A8] ring-2 ring-[#0018A8]/20'
                  : 'bg-white border-slate-200 hover:border-blue-300'
              }`}
            >
              <div className="space-y-3">
                {/* School Header & Badges */}
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#0B1D51] text-amber-300 font-mono text-xs font-black">
                        #{idx + 1} · {sch.code}
                      </span>
                      {sch.isPrimary ? (
                        <span className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#D90429] to-amber-600 text-white text-[11px] font-black uppercase">
                          ★ मुख्य विद्यालय (YOUR PRIMARY SCHOOL)
                        </span>
                      ) : (
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase ${
                            sch.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {sch.isActive ? '● ACTIVE SCHOOL' : '● SUSPENDED / INACTIVE'}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-black">
                          ✓ अभी खुला है (ACTIVE NOW)
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-black text-[#0B1D51]">{sch.schoolName}</h2>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3.5 h-3.5 text-[#D90429] shrink-0" />
                      <span>
                        {sch.address}
                        {sch.district ? `, ${sch.district}` : ''}
                        {sch.state ? ` (${sch.state})` : ''}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Principal & Contact Info */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">
                      {lang === 'hi' ? 'प्राचार्य / संचालक' : 'Principal / Director'}
                    </span>
                    <strong className="text-slate-900 truncate block">
                      {sch.principalName || '—'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">
                      {lang === 'hi' ? 'मोबाइल नंबर' : 'Mobile No'}
                    </span>
                    <strong className="font-mono text-slate-900 truncate block">
                      {sch.phone || '—'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-500 block">
                      {lang === 'hi' ? 'प्लान / वैधता' : 'Plan / Validity'}
                    </span>
                    <strong className="text-[#0018A8] truncate block">
                      {sch.planName || 'Active'} ({sch.validUntil || 'Lifetime'})
                    </strong>
                  </div>
                </div>

                {/* School Admin Login ID & Password Box */}
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-[#0B1D51] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#D90429]" />
                      <span>
                        {sch.isPrimary
                          ? lang === 'hi'
                            ? 'मास्टर सुपर एडमिन लॉगिन (Master Super Admin Login)'
                            : 'Master Super Admin Login'
                          : lang === 'hi'
                          ? 'इस स्कूल को देने के लिए एडमिन Login ID व Password:'
                          : 'Generated Admin Login ID & Password for This School:'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCredentials(sch)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{lang === 'hi' ? 'Copy / WhatsApp' : 'Copy Login'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-500 font-bold">Login ID:</span>
                      <strong className="font-mono font-black text-[#0018A8] select-all">
                        {sch.adminLoginId}
                      </strong>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-500 font-bold">Password / PIN:</span>
                      <strong className="font-mono font-black text-[#D90429] select-all">
                        {sch.adminPassword}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await switchActiveSchool(sch.id);
                    showNotice(
                      `🔄 अब आप "${sch.schoolName}" (${sch.code}) के सॉफ्टवेयर और डेटाबेस में काम कर रहे हैं।`
                    );
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                    isCurrent
                      ? 'bg-emerald-600 text-white'
                      : 'bg-gradient-to-r from-[#0B1D51] to-[#0018A8] hover:from-[#0018A8] hover:to-[#D90429] text-white'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>
                    {isCurrent
                      ? lang === 'hi'
                        ? '✓ यही स्कूल अभी खुला है'
                        : '✓ Currently Open'
                      : lang === 'hi'
                      ? '🔄 इस स्कूल का सॉफ्टवेयर खोलें (Open School)'
                      : '🔄 Switch & Operate This School'}
                  </span>
                </button>

                {isMasterOwner && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditSchool(sch)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-blue-50 text-slate-700 hover:text-[#0018A8] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'एडिट / पासवर्ड बदलें' : 'Edit / Password'}</span>
                    </button>

                    {!sch.isPrimary && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleSchoolActive(sch)}
                          className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                            sch.isActive
                              ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                              : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                          }`}
                        >
                          {sch.isActive ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'रोकें' : 'Suspend'}</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'चालू करें' : 'Activate'}</span>
                            </>
                          )}
                        </button>

                        {confirmDeleteId === sch.id ? (
                          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded-xl px-2 py-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSchoolTenant(sch.id);
                                setConfirmDeleteId(null);
                                showNotice(`🗑️ "${sch.schoolName}" को सूची से हटा दिया गया।`);
                              }}
                              className="px-2 py-1 rounded bg-[#D90429] text-white text-[10px] font-black cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 text-slate-600 text-[10px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sch.id)}
                            className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#D90429] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* How Multi-School Works Info Box */}
      <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-[#0018A8]" />
          <span>
            {lang === 'hi'
              ? '💡 दूसरे स्कूल को सॉफ्टवेयर कैसे दें और यह कैसे काम करता है?'
              : '💡 How to Onboard Another School & How Multi-School Isolation Works'}
          </span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
          <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1">
            <strong className="text-[#0B1D51] block">
              1. नया स्कूल जोड़ें और ID/Password बनाएं
            </strong>
            <p>
              ऊपर <b>&ldquo;+ नया स्कूल जोड़ें&rdquo;</b> बटन पर क्लिक करके दूसरे स्कूल का नाम, पता, प्राचार्य का नाम डालें और उनके लिए एक <b>Admin Login ID</b> और <b>Password</b> जनरेट करके सेव कर दें।
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1">
            <strong className="text-[#0B1D51] block">
              2. हर स्कूल का 100% अलग डेटाबेस
            </strong>
            <p>
              आपके स्कूल <b>(Madani Memorial Public School)</b> का डेटा और दूसरे स्कूल का डेटा सर्वर पर बिल्कुल अलग-अलग फाइल में सेव होता है। दूसरे स्कूल के छात्र, फीस, रसीदें और टीचर आपके स्कूल में मिक्स नहीं होंगे।
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
            <strong className="text-[#0B1D51] block">
              3. दूसरे स्कूल द्वारा लॉगिन एवं संचालन
            </strong>
            <p>
              जब दूसरा स्कूल आपकी वेबसाइट खोलेगा और लॉगिन स्क्रीन पर अपना स्कूल चुनकर आपकी दी हुई <b>Login ID &amp; Password</b> डालेगा, तो उसे सिर्फ <b>उसी के स्कूल का सॉफ्टवेयर</b> खुलेगा और वह अपने स्कूल के छात्र, टीचर व फीस स्वतंत्र रूप से चला सकेगा।
            </p>
          </div>
        </div>
      </div>

      {/* Modal for Adding / Editing a School & Generating Credentials */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border-2 border-blue-300 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#0B1D51]">
                  {editingSchoolId
                    ? lang === 'hi'
                      ? '✏️ विद्यालय की जानकारी एवं Login ID / Password अपडेट करें'
                      : '✏️ Edit School Details & Admin Login Credentials'
                    : lang === 'hi'
                    ? '🏫 नया स्कूल जोड़ें एवं Admin Login ID / Password जनरेट करें'
                    : '🏫 Add New School & Generate Admin Login Credentials'}
                </h2>
                <p className="text-xs text-slate-600">
                  इस स्कूल के लिए अलग डेटाबेस और एडमिन लॉगिन आईडी/पासवर्ड तुरंत तैयार हो जाएगा।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSchool} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block font-extrabold text-slate-700 mb-1">
                    विद्यालय का पूरा नाम (School Name) *
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSchoolName(val);
                      if (!editingSchoolId) {
                        setAdminLoginId(
                          generateLoginFromSchoolName(val, schoolsRegistry.length + 1)
                        );
                      }
                    }}
                    placeholder="e.g. Sunrise Public School, Badnawar"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold text-slate-900"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block font-extrabold text-slate-700 mb-1">
                    स्कूल कोड (School Code) *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="SCH-02"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono font-bold text-[#0018A8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    प्राचार्य / संचालक का नाम (Principal) *
                  </label>
                  <input
                    type="text"
                    required
                    value={principalName}
                    onChange={(e) => setPrincipalName(e.target.value)}
                    placeholder="Principal / Director Name"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    मोबाइल नंबर (Mobile No) *
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    U-DISE कोड / बोर्ड (Board)
                  </label>
                  <input
                    type="text"
                    value={affiliationBoard}
                    onChange={(e) => setAffiliationBoard(e.target.value)}
                    placeholder="MPBSE / CBSE"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    पता / गाँव / शहर (Address) *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Village / Town / Tehsil"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    जिला (District)
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Dhar"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    प्लान व वैधता (Plan &amp; Validity)
                  </label>
                  <input
                    type="text"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Annual ERP Plan"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {/* Credential Generator Box */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-amber-50 border-2 border-blue-300 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0B1D51] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#D90429]" />
                    <span>
                      इस स्कूल को देने के लिए Admin Login ID एवं Password (आप इसे अपनी पसंद से भी लिख सकते हैं):
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminLoginId(
                        generateLoginFromSchoolName(
                          schoolName || 'school',
                          schoolsRegistry.length + 1
                        )
                      );
                      setAdminPassword(`SCH@${Math.floor(1000 + Math.random() * 8999)}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0018A8] text-white text-[11px] font-bold cursor-pointer"
                  >
                    🔄 Auto-Generate New Password
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-extrabold text-[#0B1D51] mb-1">
                      School Admin Login ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={adminLoginId}
                      onChange={(e) => setAdminLoginId(e.target.value)}
                      placeholder="e.g. sunrise.admin"
                      className="w-full h-10 px-3 rounded-xl border-2 border-blue-300 bg-white font-mono font-black text-[#0018A8]"
                    />
                  </div>
                  <div>
                    <label className="block font-extrabold text-[#0B1D51] mb-1">
                      School Admin Password / PIN (कम से कम 4 अक्षर/अंक) *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="e.g. SCH@4590 or 1234"
                      className="w-full h-10 px-3 rounded-xl border-2 border-rose-300 bg-white font-mono font-black text-[#D90429]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white font-black cursor-pointer shadow-md inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {editingSchoolId
                      ? 'अपडेट सेव करें (Save Changes)'
                      : 'स्कूल जोड़ें व ID/Password बनाएं (Create School)'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
