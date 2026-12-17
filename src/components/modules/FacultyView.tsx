import React, { useState } from 'react';
import { UserPlus, Camera, Trash2, Edit2, KeyRound, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { DEFAULT_PORTAL_PASSWORD, Teacher } from '../../types/erp';
import { formatCurrency, generateId, resolveMediaUri, todayIso } from '../../lib/mediaUtils';
import {
  sanitizeMobile10,
  isValidMobile10,
  sanitizeSssm9,
  isValidSssm9,
  sanitizeAadhaar12,
  isValidAadhaar12,
} from '../../lib/validationUtils';
import { t } from '../../lib/i18n';

export const FacultyView: React.FC = () => {
  const {
    lang,
    coreDirectory,
    mediaCache,
    updateCoreDirectory,
    updateAccessControl,
    uploadMediaPhoto,
  } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [fatherOrHusbandName, setFatherOrHusbandName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [dob, setDob] = useState('');
  const [samagraId, setSamagraId] = useState('');
  const [aadharNo, setAadharNo] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('Assistant Teacher');
  const [qualification, setQualification] = useState('');
  const [salary, setSalary] = useState(15000);
  const [subjectsText, setSubjectsText] = useState('');
  const [classesText, setClassesText] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [uploading, setUploading] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [rowUploadingId, setRowUploadingId] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const openNew = () => {
    setEditingId(null);
    setName('');
    setFatherOrHusbandName('');
    setMotherName('');
    setDob('');
    setSamagraId('');
    setAadharNo('');
    setPhone('');
    setEmail('');
    setDesignation('Assistant Teacher');
    setQualification('');
    setSalary(15000);
    setSubjectsText('');
    setClassesText('');
    setPhotoUrl('');
    setLoginUsername('');
    setLoginPassword(DEFAULT_PORTAL_PASSWORD);
    setShowModal(true);
  };

  const openEdit = (tch: Teacher) => {
    setEditingId(tch.id);
    setName(tch.name);
    setFatherOrHusbandName(tch.fatherOrHusbandName || '');
    setMotherName(tch.motherName || '');
    setDob(tch.dob || '');
    setSamagraId(sanitizeSssm9(tch.samagraId || ''));
    setAadharNo(sanitizeAadhaar12(tch.aadharNo || ''));
    setPhone(tch.phone);
    setEmail(tch.email || '');
    setDesignation(tch.designation || 'Assistant Teacher');
    setQualification(tch.qualification || '');
    setSalary(tch.salary || 15000);
    setSubjectsText((tch.subjects || []).join(', '));
    setClassesText((tch.assignedClasses || []).join(', '));
    setPhotoUrl(tch.photoUrl || '');
    setLoginUsername(tch.loginUsername || sanitizeMobile10(tch.phone) || '');
    setLoginPassword(tch.loginPassword || DEFAULT_PORTAL_PASSWORD);
    setShowModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uri = await uploadMediaPhoto('TEACHER', editingId || name || `tch_${Date.now()}`, file);
      setPhotoUrl(uri);
    } finally {
      setUploading(false);
    }
  };

  const handleQuickTeacherRowPhoto = async (tch: Teacher, file?: File) => {
    if (!file) return;
    setRowUploadingId(tch.id);
    try {
      const uri = await uploadMediaPhoto('TEACHER', tch.id, file);
      updateCoreDirectory((prev) => ({
        ...prev,
        teachers: prev.teachers.map((item) =>
          item.id === tch.id ? { ...item, photoUrl: uri } : item
        ),
      }));
      setNoticeText(`✅ ${tch.name} का फोटो सफलतापूर्वक अपलोड हो गया!`);
      setTimeout(() => setNoticeText(null), 5000);
    } finally {
      setRowUploadingId(null);
    }
  };

  const handleBulkTeacherPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    setBulkUploading(true);
    try {
      const pool = coreDirectory.teachers;
      const usedIds = new Set<string>();
      const assignments: Array<{ teacher: Teacher; file: File }> = [];
      const unmatched: File[] = [];

      const norm = (s: string) =>
        s
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9\u0900-\u097F]/g, '');

      for (const file of fileArray) {
        const base = norm(file.name.replace(/\.[^/.]+$/, ''));
        const matched = pool.find(
          (tItem) =>
            !usedIds.has(tItem.id) &&
            (norm(tItem.employeeId || '') === base ||
              norm(tItem.name) === base ||
              (norm(tItem.name).length >= 3 && base.includes(norm(tItem.name))) ||
              (tItem.loginUsername && norm(tItem.loginUsername) === base))
        );
        if (matched) {
          usedIds.add(matched.id);
          assignments.push({ teacher: matched, file });
        } else {
          unmatched.push(file);
        }
      }

      const remaining = [
        ...pool.filter((tItem) => !usedIds.has(tItem.id) && !tItem.photoUrl),
        ...pool.filter((tItem) => !usedIds.has(tItem.id) && Boolean(tItem.photoUrl)),
      ];
      unmatched.forEach((file, idx) => {
        if (remaining[idx]) {
          usedIds.add(remaining[idx].id);
          assignments.push({ teacher: remaining[idx], file });
        }
      });

      const uploadedMap: Record<string, string> = {};
      for (const item of assignments) {
        uploadedMap[item.teacher.id] = await uploadMediaPhoto(
          'TEACHER',
          item.teacher.id,
          item.file
        );
      }

      updateCoreDirectory((prev) => ({
        ...prev,
        teachers: prev.teachers.map((tItem) =>
          uploadedMap[tItem.id] ? { ...tItem, photoUrl: uploadedMap[tItem.id] } : tItem
        ),
      }));

      setNoticeText(
        `🎉 एक साथ ${assignments.length} शिक्षकों के फोटो बल्क में सफलतापूर्वक अपलोड हो गए!`
      );
      setTimeout(() => setNoticeText(null), 6000);
    } finally {
      setBulkUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!isValidMobile10(phone)) {
      setNoticeText(
        `⚠️ शिक्षक का मोबाइल नंबर पूरे 10 अंकों का होना अनिवार्य है (अभी ${phone.length} अंक हैं — न 9 अंक, न 11 अंक)।`
      );
      return;
    }
    const cleanSamagra = sanitizeSssm9(samagraId);
    if (cleanSamagra && !isValidSssm9(cleanSamagra)) {
      setNoticeText(
        `⚠️ समग्र आईडी ठीक 9 अंकों की होनी चाहिए (अभी ${cleanSamagra.length} अंक हैं)।`
      );
      return;
    }
    const cleanAadhar = sanitizeAadhaar12(aadharNo);
    if (cleanAadhar && !isValidAadhaar12(cleanAadhar)) {
      setNoticeText(
        `⚠️ आधार कार्ड नंबर ठीक 12 अंकों का होना चाहिए (अभी ${cleanAadhar.length} अंक हैं)।`
      );
      return;
    }
    const id = editingId || generateId('tch');
    const existing = coreDirectory.teachers.find((x) => x.id === id);
    const cleanPhone10 = sanitizeMobile10(phone);
    const username =
      loginUsername.trim() ||
      cleanPhone10 ||
      existing?.loginUsername ||
      `mmps.${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
    const password =
      loginPassword.trim() ||
      existing?.loginPassword ||
      DEFAULT_PORTAL_PASSWORD;

    const teacherObj: Teacher = {
      id,
      employeeId: existing?.employeeId || `EMP-${String(coreDirectory.teachers.length + 1).padStart(3, '0')}`,
      name: name.trim(),
      fatherOrHusbandName: fatherOrHusbandName.trim(),
      motherName: motherName.trim(),
      dob: dob.trim(),
      samagraId: cleanSamagra,
      aadharNo: cleanAadhar,
      phone: cleanPhone10,
      email: email.trim(),
      designation,
      qualification: qualification.trim(),
      salary: Number(salary),
      subjects: subjectsText.split(',').map((s) => s.trim()).filter(Boolean),
      assignedClasses: classesText.split(',').map((s) => s.trim()).filter(Boolean),
      joiningDate: existing?.joiningDate || todayIso(),
      photoUrl,
      isActive: true,
      loginUsername: username,
      loginPassword: password,
    };

    updateCoreDirectory((prev) => {
      const exists = prev.teachers.some((tItem) => tItem.id === id);
      return {
        ...prev,
        teachers: exists
          ? prev.teachers.map((tItem) => (tItem.id === id ? teacherObj : tItem))
          : [teacherObj, ...prev.teachers],
      };
    });

    // Auto-sync staff login credential to access_control
    updateAccessControl((prev) => {
      const credIdx = prev.credentials.findIndex((c) => c.entityId === id);
      const cred = {
        id: credIdx >= 0 ? prev.credentials[credIdx].id : generateId('cred'),
        entityType: 'TEACHER' as const,
        entityId: id,
        name: teacherObj.name,
        username,
        password,
        roleOrClass: teacherObj.designation || 'Teacher',
        isActive: true,
        updatedAt: new Date().toISOString(),
      };
      const next = [...prev.credentials];
      if (credIdx >= 0) next[credIdx] = cred;
      else next.unshift(cred);
      return { ...prev, credentials: next };
    });

    setShowModal(false);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#3B0764] via-[#6D28D9] to-[#4338CA] text-white rounded-2xl p-5 shadow-md border border-purple-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-purple-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Faculty Directory · Auto Login Credentials · Payroll Sync
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navFaculty')}</h1>
          <p className="text-xs text-purple-100 mt-0.5 font-mono">
            {coreDirectory.teachers.length} Faculty &amp; Staff Members Registered
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold cursor-pointer shadow-sm">
            <Camera className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {bulkUploading ? 'Uploading...' : '📸 Bulk Upload Photos (बल्क फोटो अपलोड)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={bulkUploading}
              onChange={(e) => handleBulkTeacherPhotos(e.target.files)}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Faculty / Staff</span>
          </button>
        </div>
      </div>

      {noticeText && (
        <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-extrabold">
          {noticeText}
        </div>
      )}

      <div className="bg-white/95 border-2 border-purple-200/80 rounded-2xl overflow-hidden shadow-xs">
        {coreDirectory.teachers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No faculty records added yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-purple-200 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 text-[11px] font-extrabold text-[#3B0764] uppercase">
                  <th className="py-3 px-4">Staff Member &amp; Quick Photo</th>
                  <th className="py-3 px-3">Designation &amp; Contact</th>
                  <th className="py-3 px-3">Subjects &amp; Classes</th>
                  <th className="py-3 px-3">Auto Login Credential</th>
                  <th className="py-3 px-3 text-right">Salary</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {coreDirectory.teachers.map((tch) => {
                  const photo = resolveMediaUri(tch.photoUrl, mediaCache);
                  return (
                    <tr key={tch.id}>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          {photo ? (
                            <img src={photo} alt={tch.name} className="w-9 h-9 rounded-lg object-cover border border-slate-200" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[#0F2744]">
                              {tch.name[0]}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900 text-sm">{tch.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="font-mono text-slate-500">{tch.employeeId} · {tch.qualification || '—'}</p>
                              <label className="px-2 py-0.5 rounded bg-purple-50 hover:bg-purple-700 text-purple-800 hover:text-white border border-purple-200 text-[10px] font-extrabold cursor-pointer">
                                {rowUploadingId === tch.id ? '...' : '📷 फोटो'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={rowUploadingId === tch.id}
                                  onChange={(e) => handleQuickTeacherRowPhoto(tch, e.target.files?.[0])}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">{tch.designation}</div>
                        <div className="font-mono text-slate-500">{tch.phone}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-800">{(tch.subjects || []).join(', ') || '—'}</div>
                        <div className="text-slate-500">{(tch.assignedClasses || []).join(', ') || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <div className="flex items-center gap-1 text-slate-700">
                          <KeyRound className="w-3 h-3 text-amber-700" />
                          <span>{tch.loginUsername || '—'}</span>
                        </div>
                        <div className="text-slate-400">Pass: {tch.loginPassword || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency(tch.salary || 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(tch)} className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCoreDirectory((prev) => ({
                                ...prev,
                                teachers: prev.teachers.filter((x) => x.id !== tch.id),
                              }))
                            }
                            className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border-2 border-blue-200 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl my-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white flex items-center justify-between shrink-0">
              <h2 className="text-sm font-extrabold">
                {editingId ? 'Edit Faculty Member (शिक्षक विवरण संशोधित करें)' : 'Add Faculty / Staff (नया शिक्षक / स्टाफ जोड़ें)'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                  {resolveMediaUri(photoUrl, mediaCache, undefined, editingId || loginUsername || name) ? (
                    <img
                      src={resolveMediaUri(photoUrl, mediaCache, undefined, editingId || loginUsername || name)}
                      alt="Teacher"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <label className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-slate-50">
                  {uploading ? 'Uploading...' : 'Upload Photo (फोटो अपलोड करें)'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Full Name (पूरा नाम) *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Father&apos;s / Husband&apos;s Name (पिता / पति का नाम)
                  </label>
                  <input
                    value={fatherOrHusbandName}
                    onChange={(e) => setFatherOrHusbandName(e.target.value)}
                    placeholder="Father's / Husband's Name"
                    className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Mother&apos;s Name (माता का नाम)
                  </label>
                  <input
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder="Mother's Name"
                    className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Date of Birth (जन्मतिथि)
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Samagra ID (समग्र आईडी — 9 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="9-digit Samagra ID"
                    value={samagraId}
                    onChange={(e) => setSamagraId(sanitizeSssm9(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      samagraId && !isValidSssm9(samagraId)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Aadhaar Card No. (आधार नंबर — 12 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12-digit Aadhaar No."
                    value={aadharNo}
                    onChange={(e) => setAadharNo(sanitizeAadhaar12(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      aadharNo && !isValidAadhaar12(aadharNo)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Phone (मोबाइल — फिक्स 10 अंक) *
                  </label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit Mobile No"
                    value={phone}
                    onChange={(e) => setPhone(sanitizeMobile10(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      phone && !isValidMobile10(phone)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Email (ईमेल आईडी)</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Designation</label>
                  <input value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Qualification</label>
                  <input value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="M.Sc, B.Ed" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Monthly Salary (₹)</label>
                  <input type="number" value={salary} onChange={(e) => setSalary(Number(e.target.value))} className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Subjects (comma-separated)</label>
                <input value={subjectsText} onChange={(e) => setSubjectsText(e.target.value)} placeholder="Mathematics, Science" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Assigned Classes (comma-separated)</label>
                <input value={classesText} onChange={(e) => setClassesText(e.target.value)} placeholder="Class 6, Class 7, Class 8" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#0018A8]" />
                    <span>Staff Login ID &amp; Password Reset</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginPassword(DEFAULT_PORTAL_PASSWORD)}
                    className="text-[11px] font-bold text-[#D90429] hover:underline cursor-pointer"
                  >
                    Reset to Default ({DEFAULT_PORTAL_PASSWORD})
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Login Username / Mobile No.</label>
                    <input
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="10-digit Mobile No. (auto if empty)"
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Login Password / PIN</label>
                    <input
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Set Staff Password"
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm">
                  {editingId ? 'Update Staff & Credentials' : 'Save Staff (स्टाफ सेव करें)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
