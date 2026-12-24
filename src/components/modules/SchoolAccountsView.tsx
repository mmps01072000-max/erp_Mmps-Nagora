import React, { useEffect, useMemo, useRef, useState } from 'react';
import { exportStyledExcelWorkbook } from '../../lib/styledExcelUtils';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpenText,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Filter,
  Landmark,
  MinusCircle,
  PlusCircle,
  Printer,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { ExpenseRecord, SchoolIncomeRecord } from '../../types/erp';
import {
  formatCurrency,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  todayIso,
} from '../../lib/mediaUtils';
import { printElementWithStyles, saveElementToPdf } from '../../lib/printUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { getSalaryInstallments } from '../../lib/salaryCalcUtils';

type AccountsSubTab = 'passbook' | 'income' | 'expense' | 'monthly';
type EntryFlowType = 'INCOME' | 'EXPENSE';
type LedgerSource = 'FEE' | 'OTHER_INCOME' | 'SALARY' | 'EXPENSE';

interface UnifiedLedgerEntry {
  id: string;
  rawId: string;
  date: string;
  voucherNo: string;
  flow: EntryFlowType;
  source: LedgerSource;
  sourceLabelEn: string;
  sourceLabelHi: string;
  category: string;
  title: string;
  partyName: string;
  paymentMode: string;
  amount: number;
  remarks: string;
  editable: boolean;
  runningBalance: number;
}

const INCOME_CATEGORIES = [
  'Admission & Registration Form',
  'Books, Copy & Uniform',
  'Transport / Bus Extra',
  'Exam / TC / Certificate Fee',
  'Government Grant / Scholarship',
  'Donation / Trust Support',
  'Event / Hall / Misc Income',
  'Other School Income',
];

const EXPENSE_CATEGORIES = [
  'Electricity & Water Bill',
  'Bus Diesel / Fuel',
  'Vehicle Repair & Maintenance',
  'Stationery & Printing',
  'Building Maintenance & Repair',
  'Furniture & Lab Equipment',
  'School Events & Functions',
  'Internet, Software & Phone',
  'Refreshment & Hospitality',
  'Rent / Taxes / Legal',
  'Miscellaneous Expense',
];

const PAYMENT_MODES: Array<{ value: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'; label: string }> = [
  { value: 'CASH', label: 'Cash (नकद)' },
  { value: 'UPI', label: 'UPI / PhonePe / GPay' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT' },
  { value: 'CHEQUE', label: 'Cheque (चेक)' },
];

function normalizePayMode(mode?: string): 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' {
  const m = String(mode || 'CASH').toUpperCase();
  if (m.includes('UPI')) return 'UPI';
  if (m.includes('BANK') || m.includes('NEFT') || m.includes('ONLINE')) return 'BANK_TRANSFER';
  if (m.includes('CHEQUE') || m.includes('CHQ')) return 'CHEQUE';
  return 'CASH';
}

