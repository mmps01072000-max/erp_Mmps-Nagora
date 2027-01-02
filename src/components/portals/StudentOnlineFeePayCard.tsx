import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Printer,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import {
  OnlineFeePaymentRequest,
  OnlinePaymentAppOption,
  OnlinePaymentSiblingAllocation,
  Student,
} from '../../types/erp';
import {
  compressImageToDataUri,
  formatCurrency,
  formatDateDMY,
  generateId,
  todayIso,
} from '../../lib/mediaUtils';
import { buildSchoolUpiLink } from '../finance/OnlinePaymentAdminPanel';

interface StudentOnlineFeePayCardProps {
  student: Student;
  balanceDue: number;
  activeSession: string;
  familySiblings?: Array<{ student: Student; balanceDue: number }>;
  familyId?: string;
  onViewApprovedReceipt?: (req: OnlineFeePaymentRequest) => void;
  onPrintApprovedReceipt?: (req: OnlineFeePaymentRequest) => void;
}

const PAYMENT_APPS: OnlinePaymentAppOption[] = [
  'PhonePe',
  'Google Pay',
  'Paytm',
  'BHIM / Bank UPI',
  'Bank Transfer (NEFT/IMPS)',
];

export const StudentOnlineFeePayCard: React.FC<StudentOnlineFeePayCardProps> = ({
  student,
  balanceDue,
  activeSession,
  familySiblings,
  familyId,
  onViewApprovedReceipt,
  onPrintApprovedReceipt,
}) => {
  const { lang, coreDirectory, financeData, updateFinanceData } = useErp();

  const isFamilyMode = Boolean(familySiblings && familySiblings.length > 1);
  const payConfig = coreDirectory.settings.onlinePaymentConfig;
  const isEnabled = Boolean(
    payConfig?.enabled &&
      (payConfig.upiId?.trim() ||
        payConfig.customQrImageUrl?.trim() ||
        payConfig.accountNumber?.trim())
  );

  const [payAmount, setPayAmount] = useState<string>(() =>
    balanceDue > 0 ? String(Math.round(balanceDue)) : ''
  );
  const [siblingSplitMap, setSiblingSplitMap] = useState<
    Record<string, { included: boolean; amount: string }>
  >(() => {
    const init: Record<string, { included: boolean; amount: string }> = {};
    (familySiblings || []).forEach((item) => {
      const due = Math.max(0, Math.round(item.balanceDue || 0));
      init[item.student.id] = {
        included: true,
        amount: due > 0 ? String(due) : '',
      };
    });
    return init;
  });

  useEffect(() => {
    if (!familySiblings || familySiblings.length === 0) return;
    setSiblingSplitMap((prev) => {
      let changed = false;
      const next = { ...prev };
      familySiblings.forEach(({ student: sib, balanceDue: sibDue }) => {
        if (!(sib.id in next)) {
          const due = Math.max(0, Math.round(sibDue || 0));
          next[sib.id] = {
            included: true,
            amount: due > 0 ? String(due) : '',
          };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [familySiblings]);
  const [paymentApp, setPaymentApp] = useState<OnlinePaymentAppOption>('PhonePe');
  const [utrNumber, setUtrNumber] = useState('');
  const [paidDate, setPaidDate] = useState(todayIso());
  const [feeMonthsNote, setFeeMonthsNote] = useState('');
  const [screenshotDataUri, setScreenshotDataUri] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [showCustomQr, setShowCustomQr] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const familyIdSet = useMemo(() => {
    const ids = new Set<string>([student.id]);
    const adms = new Set<string>([String(student.admissionNo || '').trim().toLowerCase()]);
    (familySiblings || []).forEach((item) => {
      ids.add(item.student.id);
      if (item.student.admissionNo) {
        adms.add(item.student.admissionNo.trim().toLowerCase());
      }
    });
    return { ids, adms };
  }, [student.id, student.admissionNo, familySiblings]);

  const myRequests = useMemo<OnlineFeePaymentRequest[]>(() => {
    return (financeData.onlinePaymentRequests || [])
      .filter((r) => {
        const directMatch =
          familyIdSet.ids.has(r.studentId) ||
          (r.admissionNo && familyIdSet.adms.has(r.admissionNo.trim().toLowerCase()));
        const allocMatch = Array.isArray(r.siblingAllocations)
          ? r.siblingAllocations.some(
              (a) =>
                familyIdSet.ids.has(a.studentId) ||
                (a.admissionNo && familyIdSet.adms.has(a.admissionNo.trim().toLowerCase()))
            )
          : false;
        return directMatch || allocMatch;
      })
      .sort((a, b) =>
        String(b.submittedAt || b.paidDate || '').localeCompare(
          String(a.submittedAt || a.paidDate || '')
        )
      );
  }, [financeData.onlinePaymentRequests, familyIdSet]);

  const activeSiblingAllocations = useMemo<OnlinePaymentSiblingAllocation[]>(() => {
    if (!isFamilyMode || !familySiblings) return [];
    const list: OnlinePaymentSiblingAllocation[] = [];
    familySiblings.forEach(({ student: sib, balanceDue: sibDue }) => {
      const entry = siblingSplitMap[sib.id] ?? {
        included: true,
        amount: sibDue > 0 ? String(Math.round(sibDue)) : '',
      };
      if (!entry.included) return;
      const amt =
        payConfig?.allowPartialPayment === false && sibDue > 0
          ? Math.round(sibDue)
          : Math.max(0, Number(entry.amount) || 0);
      if (amt > 0) {
        list.push({
          studentId: sib.id,
          admissionNo: sib.admissionNo,
          studentName: `${sib.firstName || ''} ${sib.lastName || ''}`.trim() || sib.admissionNo,
          className: sib.className,
          amount: amt,
          balanceBefore: Math.max(0, Math.round(sibDue || 0)),
        });
      }
    });
    return list;
  }, [isFamilyMode, familySiblings, siblingSplitMap, payConfig?.allowPartialPayment]);

  const combinedFamilyTotal = useMemo(
    () => activeSiblingAllocations.reduce((sum, a) => sum + a.amount, 0),
    [activeSiblingAllocations]
  );

  const numericAmount = Number(payAmount) || 0;
  const effectivePayAmount = isFamilyMode
    ? combinedFamilyTotal
    : payConfig?.allowPartialPayment === false && balanceDue > 0
    ? Math.round(balanceDue)
    : numericAmount;

  const studentFullName =
    `${student.firstName || ''} ${student.lastName || ''}`.trim() || student.admissionNo;

  const upiNote = isFamilyMode
    ? `Family Fee ${activeSiblingAllocations.length || (familySiblings?.length || 2)} Kids ${
        familyId || student.admissionNo
      }`.slice(0, 50)
    : `Fee ${student.admissionNo} ${studentFullName}`.slice(0, 50);

  const upiDeepLink = payConfig?.upiId?.trim()
    ? buildSchoolUpiLink({
        upiId: payConfig.upiId,
        payeeName: payConfig.payeeName || coreDirectory.settings.schoolName,
        amount: effectivePayAmount > 0 ? effectivePayAmount : undefined,
        note: upiNote,
      })
    : '';

  const handleCopyUpi = async () => {
    if (!payConfig?.upiId) return;
    try {
      await navigator.clipboard.writeText(payConfig.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const uri = await compressImageToDataUri(file, 160 * 1024);
      setScreenshotDataUri(uri);
    } catch {
      setSubmitMessage({
        type: 'err',
        text:
          lang === 'hi'
            ? 'स्क्रीनशॉट अपलोड नहीं हो सका, कृपया सही इमेज चुनें।'
            : 'Could not read screenshot image. Please choose a valid JPG/PNG.',
      });
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleSubmitProof = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMessage(null);

    if (effectivePayAmount <= 0) {
      setSubmitMessage({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया सही भुगतान राशि (₹) दर्ज करें।'
            : 'Please enter a valid payment amount (₹).',
      });
      return;
    }

    const cleanUtr = utrNumber.trim().replace(/\s+/g, '');
    if (cleanUtr.length < 6) {
      setSubmitMessage({
        type: 'err',
        text:
          lang === 'hi'
            ? 'कृपया पेमेंट ऐप से मिला 12-अंकों का UTR / Transaction नंबर सही से भरें।'
            : 'Please enter the valid UTR / Transaction Reference Number from your payment app.',
      });
      return;
    }

    const dup = (financeData.onlinePaymentRequests || []).some(
      (r) =>
        r.status !== 'REJECTED' &&
        (r.utrNumber || '').trim().toUpperCase() === cleanUtr.toUpperCase()
    );
    if (dup) {
      setSubmitMessage({
        type: 'err',
        text:
          lang === 'hi'
            ? 'यह UTR नंबर पहले ही सबमिट किया जा चुका है।'
            : 'This UTR number has already been submitted.',
      });
      return;
    }

    const seq = (financeData.onlinePaymentRequests || []).length + 1;
    const isCombinedSubmission = isFamilyMode && activeSiblingAllocations.length > 1;
    const singleSelectedAlloc =
      isFamilyMode && activeSiblingAllocations.length === 1 ? activeSiblingAllocations[0] : null;
    const reqNo = isCombinedSubmission
      ? `ONL-FAM-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`
      : `ONL-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;

    const newReq: OnlineFeePaymentRequest = {
      id: generateId('onlpay'),
      requestNo: reqNo,
      studentId: singleSelectedAlloc ? singleSelectedAlloc.studentId : student.id,
      admissionNo: singleSelectedAlloc ? singleSelectedAlloc.admissionNo : student.admissionNo,
      studentName: isCombinedSubmission
        ? activeSiblingAllocations.map((a) => a.studentName).join(' + ')
        : singleSelectedAlloc
        ? singleSelectedAlloc.studentName
        : studentFullName,
      fatherName: student.fatherName,
      className: isCombinedSubmission
        ? activeSiblingAllocations.map((a) => a.className).join(', ')
        : singleSelectedAlloc
        ? singleSelectedAlloc.className
        : student.className,
      academicYear: activeSession,
      amount: effectivePayAmount,
      paymentApp,
      utrNumber: cleanUtr,
      paidDate: paidDate || todayIso(),
      submittedAt: new Date().toISOString(),
      payerPhone: student.guardianPhone || '',
      feeMonthsNote: feeMonthsNote.trim() || undefined,
      screenshotDataUri: screenshotDataUri || undefined,
      status: 'PENDING',
      isSiblingCombined: isCombinedSubmission || undefined,
      familyId: isCombinedSubmission ? familyId || student.familyId : undefined,
      siblingAllocations: isCombinedSubmission ? activeSiblingAllocations : undefined,
    };

    updateFinanceData((prev) => ({
      ...prev,
      onlinePaymentRequests: [newReq, ...(prev.onlinePaymentRequests || [])],
    }));

    setUtrNumber('');
    setFeeMonthsNote('');
    setScreenshotDataUri('');
    setSubmitMessage({
      type: 'ok',
      text:
        lang === 'hi'
          ? `✅ आपका ऑनलाइन पेमेंट (${formatCurrency(effectivePayAmount)} · UTR: ${cleanUtr}) स्कूल एडमिन को वेरिफिकेशन के लिए भेज दिया गया है! अप्रूव होते ही पक्की रसीद नीचे दिख जाएगी।`
          : `✅ Payment proof (${formatCurrency(effectivePayAmount)} · UTR: ${cleanUtr}) submitted to School Admin for verification! Your official receipt will appear once approved.`,
    });
  };

  return (
    <div className="bg-white border-2 border-emerald-400 rounded-2xl overflow-hidden shadow-sm">
      {/* Header Strip */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-emerald-700 text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <QrCode className="w-5 h-5 text-amber-300 shrink-0" />
          <div>
            <h3 className="text-sm sm:text-base font-black">
              {isFamilyMode
                ? lang === 'hi'
                  ? `👨‍👩‍👧‍👦 संयुक्त परिवार ऑनलाइन फीस पेमेंट (${familySiblings?.length} भाई-बहन — 1 ही UPI भुगतान)`
                  : `👨‍👩‍👧‍👦 Combined Family Online Fee Payment (${familySiblings?.length} Siblings — 1 UPI Transfer)`
                : lang === 'hi'
                ? 'ऑनलाइन फीस जमा करें (UPI QR / PhonePe / GPay / Paytm)'
                : 'Pay School Fees Online (UPI QR / PhonePe / GPay / Paytm)'}
            </h3>
            <p className="text-[11px] text-emerald-100">
              {isFamilyMode
                ? lang === 'hi'
                  ? 'सभी बच्चों की फीस एक ही QR / UPI ट्रांजेक्शन में भरें — एडमिन स्वीकृति पर सभी की संयुक्त रसीद जारी होगी'
                  : 'Pay all children together in 1 single UPI transfer — 1 combined official family receipt after approval'
                : lang === 'hi'
                ? '0% अतिरिक्त शुल्क — सीधा स्कूल के आधिकारिक बैंक खाते में सुरक्षित भुगतान'
                : '0% convenience fee — direct transfer to official school bank account'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-300 text-slate-950 text-[11px] font-black">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>
            {isFamilyMode
              ? lang === 'hi'
                ? 'परिवार कुल बकाया:'
                : 'Family Due:'
              : lang === 'hi'
              ? 'बकाया:'
              : 'Due:'}{' '}
            {formatCurrency(balanceDue)}
          </span>
        </span>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        {isFamilyMode && familySiblings && (
          <div className="rounded-xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/50 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-700 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'प्रत्येक बच्चे की राशि चुनें / भरें (Select Children & Amounts)'
                    : 'Select Children & Enter Amount Per Child'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, { included: boolean; amount: string }> = {};
                  familySiblings.forEach(({ student: sib, balanceDue: sibDue }) => {
                    const due = Math.max(0, Math.round(sibDue || 0));
                    next[sib.id] = { included: due > 0, amount: due > 0 ? String(due) : '' };
                  });
                  setSiblingSplitMap(next);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[11px] font-black cursor-pointer"
              >
                {lang === 'hi'
                  ? `सभी का पूरा बकाया भरें (${formatCurrency(balanceDue)})`
                  : `Fill All Dues (${formatCurrency(balanceDue)})`}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {familySiblings.map(({ student: sib, balanceDue: sibDue }) => {
                const entry = siblingSplitMap[sib.id] ?? {
                  included: true,
                  amount: sibDue > 0 ? String(Math.round(sibDue)) : '',
                };
                const sibFullName = `${sib.firstName || ''} ${sib.lastName || ''}`.trim();
                const lockedFull = payConfig?.allowPartialPayment === false && sibDue > 0;
                return (
                  <div
                    key={sib.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                      entry.included
                        ? 'bg-white border-emerald-300 shadow-2xs'
                        : 'bg-slate-100/80 border-slate-200 opacity-70'
                    }`}
                  >
                    <label className="flex items-start gap-2 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={entry.included}
                        onChange={(e) =>
                          setSiblingSplitMap((prev) => ({
                            ...prev,
                            [sib.id]: {
                              included: e.target.checked,
                              amount:
                                prev[sib.id]?.amount ||
                                (sibDue > 0 ? String(Math.round(sibDue)) : ''),
                            },
                          }))
                        }
                        className="mt-1 w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#0B1D51] truncate">
                          {sibFullName}
                        </div>
                        <div className="text-[10.5px] text-slate-600 font-semibold">
                          {sib.className}-{sib.section} ·{' '}
                          <span className={sibDue > 0 ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {lang === 'hi' ? 'बकाया:' : 'Due:'} {formatCurrency(sibDue)}
                          </span>
                        </div>
                      </div>
                    </label>

                    <div className="w-28 shrink-0">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-black text-slate-500">
                          ₹
                        </span>
                        <input
                          type="number"
                          min={0}
                          disabled={!entry.included}
                          readOnly={lockedFull}
                          value={lockedFull ? String(Math.round(sibDue)) : entry.amount}
                          onChange={(e) =>
                            setSiblingSplitMap((prev) => ({
                              ...prev,
                              [sib.id]: {
                                included: true,
                                amount: e.target.value,
                              },
                            }))
                          }
                          placeholder="0"
                          className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-black text-[#0B1D51] text-right disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-200/80 text-xs">
              <span className="font-bold text-slate-700">
                {lang === 'hi'
                  ? `चयनित बच्चे: ${activeSiblingAllocations.length} · नीचे QR में यह कुल राशि अपने-आप सेट हो गई है:`
                  : `Selected Children: ${activeSiblingAllocations.length} · Live QR auto-set to combined total:`}
              </span>
              <span className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-mono font-black text-sm">
                {lang === 'hi' ? 'कुल भुगतान:' : 'Total Pay:'} {formatCurrency(combinedFamilyTotal)}
              </span>
            </div>
          </div>
        )}

        {(!isEnabled || !payConfig) && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
            <div className="font-black">
              {lang === 'hi'
                ? '⚠️ ऑनलाइन UPI QR कोड अभी स्कूल कार्यालय द्वारा चालू नहीं किया गया है'
                : '⚠️ Online UPI QR Payment is not enabled by School Office yet'}
            </div>
            <p className="text-[11px] text-amber-900 font-semibold leading-relaxed">
              {lang === 'hi'
                ? 'स्कूल एडमिन पैनल → वित्त एवं शुल्क (Finance) → 7. ऑनलाइन UPI पेमेंट → UPI / QR सेटअप में स्कूल की UPI ID या QR फोटो सेव व चालू (ON) करते ही यहाँ लाइव ऑटो-अमाउंट QR कोड और UTR सबमिट फॉर्म तुरंत दिखने लगेगा।'
                : 'Once School Admin saves & enables School UPI ID or QR Code under Finance → 7. Online UPI Payments → UPI / QR Setup, the live auto-amount QR code & proof submission form will appear here automatically.'}
            </p>
          </div>
        )}

        {isEnabled && payConfig && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* STEP 1: SCAN QR OR OPEN UPI APP */}
          <div className="lg:col-span-5 bg-gradient-to-b from-blue-50/70 to-white border border-blue-200 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
            <span className="text-xs font-black text-[#0B1D51] uppercase tracking-wide">
              {lang === 'hi' ? 'स्टेप 1: QR स्कैन करें या UPI ऐप खोलें' : 'Step 1: Scan QR or Open UPI App'}
            </span>

            {payConfig.customQrImageUrl && upiDeepLink && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCustomQr(false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    !showCustomQr ? 'bg-[#0B1D51] text-white' : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  {lang === 'hi' ? 'ऑटो-अमाउंट QR' : 'Auto-Amount QR'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomQr(true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    showCustomQr ? 'bg-[#0B1D51] text-white' : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  {lang === 'hi' ? 'स्कूल QR फोटो' : 'School QR Image'}
                </button>
              </div>
            )}

            <div className="bg-white p-3 rounded-2xl border-2 border-[#0B1D51] shadow-sm">
              {showCustomQr && payConfig.customQrImageUrl ? (
                <img
                  src={payConfig.customQrImageUrl}
                  alt="School Official UPI QR"
                  className="w-44 h-44 object-contain"
                />
              ) : upiDeepLink ? (
                <QRCodeSVG value={upiDeepLink} size={176} level="M" includeMargin />
              ) : payConfig.customQrImageUrl ? (
                <img
                  src={payConfig.customQrImageUrl}
                  alt="School Official UPI QR"
                  className="w-44 h-44 object-contain"
                />
              ) : null}
            </div>

            <div className="space-y-1 w-full">
              <p className="text-xs font-black text-[#0B1D51]">
                {payConfig.payeeName || coreDirectory.settings.schoolName}
              </p>
              {payConfig.upiId && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-blue-200 font-mono text-xs font-bold text-[#0018A8]">
                  <span>{payConfig.upiId}</span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="text-slate-600 hover:text-[#0B1D51] cursor-pointer"
                    title="Copy UPI ID"
                  >
                    {copiedUpi ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              {upiDeepLink && (
                <a
                  href={upiDeepLink}
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {lang === 'hi'
                      ? `PhonePe / GPay / Paytm से पे करें${effectivePayAmount > 0 ? ` (${formatCurrency(effectivePayAmount)})` : ''}`
                      : `Pay via UPI App${effectivePayAmount > 0 ? ` (${formatCurrency(effectivePayAmount)})` : ''}`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {payConfig.accountNumber && (
                <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left text-[11px] text-slate-700 space-y-0.5">
                  <div className="font-black text-[#0B1D51] flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'बैंक ट्रांसफर विवरण:' : 'Bank Transfer Details:'}</span>
                  </div>
                  {payConfig.bankName && <div>Bank: <strong>{payConfig.bankName}</strong></div>}
                  <div>A/c No.: <strong className="font-mono">{payConfig.accountNumber}</strong></div>
                  {payConfig.ifscCode && <div>IFSC: <strong className="font-mono">{payConfig.ifscCode}</strong></div>}
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: SUBMIT UTR & SCREENSHOT PROOF */}
          <form onSubmit={handleSubmitProof} className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#0B1D51] uppercase tracking-wide">
                {lang === 'hi'
                  ? 'स्टेप 2: पेमेंट के बाद UTR नंबर व स्क्रीनशॉट भेजें'
                  : 'Step 2: Submit UTR Number & Payment Proof'}
              </span>
            </div>

            {payConfig.instructionsHi && (
              <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-2.5 font-medium">
                {lang === 'hi'
                  ? payConfig.instructionsHi
                  : payConfig.instructionsEn || payConfig.instructionsHi}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {isFamilyMode
                    ? lang === 'hi'
                      ? 'कुल संयुक्त भुगतान राशि (₹) *'
                      : 'Total Combined Amount (₹) *'
                    : lang === 'hi'
                    ? 'भुगतान राशि (₹) *'
                    : 'Paid Amount (₹) *'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  readOnly={isFamilyMode || (payConfig.allowPartialPayment === false && balanceDue > 0)}
                  value={
                    isFamilyMode
                      ? String(combinedFamilyTotal)
                      : payConfig.allowPartialPayment === false && balanceDue > 0
                      ? String(Math.round(balanceDue))
                      : payAmount
                  }
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="e.g. 1500"
                  className={`w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-black font-mono text-[#0B1D51] ${
                    isFamilyMode ? 'bg-emerald-50/70' : ''
                  }`}
                />
                {!isFamilyMode && payConfig.allowPartialPayment !== false && balanceDue > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setPayAmount(String(Math.round(balanceDue)))}
                      className="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10px] font-bold text-[#0018A8] cursor-pointer"
                    >
                      {lang === 'hi' ? 'पूरा बकाया' : 'Full Due'} ({formatCurrency(balanceDue)})
                    </button>
                    {[500, 1000, 2000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPayAmount(String(preset))}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                      >
                        ₹{preset}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'भुगतान का माध्यम (Payment App) *' : 'Payment App *'}
                </label>
                <select
                  value={paymentApp}
                  onChange={(e) => setPaymentApp(e.target.value as OnlinePaymentAppOption)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  {PAYMENT_APPS.map((app) => (
                    <option key={app} value={app}>
                      {app}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? '12-अंकों का UTR / Ref. नंबर *' : '12-Digit UTR / Transaction ID *'}
                </label>
                <input
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 412895632104"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'भुगतान दिनांक (Date)' : 'Payment Date'}
                </label>
                <input
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'महीने / फीस विवरण (वैकल्पिक)' : 'Fee Month / Remarks (Optional)'}
                </label>
                <input
                  type="text"
                  value={feeMonthsNote}
                  onChange={(e) => setFeeMonthsNote(e.target.value)}
                  placeholder={lang === 'hi' ? 'उदा: अप्रैल-जून ट्यूशन व बस फीस' : 'e.g. April-June Tuition + Bus Fee'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'पेमेंट स्क्रीनशॉट (वैकल्पिक)' : 'Payment Screenshot (Optional)'}
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingProof
                        ? lang === 'hi'
                          ? 'अपलोड हो रहा है...'
                          : 'Uploading...'
                        : screenshotDataUri
                        ? lang === 'hi'
                          ? 'स्क्रीनशॉट जुड़ा ✓'
                          : 'Screenshot Attached ✓'
                        : lang === 'hi'
                        ? 'स्क्रीनशॉट चुनें'
                        : 'Attach Screenshot'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                  </label>
                  {screenshotDataUri && (
                    <img
                      src={screenshotDataUri}
                      alt="Proof"
                      className="w-9 h-9 rounded-lg object-cover border border-emerald-400"
                    />
                  )}
                </div>
              </div>
            </div>

            {submitMessage && (
              <div
                className={`p-3 rounded-xl text-xs font-bold border ${
                  submitMessage.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                {submitMessage.text}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs sm:text-sm font-black cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4 text-amber-300" />
              <span>
                {lang === 'hi'
                  ? 'ऑनलाइन पेमेंट विवरण वेरिफिकेशन हेतु सबमिट करें'
                  : 'Submit Online Payment Proof for Approval'}
              </span>
            </button>
          </form>
        </div>
        )}

        {/* MY ONLINE PAYMENT REQUESTS HISTORY */}
        {myRequests.length > 0 && (
          <div className={`${isEnabled && payConfig ? 'pt-3 border-t border-slate-200' : ''} space-y-2.5`}>
            <h4 className="text-xs font-black text-[#0B1D51] uppercase tracking-wide">
              {lang === 'hi'
                ? `मेरे ऑनलाइन पेमेंट व स्वीकृत रसीदें (${myRequests.length})`
                : `My Online Payments & Official Receipts (${myRequests.length})`}
            </h4>
            <div className="space-y-2.5">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                    req.status === 'APPROVED'
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : req.status === 'REJECTED'
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-[#0B1D51]">{req.requestNo}</span>
                      {req.isSiblingCombined && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 border border-purple-300 text-purple-900 text-[10px] font-black">
                          👨‍👩‍👧‍👦 {lang === 'hi' ? 'संयुक्त परिवार' : 'Combined Family'}
                        </span>
                      )}
                      <span className="font-black text-emerald-800 font-mono text-sm">
                        {formatCurrency(req.amount)}
                      </span>
                      <span className="text-slate-600 font-semibold">
                        · {req.paymentApp} · {formatDateDMY(req.paidDate)}
                      </span>
                    </div>
                    {req.isSiblingCombined && Array.isArray(req.siblingAllocations) && req.siblingAllocations.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {req.siblingAllocations.map((al) => (
                          <span
                            key={al.studentId}
                            className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-950 text-[10px] font-bold"
                          >
                            {al.studentName} ({al.className}): {formatCurrency(al.amount)}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="text-[11px] font-mono text-slate-700">
                      UTR: <strong>{req.utrNumber}</strong>
                      {req.generatedReceiptNo ? (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-white border border-emerald-300 text-emerald-900 font-black">
                          Receipt: {req.generatedReceiptNo}
                        </span>
                      ) : null}
                    </div>
                    {req.status === 'REJECTED' && req.rejectionReason && (
                      <div className="text-[11px] font-bold text-rose-700">
                        {lang === 'hi' ? 'कारण: ' : 'Reason: '}
                        {req.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 border border-amber-300 text-amber-900 font-black text-[11px]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'जाँच में है (Pending)' : 'Pending Verification'}</span>
                      </span>
                    )}
                    {req.status === 'APPROVED' && (
                      <>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-900 font-black text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'स्वीकृत ✓' : 'Approved ✓'}</span>
                        </span>
                        {onViewApprovedReceipt && (
                          <button
                            type="button"
                            onClick={() => onViewApprovedReceipt(req)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] cursor-pointer shadow-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <Download className="w-3 h-3" />
                            <span>
                              {lang === 'hi' ? 'रसीद देखें / PDF' : 'View / PDF'}
                            </span>
                          </button>
                        )}
                        {onPrintApprovedReceipt && (
                          <button
                            type="button"
                            onClick={() => onPrintApprovedReceipt(req)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white font-bold text-[11px] cursor-pointer shadow-xs"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                          </button>
                        )}
                      </>
                    )}
                    {req.status === 'REJECTED' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-100 border border-rose-300 text-rose-900 font-black text-[11px]">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'अस्वीकृत (दोबारा भेजें)' : 'Rejected'}</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
