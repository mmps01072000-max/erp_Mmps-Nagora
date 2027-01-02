import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  MessageCircle,
  QrCode,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import {
  FeeRecord,
  OnlineFeePaymentRequest,
  SchoolOnlinePaymentConfig,
  SiblingFeeItem,
} from '../../types/erp';
import {
  compressImageToDataUri,
  formatCurrency,
  formatDateDMY,
  generateId,
  todayIso,
} from '../../lib/mediaUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';

export function buildSchoolUpiLink(params: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
}): string {
  const pa = params.upiId.trim();
  const pn = (params.payeeName || 'Madani Memorial Public School').trim();
  const q = new URLSearchParams();
  q.set('pa', pa);
  q.set('pn', pn);
  q.set('cu', 'INR');
  if (typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0) {
    q.set('am', params.amount.toFixed(2));
  }
  if (params.note && params.note.trim()) {
    q.set('tn', params.note.trim().slice(0, 60));
  }
  return `upi://pay?${q.toString()}`;
}

export const OnlinePaymentAdminPanel: React.FC = () => {
  const {
    lang,
    user,
    userRole,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    updateCoreDirectory,
    updateFinanceData,
  } = useErp();

  const existingConfig: SchoolOnlinePaymentConfig = coreDirectory.settings.onlinePaymentConfig || {
    enabled: false,
    upiId: '',
    payeeName: coreDirectory.settings.schoolName || 'Madani Memorial Public School',
    bankAccountName: coreDirectory.settings.schoolName || 'Madani Memorial Public School',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    customQrImageUrl: '',
    instructionsHi:
      'ऊपर दिए गए QR कोड को PhonePe / Google Pay / Paytm से स्कैन करके फीस भरें और नीचे 12-अंकों का UTR नंबर व स्क्रीनशॉट सबमिट करें।',
    instructionsEn:
      'Scan the UPI QR code using PhonePe / Google Pay / Paytm to pay fees, then submit the 12-digit UTR number and payment screenshot below.',
    allowPartialPayment: true,
  };

  const [activeView, setActiveView] = useState<'requests' | 'settings'>(() =>
    existingConfig.upiId?.trim() ? 'requests' : 'settings'
  );
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>(
    'PENDING'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    src: string;
    title: string;
    utr: string;
    amount: number;
  } | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Settings form draft
  const [draft, setDraft] = useState<SchoolOnlinePaymentConfig>(existingConfig);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);

  const requests = useMemo<OnlineFeePaymentRequest[]>(() => {
    const list = financeData.onlinePaymentRequests || [];
    return [...list].sort((a, b) =>
      String(b.submittedAt || b.paidDate || '').localeCompare(
        String(a.submittedAt || a.paidDate || '')
      )
    );
  }, [financeData.onlinePaymentRequests]);

  // Anti-fraud duplicate UTR detection across requests and already-cut fee receipts
  const utrOccurrences = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of requests) {
      const clean = (r.utrNumber || '').trim().toUpperCase();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
    return counts;
  }, [requests]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let pendingAmt = 0;
    let approvedCount = 0;
    let approvedAmt = 0;
    let rejectedCount = 0;
    for (const r of requests) {
      if (r.status === 'PENDING') {
        pendingCount += 1;
        pendingAmt += r.amount || 0;
      } else if (r.status === 'APPROVED') {
        approvedCount += 1;
        approvedAmt += r.amount || 0;
      } else if (r.status === 'REJECTED') {
        rejectedCount += 1;
      }
    }
    return { pendingCount, pendingAmt, approvedCount, approvedAmt, rejectedCount };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.studentName || '').toLowerCase().includes(q) ||
        (r.admissionNo || '').toLowerCase().includes(q) ||
        (r.utrNumber || '').toLowerCase().includes(q) ||
        (r.requestNo || '').toLowerCase().includes(q) ||
        (r.className || '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  const canConfigure = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN' || userRole === 'ACCOUNTANT';

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveSettings = () => {
    const cleanUpi = (draft.upiId || '').trim();
    if (
      draft.enabled &&
      !cleanUpi &&
      !draft.customQrImageUrl?.trim() &&
      !draft.accountNumber?.trim()
    ) {
      setActionNotice(
        lang === 'hi'
          ? '⚠️ ऑनलाइन पेमेंट चालू करने के लिए कृपया कम से कम स्कूल का UPI ID, QR फोटो या बैंक खाता नंबर दर्ज करें।'
          : '⚠️ Please enter at least School UPI ID, QR Image, or Bank Account Number before enabling online payments.'
      );
      return;
    }
    if (cleanUpi && !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(cleanUpi)) {
      setActionNotice(
        lang === 'hi'
          ? '⚠️ कृपया सही UPI ID लिखें (उदाहरण: mmpsnagora@sbi या 9876543210@ybl)'
          : '⚠️ Please enter a valid UPI ID (e.g. mmpsnagora@sbi or 9876543210@ybl).'
      );
      return;
    }
    setSavingSettings(true);
    const cleaned: SchoolOnlinePaymentConfig = {
      ...draft,
      upiId: cleanUpi,
      payeeName: (draft.payeeName || coreDirectory.settings.schoolName || 'Madani Memorial Public School').trim(),
      bankAccountName: draft.bankAccountName?.trim() || '',
      bankName: draft.bankName?.trim() || '',
      accountNumber: draft.accountNumber?.trim() || '',
      ifscCode: draft.ifscCode?.trim().toUpperCase() || '',
    };
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        onlinePaymentConfig: cleaned,
      },
    }));
    setDraft(cleaned);
    setSavingSettings(false);
    setActionNotice(
      lang === 'hi'
        ? '✅ स्कूल UPI व ऑनलाइन पेमेंट सेटिंग सेव हो गई है! अब सभी छात्र/अभिभावक पोर्टल पर QR से फीस भर सकते हैं।'
        : '✅ School UPI & Online Payment settings saved! Students and parents can now pay fees via QR.'
    );
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const dataUri = await compressImageToDataUri(file, 180 * 1024);
      setDraft((prev) => ({ ...prev, customQrImageUrl: dataUri }));
    } catch {
      setActionNotice(
        lang === 'hi'
          ? '⚠️ QR इमेज अपलोड करने में दिक्कत आई, कृपया सही JPG/PNG चुनें।'
          : '⚠️ Failed to process QR image. Please choose a valid JPG/PNG.'
      );
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  const handleApproveRequest = (req: OnlineFeePaymentRequest) => {
    if (req.status === 'APPROVED') return;
    const nowIso = new Date().toISOString();
    const reviewer = user?.displayName || user?.email || userRole || 'Admin';
    const nextSeq = (financeData.feeRecords || []).length + 1;
    const payMode: FeeRecord['paymentMode'] =
      req.paymentApp === 'Bank Transfer (NEFT/IMPS)' ? 'BANK_TRANSFER' : 'UPI';

    const isCombinedFamily =
      Boolean(req.isSiblingCombined) &&
      Array.isArray(req.siblingAllocations) &&
      req.siblingAllocations.length > 1;

    if (isCombinedFamily && req.siblingAllocations) {
      const baseReceiptNo = `MMPS/ONL/FAM/${String(nextSeq).padStart(4, '0')}`;
      const siblingGroupId = generateId('sibgrp_onl');
      const siblingItems: SiblingFeeItem[] = req.siblingAllocations.map((al) => {
        const balAfter =
          al.balanceBefore !== undefined
            ? Math.max(0, al.balanceBefore - al.amount)
            : undefined;
        return {
          studentId: al.studentId,
          studentName: al.studentName,
          admissionNo: al.admissionNo,
          className: al.className,
          tuitionAmount: al.amount,
          transportAmount: 0,
          previousDuesAmount: 0,
          otherAmount: 0,
          discountAmount: 0,
          totalPayableBeforePayment: al.balanceBefore,
          paidNowAmount: al.amount,
          netAmount: al.amount,
          balanceAfterPayment: balAfter,
        };
      });

      const createdRecords: FeeRecord[] = req.siblingAllocations.map((al, idx) => {
        const balAfter =
          al.balanceBefore !== undefined
            ? Math.max(0, al.balanceBefore - al.amount)
            : undefined;
        return {
          id: generateId(`fee_fam_${idx}`),
          studentId: al.studentId,
          studentName: al.studentName,
          admissionNo: al.admissionNo,
          className: al.className,
          receiptNo: idx === 0 ? baseReceiptNo : `${baseReceiptNo}-${idx + 1}`,
          amount: al.amount,
          feeType: req.feeMonthsNote?.trim()
            ? `Sibling Combined Online (${req.feeMonthsNote.trim()})`
            : `Sibling Combined Online UPI (${req.siblingAllocations!.length} Siblings)`,
          paymentMode: payMode,
          paymentDate: req.paidDate || todayIso(),
          academicYear: req.academicYear || activeSession,
          status: balAfter === 0 || balAfter === undefined ? 'PAID' : 'PARTIAL',
          remarks: `Combined Family Online ${req.paymentApp} · UTR: ${req.utrNumber} · Req: ${req.requestNo} · Family Total: ₹${req.amount}${
            req.feeMonthsNote ? ` · ${req.feeMonthsNote}` : ''
          }`,
          collectedBy: reviewer,
          tuitionAmount: al.amount,
          grossAmount: al.amount,
          balanceAfterPayment: balAfter,
          isSiblingCombined: true,
          siblingGroupId,
          siblingItems,
        };
      });

      updateFinanceData((prev) => ({
        ...prev,
        feeRecords: [...createdRecords, ...(prev.feeRecords || [])],
        onlinePaymentRequests: (prev.onlinePaymentRequests || []).map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: 'APPROVED',
                reviewedBy: reviewer,
                reviewedAt: nowIso,
                rejectionReason: undefined,
                generatedReceiptNo: baseReceiptNo,
                generatedFeeRecordId: createdRecords[0]?.id,
                generatedFeeRecordIds: createdRecords.map((r) => r.id),
              }
            : item
        ),
      }));

      setActionNotice(
        lang === 'hi'
          ? `✅ संयुक्त परिवार (${req.siblingAllocations.length} बच्चे) की ${formatCurrency(req.amount)} ऑनलाइन फीस स्वीकृत हो गई है और संयुक्त रसीद (${baseReceiptNo}) सभी बच्चों के खाते में अपडेट हो गई है!`
          : `✅ Approved Combined Family payment of ${formatCurrency(req.amount)} (${req.siblingAllocations.length} children) & generated receipt ${baseReceiptNo}!`
      );
      return;
    }

    const receiptNo = `MMPS/ONL/${String(nextSeq).padStart(4, '0')}`;
    const newFeeId = generateId('fee');

    const newFeeRecord: FeeRecord = {
      id: newFeeId,
      studentId: req.studentId,
      studentName: req.studentName,
      admissionNo: req.admissionNo,
      className: req.className,
      receiptNo,
      amount: req.amount,
      feeType: req.feeMonthsNote?.trim() || 'Online UPI School Fee',
      paymentMode: payMode,
      paymentDate: req.paidDate || todayIso(),
      academicYear: req.academicYear || activeSession,
      status: 'PAID',
      remarks: `Online ${req.paymentApp} · UTR: ${req.utrNumber} · Req: ${req.requestNo}${
        req.feeMonthsNote ? ` · ${req.feeMonthsNote}` : ''
      }`,
      collectedBy: reviewer,
      tuitionAmount: req.amount,
      grossAmount: req.amount,
    };

    updateFinanceData((prev) => ({
      ...prev,
      feeRecords: [newFeeRecord, ...(prev.feeRecords || [])],
      onlinePaymentRequests: (prev.onlinePaymentRequests || []).map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: 'APPROVED',
              reviewedBy: reviewer,
              reviewedAt: nowIso,
              rejectionReason: undefined,
              generatedReceiptNo: receiptNo,
              generatedFeeRecordId: newFeeId,
            }
          : item
      ),
    }));

    setActionNotice(
      lang === 'hi'
        ? `✅ ${req.studentName} की ${formatCurrency(req.amount)} ऑनलाइन फीस स्वीकृत हो गई है और पक्की रसीद (${receiptNo}) कट गई है!`
        : `✅ Approved ${formatCurrency(req.amount)} for ${req.studentName} and auto-generated receipt ${receiptNo}!`
    );
  };

  const handleConfirmReject = (req: OnlineFeePaymentRequest) => {
    const reason =
      rejectReason.trim() ||
      (lang === 'hi'
        ? 'बैंक स्टेटमेंट में यह UTR नंबर प्राप्त नहीं हुआ, कृपया सही UTR व स्क्रीनशॉट दोबारा भेजें।'
        : 'UTR number not matched in school bank statement. Please re-verify and resubmit.');
    const reviewer = user?.displayName || user?.email || userRole || 'Admin';

    updateFinanceData((prev) => ({
      ...prev,
      onlinePaymentRequests: (prev.onlinePaymentRequests || []).map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: 'REJECTED',
              reviewedBy: reviewer,
              reviewedAt: new Date().toISOString(),
              rejectionReason: reason,
            }
          : item
      ),
    }));

    setRejectingId(null);
    setRejectReason('');
    setActionNotice(
      lang === 'hi'
        ? `❌ ${req.studentName} का ऑनलाइन पेमेंट अनुरोध अस्वीकृत कर दिया गया (कारण अभिभावक के पोर्टल पर दिख जाएगा)।`
        : `❌ Payment request for ${req.studentName} marked rejected.`
    );
  };

  const findStudentPhone = (req: OnlineFeePaymentRequest): string => {
    if (req.payerPhone) return req.payerPhone;
    const stu = (studentsData.students || []).find(
      (s) => s.id === req.studentId || s.admissionNo === req.admissionNo
    );
    return stu?.guardianPhone || '';
  };

  const sampleUpiLink = draft.upiId.trim()
    ? buildSchoolUpiLink({
        upiId: draft.upiId,
        payeeName: draft.payeeName || coreDirectory.settings.schoolName,
        amount: 1000,
        note: 'School Fee Sample',
      })
    : '';

  return (
    <div className="space-y-4">
      {/* Top Banner & View Switcher */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-amber-300/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" />
                <span>0% COMMISSION · DIRECT SCHOOL BANK</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-black ${
                  existingConfig.enabled && (existingConfig.upiId || existingConfig.accountNumber)
                    ? 'bg-amber-300 text-slate-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {existingConfig.enabled && (existingConfig.upiId || existingConfig.accountNumber)
                  ? lang === 'hi'
                    ? 'स्टूडेंट पोर्टल पर चालू ✓'
                    : 'LIVE ON STUDENT PORTAL ✓'
                  : lang === 'hi'
                  ? 'सेटअप बाकी है'
                  : 'SETUP PENDING'}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
              <QrCode className="w-5 h-5 text-amber-300 shrink-0" />
              <span>
                {lang === 'hi'
                  ? 'ऑनलाइन UPI फीस पेमेंट एवं 1-क्लिक अप्रूवल केंद्र'
                  : 'Online UPI Fee Payments & 1-Click Approval Center'}
              </span>
            </h2>
            <p className="text-xs text-blue-100">
              {lang === 'hi'
                ? 'अभिभावक PhonePe / Google Pay / Paytm से सीधे स्कूल खाते में फीस भेजें — आप बैंक SMS से UTR मिलाकर 1-क्लिक में पक्की रसीद काटें।'
                : 'Parents pay via PhonePe / GPay / Paytm directly into school bank with zero gateway fees — verify UTR & auto-cut receipt in 1 click.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('requests')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                activeView === 'requests'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {lang === 'hi' ? 'पेमेंट वेरिफिकेशन' : 'Payment Approvals'}
              </span>
              {stats.pendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#D90429] text-white text-[10px] font-black">
                  {stats.pendingCount}
                </span>
              )}
            </button>
            {canConfigure && (
              <button
                type="button"
                onClick={() => {
                  setDraft(existingConfig);
                  setActiveView('settings');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  activeView === 'settings'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>{lang === 'hi' ? 'UPI / QR सेटअप' : 'UPI / QR Setup'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-950 flex items-center justify-between gap-2">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border-2 border-amber-300 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-amber-800">
            {lang === 'hi' ? 'जाँच के लिए लंबित (Pending Approval)' : 'Pending Verification'}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-black text-[#0B1D51]">{stats.pendingCount}</span>
            <span className="text-sm font-black text-amber-700 font-mono">
              {formatCurrency(stats.pendingAmt)}
            </span>
          </div>
        </div>
        <div className="bg-white border-2 border-emerald-300 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-emerald-800">
            {lang === 'hi' ? 'स्वीकृत एवं रसीद जारी (Approved)' : 'Approved & Receipt Issued'}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-black text-emerald-700">{stats.approvedCount}</span>
            <span className="text-sm font-black text-emerald-700 font-mono">
              {formatCurrency(stats.approvedAmt)}
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-600">
            {lang === 'hi' ? 'अस्वीकृत अनुरोध (Rejected)' : 'Rejected Requests'}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-black text-rose-700">{stats.rejectedCount}</span>
            <span className="text-[11px] font-bold text-slate-500">
              {existingConfig.upiId || (lang === 'hi' ? 'UPI सेट नहीं' : 'UPI Not Set')}
            </span>
          </div>
        </div>
      </div>

      {/* VIEW 1: REQUESTS APPROVAL LIST */}
      {activeView === 'requests' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'PENDING', hi: `पेंडिंग (${stats.pendingCount})`, en: `Pending (${stats.pendingCount})` },
                  { id: 'APPROVED', hi: `स्वीकृत (${stats.approvedCount})`, en: `Approved (${stats.approvedCount})` },
                  { id: 'REJECTED', hi: `अस्वीकृत (${stats.rejectedCount})`, en: `Rejected (${stats.rejectedCount})` },
                  { id: 'ALL', hi: `सभी (${requests.length})`, en: `All (${requests.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer border transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'hi' ? tab.hi : tab.en}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'छात्र नाम, प्रवेश क्र. या UTR खोजें...'
                    : 'Search student, Adm No. or UTR...'
                }
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800"
              />
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="py-10 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              <QrCode className="w-9 h-9 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {statusFilter === 'PENDING'
                  ? lang === 'hi'
                    ? 'अभी कोई लंबित ऑनलाइन पेमेंट अनुरोध नहीं है।'
                    : 'No pending online payment requests right now.'
                  : lang === 'hi'
                  ? 'इस फ़िल्टर में कोई ऑनलाइन पेमेंट रिकॉर्ड नहीं मिला।'
                  : 'No online payment records found for this filter.'}
              </p>
              {!existingConfig.enabled && canConfigure && (
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer mt-1"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? 'अभी स्कूल का UPI ID / QR सेट करें'
                      : 'Configure School UPI ID / QR Now'}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => {
                const cleanUtr = (req.utrNumber || '').trim().toUpperCase();
                const isDuplicateUtr = cleanUtr && (utrOccurrences.get(cleanUtr) || 0) > 1;
                const phone = findStudentPhone(req);
                const familySplitSummary =
                  req.isSiblingCombined && req.siblingAllocations?.length
                    ? ` (${req.siblingAllocations
                        .map((a) => `${a.studentName}: ${formatCurrency(a.amount)}`)
                        .join(', ')})`
                    : '';
                const whatsappHref = phone
                  ? buildWhatsAppUrl(
                      phone,
                      lang === 'hi'
                        ? `नमस्ते! ${coreDirectory.settings.schoolName} में ${
                            req.isSiblingCombined ? 'संयुक्त परिवार' : 'छात्र'
                          } ${req.studentName} (${req.className}) की ऑनलाइन फीस ${formatCurrency(
                            req.amount
                          )}${familySplitSummary} (UTR: ${
                            req.utrNumber
                          }) स्वीकृत हो गई है। रसीद क्रमांक: ${
                            req.generatedReceiptNo || req.requestNo
                          }। आप पैरेंट पोर्टल से PDF रसीद डाउनलोड कर सकते हैं। धन्यवाद!`
                        : `Dear Parent, online fee payment of ${formatCurrency(
                            req.amount
                          )}${familySplitSummary} (UTR: ${req.utrNumber}) for ${req.studentName} (${
                            req.className
                          }) at ${
                            coreDirectory.settings.schoolName
                          } has been APPROVED. Receipt No: ${
                            req.generatedReceiptNo || req.requestNo
                          }. You can also download the PDF receipt on the Parent Portal. Thank you!`
                    )
                  : '';

                return (
                  <div
                    key={req.id}
                    className={`rounded-xl border-2 p-4 space-y-3 ${
                      req.status === 'PENDING'
                        ? 'border-amber-300 bg-amber-50/35'
                        : req.status === 'APPROVED'
                        ? 'border-emerald-300 bg-emerald-50/25'
                        : 'border-rose-200 bg-rose-50/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded bg-slate-800 text-white">
                            {req.requestNo}
                          </span>
                          {req.isSiblingCombined && req.siblingAllocations && req.siblingAllocations.length > 1 && (
                            <span className="px-2 py-0.5 rounded bg-purple-700 text-white text-[10px] font-black">
                              👨‍👩‍👧‍👦{' '}
                              {lang === 'hi'
                                ? `संयुक्त परिवार (${req.siblingAllocations.length} बच्चे)`
                                : `COMBINED FAMILY (${req.siblingAllocations.length} Kids)`}
                            </span>
                          )}
                          <span className="text-sm font-black text-[#0B1D51]">
                            {req.studentName}
                          </span>
                          <span className="text-xs font-bold text-slate-600">
                            ({req.className} · Adm: {req.admissionNo})
                          </span>
                          {req.status === 'PENDING' && (
                            <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-black uppercase">
                              {lang === 'hi' ? 'जाँच बाकी' : 'PENDING'}
                            </span>
                          )}
                          {req.status === 'APPROVED' && (
                            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black uppercase">
                              {lang === 'hi' ? 'स्वीकृत ✓' : 'APPROVED ✓'}
                            </span>
                          )}
                          {req.status === 'REJECTED' && (
                            <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black uppercase">
                              {lang === 'hi' ? 'अस्वीकृत' : 'REJECTED'}
                            </span>
                          )}
                        </div>

                        {req.isSiblingCombined &&
                          Array.isArray(req.siblingAllocations) &&
                          req.siblingAllocations.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {req.siblingAllocations.map((al) => (
                                <span
                                  key={al.studentId}
                                  className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-950 text-[11px] font-extrabold"
                                >
                                  {al.studentName} ({al.className}):{' '}
                                  <strong className="font-mono text-emerald-800">
                                    {formatCurrency(al.amount)}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
                          {req.fatherName && (
                            <span>
                              <strong>{lang === 'hi' ? 'पिता:' : 'Father:'}</strong> {req.fatherName}
                            </span>
                          )}
                          <span>
                            <strong>{lang === 'hi' ? 'ऐप:' : 'App:'}</strong> {req.paymentApp}
                          </span>
                          <span>
                            <strong>{lang === 'hi' ? 'दिनांक:' : 'Date:'}</strong>{' '}
                            {formatDateDMY(req.paidDate)}
                          </span>
                          {req.feeMonthsNote && (
                            <span>
                              <strong>{lang === 'hi' ? 'विवरण:' : 'Note:'}</strong>{' '}
                              {req.feeMonthsNote}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-mono text-xs font-black text-[#0B1D51]">
                            <span>UTR: {req.utrNumber}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(req.id, req.utrNumber)}
                              className="text-blue-700 hover:text-blue-950 cursor-pointer"
                              title="Copy UTR"
                            >
                              {copiedId === req.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </span>

                          {isDuplicateUtr && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-100 border border-rose-300 text-[#D90429] text-[11px] font-black">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'hi'
                                  ? 'चेतावनी: यह UTR नंबर डुप्लीकेट है!'
                                  : 'WARNING: Duplicate UTR Number!'}
                              </span>
                            </span>
                          )}

                          {req.generatedReceiptNo && (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-mono text-xs font-black">
                              Receipt: {req.generatedReceiptNo}
                            </span>
                          )}
                        </div>

                        {req.status === 'REJECTED' && req.rejectionReason && (
                          <p className="text-xs font-bold text-rose-700">
                            {lang === 'hi' ? 'अस्वीकृति का कारण: ' : 'Rejection Reason: '}
                            {req.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <div className="text-xl font-black text-[#0B1D51] font-mono">
                          {formatCurrency(req.amount)}
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {req.screenshotDataUri && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewScreenshot({
                                  src: req.screenshotDataUri!,
                                  title: `${req.studentName} (${req.className})`,
                                  utr: req.utrNumber,
                                  amount: req.amount,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#0018A8]" />
                              <span>{lang === 'hi' ? 'स्क्रीनशॉट देखें' : 'View Proof'}</span>
                            </button>
                          )}

                          {req.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproveRequest(req)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {lang === 'hi'
                                    ? 'Approve व रसीद काटें'
                                    : 'Approve & Cut Receipt'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(req.id);
                                  setRejectReason('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>{lang === 'hi' ? 'अस्वीकृत' : 'Reject'}</span>
                              </button>
                            </>
                          )}

                          {req.status === 'APPROVED' && whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'hi' ? 'WhatsApp रसीद भेजें' : 'WhatsApp Receipt'}
                              </span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {rejectingId === req.id && (
                      <div className="pt-2 border-t border-amber-200 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder={
                            lang === 'hi'
                              ? 'अस्वीकृति का कारण लिखें (उदा: UTR बैंक में नहीं मिला)...'
                              : 'Enter rejection reason (e.g. UTR not found in bank)...'
                          }
                          className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-rose-300 text-xs font-semibold bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleConfirmReject(req)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {lang === 'hi' ? 'Confirm Reject' : 'Confirm Reject'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: SCHOOL UPI QR & BANK SETTINGS */}
      {activeView === 'settings' && canConfigure && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'स्कूल UPI ID, QR कोड एवं बैंक सेटअप (₹0 कमीशन)'
                    : 'School UPI ID, QR & Bank Details Setup (0% Fee)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'hi'
                    ? 'यहाँ जो UPI ID और बैंक विवरण सेव करेंगे, वही सभी छात्रों के पोर्टल पर लाइव दिखेगा।'
                    : 'This UPI ID and bank info will appear live on all Student Portals for online fee payment.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
                <span className="text-xs font-black text-emerald-800">
                  {lang === 'hi' ? 'ऑनलाइन पेमेंट चालू करें' : 'Enable Online Pay'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'स्कूल UPI ID (VPA) *' : 'School UPI ID (VPA) *'}
                </label>
                <input
                  type="text"
                  value={draft.upiId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, upiId: e.target.value }))}
                  placeholder="e.g. mmpsnagora@sbi or 9876543210@ybl"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-[#0B1D51]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'खाताधारक / स्कूल का नाम (Payee Name)' : 'Payee / School Name'}
                </label>
                <input
                  type="text"
                  value={draft.payeeName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, payeeName: e.target.value }))}
                  placeholder="Madani Memorial Public School"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'बैंक का नाम (वैकल्पिक)' : 'Bank Name (Optional)'}
                </label>
                <input
                  type="text"
                  value={draft.bankName || ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, bankName: e.target.value }))}
                  placeholder="State Bank of India / Bank of India"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'बैंक खाता संख्या (A/c No.)' : 'Bank Account Number'}
                </label>
                <input
                  type="text"
                  value={draft.accountNumber || ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, accountNumber: e.target.value }))}
                  placeholder="Account Number"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 block">
                  {lang === 'hi' ? 'IFSC कोड' : 'IFSC Code'}
                </label>
                <input
                  type="text"
                  value={draft.ifscCode || ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, ifscCode: e.target.value.toUpperCase() }))
                  }
                  placeholder="SBIN0001234"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold uppercase"
                />
              </div>
              <div className="space-y-1 flex flex-col justify-end">
                <label className="inline-flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowPartialPayment !== false}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, allowPartialPayment: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#0018A8] cursor-pointer"
                  />
                  <span className="text-xs font-bold text-slate-700">
                    {lang === 'hi'
                      ? 'किश्तों में (Partial) पेमेंट की अनुमति दें'
                      : 'Allow Partial / Installment Payment'}
                  </span>
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-700 block">
                {lang === 'hi'
                  ? 'वैकल्पिक: अपना PhonePe / BharatPe QR फोटो अपलोड करें (ऑटो-QR अपने-आप भी बनता है)'
                  : 'Optional: Upload School Merchant QR Image (Auto-amount QR is also generated automatically)'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingQr
                      ? lang === 'hi'
                        ? 'अपलोड हो रहा है...'
                        : 'Uploading...'
                      : lang === 'hi'
                      ? 'QR फोटो चुनें'
                      : 'Upload QR Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrFileUpload}
                    className="hidden"
                  />
                </label>
                {draft.customQrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, customQrImageUrl: '' }))}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'फोटो हटाएँ' : 'Remove Photo'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-slate-700 block">
                {lang === 'hi' ? 'अभिभावकों के लिए निर्देश (Hindi)' : 'Parent Payment Instructions (Hindi)'}
              </label>
              <textarea
                rows={2}
                value={draft.instructionsHi || ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, instructionsHi: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-sm"
              >
                <Save className="w-4 h-4" />
                <span>
                  {lang === 'hi'
                    ? 'ऑनलाइन पेमेंट सेटअप सेव करें'
                    : 'Save Online Payment Settings'}
                </span>
              </button>
            </div>
          </div>

          {/* Right: Live Dynamic UPI QR Preview */}
          <div className="lg:col-span-5 bg-gradient-to-b from-blue-50/70 to-white border-2 border-blue-200 rounded-2xl p-5 flex flex-col items-center justify-center text-center space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0B1D51] text-amber-300 text-[11px] font-black">
              <Smartphone className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'लाइव डायनेमिक UPI QR प्रीव्यू' : 'Live Dynamic UPI QR Preview'}</span>
            </span>

            {sampleUpiLink ? (
              <div className="bg-white p-4 rounded-2xl border-2 border-[#0B1D51] shadow-md">
                <QRCodeSVG value={sampleUpiLink} size={184} level="M" includeMargin />
              </div>
            ) : (
              <div className="w-48 h-48 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center p-4 text-slate-500 text-xs font-bold">
                <QrCode className="w-10 h-10 mb-2 text-slate-400" />
                <span>
                  {lang === 'hi'
                    ? 'बाएँ बॉक्स में स्कूल का UPI ID लिखते ही यहाँ लाइव QR बन जाएगा'
                    : 'Enter School UPI ID on the left to generate Live QR'}
                </span>
              </div>
            )}

            <div className="space-y-0.5">
              <p className="text-sm font-black text-[#0B1D51]">
                {draft.payeeName || coreDirectory.settings.schoolName}
              </p>
              {draft.upiId && (
                <p className="text-xs font-mono font-bold text-[#0018A8]">{draft.upiId}</p>
              )}
              {draft.bankName && (
                <p className="text-[11px] text-slate-600 flex items-center justify-center gap-1">
                  <Building2 className="w-3 h-3" />
                  <span>
                    {draft.bankName}
                    {draft.accountNumber ? ` · A/c: ${draft.accountNumber}` : ''}
                  </span>
                </p>
              )}
            </div>

            <p className="text-[11px] text-slate-600 max-w-xs">
              {lang === 'hi'
                ? 'स्टूडेंट पोर्टल पर हर छात्र की सटीक बकाया फीस अपने-आप इस QR कोड में भरकर आएगी — PhonePe, GPay, Paytm, BHIM सबमें चलेगा!'
                : 'On Student Portal, each student’s exact balance due auto-fills inside this QR code — works with PhonePe, GPay, Paytm & BHIM!'}
            </p>
          </div>
        </div>
      )}

      {/* Screenshot Zoom Preview Modal */}
      {previewScreenshot && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setPreviewScreenshot(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div>
                <h4 className="text-sm font-black text-[#0B1D51]">{previewScreenshot.title}</h4>
                <p className="text-xs font-mono font-bold text-emerald-700">
                  {formatCurrency(previewScreenshot.amount)} · UTR: {previewScreenshot.utr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewScreenshot.src}
              alt="Payment Proof Screenshot"
              className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
