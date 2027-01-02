import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Landmark,
  Package,
  Plus,
  Printer,
  Scale,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  amountToWordsInr,
  CashbookExtrasState,
  ContraVoucherRecord,
  CreditBillAssetRecord,
  formatCurrencyExact,
  PaymentAccountSetup,
  SchoolLoanRecord,
} from '../../lib/cashbookExtras';
import { DEFAULT_SCHOOL_CREST, formatDateDMY, generateId, todayIso } from '../../lib/mediaUtils';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';

export interface CashbookLedgerRow {
  id: string;
  date: string;
  voucherNo: string;
  flow: 'INCOME' | 'EXPENSE';
  sourceLabelEn: string;
  sourceLabelHi: string;
  category: string;
  title: string;
  partyName: string;
  paymentMode: string;
  amount: number;
  remarks: string;
}

interface SubViewCommonProps {
  lang: 'en' | 'hi';
  schoolName: string;
  schoolAddress: string;
  schoolPhone?: string;
  logoSrc?: string;
  activeSession: string;
  extras: CashbookExtrasState;
  onUpdateExtras: (updater: (prev: CashbookExtrasState) => CashbookExtrasState) => void;
  onNotify: (msg: string) => void;
}

/* ============================================================================
   1. CONTRA VOUCHER MANAGER (Cash <-> Bank)
   ============================================================================ */
export const ContraVoucherView: React.FC<
  SubViewCommonProps & { recordedBy: string }
