import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  EyeOff,
  FileCheck2,
  History,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PayoutAuditEntry, Teacher, TeacherPayoutDetails } from '../types/erp';
import { generateId, resolveMediaUri } from '../lib/mediaUtils';
import {
  getCoolingOffHoursRemaining,
  getPayoutStatusMeta,
  isSafeQrImageUri,
  isUsingDefaultPassword,
  isValidAccountNumber,
  isValidIfsc,
  isValidUpiId,
  isWithinCoolingOffWindow,
  maskAccountNumber,
  maskUpiId,
  sanitizeAccountNumber,
  sanitizeIfsc,
  sanitizeUpiId,
} from '../lib/payoutSecurityUtils';

interface TeacherPayoutDetailsCardProps {
  teacher: Teacher;
  onRequestPasswordChange?: () => void;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const TeacherPayoutDetailsCard: React.FC<TeacherPayoutDetailsCardProps> = ({
  teacher,
  onRequestPasswordChange,
}) => {
  const { lang, mediaCache, updateCoreDirectory, uploadMediaPhoto } = useErp();
  const payout = teacher.payoutDetails;

  const [isEditing, setIsEditing] = useState(false);
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  // Form states
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<'SAVINGS' | 'CURRENT'>('SAVINGS');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [preferredMode, setPreferredMode] = useState<'BANK_TRANSFER' | 'UPI' | 'BOTH'>('BANK_TRANSFER');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [passbookProofUrl, setPassbookProofUrl] = useState('');
  const [selfDeclared, setSelfDeclared] = useState(false);

  const [uploadingQr, setUploadingQr] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const statusMeta = getPayoutStatusMeta(payout?.verificationStatus);
  const mustChangeDefaultPassword = isUsingDefaultPassword(teacher.loginPassword);
  const isLockedVerified = Boolean(
    payout?.verificationStatus === 'VERIFIED' && payout?.isLocked
  );
  const inCoolingOff = isWithinCoolingOffWindow(payout?.lastChangedAt, 24);
  const coolingHoursLeft = getCoolingOffHoursRemaining(payout?.lastChangedAt, 24);

  const hydrateFormFromTeacher = (existing?: TeacherPayoutDetails) => {
    setAccountHolderName(existing?.accountHolderName || teacher.name || '');
    setBankName(existing?.bankName || '');
    setBranchName(existing?.branchName || '');
    setAccountNumber(existing?.accountNumber || '');
    setConfirmAccountNumber(existing?.accountNumber || '');
    setAccountType(existing?.accountType || 'SAVINGS');
    setIfscCode(existing?.ifscCode || '');
    setUpiId(existing?.upiId || '');
    setPreferredMode(existing?.preferredMode || 'BANK_TRANSFER');
    setUpiQrUrl(existing?.upiQrUrl || '');
    setPassbookProofUrl(existing?.passbookProofUrl || '');
    setSelfDeclared(false);
    setFormError(null);
  };

  useEffect(() => {
    if (!isEditing) {
      hydrateFormFromTeacher(payout);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacher.id, payout?.lastChangedAt, payout?.verificationStatus]);

  const handleOpenEdit = () => {
    if (isLockedVerified) return;
    if (mustChangeDefaultPassword) {
      setFormError(
        lang === 'hi'
          ? 'सुरक्षा के लिए पहले अपना डिफ़ॉल्ट पासवर्ड बदलें, उसके बाद ही बैंक/UPI विवरण जोड़ या बदल सकते हैं।'
          : 'For your security, please change your default password first before adding or updating Bank/UPI details.'
      );
      return;
    }
    setFormSuccess(null);
    hydrateFormFromTeacher(payout);
    setIsEditing(true);
  };

  const handleSafeImageUpload = async (
    kind: 'QR' | 'PASSBOOK',
    file?: File | null
  ) => {
    if (!file) return;
    setFormError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setFormError(
        lang === 'hi'
          ? 'केवल JPG, PNG या WEBP इमेज फाइल अपलोड करें।'
          : 'Only JPG, PNG, or WEBP image files are allowed.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError(
        lang === 'hi'
          ? 'फाइल साइज 5 MB से कम होना चाहिए।'
          : 'Image size must be under 5 MB.'
      );
      return;
    }
    try {
      if (kind === 'QR') setUploadingQr(true);
      else setUploadingProof(true);
      const key =
        kind === 'QR' ? `bank_qr_${teacher.id}` : `passbook_${teacher.id}`;
      const uri = await uploadMediaPhoto('TEACHER', key, file);
      if (!isSafeQrImageUri(uri)) {
        throw new Error('Unsafe image URI returned.');
      }
      if (kind === 'QR') setUpiQrUrl(uri);
      else setPassbookProofUrl(uri);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'इमेज अपलोड विफल रहा। कृपया पुनः प्रयास करें।'
          : 'Image upload failed. Please try again.'
      );
    } finally {
      if (kind === 'QR') setUploadingQr(false);
      else setUploadingProof(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (isLockedVerified) {
      setFormError(
        lang === 'hi'
          ? 'आपका खाता Admin द्वारा सत्यापित एवं लॉक है। बदलाव के लिए पहले Admin से Unlock करवाएं।'
          : 'Your verified payout account is locked. Ask Admin to unlock before editing.'
      );
      return;
    }

    if (mustChangeDefaultPassword) {
      setFormError(
        lang === 'hi'
          ? 'सुरक्षा के लिए पहले अपना डिफ़ॉल्ट पासवर्ड बदलें, उसके बाद ही बैंक/UPI विवरण सेव किया जा सकता है।'
          : 'Please change your default password first before saving Bank/UPI details.'
      );
      return;
    }

    const holder = accountHolderName.trim();
    const bank = bankName.trim();
    const acc = sanitizeAccountNumber(accountNumber);
    const accConfirm = sanitizeAccountNumber(confirmAccountNumber);
    const ifsc = sanitizeIfsc(ifscCode);
    const upi = sanitizeUpiId(upiId);

    const hasBank = Boolean(acc || bank || ifsc);
    const hasUpiOrQr = Boolean(upi || upiQrUrl);

    if (!hasBank && !hasUpiOrQr) {
      setFormError(
        lang === 'hi'
          ? 'कृपया कम से कम बैंक खाता विवरण या UPI ID / QR Code दर्ज करें।'
          : 'Please provide at least Bank Account details or a UPI ID / QR Code.'
      );
      return;
    }

    if (hasBank) {
      if (holder.length < 2) {
        setFormError(
          lang === 'hi'
            ? 'खाताधारक का पूरा नाम (बैंक पासबुक अनुसार) दर्ज करें।'
            : 'Please enter the Account Holder Name as on passbook.'
        );
        return;
      }
      if (bank.length < 2) {
        setFormError(
          lang === 'hi'
            ? 'कृपया बैंक का नाम दर्ज करें।'
            : 'Please enter the Bank Name.'
        );
        return;
      }
      if (!isValidAccountNumber(acc)) {
        setFormError(
          lang === 'hi'
            ? 'बैंक खाता संख्या 9 से 18 अंकों की होनी चाहिए।'
            : 'Account number must be 9 to 18 digits.'
        );
        return;
      }
      if (acc !== accConfirm) {
        setFormError(
          lang === 'hi'
            ? 'दोनों खाता संख्याएँ मेल नहीं खातीं! कृपया दोबारा सही से जांचें।'
            : 'Account number and Confirm Account Number do not match.'
        );
        return;
      }
      if (!isValidIfsc(ifsc)) {
        setFormError(
          lang === 'hi'
            ? 'IFSC कोड गलत है (उदाहरण: SBIN0001234 — 4 अक्षर + 0 + 6 अंक/अक्षर)।'
            : 'Invalid IFSC format (example: SBIN0001234 — 4 letters + 0 + 6 alphanumeric).'
        );
        return;
      }
    }

    if (upi && !isValidUpiId(upi)) {
      setFormError(
        lang === 'hi'
          ? 'UPI ID सही प्रारूप में दर्ज करें (उदाहरण: name@okaxis या 9876543210@ybl)।'
          : 'Invalid UPI ID format (example: name@okaxis or 9876543210@ybl).'
      );
      return;
    }

    if (upiQrUrl && !isSafeQrImageUri(upiQrUrl)) {
      setFormError(
        lang === 'hi'
          ? 'अमान्य QR Code इमेज। कृपया दोबारा फोटो अपलोड करें।'
          : 'Invalid QR code image. Please re-upload.'
      );
      return;
    }

    if (passbookProofUrl && !isSafeQrImageUri(passbookProofUrl)) {
      setFormError(
        lang === 'hi'
          ? 'अमान्य पासबुक/चेक इमेज। कृपया दोबारा फोटो अपलोड करें।'
          : 'Invalid passbook/cheque image. Please re-upload.'
      );
      return;
    }

    if (!selfDeclared) {
      setFormError(
        lang === 'hi'
          ? 'कृपया घोषणा चेकबॉक्स पर टिक करें कि यह खाता/UPI आपका स्वयं का है।'
          : 'Please check the self-declaration confirming this account belongs to you.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const isUpdate = Boolean(
      payout && (payout.accountNumber || payout.upiId || payout.upiQrUrl)
    );
    const auditEntry: PayoutAuditEntry = {
      id: generateId('paud'),
      action: isUpdate ? 'UPDATED' : 'SUBMITTED',
      actorRole: 'TEACHER',
      actorName: teacher.name,
      timestamp: nowIso,
      summary: isUpdate
        ? 'Teacher updated Bank/UPI/QR payout details — status reset to Pending Verification.'
        : 'Teacher submitted Bank/UPI/QR payout details for Admin verification.',
      maskedAccount: acc ? maskAccountNumber(acc) : undefined,
      upiId: upi ? maskUpiId(upi) : undefined,
    };

    const nextPayout: TeacherPayoutDetails = {
      accountHolderName: holder || teacher.name,
      bankName: bank,
      branchName: branchName.trim() || undefined,
      accountNumber: acc,
      accountType,
      ifscCode: ifsc,
      upiId: upi || undefined,
      upiQrUrl: upiQrUrl || undefined,
      passbookProofUrl: passbookProofUrl || undefined,
      preferredMode,
      verificationStatus: 'PENDING_VERIFICATION',
      isLocked: false,
      submittedAt: payout?.submittedAt || nowIso,
      lastChangedAt: nowIso,
      rejectionReason: undefined,
      verifiedAt: undefined,
      verifiedBy: undefined,
      selfDeclared: true,
      auditLog: [auditEntry, ...(payout?.auditLog || [])].slice(0, 30),
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id ? { ...t, payoutDetails: nextPayout } : t
      ),
    }));

    setIsEditing(false);
    setRevealSensitive(false);
    setFormSuccess(
      lang === 'hi'
        ? 'आपका बैंक / UPI / QR विवरण सुरक्षित रूप से सेव हो गया है। वेतन ट्रांसफर से पहले Admin इसे सत्यापित व लॉक करेंगे।'
        : 'Your Bank / UPI / QR details have been saved securely and submitted for Admin verification before salary transfer.'
    );
  };

