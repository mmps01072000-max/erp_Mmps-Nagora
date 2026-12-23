import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  History,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PayoutAuditEntry, Teacher } from '../types/erp';
import { generateId, resolveMediaUri } from '../lib/mediaUtils';
import {
  buildSafeUpiPayUrl,
  getCoolingOffHoursRemaining,
  getPayoutStatusMeta,
  isSafeQrImageUri,
  isWithinCoolingOffWindow,
  maskAccountNumber,
  maskUpiId,
} from '../lib/payoutSecurityUtils';

interface AdminPayoutVerifyModalProps {
  teacher: Teacher;
  onClose: () => void;
  onActionDone?: (msg: string) => void;
}

export const AdminPayoutVerifyModal: React.FC<AdminPayoutVerifyModalProps> = ({
  teacher,
  onClose,
  onActionDone,
}) => {
  const { lang, mediaCache, member, userRole, updateCoreDirectory } = useErp();
  const payout = teacher.payoutDetails;

  const [chkNameMatch, setChkNameMatch] = useState(false);
  const [chkStaffConfirmed, setChkStaffConfirmed] = useState(false);
  const [chkNoSuspiciousChange, setChkNoSuspiciousChange] = useState(false);
  const [chkPennyDrop, setChkPennyDrop] = useState(false);
  const [pennyDropUtr, setPennyDropUtr] = useState(payout?.pennyDropUtr || '');
  const [rejectReason, setRejectReason] = useState(payout?.rejectionReason || '');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const canVerify = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
  const statusMeta = getPayoutStatusMeta(payout?.verificationStatus);
  const inCoolingOff = isWithinCoolingOffWindow(payout?.lastChangedAt, 24);
  const coolingHoursLeft = getCoolingOffHoursRemaining(payout?.lastChangedAt, 24);
  const hasAnyDetail = Boolean(
    payout && (payout.accountNumber || payout.upiId || payout.upiQrUrl)
  );

  const actorName = member?.displayName || (userRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin');
  const actorRole: PayoutAuditEntry['actorRole'] =
    userRole === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN';

  const handleCopy = async (label: string, value?: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleVerifyAndLock = () => {
    setLocalError(null);
    if (!canVerify || !payout) return;
    if (!chkNameMatch || !chkStaffConfirmed || !chkNoSuspiciousChange || !chkPennyDrop) {
      setLocalError(
        lang === 'hi'
          ? 'सत्यापित एवं लॉक करने से पहले ₹1 टेस्ट ट्रांसफर सहित चारों सुरक्षा जांच बॉक्स पर टिक करें।'
          : 'Please complete all four anti-fraud verification checkboxes (including ₹1 test transfer confirmation) before verifying.'
      );
      return;
    }

    const cleanTestUtr = pennyDropUtr.trim().slice(0, 64);
    const nowIso = new Date().toISOString();
    const auditEntry: PayoutAuditEntry = {
      id: generateId('paud'),
      action: 'VERIFIED',
      actorRole,
      actorName,
      timestamp: nowIso,
      summary: `Admin verified Bank/UPI/QR details (4-point check + ₹1 test transfer confirmed${
        cleanTestUtr ? `, Test UTR: ${cleanTestUtr}` : ''
      }) and locked record.`,
      maskedAccount: payout.accountNumber ? maskAccountNumber(payout.accountNumber) : undefined,
      upiId: payout.upiId ? maskUpiId(payout.upiId) : undefined,
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id && t.payoutDetails
          ? {
              ...t,
              payoutDetails: {
                ...t.payoutDetails,
                verificationStatus: 'VERIFIED',
                isLocked: true,
                verifiedAt: nowIso,
                verifiedBy: actorName,
                pennyDropConfirmed: true,
                pennyDropUtr: cleanTestUtr || undefined,
                pennyDropConfirmedAt: nowIso,
                rejectionReason: undefined,
                auditLog: [auditEntry, ...(t.payoutDetails.auditLog || [])].slice(0, 30),
              },
            }
          : t
      ),
    }));

    onActionDone?.(`${teacher.name} का बैंक/UPI/QR विवरण ₹1 टेस्ट ट्रांसफर पुष्टि के साथ सत्यापित एवं लॉक कर दिया गया।`);
    onClose();
  };

  const handleReject = () => {
    setLocalError(null);
    if (!canVerify || !payout) return;
    const reason = rejectReason.trim();
    if (reason.length < 4) {
      setLocalError(
        lang === 'hi'
          ? 'अस्वीकार करने का स्पष्ट कारण लिखें ताकि शिक्षक सुधार कर सकें।'
          : 'Please enter a clear rejection reason so the teacher can fix it.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const auditEntry: PayoutAuditEntry = {
      id: generateId('paud'),
      action: 'REJECTED',
      actorRole,
      actorName,
      timestamp: nowIso,
      summary: `Admin rejected payout details: ${reason.slice(0, 140)}`,
      maskedAccount: payout.accountNumber ? maskAccountNumber(payout.accountNumber) : undefined,
      upiId: payout.upiId ? maskUpiId(payout.upiId) : undefined,
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id && t.payoutDetails
          ? {
              ...t,
              payoutDetails: {
                ...t.payoutDetails,
                verificationStatus: 'REJECTED',
                isLocked: false,
                rejectionReason: reason,
                verifiedAt: undefined,
                verifiedBy: undefined,
                auditLog: [auditEntry, ...(t.payoutDetails.auditLog || [])].slice(0, 30),
              },
            }
          : t
      ),
    }));

    onActionDone?.(`${teacher.name} का बैंक/UPI विवरण अस्वीकार किया गया — शिक्षक को सुधार हेतु भेजा गया।`);
    onClose();
  };

  const handleUnlockForEdit = () => {
    if (!canVerify || !payout) return;
    const nowIso = new Date().toISOString();
    const auditEntry: PayoutAuditEntry = {
      id: generateId('paud'),
      action: 'UNLOCKED',
      actorRole,
      actorName,
      timestamp: nowIso,
      summary: 'Admin unlocked payout record for staff edit. Status reset to Pending Verification.',
      maskedAccount: payout.accountNumber ? maskAccountNumber(payout.accountNumber) : undefined,
      upiId: payout.upiId ? maskUpiId(payout.upiId) : undefined,
    };

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id && t.payoutDetails
          ? {
              ...t,
              payoutDetails: {
                ...t.payoutDetails,
                verificationStatus: 'PENDING_VERIFICATION',
                isLocked: false,
                verifiedAt: undefined,
                verifiedBy: undefined,
                pennyDropConfirmed: false,
                pennyDropUtr: undefined,
                pennyDropConfirmedAt: undefined,
                auditLog: [auditEntry, ...(t.payoutDetails.auditLog || [])].slice(0, 30),
              },
            }
          : t
      ),
    }));

    onActionDone?.(`${teacher.name} का बैंक/UPI विवरण Unlock कर दिया गया — अब शिक्षक बदलाव कर सकते हैं।`);
    onClose();
  };

  const qrImg = payout?.upiQrUrl && isSafeQrImageUri(payout.upiQrUrl)
    ? resolveMediaUri(payout.upiQrUrl, mediaCache)
    : '';
  const proofImg = payout?.passbookProofUrl && isSafeQrImageUri(payout.passbookProofUrl)
    ? resolveMediaUri(payout.passbookProofUrl, mediaCache)
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border-2 border-emerald-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1D51] to-emerald-800 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm font-black flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-300" />
              <span>Bank, UPI &amp; QR Verification — {teacher.name}</span>
            </h2>
            <p className="text-[11px] text-emerald-100 mt-0.5">
              {teacher.employeeId || 'STAFF'} · {teacher.phone || 'No Phone'} · Salary:{' '}
              ₹{Number(teacher.salary || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold ${statusMeta.badgeClass}`}
            >
              {payout?.verificationStatus === 'VERIFIED' ? (
                <ShieldCheck className="w-4 h-4" />
              ) : payout?.verificationStatus === 'REJECTED' ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
              <span>{lang === 'hi' ? statusMeta.labelHi : statusMeta.labelEn}</span>
            </span>
            {payout?.isLocked && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                <Lock className="w-3.5 h-3.5" /> Locked
              </span>
            )}
          </div>

          {inCoolingOff && (
            <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-300 text-xs text-amber-950 flex items-start gap-2 font-bold">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                फ्रॉड सुरक्षा अलर्ट: इस शिक्षक का बैंक/UPI विवरण हाल ही में अपडेट हुआ है ({coolingHoursLeft} घंटे शेष 24h सुरक्षा विंडो)। वेतन भेजने से पहले सीधे फोन/पासबुक से पुष्टि अवश्य करें।
              </span>
            </div>
          )}

          {!hasAnyDetail ? (
            <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-600 font-bold">
              इस शिक्षक ने अभी तक Teacher Portal से अपना Bank / UPI / QR विवरण नहीं भरा है।
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                  {[
                    { key: 'holder', label: 'Account Holder Name', val: payout?.accountHolderName },
                    { key: 'bank', label: 'Bank Name', val: payout?.bankName },
                    { key: 'branch', label: 'Branch Name', val: payout?.branchName },
                    { key: 'acc', label: 'Account Number', val: payout?.accountNumber, mono: true },
                    { key: 'ifsc', label: 'IFSC Code', val: payout?.ifscCode, mono: true },
                    { key: 'type', label: 'Account Type', val: payout?.accountType },
                    { key: 'upi', label: 'UPI ID (VPA)', val: payout?.upiId, mono: true },
                    { key: 'mode', label: 'Preferred Mode', val: payout?.preferredMode },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 last:border-b-0 last:pb-0"
                    >
                      <span className="text-slate-500">{item.label}</span>
                      <div className="flex items-center gap-1.5">
                        <strong className={`${item.mono ? 'font-mono text-[#0018A8]' : 'text-slate-900'} text-right`}>
                          {item.val || '—'}
                        </strong>
                        {item.val && ['holder', 'acc', 'ifsc', 'upi'].includes(item.key) && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.key, item.val)}
                            className="p-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="Copy"
                          >
                            {copiedField === item.key ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="md:col-span-5 space-y-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center text-center gap-2">
                    <span className="text-[11px] font-black text-slate-700 flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                      UPI QR Code
                    </span>
                    {qrImg ? (
                      <img
                        src={qrImg}
                        alt="UPI QR Code"
                        className="w-36 h-36 object-contain bg-white border border-slate-300 rounded-lg p-1"
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400 py-8">No QR uploaded</span>
                    )}
                  </div>
                  {proofImg && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center text-center gap-2">
                      <span className="text-[11px] font-black text-slate-700 flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5 text-indigo-700" />
                        Passbook / Cancelled Cheque Proof
                      </span>
                      <img
                        src={proofImg}
                        alt="Passbook Proof"
                        className="w-full h-28 object-contain bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}
                </div>
              </div>

              {localError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{localError}</span>
                </div>
              )}

              {/* Verified ₹1 Test Badge */}
              {payout?.verificationStatus === 'VERIFIED' && payout.pennyDropConfirmed && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>₹1 टेस्ट ट्रांसफर सत्यापित (Penny-Drop Confirmed)</span>
                  </span>
                  {payout.pennyDropUtr && (
                    <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-emerald-200">
                      Test UTR: {payout.pennyDropUtr}
                    </span>
                  )}
                </div>
              )}

              {/* 4-Point Anti-Fraud Checklist (includes Mandatory ₹1 Test Transfer) */}
              {canVerify && payout?.verificationStatus !== 'VERIFIED' && (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-xl p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-black text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>सत्यापन सुरक्षा चेकलिस्ट (4-Point Anti-Fraud + ₹1 Test Check)</span>
                    </h4>
                    {(() => {
                      const testUpiUrl = buildSafeUpiPayUrl({
                        upiId: payout?.upiId,
                        payeeName: payout?.accountHolderName || teacher.name,
                        amount: 1,
                        note: 'MMPS Re1 Account Verify',
                      });
                      if (!testUpiUrl) return null;
                      return (
                        <a
                          href={testUpiUrl}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Send ₹1 Test via UPI</span>
                        </a>
                      );
                    })()}
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkNameMatch}
                      onChange={(e) => setChkNameMatch(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700"
                    />
                    <span className="font-semibold text-emerald-950">
                      1. खाताधारक का नाम / UPI नाम शिक्षक ({teacher.name}) के रिकॉर्ड से मेल खाता है।
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkStaffConfirmed}
                      onChange={(e) => setChkStaffConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700"
                    />
                    <span className="font-semibold text-emerald-950">
                      2. पासबुक फोटो / कॉल / प्रत्यक्ष पुष्टि द्वारा खाता संख्या व IFSC जाँच लिए गए हैं।
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkNoSuspiciousChange}
                      onChange={(e) => setChkNoSuspiciousChange(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700"
                    />
                    <span className="font-semibold text-emerald-950">
                      3. कोई संदिग्ध बदलाव या अनधिकृत खाता दिखाई नहीं दे रहा है।
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer p-2 rounded-lg bg-white border border-emerald-300">
                    <input
                      type="checkbox"
                      checked={chkPennyDrop}
                      onChange={(e) => setChkPennyDrop(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700"
                    />
                    <span className="font-bold text-emerald-950">
                      4. ₹1 का टेस्ट ट्रांसफर (Penny-Drop) भेजकर शिक्षक से प्राप्ति व सही नाम की पुष्टि कर ली गई है।
                    </span>
                  </label>
                  <div className="pt-1">
                    <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                      ₹1 Test Transfer UTR / Ref No. (वैकल्पिक पर अनुशंसित)
                    </label>
                    <input
                      type="text"
                      value={pennyDropUtr}
                      onChange={(e) => setPennyDropUtr(e.target.value.slice(0, 64))}
                      placeholder="उदा. 435612345678"
                      className="w-full sm:w-72 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-mono focus:outline-hidden"
                    />
                  </div>
                </div>
              )}

              {/* Reject box */}
              {showRejectBox && (
                <div className="bg-rose-50 border border-rose-300 rounded-xl p-3 space-y-2">
                  <label className="block text-xs font-extrabold text-rose-900">
                    अस्वीकार करने का कारण (Rejection Reason):
                  </label>
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="उदा. IFSC कोड पासबुक से मेल नहीं खा रहा / QR फोटो धुंधली है..."
                    className="w-full px-3 py-2 rounded-lg border border-rose-300 bg-white text-xs focus:outline-hidden"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleReject}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Audit Trail */}
              {payout?.auditLog && payout.auditLog.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <h4 className="text-[11px] font-black uppercase text-slate-600 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Audit Trail (सुरक्षा इतिहास)
                  </h4>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {payout.auditLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2 rounded-lg bg-white border border-slate-200 text-[11px] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong className="text-[#0B1D51]">{entry.action}</strong>{' '}
                          <span className="text-slate-500">· {entry.actorName}</span>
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
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {canVerify && hasAnyDetail && payout?.verificationStatus === 'VERIFIED' && (
              <button
                type="button"
                onClick={handleUnlockForEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock for Staff Edit</span>
              </button>
            )}
            {canVerify && hasAnyDetail && !showRejectBox && (
              <button
                type="button"
                onClick={() => setShowRejectBox(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            {canVerify && hasAnyDetail && payout?.verificationStatus !== 'VERIFIED' && (
              <button
                type="button"
                onClick={handleVerifyAndLock}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Verify &amp; Lock (सत्यापित करें)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