> = ({ lang, extras, onUpdateExtras, onNotify, recordedBy }) => {
  const [date, setDate] = useState(todayIso());
  const [direction, setDirection] = useState<'CASH_TO_BANK' | 'BANK_TO_CASH'>('CASH_TO_BANK');
  const [amount, setAmount] = useState('');
  const [bankAccountName, setBankAccountName] = useState(
    extras.paymentAccounts.find((a) => a.mode === 'BANK_TRANSFER')?.name || 'School Main Bank A/c'
  );
  const [remarks, setRemarks] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const item: ContraVoucherRecord = {
      id: generateId('cnt'),
      voucherNo: `CNT-${new Date().getFullYear().toString().slice(-2)}${String(
        extras.contraVouchers.length + 1
      ).padStart(3, '0')}`,
      date: date || todayIso(),
      direction,
      amount: amt,
      bankAccountName: bankAccountName.trim() || 'School Main Bank A/c',
      remarks: remarks.trim(),
      recordedBy,
    };
    onUpdateExtras((prev) => ({
      ...prev,
      contraVouchers: [item, ...prev.contraVouchers],
    }));
    setAmount('');
    setRemarks('');
    onNotify(
      lang === 'hi'
        ? `कॉन्ट्रा वाउचर (${formatCurrencyExact(amt)}) दर्ज हो गया — नकद और बैंक शेष अपडेट हो गए!`
        : `Contra voucher (${formatCurrencyExact(amt)}) recorded — Cash & Bank balances updated!`
    );
  };

  const handleDelete = (id: string) => {
    onUpdateExtras((prev) => ({
      ...prev,
      contraVouchers: prev.contraVouchers.filter((c) => c.id !== id),
    }));
    onNotify(lang === 'hi' ? 'कॉन्ट्रा वाउचर हटाया गया।' : 'Contra voucher removed.');
  };

  const totalCashToBank = extras.contraVouchers
    .filter((c) => c.direction === 'CASH_TO_BANK')
    .reduce((s, c) => s + c.amount, 0);
  const totalBankToCash = extras.contraVouchers
    .filter((c) => c.direction === 'BANK_TO_CASH')
    .reduce((s, c) => s + c.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-white border border-blue-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">
              {lang === 'hi' ? 'नकद से बैंक में जमा (Cash → Bank)' : 'Cash Deposited to Bank'}
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-blue-700 mt-1">
              {formatCurrencyExact(totalCashToBank)}
            </div>
          </div>
          <ArrowLeftRight className="w-7 h-7 text-blue-500" />
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">
              {lang === 'hi' ? 'बैंक से नकद निकासी (Bank → Cash)' : 'Cash Withdrawn from Bank'}
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-amber-700 mt-1">
              {formatCurrencyExact(totalBankToCash)}
            </div>
          </div>
          <Wallet className="w-7 h-7 text-amber-500" />
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900">
          {lang === 'hi' ? 'नया कॉन्ट्रा वाउचर दर्ज करें (Cash ⇄ Bank Transfer)' : 'Record New Contra Voucher (Cash ⇄ Bank)'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'दिनांक *' : 'Date *'}
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'ट्रांसफर प्रकार *' : 'Transfer Direction *'}
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'CASH_TO_BANK' | 'BANK_TO_CASH')}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="CASH_TO_BANK">
                {lang === 'hi' ? 'नकद → बैंक जमा (Cash to Bank)' : 'Cash → Bank Deposit'}
              </option>
              <option value="BANK_TO_CASH">
                {lang === 'hi' ? 'बैंक → नकद निकासी (Bank to Cash)' : 'Bank → Cash Withdrawal'}
              </option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'राशि (₹) *' : 'Amount (₹) *'}
            </label>
            <input
              type="number"
              min={1}
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'बैंक खाता / माध्यम' : 'Bank Account'}
            </label>
            <input
              type="text"
              value={bankAccountName}
              onChange={(e) => setBankAccountName(e.target.value)}
              placeholder="SBI / HDFC School A/c"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'hi' ? 'कॉन्ट्रा सेव करें' : 'Save Contra'}</span>
            </button>
          </div>
        </div>
        <input
          type="text"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder={lang === 'hi' ? 'टिप्पणी / स्लिप नंबर (वैकल्पिक)' : 'Remarks / Deposit Slip No. (Optional)'}
          className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
        />
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 font-extrabold text-xs text-slate-800 flex items-center justify-between">
          <span>{lang === 'hi' ? 'दर्ज कॉन्ट्रा वाउचर सूची' : 'Recorded Contra Vouchers'}</span>
          <span className="font-mono text-slate-500">{extras.contraVouchers.length} entries</span>
        </div>
        {extras.contraVouchers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'hi'
              ? 'अभी कोई कॉन्ट्रा ट्रांसफर दर्ज नहीं है। नकद को बैंक में जमा करने या निकालने पर यहाँ दर्ज करें।'
              : 'No contra transfers recorded yet. Use the form above to transfer between Cash and Bank.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Voucher</th>
                  <th className="py-2.5 px-3">Transfer</th>
                  <th className="py-2.5 px-3">Bank Account</th>
                  <th className="py-2.5 px-3">Remarks</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {extras.contraVouchers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono tabular-nums">{formatDateDMY(c.date)}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{c.voucherNo}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {c.direction === 'CASH_TO_BANK' ? (
                        <span className="text-blue-700">Cash → Bank</span>
                      ) : (
                        <span className="text-amber-700">Bank → Cash</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{c.bankAccountName}</td>
                    <td className="py-2.5 px-3 text-slate-500">{c.remarks || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-slate-900">
                      {formatCurrencyExact(c.amount)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   2. CREDIT / BILLS & SCHOOL ASSETS MANAGER
   ============================================================================ */
export const CreditBillsAssetsView: React.FC<
  SubViewCommonProps & {
    onRecordExpenseFromBill?: (bill: CreditBillAssetRecord) => void;
  }
> = ({ lang, extras, onUpdateExtras, onNotify, onRecordExpenseFromBill }) => {
  const [kind, setKind] = useState<'CREDIT_BILL' | 'SCHOOL_ASSET'>('CREDIT_BILL');
  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState('');
  const [partyOrVendor, setPartyOrVendor] = useState('');
  const [materialType, setMaterialType] = useState(extras.materialTypes[0] || 'General');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [remarks, setRemarks] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!title.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const rec: CreditBillAssetRecord = {
      id: generateId('cba'),
      date: date || todayIso(),
      kind,
      title: title.trim(),
      partyOrVendor: partyOrVendor.trim() || 'Vendor',
      materialType,
      amount: amt,
      paidAmount: kind === 'SCHOOL_ASSET' ? amt : 0,
      dueDate: dueDate || undefined,
      status: kind === 'SCHOOL_ASSET' ? 'ACTIVE_ASSET' : 'PENDING',
      remarks: remarks.trim(),
    };
    onUpdateExtras((prev) => ({
      ...prev,
      creditBillsAssets: [rec, ...prev.creditBillsAssets],
    }));
    setTitle('');
    setPartyOrVendor('');
    setAmount('');
    setDueDate('');
    setRemarks('');
    onNotify(
      lang === 'hi'
        ? `${kind === 'CREDIT_BILL' ? 'उधार बिल' : 'स्कूल एसेट'} सफलतापूर्वक सेव हो गया!`
        : `${kind === 'CREDIT_BILL' ? 'Credit Bill' : 'School Asset'} saved!`
    );
  };

  const handleMarkPaid = (rec: CreditBillAssetRecord) => {
    onUpdateExtras((prev) => ({
      ...prev,
      creditBillsAssets: prev.creditBillsAssets.map((item) =>
        item.id === rec.id ? { ...item, status: 'PAID', paidAmount: item.amount } : item
      ),
    }));
    if (onRecordExpenseFromBill) {
      onRecordExpenseFromBill(rec);
    } else {
      onNotify(lang === 'hi' ? 'बिल भुगतान चिन्हित किया गया।' : 'Bill marked as Paid.');
    }
  };

  const handleDelete = (id: string) => {
    onUpdateExtras((prev) => ({
      ...prev,
      creditBillsAssets: prev.creditBillsAssets.filter((x) => x.id !== id),
    }));
    onNotify(lang === 'hi' ? 'रिकॉर्ड हटाया गया।' : 'Record deleted.');
  };

  const pendingPayables = extras.creditBillsAssets
    .filter((x) => x.kind === 'CREDIT_BILL' && x.status === 'PENDING')
    .reduce((s, x) => s + Math.max(0, x.amount - x.paidAmount), 0);
  const totalAssetsVal = extras.creditBillsAssets
    .filter((x) => x.kind === 'SCHOOL_ASSET')
    .reduce((s, x) => s + x.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-white border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">
              {lang === 'hi' ? 'कुल बकाया उधार / वेंडर बिल (Pending Bills)' : 'Total Pending Vendor Bills'}
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-amber-700 mt-1">
              {formatCurrencyExact(pendingPayables)}
            </div>
          </div>
          <Package className="w-7 h-7 text-amber-500" />
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">
              {lang === 'hi' ? 'कुल स्कूल एसेट मूल्य (School Fixed Assets)' : 'Total Recorded School Assets'}
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-emerald-700 mt-1">
              {formatCurrencyExact(totalAssetsVal)}
            </div>
          </div>
          <Building2 className="w-7 h-7 text-emerald-600" />
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900">
          {lang === 'hi' ? 'नया उधार बिल या स्कूल एसेट जोड़ें' : 'Add Credit Bill or School Asset'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Type *</label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'CREDIT_BILL' | 'SCHOOL_ASSET')}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="CREDIT_BILL">
                {lang === 'hi' ? 'उधार / वेंडर बिल (Pending Payable)' : 'Credit / Vendor Bill (Payable)'}
              </option>
              <option value="SCHOOL_ASSET">
                {lang === 'hi' ? 'स्कूल एसेट / संपत्ति (Fixed Asset)' : 'School Asset / Property'}
              </option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'दिनांक *' : 'Date *'}
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'सामग्री प्रकार (Material)' : 'Material Type'}
            </label>
            <select
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {extras.materialTypes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'राशि (₹) *' : 'Amount (₹) *'}
            </label>
            <input
              type="number"
              min={1}
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'विवरण / आइटम नाम *' : 'Item / Bill Title *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 20 Classroom Benches / Stationery Credit Invoice #104"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'दुकानदार / पार्टी' : 'Vendor / Party'}
            </label>
            <input
              type="text"
              value={partyOrVendor}
              onChange={(e) => setPartyOrVendor(e.target.value)}
              placeholder="Supplier name"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
            >
              + {lang === 'hi' ? 'सेव करें' : 'Save Record'}
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 font-extrabold text-xs text-slate-800">
          {lang === 'hi' ? 'उधार बिल व स्कूल एसेट रजिस्टर' : 'Credit Bills & Assets Register'}
        </div>
        {extras.creditBillsAssets.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'hi'
              ? 'अभी कोई उधार बिल या एसेट दर्ज नहीं है।'
              : 'No credit bills or school assets recorded yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Title & Material</th>
                  <th className="py-2.5 px-3">Vendor</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {extras.creditBillsAssets.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono tabular-nums">{formatDateDMY(item.date)}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {item.kind === 'CREDIT_BILL' ? (
                        <span className="text-amber-700">Credit Bill</span>
                      ) : (
                        <span className="text-emerald-700">School Asset</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{item.title}</div>
                      <div className="text-[11px] text-slate-500">{item.materialType}</div>
                    </td>
                    <td className="py-2.5 px-3">{item.partyOrVendor}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {item.status === 'PENDING' ? (
                        <span className="text-rose-700">Pending Due</span>
                      ) : item.status === 'PAID' ? (
                        <span className="text-emerald-700">Paid ✓</span>
                      ) : (
                        <span className="text-blue-700">Active Asset</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold">
                      {formatCurrencyExact(item.amount)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {item.kind === 'CREDIT_BILL' && item.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(item)}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold mr-1 cursor-pointer"
                        >
                          {lang === 'hi' ? 'भुगतान करें' : 'Mark Paid'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   3. LOANS & LIABILITIES MANAGER (Drives KPI Card #6: बकाया लोन)
   ============================================================================ */
export const LoansManagementView: React.FC<SubViewCommonProps> = ({
  lang,
  extras,
  onUpdateExtras,
  onNotify,
}) => {
  const [date, setDate] = useState(todayIso());
  const [lenderName, setLenderName] = useState('');
  const [loanType, setLoanType] = useState<SchoolLoanRecord['loanType']>('BANK_LOAN');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [repaidAmount, setRepaidAmount] = useState('0');
  const [emiMonthly, setEmiMonthly] = useState('');
  const [remarks, setRemarks] = useState('');
  const [repayPromptId, setRepayPromptId] = useState<string | null>(null);
  const [repayAddAmt, setRepayAddAmt] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = Number(principalAmount);
    const repaid = Number(repaidAmount || 0);
    if (!lenderName.trim() || !Number.isFinite(principal) || principal <= 0) return;
    const item: SchoolLoanRecord = {
      id: generateId('loan'),
      date: date || todayIso(),
      lenderName: lenderName.trim(),
      loanType,
      principalAmount: principal,
      repaidAmount: Math.max(0, Math.min(principal, repaid)),
      emiMonthly: Number(emiMonthly) > 0 ? Number(emiMonthly) : undefined,
      remarks: remarks.trim(),
    };
    onUpdateExtras((prev) => ({
      ...prev,
      loans: [item, ...prev.loans],
    }));
    setLenderName('');
    setPrincipalAmount('');
    setRepaidAmount('0');
    setEmiMonthly('');
    setRemarks('');
    onNotify(lang === 'hi' ? 'लोन / देनदारी रिकॉर्ड सेव हो गया!' : 'Loan record saved!');
  };

  const handleAddRepayment = (loanId: string) => {
    const add = Number(repayAddAmt);
    if (!Number.isFinite(add) || add <= 0) return;
    onUpdateExtras((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId
          ? { ...l, repaidAmount: Math.min(l.principalAmount, l.repaidAmount + add) }
          : l
      ),
    }));
    setRepayPromptId(null);
    setRepayAddAmt('');
    onNotify(
      lang === 'hi'
        ? `किस्त (${formatCurrencyExact(add)}) लोन खाते में जमा हो गई!`
        : `Repayment (${formatCurrencyExact(add)}) recorded!`
    );
  };

  const totalPrincipal = extras.loans.reduce((s, l) => s + l.principalAmount, 0);
  const totalRepaid = extras.loans.reduce((s, l) => s + l.repaidAmount, 0);
  const totalOutstanding = Math.max(0, totalPrincipal - totalRepaid);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-purple-200 rounded-xl p-4">
          <div className="text-xs font-bold text-slate-500">
            {lang === 'hi' ? 'कुल लिया गया लोन (Principal)' : 'Total Loan Principal'}
          </div>
          <div className="text-xl font-black font-mono tabular-nums text-slate-900 mt-1">
            {formatCurrencyExact(totalPrincipal)}
          </div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4">
          <div className="text-xs font-bold text-slate-500">
            {lang === 'hi' ? 'कुल चुकाया गया (Repaid)' : 'Total Repaid'}
          </div>
          <div className="text-xl font-black font-mono tabular-nums text-emerald-700 mt-1">
            {formatCurrencyExact(totalRepaid)}
          </div>
        </div>
        <div className="bg-white border border-rose-200 rounded-xl p-4">
          <div className="text-xs font-bold text-slate-500">
            {lang === 'hi' ? 'बकाया लोन शेष (Outstanding)' : 'Outstanding Loan Balance'}
          </div>
          <div className="text-xl font-black font-mono tabular-nums text-purple-700 mt-1">
            {formatCurrencyExact(totalOutstanding)}
          </div>
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900">
          {lang === 'hi' ? 'नया लोन / देनदारी दर्ज करें' : 'Add Bank / Personal / Bus Loan'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Date *</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Loan Type</label>
            <select
              value={loanType}
              onChange={(e) => setLoanType(e.target.value as SchoolLoanRecord['loanType'])}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="BANK_LOAN">Bank Loan</option>
              <option value="VEHICLE_LOAN">School Bus / Vehicle Loan</option>
              <option value="PERSONAL_LOAN">Personal Loan</option>
              <option value="TRUST_ADVANCE">Trust / Management Advance</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'बैंक / व्यक्ति का नाम *' : 'Lender / Bank Name *'}
            </label>
            <input
              type="text"
              required
              value={lenderName}
              onChange={(e) => setLenderName(e.target.value)}
              placeholder="e.g. SBI Bus Loan / Trust"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'कुल लोन राशि (₹) *' : 'Principal (₹) *'}
            </label>
            <input
              type="number"
              min={1}
              step="any"
              required
              value={principalAmount}
              onChange={(e) => setPrincipalAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold cursor-pointer"
            >
              + {lang === 'hi' ? 'लोन सेव करें' : 'Save Loan'}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="number"
            min={0}
            step="any"
            value={repaidAmount}
            onChange={(e) => setRepaidAmount(e.target.value)}
            placeholder="Already Repaid (₹)"
            className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
          />
          <input
            type="number"
            min={0}
            step="any"
            value={emiMonthly}
            onChange={(e) => setEmiMonthly(e.target.value)}
            placeholder="Monthly EMI (₹, Optional)"
            className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
          />
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Loan A/c No. or Remarks"
            className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
          />
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {extras.loans.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'hi'
              ? 'कोई बकाया लोन दर्ज नहीं है (बकाया लोन ₹0.00)।'
              : 'No loans recorded — Outstanding loan balance is ₹0.00.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Lender / Type</th>
                  <th className="py-2.5 px-3 text-right">Principal</th>
                  <th className="py-2.5 px-3 text-right">Repaid</th>
                  <th className="py-2.5 px-3 text-right">Balance Due</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {extras.loans.map((l) => {
                  const due = Math.max(0, l.principalAmount - l.repaidAmount);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono tabular-nums">{formatDateDMY(l.date)}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{l.lenderName}</div>
                        <div className="text-[11px] text-slate-500">
                          {l.loanType.replace('_', ' ')}
                          {l.emiMonthly ? ` · EMI ${formatCurrencyExact(l.emiMonthly)}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrencyExact(l.principalAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-bold">
                        {formatCurrencyExact(l.repaidAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-purple-700 font-extrabold">
                        {formatCurrencyExact(due)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {repayPromptId === l.id ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              value={repayAddAmt}
                              onChange={(e) => setRepayAddAmt(e.target.value)}
                              placeholder="₹ EMI"
                              className="w-20 h-7 px-2 rounded border border-slate-300 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddRepayment(l.id)}
                              className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Pay
                            </button>
                            <button
                              type="button"
                              onClick={() => setRepayPromptId(null)}
                              className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <>
                            {due > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRepayPromptId(l.id);
                                  setRepayAddAmt(l.emiMonthly ? String(l.emiMonthly) : '');
                                }}
                                className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold mr-1 cursor-pointer"
                              >
                                + EMI Pay
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateExtras((prev) => ({
                                  ...prev,
                                  loans: prev.loans.filter((x) => x.id !== l.id),
                                }))
                              }
                              className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   4. TWO-SIDED T-FORMAT CASHBOOK LEDGER (प्राप्ति | भुगतान खाता)
   ============================================================================ */
export const TwoSidedCashbookView: React.FC<
  SubViewCommonProps & {
    entries: CashbookLedgerRow[];
  }
> = ({ lang, schoolName, schoolAddress, logoSrc, activeSession, entries }) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const receipts = useMemo(() => entries.filter((e) => e.flow === 'INCOME'), [entries]);
  const payments = useMemo(() => entries.filter((e) => e.flow === 'EXPENSE'), [entries]);
  const totalReceipts = receipts.reduce((s, r) => s + r.amount, 0);
  const totalPayments = payments.reduce((s, p) => s + p.amount, 0);
  const closingBalance = totalReceipts - totalPayments;

  const handlePrint = () => {
    if (!sheetRef.current) return;
    printElementWithStyles(sheetRef.current, `Two_Sided_Cashbook_${todayIso()}`, {
      orientation: 'LANDSCAPE',
      marginPreset: 'STANDARD',
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            {lang === 'hi'
              ? 'दोतरफा कैशबुक लेजर (प्राप्ति | भुगतान खाता — T-Format)'
              : 'Two-Sided Cashbook Ledger (Receipts Dr. | Payments Cr.)'}
          </h3>
          <p className="text-[11px] text-slate-500">
            {lang === 'hi'
              ? `कुल प्राप्ति: ${formatCurrencyExact(totalReceipts)} · कुल भुगतान: ${formatCurrencyExact(totalPayments)} · क्लोजिंग बैलेंस: ${formatCurrencyExact(closingBalance)}`
              : `Total Receipts: ${formatCurrencyExact(totalReceipts)} · Total Payments: ${formatCurrencyExact(totalPayments)} · Closing Balance: ${formatCurrencyExact(closingBalance)}`}
          </p>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1D51] hover:bg-blue-900 text-white text-xs font-extrabold cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'कैशबुक प्रिंट करें' : 'Print Two-Sided Cashbook'}</span>
        </button>
      </div>

      <div ref={sheetRef} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2.5">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {logoSrc && (
              <img
                src={logoSrc}
                alt="Logo"
                className="w-14 h-14 rounded-full object-contain border border-amber-500 p-0.5 shrink-0"
              />
            )}
            <div className="flex-1 min-w-0 max-w-md">
              <img
                src={DEFAULT_SCHOOL_CREST}
                alt={schoolName}
                className="w-full h-14 object-fill block"
              />
              <div className="text-[11px] text-slate-600 mt-0.5">{schoolAddress}</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-black text-slate-900">TWO-SIDED CASHBOOK (प्राप्ति | भुगतान)</div>
            <div className="text-[11px] text-slate-500">
              Session {activeSession} · As of {formatDateDMY(todayIso())}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT: RECEIPTS (Dr.) */}
          <div className="border border-emerald-200 rounded-lg overflow-hidden">
            <div className="bg-emerald-700 text-white px-3 py-2 text-xs font-extrabold flex items-center justify-between">
              <span>{lang === 'hi' ? 'प्राप्ति पक्ष (RECEIPTS — Dr.)' : 'RECEIPTS SIDE (Dr.)'}</span>
              <span className="font-mono tabular-nums">{formatCurrencyExact(totalReceipts)}</span>
            </div>
            <div className="overflow-x-auto max-h-[460px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-50 border-b border-emerald-200 text-emerald-900 font-bold">
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Particulars</th>
                    <th className="py-2 px-2.5">Mode</th>
                    <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 px-2.5 font-mono tabular-nums whitespace-nowrap">
                        {formatDateDMY(r.date)}
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="font-bold text-slate-900">{r.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {r.voucherNo} · {r.partyName}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-[10px] font-mono">{r.paymentMode}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatCurrencyExact(r.amount)}
                      </td>
                    </tr>
                  ))}
                  {receipts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        No receipts recorded
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* RIGHT: PAYMENTS (Cr.) */}
          <div className="border border-rose-200 rounded-lg overflow-hidden">
            <div className="bg-rose-700 text-white px-3 py-2 text-xs font-extrabold flex items-center justify-between">
              <span>{lang === 'hi' ? 'भुगतान पक्ष (PAYMENTS — Cr.)' : 'PAYMENTS SIDE (Cr.)'}</span>
              <span className="font-mono tabular-nums">{formatCurrencyExact(totalPayments)}</span>
            </div>
            <div className="overflow-x-auto max-h-[460px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-rose-50 border-b border-rose-200 text-rose-900 font-bold">
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Particulars</th>
                    <th className="py-2 px-2.5">Mode</th>
                    <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-2.5 font-mono tabular-nums whitespace-nowrap">
                        {formatDateDMY(p.date)}
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="font-bold text-slate-900">{p.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {p.voucherNo} · {p.partyName}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-[10px] font-mono">{p.paymentMode}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-rose-700">
                        {formatCurrencyExact(p.amount)}
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        No payments recorded
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 text-white rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
          <span>
            {lang === 'hi' ? 'नेट क्लोजिंग बैलेंस (By Balance c/d):' : 'Net Closing Balance (By Balance c/d):'}
          </span>
          <span className="font-mono tabular-nums text-base text-amber-300">
            {formatCurrencyExact(closingBalance)}
          </span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. BALANCE SHEET & TRIAL BALANCE (बैलेंस शीट व ट्रायल बैलेंस)
   ============================================================================ */
export const BalanceSheetTrialView: React.FC<
  SubViewCommonProps & {
    totalIncome: number;
    feeIncome: number;
    otherIncome: number;
    totalExpense: number;
    salaryExpense: number;
    schoolExpense: number;
    cashBalance: number;
    bankBalance: number;
    outstandingLoans: number;
    pendingBills: number;
    fixedAssets: number;
  }
> = ({
  lang,
  schoolName,
  schoolAddress,
  logoSrc,
  activeSession,
  totalIncome,
  feeIncome,
  otherIncome,
  totalExpense,
  salaryExpense,
  schoolExpense,
  cashBalance,
  bankBalance,
  outstandingLoans,
  pendingBills,
  fixedAssets,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const netSurplus = totalIncome - totalExpense;
  const totalAssets = Math.max(0, cashBalance) + Math.max(0, bankBalance) + fixedAssets;
  const totalLiabilities = outstandingLoans + pendingBills;
  const netWorth = totalAssets - totalLiabilities;

  const trialRows = [
    { head: 'Student Fee Collections (छात्र शुल्क आय)', debit: 0, credit: feeIncome },
    { head: 'Other School Income (अन्य विद्यालय आय)', debit: 0, credit: otherIncome },
    { head: 'Staff Salaries & Payroll (स्टाफ वेतन व्यय)', debit: salaryExpense, credit: 0 },
    { head: 'Operational Expenses & Bills (विद्यालय खर्च)', debit: schoolExpense, credit: 0 },
    {
      head: 'Cash in Hand Balance (नकद शेष)',
      debit: cashBalance >= 0 ? cashBalance : 0,
      credit: cashBalance < 0 ? Math.abs(cashBalance) : 0,
    },
    {
      head: 'Bank / UPI / Cheque Balance (बैंक शेष)',
      debit: bankBalance >= 0 ? bankBalance : 0,
      credit: bankBalance < 0 ? Math.abs(bankBalance) : 0,
    },
    { head: 'Recorded School Fixed Assets (एसेट)', debit: fixedAssets, credit: 0 },
    { head: 'Outstanding Loans (बकाया लोन)', debit: 0, credit: outstandingLoans },
    { head: 'Pending Credit Vendor Bills (बकाया बिल)', debit: 0, credit: pendingBills },
  ];

  const handlePrint = () => {
    if (!sheetRef.current) return;
    printElementWithStyles(sheetRef.current, `Balance_Sheet_Trial_Balance_${todayIso()}`, {
      orientation: 'PORTRAIT',
      marginPreset: 'STANDARD',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-indigo-700" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {lang === 'hi'
                ? 'बैलेंस शीट व ट्रायल बैलेंस (Financial Health Statement)'
                : 'Balance Sheet & Trial Balance (Financial Health)'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {lang === 'hi'
                ? 'फीस, आय, वेतन, खर्च, नकद, बैंक, लोन और एसेट्स से स्वतः तैयार।'
                : 'Live-computed from Fees, Income, Salaries, Expenses, Cash, Bank, Assets & Loans.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'प्रिंट करें' : 'Print Statement'}</span>
        </button>
      </div>

      <div ref={sheetRef} className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {logoSrc && (
              <img
                src={logoSrc}
                alt="Logo"
                className="w-14 h-14 rounded-full object-contain border border-amber-500 p-0.5 shrink-0"
              />
            )}
            <div className="flex-1 min-w-0 max-w-md">
              <img
                src={DEFAULT_SCHOOL_CREST}
                alt={schoolName}
                className="w-full h-14 object-fill block"
              />
              <div className="text-xs text-slate-600 mt-0.5">{schoolAddress}</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-black text-slate-900">BALANCE SHEET & TRIAL BALANCE</div>
            <div className="text-slate-500">
              Session {activeSession} · Date: {formatDateDMY(todayIso())}
            </div>
          </div>
        </div>

        {/* Balance Sheet Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-800 text-white px-3.5 py-2 text-xs font-extrabold">
              {lang === 'hi' ? 'दायित्व एवं पूंजी (Liabilities & Surplus)' : 'Liabilities & School Fund'}
            </div>
            <div className="p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Outstanding Loans (बकाया लोन)</span>
                <span className="font-mono tabular-nums font-bold">{formatCurrencyExact(outstandingLoans)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pending Vendor Bills (बकाया बिल)</span>
                <span className="font-mono tabular-nums font-bold">{formatCurrencyExact(pendingBills)}</span>
              </div>
              <div className="flex justify-between">
                <span>Session Net Surplus (चालू सत्र बचत)</span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatCurrencyExact(netSurplus)}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-slate-900">
                <span>Net School Equity / Worth</span>
                <span className="font-mono tabular-nums">{formatCurrencyExact(netWorth)}</span>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-emerald-800 text-white px-3.5 py-2 text-xs font-extrabold">
              {lang === 'hi' ? 'संपत्ति व शेष राशि (Assets & Balances)' : 'Assets & Liquid Balances'}
            </div>
            <div className="p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Cash in Hand (नकद शेष)</span>
                <span className="font-mono tabular-nums font-bold">{formatCurrencyExact(cashBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span>Bank / UPI / Cheque (बैंक शेष)</span>
                <span className="font-mono tabular-nums font-bold">{formatCurrencyExact(bankBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span>Fixed School Assets (एसेट्स)</span>
                <span className="font-mono tabular-nums font-bold">{formatCurrencyExact(fixedAssets)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-emerald-900">
                <span>Total Positive Assets</span>
                <span className="font-mono tabular-nums">{formatCurrencyExact(totalAssets)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Trial Balance Summary Table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-indigo-900 text-white px-3.5 py-2 text-xs font-extrabold">
            {lang === 'hi' ? 'ट्रायल बैलेंस सारांश (Trial Balance Summary)' : 'Trial Balance Summary'}
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                <th className="py-2 px-3">Account Head</th>
                <th className="py-2 px-3 text-right">Debit (Dr. ₹)</th>
                <th className="py-2 px-3 text-right">Credit (Cr. ₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trialRows.map((row) => (
                <tr key={row.head}>
                  <td className="py-2 px-3 font-semibold text-slate-800">{row.head}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {row.debit > 0 ? formatCurrencyExact(row.debit) : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {row.credit > 0 ? formatCurrencyExact(row.credit) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. SETUP & TOOLS MANAGER (Materials, Income Heads, Expense Cats, Payment Accounts)
   ============================================================================ */
export const CashbookSetupManagerView: React.FC<
  SubViewCommonProps & {
    section: 'materials' | 'income_heads' | 'expense_cats' | 'payment_modes';
    builtInIncomeHeads: string[];
    builtInExpenseCats: string[];
  }
> = ({
  lang,
  section,
  extras,
  onUpdateExtras,
  onNotify,
  builtInIncomeHeads,
  builtInExpenseCats,
}) => {
  const [newText, setNewText] = useState('');
  const [accName, setAccName] = useState('');
  const [accMode, setAccMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('BANK_TRANSFER');
  const [accNumber, setAccNumber] = useState('');
  const [accOpening, setAccOpening] = useState('0');

  if (section === 'payment_modes') {
    const handleAddAcc = (e: React.FormEvent) => {
      e.preventDefault();
      if (!accName.trim()) return;
      const item: PaymentAccountSetup = {
        id: generateId('pacc'),
        name: accName.trim(),
        mode: accMode,
        accountNumber: accNumber.trim() || undefined,
        openingBalance: Number(accOpening) || 0,
        active: true,
      };
      onUpdateExtras((prev) => ({
        ...prev,
        paymentAccounts: [...prev.paymentAccounts, item],
      }));
      setAccName('');
      setAccNumber('');
      setAccOpening('0');
      onNotify(lang === 'hi' ? 'भुगतान माध्यम जोड़ा गया!' : 'Payment account added!');
    };

    return (
      <div className="space-y-4">
        <form onSubmit={handleAddAcc} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-teal-700" />
            <span>
              {lang === 'hi'
                ? 'भुगतान माध्यम व ओपनिंग बैलेंस सेटअप (Cash / Bank / UPI Setup)'
                : 'Payment Mode & Opening Balance Setup (Cash / Bank / UPI)'}
            </span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              placeholder="e.g. SBI Current A/c / Cash Box 2"
              className="lg:col-span-2 h-9 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <select
              value={accMode}
              onChange={(e) => setAccMode(e.target.value as PaymentAccountSetup['mode'])}
              className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="CASH">Cash (नकद)</option>
              <option value="BANK_TRANSFER">Bank Account</option>
              <option value="UPI">UPI / QR</option>
              <option value="CHEQUE">Cheque</option>
            </select>
            <input
              type="number"
              step="any"
              value={accOpening}
              onChange={(e) => setAccOpening(e.target.value)}
              placeholder="Opening Bal ₹"
              className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
            >
              + Add Account
            </button>
          </div>
          <input
            type="text"
            value={accNumber}
            onChange={(e) => setAccNumber(e.target.value)}
            placeholder="Optional Account No. / UPI ID (e.g. mmpsnagora@sbi)"
            className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
          />
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {extras.paymentAccounts.map((acc) => (
            <div key={acc.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-slate-900">{acc.name}</div>
                <div className="text-[11px] text-slate-500">
                  Mode: {acc.mode}
                  {acc.accountNumber ? ` · A/c / UPI: ${acc.accountNumber}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-[10px] text-slate-500">Opening Balance</div>
                  <input
                    type="number"
                    value={acc.openingBalance}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      onUpdateExtras((prev) => ({
                        ...prev,
                        paymentAccounts: prev.paymentAccounts.map((p) =>
                          p.id === acc.id ? { ...p, openingBalance: val } : p
                        ),
                      }));
                    }}
                    className="w-28 h-8 px-2 rounded border border-slate-300 text-xs font-mono font-bold text-right"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateExtras((prev) => ({
                      ...prev,
                      paymentAccounts: prev.paymentAccounts.filter((p) => p.id !== acc.id),
                    }))
                  }
                  className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                  title="Remove Account"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const meta =
    section === 'materials'
      ? {
          titleHi: 'सामग्री के प्रकार प्रबंधन (Material Types)',
          titleEn: 'Material & Asset Types Setup',
          placeholder: 'e.g. Science Lab Kits / Smart TVs / Generators',
          list: extras.materialTypes,
          builtIn: [] as string[],
        }
      : section === 'income_heads'
      ? {
          titleHi: 'आय हेड प्रबंधन (Manage Income Heads)',
          titleEn: 'Manage Custom Income Heads',
          placeholder: 'e.g. Canteen Lease / Annual Magazine / Alumni Support',
          list: extras.customIncomeHeads,
          builtIn: builtInIncomeHeads,
        }
      : {
          titleHi: 'खर्च कैटेगरी प्रबंधन (Manage Expense Categories)',
          titleEn: 'Manage Custom Expense Categories',
          placeholder: 'e.g. CCTV Maintenance / Solar Inverter / Garden Care',
          list: extras.customExpenseCategories,
          builtIn: builtInExpenseCats,
        };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    onUpdateExtras((prev) => {
      if (section === 'materials') {
        if (prev.materialTypes.includes(clean)) return prev;
        return { ...prev, materialTypes: [clean, ...prev.materialTypes] };
      }
      if (section === 'income_heads') {
        if (prev.customIncomeHeads.includes(clean)) return prev;
        return { ...prev, customIncomeHeads: [clean, ...prev.customIncomeHeads] };
      }
      if (prev.customExpenseCategories.includes(clean)) return prev;
      return { ...prev, customExpenseCategories: [clean, ...prev.customExpenseCategories] };
    });
    setNewText('');
    onNotify(lang === 'hi' ? `"${clean}" सूची में जुड़ गया!` : `"${clean}" added!`);
  };

  const handleRemoveItem = (val: string) => {
    onUpdateExtras((prev) => {
      if (section === 'materials') {
        return { ...prev, materialTypes: prev.materialTypes.filter((x) => x !== val) };
      }
      if (section === 'income_heads') {
        return { ...prev, customIncomeHeads: prev.customIncomeHeads.filter((x) => x !== val) };
      }
      return {
        ...prev,
        customExpenseCategories: prev.customExpenseCategories.filter((x) => x !== val),
      };
    });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAddItem} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <Tag className="w-4 h-4 text-teal-700" />
          <span>{lang === 'hi' ? meta.titleHi : meta.titleEn}</span>
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder={meta.placeholder}
            className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs"
          />
          <button
            type="submit"
            className="px-4 h-9 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            + {lang === 'hi' ? 'नया जोड़ें' : 'Add New'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="text-xs font-extrabold text-slate-700">
          {lang === 'hi' ? 'कस्टम जोड़े गए आइटम' : 'Custom Added Items'} ({meta.list.length})
        </div>
        {meta.list.length === 0 ? (
          <p className="text-xs text-slate-500">
            {lang === 'hi' ? 'अभी कोई कस्टम आइटम नहीं जोड़ा गया है।' : 'No custom items added yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {meta.list.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-teal-200 bg-teal-50/40 text-xs font-bold text-slate-800"
              >
                <span className="truncate">{item}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(item)}
                  className="p-1 rounded hover:bg-rose-100 text-rose-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {meta.builtIn.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-bold text-slate-500">
              {lang === 'hi' ? 'स्टैंडर्ड ERP श्रेणियाँ (Built-in)' : 'Standard Built-in Categories'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {meta.builtIn.map((item) => (
                <div
                  key={item}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   7. OFFICIAL VOUCHER PRINTING STUDIO (वाउचर प्रिंटिंग)
   ============================================================================ */
export const VoucherPrintStudioView: React.FC<
  SubViewCommonProps & {
    entries: CashbookLedgerRow[];
    initialSelectedId?: string | null;
  }
> = ({ lang, schoolName, schoolAddress, schoolPhone, logoSrc, activeSession, entries, initialSelectedId }) => {
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedId || entries[0]?.id || ''
  );
  const [exportingPdf, setExportingPdf] = useState(false);
  const voucherRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => entries.find((e) => e.id === selectedId) || entries[0] || null,
    [entries, selectedId]
  );

  const handlePrint = () => {
    if (!voucherRef.current || !selected) return;
    printElementWithStyles(voucherRef.current, `Voucher_${selected.voucherNo}`, {
      orientation: 'PORTRAIT',
      marginPreset: 'STANDARD',
    });
  };

  const handlePdf = async () => {
    if (!voucherRef.current || !selected) return;
    setExportingPdf(true);
    try {
      await saveElementToPdf(voucherRef.current, `Voucher_${selected.voucherNo}`, {
        orientation: 'PORTRAIT',
        marginPreset: 'STANDARD',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleJpeg = async () => {
    if (!voucherRef.current || !selected) return;
    setExportingPdf(true);
    try {
      await saveElementToJpeg(voucherRef.current, `Voucher_${selected.voucherNo}`, {
        orientation: 'PORTRAIT',
        marginPreset: 'STANDARD',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {lang === 'hi' ? 'प्रिंट करने के लिए वाउचर / रसीद चुनें:' : 'Select Receipt / Payment Voucher to Print:'}
          </label>
          <select
            value={selected?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-bold bg-white"
          >
            {entries.map((e) => (
              <option key={e.id} value={e.id}>
                {formatDateDMY(e.date)} | {e.voucherNo} | {e.flow === 'INCOME' ? 'RECEIPT +' : 'PAYMENT -'}
                {formatCurrencyExact(e.amount)} — {e.title} ({e.partyName})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!selected || exportingPdf}
            onClick={handlePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            disabled={!selected || exportingPdf}
            onClick={handleJpeg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>HD JPEG</span>
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9b2615] hover:bg-[#7d1c0f] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'वाउचर प्रिंट करें' : 'Print Voucher'}</span>
          </button>
        </div>
      </div>

      {!selected ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          {lang === 'hi' ? 'प्रिंट करने के लिए कोई वाउचर उपलब्ध नहीं है।' : 'No vouchers available to print yet.'}
        </div>
      ) : (
        <div
          ref={voucherRef}
          className="bg-white border-2 border-slate-800 rounded-xl p-6 max-w-3xl mx-auto space-y-5 shadow-sm"
        >
          {/* Official Voucher Header */}
          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4 gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt="School Logo"
                  className="w-16 h-16 rounded-full object-contain border-2 border-amber-500 p-0.5 shrink-0"
                />
              )}
              <div className="flex-1 min-w-0">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={schoolName}
                  className="w-full h-16 object-fill block"
                />
                <p className="text-xs text-slate-600 mt-0.5">{schoolAddress}</p>
                {schoolPhone && <p className="text-[11px] text-slate-500">Contact: {schoolPhone}</p>}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div
                className={`inline-block px-3 py-1 rounded text-xs font-black tracking-wider ${
                  selected.flow === 'INCOME'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-rose-700 text-white'
                }`}
              >
                {selected.flow === 'INCOME' ? 'RECEIPT VOUCHER (प्राप्ति)' : 'PAYMENT VOUCHER (भुगतान)'}
              </div>
              <div className="text-xs font-mono font-bold text-slate-800 mt-1.5">
                Voucher No: {selected.voucherNo}
              </div>
              <div className="text-xs font-mono text-slate-600">
                Date: {formatDateDMY(selected.date)} · Session {activeSession}
              </div>
            </div>
          </div>

          {/* Voucher Body */}
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <div className="text-[11px] font-bold text-slate-500">
                  {selected.flow === 'INCOME' ? 'Received From (प्राप्तकर्ता)' : 'Paid To (भुगतान प्राप्तकर्ता)'}
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{selected.partyName}</div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500">Payment Mode & Head</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {selected.paymentMode} · {selected.category}
                </div>
              </div>
            </div>

            <table className="w-full border border-slate-300 border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-extrabold">
                  <th className="border border-slate-300 py-2 px-3 text-left">Particulars / Description (विवरण)</th>
                  <th className="border border-slate-300 py-2 px-3 text-right w-40">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-300 py-3 px-3">
                    <div className="font-bold text-slate-900 text-sm">{selected.title}</div>
                    {selected.remarks && (
                      <div className="text-xs text-slate-600 mt-1">Note: {selected.remarks}</div>
                    )}
                  </td>
                  <td className="border border-slate-300 py-3 px-3 text-right font-mono tabular-nums text-base font-black text-slate-900">
                    {formatCurrencyExact(selected.amount)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-3">
              <span className="font-bold text-slate-700">Amount in Words: </span>
              <span className="font-extrabold text-slate-900">{amountToWordsInr(selected.amount)}</span>
            </div>
          </div>

          {/* Signature Row */}
          <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs font-bold text-slate-700">
            <div className="border-t border-slate-400 pt-1.5">Accountant / Cashier</div>
            <div className="border-t border-slate-400 pt-1.5">Receiver&apos;s Signature</div>
            <div className="border-t border-slate-400 pt-1.5">Principal / Authorized Signatory</div>
          </div>
        </div>
      )}
    </div>
  );
};