  const resolvedQrPreview = upiQrUrl
    ? resolveMediaUri(upiQrUrl, mediaCache)
    : '';
  const resolvedProofPreview = passbookProofUrl
    ? resolveMediaUri(passbookProofUrl, mediaCache)
    : '';
  const resolvedSavedQr = payout?.upiQrUrl
    ? resolveMediaUri(payout.upiQrUrl, mediaCache)
    : '';
  const resolvedSavedProof = payout?.passbookProofUrl
    ? resolveMediaUri(payout.passbookProofUrl, mediaCache)
    : '';

  return (
    <div className="bg-white border-2 border-emerald-200 rounded-2xl p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-700" />
              <span>
                {lang === 'hi'
                  ? 'बैंक, UPI व QR कोड विवरण (Direct Salary Payout)'
                  : 'Bank, UPI & QR Code Details (Direct Salary Payout)'}
              </span>
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${statusMeta.badgeClass}`}
            >
              {payout?.verificationStatus === 'VERIFIED' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : payout?.verificationStatus === 'REJECTED' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'hi' ? statusMeta.labelHi : statusMeta.labelEn}</span>
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {lang === 'hi'
              ? 'वेतन सीधे आपके खाते में प्राप्त करने के लिए अपनी सही बैंक, UPI ID और QR Code जानकारी भरें।'
              : 'Submit your verified bank account, UPI ID, and QR Code so Admin can transfer your salary directly.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {payout && (payout.auditLog?.length || 0) > 0 && (
            <button
              type="button"
              onClick={() => setShowAudit((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'इतिहास' : 'History'}</span>
            </button>
          )}
          {!isEditing && (
            isLockedVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi' ? 'सत्यापित व लॉक (बदलाव हेतु Admin से कहें)' : 'Verified & Locked'}
                </span>
              </span>
            ) : mustChangeDefaultPassword ? (
              onRequestPasswordChange ? (
                <button
                  type="button"
                  onClick={onRequestPasswordChange}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi' ? 'पहले पासवर्ड बदलें' : 'Change Password First'}
                  </span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'पासवर्ड बदलना आवश्यक' : 'Password Change Required'}</span>
                </span>
              )
            ) : (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>
                  {payout?.accountNumber || payout?.upiId || payout?.upiQrUrl
                    ? lang === 'hi'
                      ? 'विवरण अपडेट करें'
                      : 'Update Details'
                    : lang === 'hi'
                    ? 'बैंक / UPI जोड़ें'
                    : 'Add Bank / UPI'}
                </span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Mandatory Default Password Change Gate */}
      {mustChangeDefaultPassword && (
        <div className="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 max-w-2xl">
            <Lock className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-black text-rose-900">
                {lang === 'hi'
                  ? 'सुरक्षा लॉक: अभी डिफ़ॉल्ट पासवर्ड सक्रिय है!'
                  : 'Security Lock: Default Password Still Active!'}
              </p>
              <p className="font-semibold text-[11px] leading-relaxed">
                {lang === 'hi'
                  ? 'बैंक खाता, UPI ID या QR Code जोड़ने/बदलने से पहले अपना नया सुरक्षित पासवर्ड सेट करना अनिवार्य है ताकि कोई अन्य व्यक्ति आपकी ID से खाता न बदल सके।'
                  : 'Changing your default portal password is required before you can add or update Bank, UPI, or QR Code details.'}
              </p>
            </div>
          </div>
          {onRequestPasswordChange ? (
            <button
              type="button"
              onClick={onRequestPasswordChange}
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shrink-0 shadow-xs"
            >
              {lang === 'hi' ? 'पासवर्ड अभी बदलें →' : 'Change Password Now →'}
            </button>
          ) : (
            <span className="text-[11px] font-bold text-rose-800">
              {lang === 'hi'
                ? 'कृपया Admin से पासवर्ड बदलने की अनुमति लें।'
                : 'Ask Admin to enable password change or reset your password.'}
            </span>
          )}
        </div>
      )}

      {/* Prominent Anti-Fraud Safety Shield Banner */}
      <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-xs text-amber-950 space-y-1.5">
        <div className="flex items-center gap-2 font-black text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            {lang === 'hi'
              ? 'सुरक्षा चेतावनी (Anti-Fraud Protection — वित्तीय नुकसान से बचें)'
              : 'Anti-Fraud Safety Notice (Protect Yourself from Financial Loss)'}
          </span>
        </div>
        <ul className="list-disc pl-5 space-y-0.5 text-[11px] font-semibold leading-relaxed">
          <li>
            {lang === 'hi'
              ? 'कभी भी किसी के साथ OTP, ATM PIN, CVV, नेट बैंकिंग पासवर्ड या UPI PIN साझा न करें।'
              : 'Never share your OTP, ATM PIN, CVV, NetBanking password, or UPI PIN with anyone.'}
          </li>
          <li>
            {lang === 'hi'
              ? 'वेतन प्राप्त करने के लिए कभी भी UPI PIN डालने या "Collect Request" स्वीकार करने की ज़रूरत नहीं होती।'
              : 'Receiving salary never requires entering your UPI PIN or approving a collect request.'}
          </li>
          <li>
            {lang === 'hi'
              ? 'जानकारी में किसी भी बदलाव पर खाता अपने आप "Pending Verification" में चला जाता है और 24 घंटे का सुरक्षा अलर्ट Admin को दिखता है।'
              : 'Any change automatically resets verification to Pending and triggers a 24-hour security review alert for Admin.'}
          </li>
        </ul>
      </div>

      {/* Rejection Notice */}
      {payout?.verificationStatus === 'REJECTED' && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black">
              {lang === 'hi'
                ? 'Admin ने यह विवरण अस्वीकार किया है — कृपया सुधार कर दोबारा भेजें:'
                : 'Admin rejected these details — please correct and resubmit:'}
            </p>
            <p className="mt-0.5 font-semibold">
              {payout.rejectionReason ||
                (lang === 'hi'
                  ? 'खाता जानकारी स्पष्ट नहीं थी या नाम मेल नहीं खाया।'
                  : 'Details could not be verified. Please recheck and upload clear proof.')}
            </p>
          </div>
        </div>
      )}

      {/* Cooling-off Warning */}
      {inCoolingOff && payout?.verificationStatus !== 'VERIFIED' && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2 font-bold">
          <Clock className="w-4 h-4 text-sky-700 shrink-0" />
          <span>
            {lang === 'hi'
              ? `सुरक्षा होल्ड सक्रिय: यह विवरण हाल ही में बदला गया है। Admin द्वारा पुनः सत्यापन (${coolingHoursLeft} घंटे शेष) के बाद ही भुगतान होगा।`
              : `Security review window active (${coolingHoursLeft}h remaining). Salary transfer awaits Admin re-verification.`}
          </span>
        </div>
      )}

      {formSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{formSuccess}</span>
        </div>
      )}

      {formError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Read-only Masked View */}
      {!isEditing && (
        payout && (payout.accountNumber || payout.upiId || payout.upiQrUrl) ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">
                  {lang === 'hi' ? 'पंजीकृत भुगतान विवरण (सुरक्षित मास्क)' : 'Registered Payout Summary (Masked)'}
                </span>
                <button
                  type="button"
                  onClick={() => setRevealSensitive((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  {revealSensitive ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'छुपाएं' : 'Hide'}</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'नंबर देखें' : 'Reveal'}</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">खाताधारक / Holder Name</span>
                  <strong className="text-slate-900">{payout.accountHolderName || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">बैंक / Bank &amp; Branch</span>
                  <strong className="text-slate-900">
                    {payout.bankName || '—'}
                    {payout.branchName ? ` (${payout.branchName})` : ''}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">खाता संख्या / Account No.</span>
                  <strong className="font-mono text-[#0018A8]">
                    {revealSensitive
                      ? payout.accountNumber || '—'
                      : maskAccountNumber(payout.accountNumber)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">IFSC कोड / Type</span>
                  <strong className="font-mono text-slate-900">
                    {payout.ifscCode || '—'} ({payout.accountType})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">UPI ID</span>
                  <strong className="font-mono text-emerald-800">
                    {revealSensitive ? payout.upiId || '—' : maskUpiId(payout.upiId)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">पसंदीदा माध्यम / Preferred Mode</span>
                  <strong className="text-slate-900">{payout.preferredMode}</strong>
                </div>
              </div>
              {payout.verifiedAt && (
                <div className="pt-2 border-t border-slate-200 text-[11px] text-emerald-800 font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi' ? 'सत्यापित:' : 'Verified:'}{' '}
                    {new Date(payout.verifiedAt).toLocaleString('en-IN')}
                    {payout.verifiedBy ? ` · ${payout.verifiedBy}` : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="md:col-span-4 grid grid-cols-2 md:grid-cols-1 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center text-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                  <span>UPI QR Code</span>
                </span>
                {resolvedSavedQr && isSafeQrImageUri(payout.upiQrUrl) ? (
                  <img
                    src={resolvedSavedQr}
                    alt="Teacher UPI QR Code"
                    className="w-28 h-28 object-contain rounded-lg border border-slate-300 bg-white p-1"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 py-6">
                    {lang === 'hi' ? 'QR अपलोड नहीं है' : 'No QR uploaded'}
                  </span>
                )}
              </div>
              {resolvedSavedProof && isSafeQrImageUri(payout.passbookProofUrl) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center text-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5 text-indigo-700" />
                    <span>{lang === 'hi' ? 'पासबुक / चेक प्रमाण' : 'Passbook / Cheque Proof'}</span>
                  </span>
                  <img
                    src={resolvedSavedProof}
                    alt="Passbook or Cancelled Cheque Proof"
                    className="w-full h-20 object-cover rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              {lang === 'hi'
                ? 'अभी तक आपने अपनी बैंक खाता या UPI/QR जानकारी नहीं जोड़ी है।'
                : 'You have not added your Bank Account or UPI/QR details yet.'}
            </p>
            {mustChangeDefaultPassword ? (
              onRequestPasswordChange ? (
                <button
                  type="button"
                  onClick={onRequestPasswordChange}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'पहले पासवर्ड बदलें' : 'Change Password First'}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'Admin से पासवर्ड बदलवाएं' : 'Ask Admin to Reset Password'}</span>
                </span>
              )
            ) : (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'अभी सुरक्षित रूप से जोड़ें' : 'Add Securely Now'}</span>
              </button>
            )}
          </div>
        )
      )}

      {/* Edit / Submit Form */}
      {isEditing && !isLockedVerified && (
        <form onSubmit={handleSave} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-[#0B1D51] uppercase">
              {lang === 'hi'
                ? 'बैंक खाता एवं UPI जानकारी दर्ज करें'
                : 'Enter Bank Account & UPI Details'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setFormError(null);
              }}
              className="p-1 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'खाताधारक का नाम (पासबुक अनुसार)' : 'Account Holder Name'}
              </label>
              <input
                type="text"
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
                placeholder="e.g. Mohd Arif Khan"
                maxLength={100}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'बैंक का नाम' : 'Bank Name'}
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. State Bank of India"
                maxLength={100}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'शाखा (Branch - वैकल्पिक)' : 'Branch Name (Optional)'}
              </label>
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="e.g. Nagora Branch"
                maxLength={100}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'बैंक खाता संख्या (9–18 अंक)' : 'Bank Account Number (9–18 digits)'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(sanitizeAccountNumber(e.target.value))}
                placeholder="Enter account number"
                autoComplete="off"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono focus:border-emerald-600 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'खाता संख्या पुनः दर्ज करें (Confirm)' : 'Confirm Account Number (No Paste)'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={confirmAccountNumber}
                onPaste={(e) => e.preventDefault()}
                onChange={(e) =>
                  setConfirmAccountNumber(sanitizeAccountNumber(e.target.value))
                }
                placeholder="Re-type account number"
                autoComplete="off"
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono focus:outline-hidden ${
                  confirmAccountNumber && confirmAccountNumber !== accountNumber
                    ? 'border-rose-500 bg-rose-50'
                    : 'border-slate-300 focus:border-emerald-600'
                }`}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'IFSC कोड (11 अक्षर)' : 'IFSC Code (11 chars)'}
              </label>
              <input
                type="text"
                value={ifscCode}
                onChange={(e) => setIfscCode(sanitizeIfsc(e.target.value))}
                placeholder="SBIN0001234"
                maxLength={11}
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-hidden ${
                  ifscCode && !isValidIfsc(ifscCode)
                    ? 'border-rose-500 bg-rose-50'
                    : 'border-slate-300 focus:border-emerald-600'
                }`}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'खाते का प्रकार' : 'Account Type'}
              </label>
              <select
                value={accountType}
                onChange={(e) =>
                  setAccountType(e.target.value === 'CURRENT' ? 'CURRENT' : 'SAVINGS')
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
              >
                <option value="SAVINGS">Savings Account (बचत खाता)</option>
                <option value="CURRENT">Current Account (चालू खाता)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'UPI ID (PhonePe / GPay / Paytm)' : 'UPI ID (VPA)'}
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(sanitizeUpiId(e.target.value))}
                placeholder="9876543210@ybl"
                autoComplete="off"
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono focus:outline-hidden ${
                  upiId && !isValidUpiId(upiId)
                    ? 'border-rose-500 bg-rose-50'
                    : 'border-slate-300 focus:border-emerald-600'
                }`}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'पसंदीदा वेतन माध्यम' : 'Preferred Salary Mode'}
              </label>
              <select
                value={preferredMode}
                onChange={(e) =>
                  setPreferredMode(
                    e.target.value === 'UPI'
                      ? 'UPI'
                      : e.target.value === 'BOTH'
                      ? 'BOTH'
                      : 'BANK_TRANSFER'
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-emerald-600 focus:outline-hidden"
              >
                <option value="BANK_TRANSFER">Direct Bank Transfer (NEFT/IMPS)</option>
                <option value="UPI">UPI / QR Code</option>
                <option value="BOTH">Both Bank &amp; UPI</option>
              </select>
            </div>
          </div>

          {/* Uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-emerald-700" />
                  <span>{lang === 'hi' ? 'UPI QR Code फोटो अपलोड करें' : 'Upload UPI QR Code Image'}</span>
                </span>
                {upiQrUrl && (
                  <button
                    type="button"
                    onClick={() => setUpiQrUrl('')}
                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {resolvedQrPreview && isSafeQrImageUri(upiQrUrl) && (
                <img
                  src={resolvedQrPreview}
                  alt="UPI QR Preview"
                  className="w-24 h-24 object-contain border border-slate-200 rounded-md p-1 mx-auto"
                />
              )}
              <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingQr
                    ? 'Uploading...'
                    : lang === 'hi'
                    ? 'QR इमेज चुनें (JPG/PNG)'
                    : 'Choose QR Image (JPG/PNG)'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingQr}
                  onChange={(e) => {
                    handleSafeImageUpload('QR', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-indigo-700" />
                  <span>
                    {lang === 'hi'
                      ? 'पासबुक फ्रंट पेज / कैंसिल्ड चेक (सत्यापन हेतु)'
                      : 'Passbook / Cancelled Cheque (Optional Proof)'}
                  </span>
                </span>
                {passbookProofUrl && (
                  <button
                    type="button"
                    onClick={() => setPassbookProofUrl('')}
                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {resolvedProofPreview && isSafeQrImageUri(passbookProofUrl) && (
                <img
                  src={resolvedProofPreview}
                  alt="Passbook Proof Preview"
                  className="w-full h-24 object-cover border border-slate-200 rounded-md"
                />
              )}
              <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingProof
                    ? 'Uploading...'
                    : lang === 'hi'
                    ? 'प्रमाण फोटो चुनें (वैकल्पिक)'
                    : 'Choose Proof Photo (Optional)'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingProof}
                  onChange={(e) => {
                    handleSafeImageUpload('PASSBOOK', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Mandatory Declaration */}
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-slate-300 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={selfDeclared}
              onChange={(e) => setSelfDeclared(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-700"
            />
            <span className="font-semibold text-slate-800 leading-relaxed">
              {lang === 'hi'
                ? 'मैं पुष्टि करता/करती हूँ कि ऊपर दिया गया बैंक खाता / UPI ID / QR Code मेरा स्वयं का और सही है। वेतन ट्रांसफर से पहले Admin इसके सत्यापन के लिए मुझसे संपर्क कर सकते हैं।'
                : 'I confirm that the Bank Account / UPI ID / QR Code above belongs to me and is accurate. Admin may verify it with me before disbursing salary.'}
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setFormError(null);
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={uploadingQr || uploadingProof}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {lang === 'hi'
                  ? 'सुरक्षित सेव करें व सत्यापन हेतु भेजें'
                  : 'Save & Submit for Verification'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Audit History Timeline */}
      {showAudit && payout?.auditLog && payout.auditLog.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
          <h4 className="text-[11px] font-black uppercase text-slate-600 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi' ? 'सुरक्षा बदलाव इतिहास (Audit Trail)' : 'Security Change History'}
            </span>
          </h4>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {payout.auditLog.map((entry) => (
              <div
                key={entry.id}
                className="p-2 rounded-lg bg-white border border-slate-200 text-[11px] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-extrabold text-[#0B1D51]">{entry.action}</span>{' '}
                  <span className="text-slate-600">· {entry.actorName} ({entry.actorRole})</span>
                  <p className="text-slate-700">{entry.summary}</p>
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {new Date(entry.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
