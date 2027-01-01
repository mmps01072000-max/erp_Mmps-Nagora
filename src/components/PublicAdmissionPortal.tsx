import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { CheckCircle2, Send, Printer, ArrowLeft, MessageCircle, GraduationCap } from 'lucide-react';
import { db, SCHOOL_ID } from '../lib/firebase';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  generateId,
  todayIso,
} from '../lib/mediaUtils';
import { AdmissionRequest, RouteFeeGroup, SchoolClass } from '../types/erp';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import { DEFAULT_CORE_DIRECTORY, DEFAULT_STUDENTS_DATA } from '../context/ErpContext';
import { stripUndefinedDeep } from '../lib/normalizePayload';
import { printHtmlDocument } from '../lib/printUtils';
import {
  sanitizeAadhaar12,
  sanitizeMobile10,
  sanitizeSssm9,
  validateStudentAccuracyFields,
} from '../lib/validationUtils';

interface PublicAdmissionPortalProps {
  onBackToErp?: () => void;
}

export const PublicAdmissionPortal: React.FC<PublicAdmissionPortalProps> = ({ onBackToErp }) => {
  const [lang, setLang] = useState<'en' | 'hi'>('hi');
  const [classes, setClasses] = useState<SchoolClass[]>(DEFAULT_CORE_DIRECTORY.classes);
  const [villageGroups, setVillageGroups] = useState<RouteFeeGroup[]>(
    DEFAULT_CORE_DIRECTORY.routeFeeGroups
  );
  const [schoolPhone, setSchoolPhone] = useState('');
  const [activeSession, setActiveSession] = useState('2026-27');

  const [studentName, setStudentName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Male');
  const [applyingClass, setApplyingClass] = useState('Class 1');
  const [villageCategory, setVillageCategory] = useState('Nagora');
  const [previousSchool, setPreviousSchool] = useState('');
  const [previousPercentage, setPreviousPercentage] = useState('');
  const [aadharNo, setAadharNo] = useState('');
  const [sssmId, setSssmId] = useState('');
  const [caste, setCaste] = useState('');
  const [address, setAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<AdmissionRequest | null>(null);

  useEffect(() => {
    // Pull latest classes, village categories, and school phone live from Firestore
    const loadSchoolInfo = async () => {
      try {
        const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', 'core_directory'));
        if (!snap.exists()) return;
        const raw = snap.data() as Record<string, unknown>;
        const payload =
          typeof raw.payload === 'string'
            ? JSON.parse(raw.payload)
            : raw.payload && typeof raw.payload === 'object'
            ? raw.payload
            : raw;

        if (Array.isArray(payload.classes) && payload.classes.length > 0) {
          setClasses(
            payload.classes.map((c: unknown, idx: number) =>
              typeof c === 'string'
                ? { id: `cls_${idx}`, name: c }
                : {
                    id: String((c as Record<string, unknown>).id || `cls_${idx}`),
                    name: String((c as Record<string, unknown>).name || (c as Record<string, unknown>).className || `Class ${idx + 1}`),
                  }
            )
          );
        }
        if (Array.isArray(payload.routeFeeGroups) && payload.routeFeeGroups.length > 0) {
          setVillageGroups(payload.routeFeeGroups as RouteFeeGroup[]);
        }
        if (payload.settings?.phone) {
          setSchoolPhone(String(payload.settings.phone));
        }
        if (payload.settings?.activeAcademicYear) {
          setActiveSession(String(payload.settings.activeAcademicYear));
        }
      } catch {
        // Fallback to defaults if offline
      }
    };
    loadSchoolInfo();
  }, []);

  const selectedVillageGroup =
    villageGroups.find((g) => g.name.toLowerCase() === villageCategory.toLowerCase()) ||
    villageGroups[0];
  const estimatedAnnualFee = Number(selectedVillageGroup?.classFees?.[applyingClass] ?? 6500);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !fatherName.trim() || !guardianPhone.trim()) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया विद्यार्थी का नाम, पिता का नाम और मोबाइल नंबर अवश्य भरें।'
          : 'Please enter Student Name, Father Name, and Guardian Mobile Number.'
      );
      return;
    }

    const valErr = validateStudentAccuracyFields(
      {
        guardianPhone,
        aadharNo,
        sssmId,
        requireMobile: true,
      },
      lang
    );
    if (valErr) {
      setErrorMsg(valErr);
      return;
    }
    if (whatsappPhone.trim() && whatsappPhone.trim().length !== 10) {
      setErrorMsg(
        lang === 'hi'
          ? 'त्रुटि: WhatsApp मोबाइल नंबर ठीक 10 अंकों का होना चाहिए।'
          : 'Error: WhatsApp mobile number must be exactly 10 digits.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const modRef = doc(db, 'schools', SCHOOL_ID, 'sync_modules', 'students_data');
      const existingSnap = await getDoc(modRef);
      let existingRaw: Record<string, unknown> = {};
      let format: 'payload_object' | 'payload_json' | 'top_level' = 'payload_object';
      let currentPayload: Record<string, unknown> = { ...DEFAULT_STUDENTS_DATA };

      if (existingSnap.exists()) {
        existingRaw = existingSnap.data() as Record<string, unknown>;
        if (typeof existingRaw.payload === 'string') {
          format = 'payload_json';
          try {
            currentPayload = { ...DEFAULT_STUDENTS_DATA, ...JSON.parse(existingRaw.payload) };
          } catch {
            currentPayload = { ...DEFAULT_STUDENTS_DATA };
          }
        } else if (existingRaw.payload && typeof existingRaw.payload === 'object') {
          format = 'payload_object';
          currentPayload = {
            ...DEFAULT_STUDENTS_DATA,
            ...(existingRaw.payload as Record<string, unknown>),
          };
        } else {
          format = 'top_level';
          currentPayload = { ...DEFAULT_STUDENTS_DATA, ...existingRaw };
        }
      }

      const prevRequests = Array.isArray(currentPayload.admissionRequests)
        ? (currentPayload.admissionRequests as AdmissionRequest[])
        : [];

      const requestNo = `REQ-${new Date().getFullYear()}-${String(prevRequests.length + 101).padStart(3, '0')}`;
      const newReq: AdmissionRequest = {
        id: generateId('req'),
        requestNo,
        studentName: studentName.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        guardianPhone: guardianPhone.trim(),
        whatsappPhone: (whatsappPhone || guardianPhone).trim(),
        dob,
        gender,
        applyingClass,
        villageCategory,
        address: address.trim() || villageCategory,
        previousSchool: previousSchool.trim(),
        previousPercentage: previousPercentage.trim(),
        aadharNo: aadharNo.trim(),
        sssmId: sssmId.trim(),
        caste: caste.trim(),
        source: 'ONLINE_PORTAL',
        status: 'NEW',
        followUpDate: todayIso(),
        notes: 'Submitted via Online Admission Portal',
        submittedAt: new Date().toISOString(),
      };

      const updatedPayload = stripUndefinedDeep({
        ...currentPayload,
        admissionRequests: [newReq, ...prevRequests],
      });

      const now = new Date().toISOString();
      const writeId = `portal_${Date.now()}`;
      let docBody: Record<string, unknown>;
      if (format === 'payload_json') {
        docBody = {
          moduleId: 'students_data',
          schoolId: SCHOOL_ID,
          payload: JSON.stringify(updatedPayload),
          lastClientWriteId: writeId,
          updatedByDevice: 'Online Admission Portal',
          updatedByUid: 'public_admission_portal',
          updatedAt: now,
        };
      } else if (format === 'top_level') {
        docBody = {
          ...updatedPayload,
          moduleId: 'students_data',
          schoolId: SCHOOL_ID,
          lastClientWriteId: writeId,
          updatedByDevice: 'Online Admission Portal',
          updatedByUid: 'public_admission_portal',
          updatedAt: now,
        };
      } else {
        docBody = {
          moduleId: 'students_data',
          schoolId: SCHOOL_ID,
          payload: updatedPayload,
          lastClientWriteId: writeId,
          updatedByDevice: 'Online Admission Portal',
          updatedByUid: 'public_admission_portal',
          updatedAt: now,
        };
      }

      await setDoc(modRef, stripUndefinedDeep(docBody), { merge: true });
      setSubmittedReq(newReq);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not submit application. Please check internet connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Controls */}
        <div className="flex items-center justify-between gap-3 no-print">
          {onBackToErp ? (
            <button
              type="button"
              onClick={onBackToErp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'ERP पर वापस जाएं' : 'Back to School ERP'}</span>
            </button>
          ) : (
            <a
              href={window.location.pathname}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>School ERP Login</span>
            </a>
          )}

          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer ${
                lang === 'hi' ? 'bg-[#D90429] text-white' : 'text-slate-600'
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer ${
                lang === 'en' ? 'bg-[#0018A8] text-white' : 'text-slate-600'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* School Brand Header Card */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="h-2 bg-gradient-to-r from-[#D90429] via-[#7B0D69] to-[#0018A8]" />
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200">
            <div className="flex items-center gap-3.5 flex-1 min-w-0 w-full">
              <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full p-1 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 shadow-md shrink-0">
                <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                  <img
                    src={DEFAULT_DOCUMENT_CREST_LOGO}
                    alt="Madani Memorial Public School Logo"
                    className="w-full h-full rounded-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
              <img
                src={DEFAULT_SCHOOL_CREST}
                alt="Madani Memorial Public School"
                className="flex-1 min-w-0 w-full h-20 sm:h-24 object-fill"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="text-center sm:text-right">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-50 border border-red-200 text-[#D90429] text-xs font-extrabold">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? `ऑनलाइन प्रवेश आवेदन • सत्र ${activeSession}`
                    : `ONLINE ADMISSION FORM • SESSION ${activeSession}`}
                </span>
              </span>
              <p className="text-xs text-slate-600 mt-1.5 font-medium">
                {lang === 'hi'
                  ? 'नगोरा, बदनावर, जिला धार (मध्य प्रदेश)'
                  : 'Nagora, Badnawar, Dist. Dhar (Madhya Pradesh)'}
              </p>
            </div>
          </div>

          {submittedReq ? (
            <div className="p-6 sm:p-8 space-y-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'ऑनलाइन प्रवेश आवेदन सफलतापूर्वक प्राप्त हुआ!'
                    : 'Online Admission Application Submitted!'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'hi'
                    ? 'आपका आवेदन सीधे स्कूल कार्यालय के ERP सिस्टम में दर्ज हो गया है। कृपया अपना आवेदन क्रमांक संभाल कर रखें।'
                    : 'Your application has been synced directly to the school office ERP. Please keep your Request ID for reference.'}
                </p>
              </div>

              <div className="max-w-md mx-auto bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Request No / आवेदन क्रमांक:</span>
                  <span className="font-mono font-extrabold text-[#D90429]">{submittedReq.requestNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name / छात्र:</span>
                  <span className="font-bold text-slate-900">{submittedReq.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Father Name / पिता:</span>
                  <span className="font-semibold text-slate-800">{submittedReq.fatherName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class &amp; Village:</span>
                  <span className="font-bold text-[#0018A8]">
                    {submittedReq.applyingClass} · {submittedReq.villageCategory}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated Annual Fee:</span>
                  <span className="font-mono font-bold text-emerald-700">
                    ₹{estimatedAnnualFee.toLocaleString('en-IN')}/yr
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
                <a
                  href={buildWhatsAppUrl(
                    schoolPhone || submittedReq.guardianPhone,
                    `नमस्ते! मैंने Madani Memorial Public School में ऑनलाइन प्रवेश आवेदन किया है।\n• आवेदन क्र.: ${submittedReq.requestNo}\n• छात्र: ${submittedReq.studentName}\n• पिता: ${submittedReq.fatherName}\n• कक्षा: ${submittedReq.applyingClass}\n• गाँव: ${submittedReq.villageCategory}\n• मोबाइल: ${submittedReq.guardianPhone}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'WhatsApp पर रसीद भेजें' : 'Send Confirmation on WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument(
                      `Admission_Acknowledgement_${submittedReq.requestNo}`,
                      `<div style="border: 3px solid #0B1D51; padding: 20px; border-radius: 14px; max-width: 680px; margin: 0 auto; font-family: Inter, sans-serif;">
                        <h2 style="color: #0B1D51; margin: 0 0 8px 0;">Madani Memorial Public School, Nagora</h2>
                        <p style="font-size: 12px; color: #D90429; font-weight: 800; margin: 0 0 14px 0;">ONLINE ADMISSION ACKNOWLEDGEMENT SLIP (${activeSession})</p>
                        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                          <tr><td style="padding: 8px; border: 1px solid #CBD5E1;"><strong>Request No:</strong></td><td style="padding: 8px; border: 1px solid #CBD5E1; font-weight: 800; color: #D90429;">${submittedReq.requestNo}</td></tr>
                          <tr><td style="padding: 8px; border: 1px solid #CBD5E1;"><strong>Student Name:</strong></td><td style="padding: 8px; border: 1px solid #CBD5E1; font-weight: 800;">${submittedReq.studentName}</td></tr>
                          <tr><td style="padding: 8px; border: 1px solid #CBD5E1;"><strong>Father Name:</strong></td><td style="padding: 8px; border: 1px solid #CBD5E1;">${submittedReq.fatherName}</td></tr>
                          <tr><td style="padding: 8px; border: 1px solid #CBD5E1;"><strong>Class &amp; Village:</strong></td><td style="padding: 8px; border: 1px solid #CBD5E1; font-weight: 700; color: #0018A8;">${submittedReq.applyingClass} · ${submittedReq.villageCategory}</td></tr>
                          <tr><td style="padding: 8px; border: 1px solid #CBD5E1;"><strong>Estimated Annual Fee:</strong></td><td style="padding: 8px; border: 1px solid #CBD5E1; font-weight: 800; color: #065F46;">₹${estimatedAnnualFee.toLocaleString('en-IN')}/yr</td></tr>
                        </table>
                      </div>`
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'पावती प्रिंट / PDF सेव करें' : 'Print / Save PDF Acknowledgement'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedReq(null);
                    setStudentName('');
                    setFatherName('');
                    setMotherName('');
                    setGuardianPhone('');
                    setWhatsappPhone('');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0018A8] text-white text-xs font-bold cursor-pointer"
                >
                  <span>{lang === 'hi' ? 'नया आवेदन भरें' : 'Submit Another Form'}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'विद्यार्थी का पूरा नाम (Student Full Name) *' : 'Student Full Name *'}
                  </label>
                  <input
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'प्रवेश कक्षा (Applying For Class) *' : 'Applying For Class *'}
                  </label>
                  <select
                    value={applyingClass}
                    onChange={(e) => setApplyingClass(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-semibold border border-slate-300 rounded-xl bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'पिता का नाम (Father Name) *' : "Father's Name *"}
                  </label>
                  <input
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'माता का नाम (Mother Name)' : "Mother's Name"}
                  </label>
                  <input
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {lang === 'hi' ? 'मोबाइल नंबर (10 अंक अनिवार्य) *' : 'Guardian Mobile (10 Digits) *'}
                    </label>
                    <span className="text-[10px] font-mono font-bold text-slate-500">
                      {guardianPhone.length}/10
                    </span>
                  </div>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    minLength={10}
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(sanitizeMobile10(e.target.value))}
                    placeholder="10-digit mobile number"
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {lang === 'hi' ? 'व्हाट्सएप नंबर (10 अंक)' : 'WhatsApp Number (10 Digits)'}
                    </label>
                    <span className="text-[10px] font-mono font-bold text-slate-500">
                      {whatsappPhone ? `${whatsappPhone.length}/10` : ''}
                    </span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(sanitizeMobile10(e.target.value))}
                    placeholder="Same as mobile if blank"
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'जन्म तिथि (Date of Birth)' : 'Date of Birth'}
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'लिंग (Gender)' : 'Gender'}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="Male">Male / बालक</option>
                    <option value="Female">Female / बालिका</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Village Category & Auto Fee Box */}
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-bold text-[#0018A8] mb-1">
                    {lang === 'hi'
                      ? 'गाँव / रूट कैटेगरी चुनें (Village Category) *'
                      : 'Select Village / Route Category *'}
                  </label>
                  <select
                    value={villageCategory}
                    onChange={(e) => setVillageCategory(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-bold border border-blue-300 rounded-xl bg-white text-[#0B1D51]"
                  >
                    {villageGroups.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="bg-white border border-emerald-200 rounded-xl p-3">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {lang === 'hi'
                      ? `अनुमानित वार्षिक शुल्क (${applyingClass} • ${villageCategory})`
                      : `Estimated Annual Fee (${applyingClass} • ${villageCategory})`}
                  </p>
                  <p className="text-lg font-black text-emerald-700 font-mono">
                    ₹{estimatedAnnualFee.toLocaleString('en-IN')} / Year
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600">
                      {lang === 'hi' ? 'समग्र आईडी (SSSM ID - 9 अंक)' : 'Samagra (SSSM) ID (9 Digits)'}
                    </label>
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      {sssmId ? `${sssmId.length}/9` : ''}
                    </span>
                  </div>
                  <input
                    inputMode="numeric"
                    maxLength={9}
                    value={sssmId}
                    onChange={(e) => setSssmId(sanitizeSssm9(e.target.value))}
                    placeholder="9-digit Samagra ID"
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600">
                      {lang === 'hi' ? 'आधार नंबर (Aadhaar - 12 अंक)' : 'Aadhaar Number (12 Digits)'}
                    </label>
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      {aadharNo ? `${aadharNo.length}/12` : ''}
                    </span>
                  </div>
                  <input
                    inputMode="numeric"
                    maxLength={12}
                    value={aadharNo}
                    onChange={(e) => setAadharNo(sanitizeAadhaar12(e.target.value))}
                    placeholder="12-digit Aadhaar No"
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'hi' ? 'जाति / वर्ग (Caste)' : 'Caste / Category'}
                  </label>
                  <input
                    value={caste}
                    onChange={(e) => setCaste(e.target.value)}
                    placeholder="Gen / OBC / SC / ST"
                    className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'hi' ? 'पिछला विद्यालय (Previous School)' : 'Previous School Name'}
                  </label>
                  <input
                    value={previousSchool}
                    onChange={(e) => setPreviousSchool(e.target.value)}
                    className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'hi' ? 'पिछली कक्षा प्रतिशत (%)' : 'Last Class %'}
                  </label>
                  <input
                    value={previousPercentage}
                    onChange={(e) => setPreviousPercentage(e.target.value)}
                    placeholder="e.g. 85%"
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'hi' ? 'पूरा पता (Complete Address)' : 'Complete Residential Address'}
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Village, Post, Tehsil Badnawar, Dist. Dhar (MP)"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? lang === 'hi'
                      ? 'आवेदन जमा हो रहा है...'
                      : 'Submitting Application...'
                    : lang === 'hi'
                    ? 'ऑनलाइन प्रवेश आवेदन जमा करें (Submit Admission Request)'
                    : 'Submit Online Admission Application'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