export const SchoolAccountsView: React.FC = () => {
  const {
    user,
    userRole,
    accessControl,
    lang,
    activeSession,
    coreDirectory,
    financeData,
    mediaCache,
    updateFinanceData,
  } = useErp();

  const allowedAccountSubTabs = useMemo<AccountsSubTab[]>(() => {
    const all: AccountsSubTab[] = ['passbook', 'income', 'expense', 'monthly'];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'accounts', id)
    );
  }, [userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<AccountsSubTab>(
    () => allowedAccountSubTabs[0] || 'passbook'
  );
  useReportActiveSubTab('accounts', subTab);

  useEffect(() => {
    if (allowedAccountSubTabs.length > 0 && !allowedAccountSubTabs.includes(subTab)) {
      setSubTab(allowedAccountSubTabs[0]);
    }
  }, [allowedAccountSubTabs, subTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [flowFilter, setFlowFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | LedgerSource>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('ALL');

  // Inline Quick Entry Drawer State
  const [entryFormMode, setEntryFormMode] = useState<null | 'INCOME' | 'EXPENSE'>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState(todayIso());
  const [formVoucherNo, setFormVoucherNo] = useState('');
  const [formCategory, setFormCategory] = useState(INCOME_CATEGORIES[0]);
  const [formTitle, setFormTitle] = useState('');
  const [formParty, setFormParty] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formPayMode, setFormPayMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [formRemarks, setFormRemarks] = useState('');

  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const printRef = useRef<HTMLDivElement | null>(null);
  const logoSrc = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  // Listen for sidebar sub-menu selection
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'accounts' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'accounts', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as AccountsSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // 1. Build Complete A-to-Z Unified Ledger (All 4 streams merged chronologically with Running Balance)
  const allChronologicalEntries = useMemo<UnifiedLedgerEntry[]>(() => {
    const rawItems: Omit<UnifiedLedgerEntry, 'runningBalance'>[] = [];

    // Stream A: Student Fee Collections (Auto-synced Income)
    (financeData.feeRecords || []).forEach((fee) => {
      const amt = Number(fee.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `FEE_${fee.id}`,
        rawId: fee.id,
        date: fee.paymentDate || todayIso(),
        voucherNo: fee.receiptNo || `FEE-${fee.id.slice(-4)}`,
        flow: 'INCOME',
        source: 'FEE',
        sourceLabelEn: 'Student Fee',
        sourceLabelHi: 'छात्र शुल्क',
        category: 'Student Tuition & School Fees',
        title: `${fee.feeType || 'School Fee'} (${fee.className || 'Class'})`,
        partyName: fee.studentName || 'Student',
        paymentMode: normalizePayMode(fee.paymentMode),
        amount: amt,
        remarks: fee.remarks || '',
        editable: false,
      });
    });

    // Stream B: Manual Other School Income Entries
    (financeData.incomeRecords || []).forEach((inc) => {
      const amt = Number(inc.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `INC_${inc.id}`,
        rawId: inc.id,
        date: inc.date || todayIso(),
        voucherNo: inc.voucherNo || `INC-${inc.id.slice(-4)}`,
        flow: 'INCOME',
        source: 'OTHER_INCOME',
        sourceLabelEn: 'Other Income',
        sourceLabelHi: 'अन्य आय',
        category: inc.category || 'Other School Income',
        title: inc.title || inc.category || 'School Income',
        partyName: inc.payerName || '—',
        paymentMode: normalizePayMode(inc.paymentMode),
        amount: amt,
        remarks: inc.remarks || '',
        editable: true,
      });
    });

    // Stream C: Staff Salary Payments (Auto-synced Expense — supports multi-installment part payments)
    (financeData.salaries || []).forEach((sal) => {
      const insts = getSalaryInstallments(sal);
      if (insts.length === 0) return;
      insts.forEach((inst, idx) => {
        const amt = Number(inst.amount || 0);
        if (amt <= 0) return;
        const partSuffix = insts.length > 1 ? ` (किस्त #${idx + 1})` : '';
        rawItems.push({
          id: insts.length > 1 ? `SAL_${sal.id}_${inst.id}` : `SAL_${sal.id}`,
          rawId: sal.id,
          date: inst.paymentDate || sal.paymentDate || todayIso(),
          voucherNo:
            insts.length > 1
              ? `${sal.voucherNo || `SAL-${sal.id.slice(-4)}`}-P${idx + 1}`
              : sal.voucherNo || `SAL-${sal.id.slice(-4)}`,
          flow: 'EXPENSE',
          source: 'SALARY',
          sourceLabelEn: 'Staff Salary',
          sourceLabelHi: 'स्टाफ वेतन',
          category: 'Staff Salaries & Payroll',
          title: `Salary — ${sal.month || ''} ${sal.year || ''}${partSuffix}`.trim(),
          partyName: sal.teacherName || 'Staff Member',
          paymentMode: normalizePayMode(inst.paymentMode || sal.paymentMode),
          amount: amt,
          remarks:
            inst.description ||
            sal.paymentDescription ||
            (Number(sal.dueBalance || 0) > 0
              ? `Partial Pay (Due: ₹${Number(sal.dueBalance).toLocaleString('en-IN')})`
              : Number(sal.advanceBalance || 0) > 0
              ? `Advance Pay (+₹${Number(sal.advanceBalance).toLocaleString('en-IN')})`
              : sal.status === 'PAID'
              ? 'Paid Payroll'
              : 'Pending'),
          editable: false,
        });
      });
    });

    // Stream D: School Operational Expenses (Directly manageable!)
    (financeData.expenses || []).forEach((exp) => {
      const amt = Number(exp.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `EXP_${exp.id}`,
        rawId: exp.id,
        date: exp.date || todayIso(),
        voucherNo: `EXP-${exp.id.slice(-5).toUpperCase()}`,
        flow: 'EXPENSE',
        source: 'EXPENSE',
        sourceLabelEn: 'School Expense',
        sourceLabelHi: 'विद्यालय खर्च',
        category: exp.category || 'General Expense',
        title: exp.title || 'School Expense',
        partyName: exp.paidTo || '—',
        paymentMode: normalizePayMode(exp.paymentMode),
        amount: amt,
        remarks: exp.remarks || '',
        editable: true,
      });
    });

    // Sort ascending by date to compute exact running passbook balance
    rawItems.sort((a, b) => a.date.localeCompare(b.date) || a.voucherNo.localeCompare(b.voucherNo));

    let running = 0;
    return rawItems.map((item) => {
      running += item.flow === 'INCOME' ? item.amount : -item.amount;
      return { ...item, runningBalance: running };
    });
  }, [financeData.feeRecords, financeData.incomeRecords, financeData.salaries, financeData.expenses]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    allChronologicalEntries.forEach((e) => {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allChronologicalEntries]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allChronologicalEntries.filter((e) => {
      if (subTab === 'income' && e.flow !== 'INCOME') return false;
      if (subTab === 'expense' && e.flow !== 'EXPENSE') return false;
      if (subTab === 'passbook' && flowFilter !== 'ALL' && e.flow !== flowFilter) return false;
      if (sourceFilter !== 'ALL' && e.source !== sourceFilter) return false;
      if (modeFilter !== 'ALL' && e.paymentMode !== modeFilter) return false;
      if (monthFilter !== 'ALL' && !e.date.startsWith(monthFilter)) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (q) {
        const hay = `${e.voucherNo} ${e.title} ${e.partyName} ${e.category} ${e.remarks} ${e.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allChronologicalEntries,
    subTab,
    flowFilter,
    sourceFilter,
    modeFilter,
    monthFilter,
    dateFrom,
    dateTo,
    searchQuery,
  ]);

  // Reverse display order (newest first) for clean passbook viewing while preserving running balance
  const displayEntries = useMemo(() => [...filteredEntries].reverse(), [filteredEntries]);

  // Financial KPI Totals (computed on filtered period so KPI cards always reflect active filters!)
  const summaryStats = useMemo(() => {
    let feeIncome = 0;
    let otherIncome = 0;
    let salaryExpense = 0;
    let schoolExpense = 0;
    let cashIn = 0;
    let cashOut = 0;
    let bankIn = 0;
    let bankOut = 0;

    const baseList = allChronologicalEntries.filter((e) => {
      if (monthFilter !== 'ALL' && !e.date.startsWith(monthFilter)) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (modeFilter !== 'ALL' && e.paymentMode !== modeFilter) return false;
      return true;
    });

    baseList.forEach((e) => {
      if (e.source === 'FEE') feeIncome += e.amount;
      if (e.source === 'OTHER_INCOME') otherIncome += e.amount;
      if (e.source === 'SALARY') salaryExpense += e.amount;
      if (e.source === 'EXPENSE') schoolExpense += e.amount;

      const isCash = e.paymentMode === 'CASH';
      if (e.flow === 'INCOME') {
        if (isCash) cashIn += e.amount;
        else bankIn += e.amount;
      } else {
        if (isCash) cashOut += e.amount;
        else bankOut += e.amount;
      }
    });

    const totalIncome = feeIncome + otherIncome;
    const totalExpense = salaryExpense + schoolExpense;
    const netSurplus = totalIncome - totalExpense;
    const cashBalance = cashIn - cashOut;
    const bankBalance = bankIn - bankOut;

    return {
      feeIncome,
      otherIncome,
      totalIncome,
      salaryExpense,
      schoolExpense,
      totalExpense,
      netSurplus,
      cashBalance,
      bankBalance,
      cashIn,
      cashOut,
      bankIn,
      bankOut,
      totalEntries: baseList.length,
    };
  }, [allChronologicalEntries, monthFilter, dateFrom, dateTo, modeFilter]);

  // Monthly Cashflow & Category Analytics
  const monthlySummary = useMemo(() => {
    const map = new Map<
      string,
      { month: string; feeIncome: number; otherIncome: number; salaryExpense: number; schoolExpense: number; count: number }
    >();
    allChronologicalEntries.forEach((e) => {
      const m = e.date && e.date.length >= 7 ? e.date.slice(0, 7) : 'Unknown';
      const cur = map.get(m) || {
        month: m,
        feeIncome: 0,
        otherIncome: 0,
        salaryExpense: 0,
        schoolExpense: 0,
        count: 0,
      };
      if (e.source === 'FEE') cur.feeIncome += e.amount;
      else if (e.source === 'OTHER_INCOME') cur.otherIncome += e.amount;
      else if (e.source === 'SALARY') cur.salaryExpense += e.amount;
      else cur.schoolExpense += e.amount;
      cur.count += 1;
      map.set(m, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.month.localeCompare(a.month));
  }, [allChronologicalEntries]);

  const categoryBreakdown = useMemo(() => {
    const incMap = new Map<string, number>();
    const expMap = new Map<string, number>();
    filteredEntries.forEach((e) => {
      if (e.flow === 'INCOME') {
        incMap.set(e.category, (incMap.get(e.category) || 0) + e.amount);
      } else {
        expMap.set(e.category, (expMap.get(e.category) || 0) + e.amount);
      }
    });
    const incomeCats = Array.from(incMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    const expenseCats = Array.from(expMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    return { incomeCats, expenseCats };
  }, [filteredEntries]);

  // Open Quick Add / Edit Form
  const openNewForm = (mode: 'INCOME' | 'EXPENSE') => {
    setEntryFormMode(mode);
    setEditingId(null);
    setFormDate(todayIso());
    setFormVoucherNo(
      mode === 'INCOME'
        ? `INC-${new Date().getFullYear().toString().slice(-2)}${String((financeData.incomeRecords?.length || 0) + 1).padStart(3, '0')}`
        : `EXP-${new Date().getFullYear().toString().slice(-2)}${String((financeData.expenses?.length || 0) + 1).padStart(3, '0')}`
    );
    setFormCategory(mode === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setFormTitle('');
    setFormParty('');
    setFormAmount('');
    setFormPayMode('CASH');
    setFormRemarks('');
  };

  const openEditEntry = (entry: UnifiedLedgerEntry) => {
    if (!entry.editable) return;
    setEntryFormMode(entry.flow);
    setEditingId(entry.rawId);
    setFormDate(entry.date);
    setFormVoucherNo(entry.voucherNo);
    setFormCategory(entry.category);
    setFormTitle(entry.title);
    setFormParty(entry.partyName === '—' ? '' : entry.partyName);
    setFormAmount(String(entry.amount));
    setFormPayMode(normalizePayMode(entry.paymentMode));
    setFormRemarks(entry.remarks || '');
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(formAmount);
    if (!formTitle.trim() || !Number.isFinite(numericAmt) || numericAmt <= 0) return;

    if (entryFormMode === 'INCOME') {
      const record: SchoolIncomeRecord = {
        id: editingId || generateId('inc'),
        voucherNo: formVoucherNo.trim() || `INC-${Date.now().toString().slice(-5)}`,
        date: formDate || todayIso(),
        category: formCategory || 'Other School Income',
        title: formTitle.trim(),
        payerName: formParty.trim() || 'School Counter',
        amount: numericAmt,
        paymentMode: formPayMode,
        remarks: formRemarks.trim(),
        academicYear: activeSession,
        recordedBy: user?.displayName || user?.email || 'Admin',
      };

      updateFinanceData((prev) => {
        const list = prev.incomeRecords || [];
        const nextList = editingId
          ? list.map((item) => (item.id === editingId ? record : item))
          : [record, ...list];
        return { ...prev, incomeRecords: nextList };
      });
      showToast(
        lang === 'hi'
          ? `आय प्रविष्टि (${formatCurrency(numericAmt)}) खाता बही में दर्ज हो गई!`
          : `Income entry (${formatCurrency(numericAmt)}) saved to A-to-Z Ledger!`
      );
    } else if (entryFormMode === 'EXPENSE') {
      const record: ExpenseRecord = {
        id: editingId || generateId('exp'),
        title: formTitle.trim(),
        category: formCategory || 'Miscellaneous Expense',
        amount: numericAmt,
        date: formDate || todayIso(),
        paymentMode: formPayMode,
        paidTo: formParty.trim() || 'Vendor / Staff',
        remarks: formRemarks.trim(),
        recordedBy: user?.displayName || user?.email || 'Admin',
      };

      updateFinanceData((prev) => {
        const list = prev.expenses || [];
        const nextList = editingId
          ? list.map((item) => (item.id === editingId ? record : item))
          : [record, ...list];
        return { ...prev, expenses: nextList };
      });
      showToast(
        lang === 'hi'
          ? `खर्च प्रविष्टि (${formatCurrency(numericAmt)}) खाता बही में दर्ज हो गई!`
          : `Expense entry (${formatCurrency(numericAmt)}) saved to A-to-Z Ledger!`
      );
    }

    setEntryFormMode(null);
    setEditingId(null);
  };

  const handleConfirmDelete = (entry: UnifiedLedgerEntry) => {
    if (!entry.editable) return;
    if (entry.source === 'OTHER_INCOME') {
      updateFinanceData((prev) => ({
        ...prev,
        incomeRecords: (prev.incomeRecords || []).filter((item) => item.id !== entry.rawId),
      }));
    } else if (entry.source === 'EXPENSE') {
      updateFinanceData((prev) => ({
        ...prev,
        expenses: (prev.expenses || []).filter((item) => item.id !== entry.rawId),
      }));
    }
    setPendingDeleteKey(null);
    showToast(lang === 'hi' ? 'प्रविष्टि सफलतापूर्वक हटाई गई।' : 'Entry deleted successfully.');
  };

  // Exports: Print, PDF, Multi-sheet Excel
  const handlePrintStatement = () => {
    if (!printRef.current) return;
    printElementWithStyles(
      printRef.current,
      `MMPS_School_Income_Expense_Statement_${todayIso()}`,
      { orientation: 'PORTRAIT', marginPreset: 'STANDARD' }
    );
  };

  const handleSavePdfStatement = async () => {
    if (!printRef.current) return;
    setExportingPdf(true);
    try {
      await saveElementToPdf(
        printRef.current,
        `MMPS_School_Income_Expense_Ledger_${todayIso()}`,
        { orientation: 'PORTRAIT', marginPreset: 'STANDARD' }
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    const schoolName = coreDirectory.settings.schoolName;
    const schoolAddress = coreDirectory.settings.address;

    const passbookHeaders = [
      'S.No',
      'Date',
      'Voucher / Receipt No',
      'Type',
      'Source',
      'Category',
      'Particulars',
      'Party / Payer / Paid To',
      'Payment Mode',
      'Credit / Income (INR)',
      'Debit / Expense (INR)',
      'Running Balance (INR)',
      'Remarks',
    ];
    const passbookMatrix: Array<Array<string | number>> = allChronologicalEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.flow,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.flow === 'INCOME' ? e.amount : 0,
      e.flow === 'EXPENSE' ? e.amount : 0,
      e.runningBalance,
      e.remarks || '',
    ]);
    const totalIncomeAll = allChronologicalEntries
      .filter((e) => e.flow === 'INCOME')
      .reduce((s, e) => s + e.amount, 0);
    const totalExpenseAll = allChronologicalEntries
      .filter((e) => e.flow === 'EXPENSE')
      .reduce((s, e) => s + e.amount, 0);
    passbookMatrix.push([
      '',
      'GRAND TOTAL',
      '',
      '',
      '',
      '',
      `${allChronologicalEntries.length} Total Entries`,
      '',
      '',
      totalIncomeAll,
      totalExpenseAll,
      totalIncomeAll - totalExpenseAll,
      'Net Cash Flow',
    ]);

    const incHeaders = [
      'S.No',
      'Date',
      'Receipt / Voucher',
      'Source',
      'Category',
      'Title',
      'Payer',
      'Mode',
      'Amount (INR)',
    ];
    const incEntries = allChronologicalEntries.filter((e) => e.flow === 'INCOME');
    const incMatrix: Array<Array<string | number>> = incEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.amount,
    ]);
    incMatrix.push(['', 'GRAND TOTAL', '', '', '', `${incEntries.length} Income Entries`, '', '', totalIncomeAll]);

    const expHeaders = [
      'S.No',
      'Date',
      'Voucher',
      'Source',
      'Category',
      'Title',
      'Paid To',
      'Mode',
      'Amount (INR)',
    ];
    const expEntries = allChronologicalEntries.filter((e) => e.flow === 'EXPENSE');
    const expMatrix: Array<Array<string | number>> = expEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.amount,
    ]);
    expMatrix.push(['', 'GRAND TOTAL', '', '', '', `${expEntries.length} Expense Entries`, '', '', totalExpenseAll]);

    const monthHeaders = [
      'Month',
      'Student Fees (INR)',
      'Other Income (INR)',
      'Total Income (INR)',
      'Staff Salaries (INR)',
      'School Expenses (INR)',
      'Total Expense (INR)',
      'Net Surplus / Deficit (INR)',
      'Entries',
    ];
    const monthMatrix: Array<Array<string | number>> = monthlySummary.map((m) => {
      const totInc = m.feeIncome + m.otherIncome;
      const totExp = m.salaryExpense + m.schoolExpense;
      return [
        m.month,
        m.feeIncome,
        m.otherIncome,
        totInc,
        m.salaryExpense,
        m.schoolExpense,
        totExp,
        totInc - totExp,
        m.count,
      ];
    });
    monthMatrix.push([
      'GRAND TOTAL',
      monthlySummary.reduce((s, m) => s + m.feeIncome, 0),
      monthlySummary.reduce((s, m) => s + m.otherIncome, 0),
      totalIncomeAll,
      monthlySummary.reduce((s, m) => s + m.salaryExpense, 0),
      monthlySummary.reduce((s, m) => s + m.schoolExpense, 0),
      totalExpenseAll,
      totalIncomeAll - totalExpenseAll,
      allChronologicalEntries.length,
    ]);

    exportStyledExcelWorkbook(`MMPS_School_Income_Expense_A_to_Z_${todayIso()}`, [
      {
        sheetName: 'A_to_Z_Passbook',
        reportTitle: 'SCHOOL A-TO-Z INCOME & EXPENSE PASSBOOK (संपूर्ण आय-व्यय पासबुक)',
        reportSubtitle: `All Fee Receipts, Other Income, Staff Payroll & Expenses — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        legendText: 'Green = Credit / Income | Red = Debit / Expense | Blue = Running Balance',
        theme: 'ACCOUNTS_LEDGER',
        orientation: 'landscape',
        headers: passbookHeaders,
        rows: passbookMatrix,
      },
      {
        sheetName: 'All_Income',
        reportTitle: 'SCHOOL ALL INCOME REGISTER (कुल आय रजिस्टर)',
        reportSubtitle: `Student Fees + Donations + Grants + Books/Uniform — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'EMERALD_ATTENDANCE',
        orientation: 'landscape',
        headers: incHeaders,
        rows: incMatrix,
      },
      {
        sheetName: 'All_Expenses',
        reportTitle: 'SCHOOL ALL EXPENSES REGISTER (कुल खर्च एवं वेतन रजिस्टर)',
        reportSubtitle: `Staff Salaries + Operational Expenses — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'CRIMSON_DUES',
        orientation: 'landscape',
        headers: expHeaders,
        rows: expMatrix,
      },
      {
        sheetName: 'Monthly_Summary',
        reportTitle: 'MONTHLY PROFIT & LOSS SUMMARY (मासिक आय-व्यय विश्लेषण)',
        reportSubtitle: `Month-by-Month Surplus / Deficit Statement — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'ROYAL_NAVY',
        orientation: 'landscape',
        headers: monthHeaders,
        rows: monthMatrix,
      },
    ]);

    showToast(
      lang === 'hi'
        ? 'संपूर्ण रंगीन A-to-Z एक्सेल फाइल डाउनलोड हो गई!'
        : 'Complete colorful A-to-Z Excel workbook exported!'
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action Header Bar */}
      <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight flex items-center gap-2">
            <BookOpenText className="w-5 h-5 text-emerald-400" />
            <span>
              {lang === 'hi'
                ? 'विद्यालय आय-व्यय खाता बही (A to Z School Income & Expense Ledger)'
                : 'School Income & Expense A-to-Z Accounting Ledger'}
            </span>
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {lang === 'hi'
              ? 'छात्र शुल्क (Fees) + अन्य आय + स्टाफ वेतन (Salary) + विद्यालय खर्च — सभी एंट्री एक ही जगह लाइव रनिंग बैलेंस के साथ।'
              : 'All Student Fees, Other School Income, Staff Salaries & Operational Expenses unified in one live passbook.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openNewForm('INCOME')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नई आय दर्ज करें (+ Income)' : 'Add Income (+)'}</span>
          </button>
          <button
            type="button"
            onClick={() => openNewForm('EXPENSE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            <MinusCircle className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया खर्च दर्ज करें (- Expense)' : 'Add Expense (-)'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleSavePdfStatement}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrintStatement}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
          </button>
        </div>
      </div>

      {feedbackBanner && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* 4 Clean Single-Elevation Accounting KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {lang === 'hi' ? 'कुल आय (Total Income)' : 'Total School Income'}
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-emerald-700 mt-1.5">
            {formatCurrency(summaryStats.totalIncome)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1 flex items-center justify-between font-mono tabular-nums">
            <span>Fees: {formatCurrency(summaryStats.feeIncome)}</span>
            <span>Other: {formatCurrency(summaryStats.otherIncome)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {lang === 'hi' ? 'कुल व्यय (Total Expense)' : 'Total School Expense'}
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-rose-700 mt-1.5">
            {formatCurrency(summaryStats.totalExpense)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1 flex items-center justify-between font-mono tabular-nums">
            <span>Salary: {formatCurrency(summaryStats.salaryExpense)}</span>
            <span>Bills: {formatCurrency(summaryStats.schoolExpense)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {lang === 'hi' ? 'शुद्ध शेष राशि (Net Balance)' : 'Net Cash Surplus / Balance'}
            </span>
            <Wallet className="w-4 h-4 text-[#0B1D51]" />
          </div>
          <div
            className={`text-2xl font-black font-mono tabular-nums mt-1.5 ${
              summaryStats.netSurplus >= 0 ? 'text-[#0B1D51]' : 'text-rose-700'
            }`}
          >
            {formatCurrency(summaryStats.netSurplus)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-medium">
            {summaryStats.netSurplus >= 0
              ? lang === 'hi'
                ? `लाभ / बचत स्थिति · ${summaryStats.totalEntries} कुल प्रविष्टियाँ`
                : `Surplus position · ${summaryStats.totalEntries} ledger entries`
              : lang === 'hi'
              ? `घाटा स्थिति · ${summaryStats.totalEntries} कुल प्रविष्टियाँ`
              : `Deficit position · ${summaryStats.totalEntries} ledger entries`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {lang === 'hi' ? 'नकद व बैंक/UPI शेष' : 'Cash vs Bank / UPI Split'}
            </span>
            <Landmark className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Cash in Hand (नकद):</span>
              <span className="font-mono tabular-nums font-extrabold text-slate-900">
                {formatCurrency(summaryStats.cashBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Bank / UPI / Chq:</span>
              <span className="font-mono tabular-nums font-extrabold text-slate-900">
                {formatCurrency(summaryStats.bankBalance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Add / Edit Income or Expense Form Drawer */}
      {entryFormMode && (
        <form
          onSubmit={handleSaveEntry}
          className="bg-white border border-slate-300 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              {entryFormMode === 'INCOME' ? (
                <PlusCircle className="w-4 h-4 text-emerald-600" />
              ) : (
                <MinusCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>
                {editingId
                  ? entryFormMode === 'INCOME'
                    ? lang === 'hi'
                      ? 'आय प्रविष्टि संपादित करें (Edit Income)'
                      : 'Edit School Income Entry'
                    : lang === 'hi'
                    ? 'खर्च प्रविष्टि संपादित करें (Edit Expense)'
                    : 'Edit School Expense Entry'
                  : entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'नई विद्यालय आय दर्ज करें (Record School Income)'
                    : 'Record New School Income'
                  : lang === 'hi'
                  ? 'नया विद्यालय खर्च दर्ज करें (Record School Expense)'
                  : 'Record New School Expense'}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setEntryFormMode(null);
                setEditingId(null);
              }}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'दिनांक (Date) *' : 'Date *'}
              </label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'वाउचर / रसीद क्र.' : 'Voucher / Receipt No.'}
              </label>
              <input
                type="text"
                value={formVoucherNo}
                onChange={(e) => setFormVoucherNo(e.target.value)}
                placeholder="e.g. INC-2601"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'मद / श्रेणी (Category) *' : 'Category *'}
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
              >
                {(entryFormMode === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'राशि (Amount ₹) *' : 'Amount (₹) *'}
              </label>
              <input
                type="number"
                required
                min={1}
                step="any"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'विवरण / शीर्षक (Particulars) *' : 'Particulars / Description *'}
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  entryFormMode === 'INCOME'
                    ? 'e.g. Admission Forms Sale / Books & Uniform / Grant Received'
                    : 'e.g. Monthly Electricity Bill / Bus Diesel 40L / Chalk & Register'
                }
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'प्राप्तकर्ता / किससे प्राप्त'
                    : 'Received From (Payer)'
                  : lang === 'hi'
                  ? 'किसे भुगतान किया (Paid To)'
                  : 'Paid To (Vendor / Person)'}
              </label>
              <input
                type="text"
                value={formParty}
                onChange={(e) => setFormParty(e.target.value)}
                placeholder="Name / Vendor / Dept"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'भुगतान माध्यम (Mode)' : 'Payment Mode'}
              </label>
              <select
                value={formPayMode}
                onChange={(e) => setFormPayMode(e.target.value as 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE')}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <input
              type="text"
              value={formRemarks}
              onChange={(e) => setFormRemarks(e.target.value)}
              placeholder={lang === 'hi' ? 'अतिरिक्त टिप्पणी / बिल नंबर (वैकल्पिक)' : 'Optional bill number or remarks'}
              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEntryFormMode(null);
                  setEditingId(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer ${
                  entryFormMode === 'INCOME' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {editingId
                  ? lang === 'hi'
                    ? 'अपडेट सेव करें'
                    : 'Save Changes'
                  : entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'आय सेव करें'
                    : 'Save Income Entry'
                  : lang === 'hi'
                  ? 'खर्च सेव करें'
                  : 'Save Expense Entry'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Sub-Tabs & Live Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'passbook' as AccountsSubTab, labelHi: '1. संपूर्ण A-Z पासबुक (All Entries)', labelEn: '1. A-to-Z Combined Passbook', icon: BookOpenText },
              { id: 'income' as AccountsSubTab, labelHi: '2. कुल आय रजिस्टर (Income)', labelEn: '2. All Income Register', icon: ArrowDownLeft },
              { id: 'expense' as AccountsSubTab, labelHi: '3. कुल खर्च रजिस्टर (Expenses)', labelEn: '3. All Expense Register', icon: ArrowUpRight },
              { id: 'monthly' as AccountsSubTab, labelHi: '4. मासिक लाभ-हानि व मद-वार विश्लेषण', labelEn: '4. Monthly P&L & Categories', icon: BarChart3 },
            ]
              .filter((t) => allowedAccountSubTabs.includes(t.id))
              .map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                    active ? 'bg-[#0B1D51] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? t.labelHi : t.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono tabular-nums font-bold text-slate-600">
            {displayEntries.length} {lang === 'hi' ? 'एंट्री दिख रही हैं' : 'entries shown'}
          </div>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'वाउचर नं., छात्र/पार्टी नाम, मद या विवरण से खोजें...'
                  : 'Search voucher, student/party name, category, remarks...'
              }
              className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी माह (All Months)' : 'All Months'}</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {subTab === 'passbook' && (
            <select
              value={flowFilter}
              onChange={(e) => setFlowFilter(e.target.value as 'ALL' | 'INCOME' | 'EXPENSE')}
              className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="ALL">All (Income + Expense)</option>
              <option value="INCOME">Income Only (+)</option>
              <option value="EXPENSE">Expense Only (-)</option>
            </select>
          )}

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'ALL' | LedgerSource)}
            className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="ALL">All Sources (A-Z)</option>
            <option value="FEE">Student Fees</option>
            <option value="OTHER_INCOME">Other School Income</option>
            <option value="SALARY">Staff Salaries</option>
            <option value="EXPENSE">School Expenses</option>
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'ALL' | 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE')}
            className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="ALL">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="From Date"
            className="h-8 px-2 rounded-lg border border-slate-300 text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="To Date"
            className="h-8 px-2 rounded-lg border border-slate-300 text-xs"
          />

          {(searchQuery || dateFrom || dateTo || monthFilter !== 'ALL' || flowFilter !== 'ALL' || sourceFilter !== 'ALL' || modeFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDateFrom('');
                setDateTo('');
                setMonthFilter('ALL');
                setFlowFilter('ALL');
                setSourceFilter('ALL');
                setModeFilter('ALL');
              }}
              className="h-8 px-2.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* MAIN PRINTABLE LEDGER / ANALYTICS CONTENT */}
      <div ref={printRef} className="space-y-4">
        {/* Formal Print-Only School Header (hidden on screen via print utility visibility, visible in print/PDF) */}
        <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-3">
          <div className="flex items-center gap-3">
            {logoSrc && <img src={logoSrc} alt="Logo" className="w-14 h-14 object-contain" />}
            <div>
              <div className="text-lg font-black text-slate-900">
                {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
              </div>
              <div className="text-xs text-slate-600">{coreDirectory.settings.address}</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-black text-sm text-slate-900">SCHOOL INCOME & EXPENSE STATEMENT</div>
            <div>Session: {activeSession} · Printed: {formatDateDMY(todayIso())}</div>
            <div className="font-mono font-bold mt-0.5">
              Income: {formatCurrency(summaryStats.totalIncome)} | Expense: {formatCurrency(summaryStats.totalExpense)} | Net: {formatCurrency(summaryStats.netSurplus)}
            </div>
          </div>
        </div>

        {/* VIEW 1, 2, 3: LEDGER PASSBOOK TABLE */}
        {subTab !== 'monthly' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {displayEntries.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-bold text-slate-700">
                  {lang === 'hi'
                    ? 'इस फ़िल्टर में अभी कोई आय या खर्च एंट्री नहीं मिली।'
                    : 'No income or expense entries match the current filter.'}
                </p>
                <p className="text-xs text-slate-500">
                  {lang === 'hi'
                    ? 'ऊपर दिए गए "+ Income" या "- Expense" बटन से पहली एंट्री दर्ज करें — छात्र फीस व स्टाफ वेतन अपने आप यहाँ दिखेंगे।'
                    : 'Record your first school income or expense above — student fees and staff salaries auto-sync here.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openNewForm('INCOME')}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    + Record Income
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewForm('EXPENSE')}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    - Record Expense
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                      <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'वाउचर / रसीद' : 'Voucher No.'}</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'स्रोत (Source)' : 'Source'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'विवरण एवं श्रेणी' : 'Particulars & Category'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'पार्टी / छात्र / स्टाफ' : 'Party / Person'}</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'माध्यम' : 'Mode'}</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap text-emerald-800">
                        {lang === 'hi' ? 'आय (Credit ₹)' : 'Income (+₹)'}
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap text-rose-800">
                        {lang === 'hi' ? 'व्यय (Debit ₹)' : 'Expense (-₹)'}
                      </th>
                      {subTab === 'passbook' && (
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          {lang === 'hi' ? 'शेष राशि (Balance)' : 'Running Bal.'}
                        </th>
                      )}
                      <th className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                        {lang === 'hi' ? 'कार्य' : 'Action'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatDateDMY(entry.date)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap">
                          {entry.voucherNo}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-bold ${
                              entry.flow === 'INCOME' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {lang === 'hi' ? entry.sourceLabelHi : entry.sourceLabelEn}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 min-w-[200px]">
                          <div className="font-bold text-slate-900">{entry.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {entry.category}
                            {entry.remarks ? ` · ${entry.remarks}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-700">{entry.partyName}</td>
                        <td className="py-2.5 px-3 text-[11px] font-mono text-slate-600 whitespace-nowrap">
                          {entry.paymentMode.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-emerald-700 whitespace-nowrap">
                          {entry.flow === 'INCOME' ? formatCurrency(entry.amount) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-rose-700 whitespace-nowrap">
                          {entry.flow === 'EXPENSE' ? formatCurrency(entry.amount) : '—'}
                        </td>
                        {subTab === 'passbook' && (
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-extrabold whitespace-nowrap ${
                              entry.runningBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
                            }`}
                          >
                            {formatCurrency(entry.runningBalance)}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                          {entry.editable ? (
                            pendingDeleteKey === entry.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelete(entry)}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteKey(null)}
                                  className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditEntry(entry)}
                                  className="p-1.5 rounded hover:bg-blue-50 text-blue-700 cursor-pointer"
                                  title="Edit Entry"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteKey(entry.id)}
                                  className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-400">Auto-Synced</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                      <td colSpan={6} className="py-2.5 px-3 text-right">
                        {lang === 'hi' ? 'कुल योग (Filtered Total):' : 'Filtered Period Total:'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                        {formatCurrency(
                          filteredEntries
                            .filter((e) => e.flow === 'INCOME')
                            .reduce((sum, e) => sum + e.amount, 0)
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-800 whitespace-nowrap">
                        {formatCurrency(
                          filteredEntries
                            .filter((e) => e.flow === 'EXPENSE')
                            .reduce((sum, e) => sum + e.amount, 0)
                        )}
                      </td>
                      {subTab === 'passbook' && (
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatCurrency(
                            filteredEntries.reduce(
                              (sum, e) => sum + (e.flow === 'INCOME' ? e.amount : -e.amount),
                              0
                            )
                          )}
                        </td>
                      )}
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: MONTHLY P&L & CATEGORY ANALYTICS */}
        {subTab === 'monthly' && (
          <div className="space-y-4">
            {/* Month-by-Month Profit / Loss / Surplus Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {lang === 'hi'
                    ? 'मासिक आय-व्यय एवं शुद्ध बचत विवरण (Month-wise P&L Statement)'
                    : 'Month-wise Income, Expense & Net Surplus Statement'}
                </h2>
                <span className="text-xs font-mono text-slate-500">{monthlySummary.length} months</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">Student Fees</th>
                      <th className="py-2.5 px-3 text-right">Other Income</th>
                      <th className="py-2.5 px-3 text-right text-emerald-800">Total Income</th>
                      <th className="py-2.5 px-3 text-right">Staff Salary</th>
                      <th className="py-2.5 px-3 text-right">School Bills</th>
                      <th className="py-2.5 px-3 text-right text-rose-800">Total Expense</th>
                      <th className="py-2.5 px-3 text-right">Net Surplus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlySummary.map((m) => {
                      const totInc = m.feeIncome + m.otherIncome;
                      const totExp = m.salaryExpense + m.schoolExpense;
                      const net = totInc - totExp;
                      return (
                        <tr key={m.month} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{m.month}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(m.feeIncome)}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(m.otherIncome)}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                            {formatCurrency(totInc)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(m.salaryExpense)}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(m.schoolExpense)}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                            {formatCurrency(totExp)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-extrabold ${
                              net >= 0 ? 'text-[#0B1D51]' : 'text-rose-700'
                            }`}
                          >
                            {formatCurrency(net)}
                          </td>
                        </tr>
                      );
                    })}
                    {monthlySummary.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500">
                          No monthly records available yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Category-wise Income vs Expense Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                  {lang === 'hi' ? 'आय का मद-वार विवरण (Income by Category)' : 'Income Breakdown by Category'}
                </h3>
                {categoryBreakdown.incomeCats.length === 0 ? (
                  <p className="text-xs text-slate-500">No income recorded in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {categoryBreakdown.incomeCats.map((c) => {
                      const pct = summaryStats.totalIncome > 0 ? Math.round((c.amount / summaryStats.totalIncome) * 100) : 0;
                      return (
                        <div key={c.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{c.category}</span>
                            <span className="font-mono tabular-nums font-extrabold text-emerald-700">
                              {formatCurrency(c.amount)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.max(2, pct)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
                  {lang === 'hi' ? 'व्यय का मद-वार विवरण (Expense by Category)' : 'Expense Breakdown by Category'}
                </h3>
                {categoryBreakdown.expenseCats.length === 0 ? (
                  <p className="text-xs text-slate-500">No expenses recorded in selected period.</p>
                ) : (
                  <div className="space-y-2.5">
                    {categoryBreakdown.expenseCats.map((c) => {
                      const pct = summaryStats.totalExpense > 0 ? Math.round((c.amount / summaryStats.totalExpense) * 100) : 0;
                      return (
                        <div key={c.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{c.category}</span>
                            <span className="font-mono tabular-nums font-extrabold text-rose-700">
                              {formatCurrency(c.amount)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-600 rounded-full" style={{ width: `${Math.max(2, pct)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Formal Print-Only Signature Footer */}
        <div className="hidden print:grid grid-cols-3 gap-8 pt-10 text-center text-xs font-bold text-slate-800">
          <div className="border-t border-slate-700 pt-2">Accountant / Cashier</div>
          <div className="border-t border-slate-700 pt-2">Director / Management</div>
          <div className="border-t border-slate-700 pt-2">Principal Signature &amp; Seal</div>
        </div>
      </div>
    </div>
  );
};
