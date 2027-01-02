import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  Clock,
  Filter,
  Hourglass,
  Landmark,
  Lightbulb,
  Maximize2,
  Minimize2,
  Percent,
  PieChart,
  Printer,
  Rocket,
  TrendingUp,
  Wallet,
  Download,
  Image as ImageIcon,
} from 'lucide-react';
import {
  CashbookExtrasState,
  formatCurrencyExact,
  formatShortInr,
} from '../../lib/cashbookExtras';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import { todayIso } from '../../lib/mediaUtils';

export interface FinancialAnalyticsEntry {
  id: string;
  date: string;
  voucherNo: string;
  flow: 'INCOME' | 'EXPENSE';
  source: 'FEE' | 'OTHER_INCOME' | 'SALARY' | 'EXPENSE';
  category: string;
  title: string;
  partyName: string;
  paymentMode: string;
  amount: number;
  remarks?: string;
}

interface FinancialPerformanceDashboardProps {
  lang: 'en' | 'hi';
  schoolName: string;
  activeSession: string;
  entries: FinancialAnalyticsEntry[];
  extras: CashbookExtrasState;
  onBackToHub: () => void;
  onOpenDetailedLedger: () => void;
  onOpenVoucher?: (entryId: string) => void;
}

type ScopeMode = 'CURRENT_SESSION' | 'ALL_SESSIONS' | 'CURRENT_MONTH' | 'LAST_6_MONTHS';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${SHORT_MONTHS[idx] || m} ${y}`;
}

function formatDateDMYShort(iso: string): string {
  if (!iso || iso.length < 10) return iso || '--';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}-${m}-${y.slice(-2)}`;
}

function formatModeLabel(mode: string, lang: 'en' | 'hi'): string {
  if (lang !== 'hi') return mode === 'BANK_TRANSFER' ? 'Bank' : mode;
  if (mode === 'CASH') return 'नकद';
  if (mode === 'UPI') return 'UPI';
  if (mode === 'CHEQUE') return 'चेक';
  return 'बैंक';
}

function parseSessionRange(activeSession: string): { start: string; end: string } | null {
  const match = activeSession.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
  if (!match) return null;
  const startYr = Number(match[1]);
  const endRaw = match[2];
  const endYr = endRaw.length === 2 ? Number(`${String(startYr).slice(0, 2)}${endRaw}`) : Number(endRaw);
  return { start: `${startYr}-04-01`, end: `${endYr}-03-31` };
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

const DonutSvgChart: React.FC<{
  slices: DonutSlice[];
  size?: number;
  thickness?: number;
  centerTop: string;
  centerBottom: string;
}> = ({ slices, size = 152, thickness = 26, centerTop, centerBottom }) => {
  const total = slices.reduce((s, d) => s + Math.max(0, d.value), 0);
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;

  let cumulative = 0;
  const segments =
    total > 0
      ? slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const pct = s.value / total;
            const dash = pct * circumference;
            const offset = -cumulative * circumference;
            cumulative += pct;
            return { ...s, dash, offset, pct };
          })
      : [];

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={thickness}
        />
        {segments.map((seg, i) => (
          <circle
            key={`${seg.label}_${i}`}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={thickness}
            strokeDasharray={`${Math.max(1, seg.dash - 1.5)} ${circumference}`}
            strokeDashoffset={seg.offset}
            strokeLinecap="butt"
          >
            <title>{`${seg.label}: ${formatCurrencyExact(seg.value)} (${(seg.pct * 100).toFixed(1)}%)`}</title>
          </circle>
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
        <span className="text-sm font-black font-mono tabular-nums text-slate-900 leading-tight">
          {centerTop}
        </span>
        <span className="text-[10px] font-bold text-slate-500 mt-0.5 leading-tight">
          {centerBottom}
        </span>
      </div>
    </div>
  );
};

export const FinancialPerformanceDashboard: React.FC<FinancialPerformanceDashboardProps> = ({
  lang,
  schoolName,
  activeSession,
  entries,
  extras,
  onBackToHub,
  onOpenDetailedLedger,
  onOpenVoucher,
}) => {
  const [scope, setScope] = useState<ScopeMode>('CURRENT_SESSION');
  const [chartType, setChartType] = useState<'BAR' | 'LINE'>('BAR');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredCumIdx, setHoveredCumIdx] = useState<number | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const reportRef = useRef<HTMLDivElement | null>(null);

  // Filter entries according to selected scope
  const scopedEntries = useMemo(() => {
    const today = todayIso();
    const curYm = today.slice(0, 7);

    if (scope === 'ALL_SESSIONS') return entries;

    if (scope === 'CURRENT_MONTH') {
      return entries.filter((e) => (e.date || '').startsWith(curYm));
    }

    if (scope === 'LAST_6_MONTHS') {
      const now = new Date();
      const cutoff = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      const cutoffIso = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-01`;
      return entries.filter((e) => (e.date || '') >= cutoffIso);
    }

    // CURRENT_SESSION: use session April-March range if entries fall in it, else fallback to all entries so dashboard is never empty
    const range = parseSessionRange(activeSession);
    if (!range) return entries;
    const inSession = entries.filter((e) => e.date >= range.start && e.date <= range.end);
    return inSession.length > 0 ? inSession : entries;
  }, [entries, scope, activeSession]);

  const analytics = useMemo(() => {
    let feeIncome = 0;
    let otherIncome = 0;
    let salaryExpense = 0;
    let schoolExpense = 0;
    let cashIn = 0;
    let cashOut = 0;
    let bankIn = 0;
    let bankOut = 0;

    let largestSingleIncome = 0;
    let largestSingleExpense = 0;

    const expenseCatMap = new Map<string, number>();
    const monthMap = new Map<string, { ym: string; income: number; expense: number; net: number }>();

    scopedEntries.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (amt <= 0) return;

      if (e.flow === 'INCOME') {
        if (e.source === 'FEE') feeIncome += amt;
        else otherIncome += amt;
        if (amt > largestSingleIncome) largestSingleIncome = amt;
        if (e.paymentMode === 'CASH') cashIn += amt;
        else bankIn += amt;
      } else {
        if (e.source === 'SALARY') salaryExpense += amt;
        else schoolExpense += amt;
        if (amt > largestSingleExpense) largestSingleExpense = amt;
        if (e.paymentMode === 'CASH') cashOut += amt;
        else bankOut += amt;

        const catKey =
          e.source === 'SALARY'
            ? lang === 'hi'
              ? 'स्टाफ वेतन'
              : 'Staff Salary'
            : e.category || (lang === 'hi' ? 'सामान्य खर्च' : 'General Expense');
        expenseCatMap.set(catKey, (expenseCatMap.get(catKey) || 0) + amt);
      }

      const ym = (e.date || todayIso()).slice(0, 7);
      const mRec = monthMap.get(ym) || { ym, income: 0, expense: 0, net: 0 };
      if (e.flow === 'INCOME') mRec.income += amt;
      else mRec.expense += amt;
      mRec.net = mRec.income - mRec.expense;
      monthMap.set(ym, mRec);
    });

    // Loans & Opening balances + Contra
    const loansTaken = extras.loans.reduce((s, l) => s + (Number(l.principalAmount) || 0), 0);
    const loansRepaid = extras.loans.reduce((s, l) => s + (Number(l.repaidAmount) || 0), 0);
    const outstandingLoans = Math.max(0, loansTaken - loansRepaid);

    const openingCash = extras.paymentAccounts
      .filter((a) => a.mode === 'CASH')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);
    const openingBank = extras.paymentAccounts
      .filter((a) => a.mode !== 'CASH')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);

    let contraCashDelta = 0;
    let contraBankDelta = 0;
    extras.contraVouchers.forEach((c) => {
      if (c.direction === 'CASH_TO_BANK') {
        contraCashDelta -= c.amount;
        contraBankDelta += c.amount;
      } else {
        contraCashDelta += c.amount;
        contraBankDelta -= c.amount;
      }
    });

    const totalIncome = feeIncome + otherIncome;
    const totalExpense = salaryExpense + schoolExpense;
    const netBalance = totalIncome - totalExpense;
    const cashBalance = openingCash + cashIn - cashOut + contraCashDelta;
    const bankBalance = openingBank + bankIn - bankOut + contraBankDelta;
    const totalLiquid = Math.max(1, Math.abs(cashBalance) + Math.abs(bankBalance));
    const cashSharePct = Math.round((Math.max(0, cashBalance) / totalLiquid) * 100);
    const bankSharePct = Math.round((Math.max(0, bankBalance) / totalLiquid) * 100);

    const profitMarginPct = totalIncome > 0 ? (netBalance / totalIncome) * 100 : 0;
    const expenseRatioPct = totalIncome > 0 ? (totalExpense / totalIncome) * 100 : 0;

    // Build chronological monthly series (at least 6 months so charts always look balanced)
    const sortedMonths = Array.from(monthMap.values()).sort((a, b) => a.ym.localeCompare(b.ym));
    let monthlySeries = sortedMonths;
    if (monthlySeries.length < 6) {
      const now = new Date();
      const mapCopy = new Map(monthMap);
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!mapCopy.has(ym)) {
          mapCopy.set(ym, { ym, income: 0, expense: 0, net: 0 });
        }
      }
      monthlySeries = Array.from(mapCopy.values()).sort((a, b) => a.ym.localeCompare(b.ym)).slice(-9);
    } else if (monthlySeries.length > 10) {
      monthlySeries = monthlySeries.slice(-10);
    }

    // Cumulative balance series
    let runningCum = 0;
    const cumulativeSeries = monthlySeries.map((m) => {
      runningCum += m.net;
      return { ym: m.ym, label: formatMonthLabel(m.ym), balance: runningCum };
    });

    // Current month vs previous month stats
    const todayYm = todayIso().slice(0, 7);
    const nowDate = new Date();
    const prevDate = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthIncome = monthMap.get(todayYm)?.income || 0;
    const prevMonthIncome = monthMap.get(prevYm)?.income || 0;
    const thisMonthExpense = monthMap.get(todayYm)?.expense || 0;
    const thisMonthIncDelta =
      prevMonthIncome > 0
        ? Math.round(((thisMonthIncome - prevMonthIncome) / prevMonthIncome) * 100)
        : thisMonthIncome > 0
        ? 100
        : 0;

    // Active months count for averages & runway
    const activeMonthsWithIncome = Math.max(1, sortedMonths.filter((m) => m.income > 0).length);
    const activeMonthsWithExpense = Math.max(1, sortedMonths.filter((m) => m.expense > 0).length);
    const avgMonthlyIncome = totalIncome / activeMonthsWithIncome;
    const avgMonthlyExpense = totalExpense / activeMonthsWithExpense;
    const runwayMonths =
      avgMonthlyExpense > 0 && netBalance > 0 ? netBalance / avgMonthlyExpense : netBalance > 0 ? 12 : 0;

    // Best savings month & highest expense month
    let bestSavingsMonth: { label: string; value: number } | null = null;
    let highestExpenseMonth: { label: string; value: number } | null = null;
    for (const m of sortedMonths) {
      if (!bestSavingsMonth || m.net > bestSavingsMonth.value) {
        bestSavingsMonth = { label: formatMonthLabel(m.ym), value: m.net };
      }
      if (!highestExpenseMonth || m.expense > highestExpenseMonth.value) {
        highestExpenseMonth = { label: formatMonthLabel(m.ym), value: m.expense };
      }
    }

    // Top 5 Expense Categories
    const EXP_COLORS = ['#8f1d1d', '#f59e0b', '#1e3a5f', '#15803d', '#eab308'];
    const topExpenses = Array.from(expenseCatMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, value], idx) => ({
        name,
        value,
        pct: totalExpense > 0 ? (value / totalExpense) * 100 : 0,
        color: EXP_COLORS[idx % EXP_COLORS.length],
      }));
    const top5ExpenseTotal = topExpenses.reduce((s, e) => s + e.value, 0);

    // Health Score (0-100) computed strictly from real financial health indicators
    let score = 50;
    if (totalIncome > 0) {
      if (profitMarginPct >= 40) score += 32;
      else if (profitMarginPct >= 25) score += 24;
      else if (profitMarginPct >= 10) score += 14;
      else if (profitMarginPct > 0) score += 6;
      else score -= 18;
    }
    if (runwayMonths >= 3) score += 10;
    else if (runwayMonths >= 1.5) score += 5;
    if (outstandingLoans === 0) score += 8;
    else if (outstandingLoans < totalIncome * 0.25) score += 3;
    else score -= 8;
    score = Math.max(15, Math.min(98, Math.round(score)));

    const scoreGradeHi =
      score >= 80 ? 'उत्तम' : score >= 65 ? 'अच्छा' : score >= 45 ? 'संतुलित' : 'ध्यान दें';
    const scoreGradeEn =
      score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 45 ? 'Moderate' : 'Attention';

    const recentTransactions = [...scopedEntries]
      .sort((a, b) => b.date.localeCompare(a.date) || b.voucherNo.localeCompare(a.voucherNo))
      .slice(0, 11);

    return {
      feeIncome,
      otherIncome,
      loansTaken,
      loansRepaid,
      salaryExpense,
      schoolExpense,
      totalIncome,
      totalExpense,
      netBalance,
      cashBalance,
      bankBalance,
      cashSharePct,
      bankSharePct,
      outstandingLoans,
      profitMarginPct,
      expenseRatioPct,
      thisMonthIncome,
      thisMonthExpense,
      thisMonthIncDelta,
      avgMonthlyIncome,
      avgMonthlyExpense,
      runwayMonths,
      bestSavingsMonth,
      highestExpenseMonth,
      largestSingleIncome,
      largestSingleExpense,
      monthlySeries,
      cumulativeSeries,
      topExpenses,
      top5ExpenseTotal,
      score,
      scoreGradeHi,
      scoreGradeEn,
      recentTransactions,
      totalTransactions: scopedEntries.length,
    };
  }, [scopedEntries, extras, lang]);

  const scopeLabel =
    scope === 'CURRENT_SESSION'
      ? lang === 'hi'
        ? 'सिर्फ चालू सत्र'
        : 'Current Session Only'
      : scope === 'ALL_SESSIONS'
      ? lang === 'hi'
        ? 'सभी सत्र'
        : 'All Sessions'
      : scope === 'CURRENT_MONTH'
      ? lang === 'hi'
        ? 'चालू माह'
        : 'Current Month'
      : lang === 'hi'
      ? 'पिछले 6 माह'
      : 'Last 6 Months';

  const handlePrintDashboard = () => {
    if (!reportRef.current) return;
    printElementWithStyles(
      reportRef.current,
      `MMPS_Financial_Performance_Overview_${todayIso()}`,
      { orientation: 'LANDSCAPE', marginPreset: 'TIGHT', fontScale: 'NORMAL' }
    );
  };

  const handleDownloadPdf = async () => {
    if (!reportRef.current || savingPdf) return;
    setSavingPdf(true);
    try {
      await saveElementToPdf(
        reportRef.current,
        `MMPS_Financial_Performance_Overview_${todayIso()}`,
        { orientation: 'LANDSCAPE', marginPreset: 'TIGHT', fontScale: 'NORMAL' }
      );
    } finally {
      setSavingPdf(false);
    }
  };

  const handleDownloadJpeg = async () => {
    if (!reportRef.current || savingPdf) return;
    setSavingPdf(true);
    try {
      await saveElementToJpeg(
        reportRef.current,
        `MMPS_Financial_Performance_Overview_${todayIso()}`,
        { orientation: 'LANDSCAPE', marginPreset: 'TIGHT', fontScale: 'NORMAL' }
      );
    } finally {
      setSavingPdf(false);
    }
  };

  // Monthly Trend SVG geometry
  const trendChart = useMemo(() => {
    const W = 680;
    const H = 250;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = analytics.monthlySeries.flatMap((m) => [m.income, m.expense, m.net, 0]);
    const rawMax = Math.max(...vals, 10000);
    const rawMin = Math.min(...vals, 0);
    const maxVal = Math.ceil(rawMax / 50000) * 50000 || 100000;
    const minVal = rawMin < 0 ? Math.floor(rawMin / 50000) * 50000 : 0;
    const span = Math.max(1, maxVal - minVal);

    const yFor = (v: number) => padT + ((maxVal - v) / span) * plotH;
    const zeroY = yFor(0);

    const ticks: number[] = [];
    const tickCount = 5;
    for (let i = 0; i <= tickCount; i++) {
      ticks.push(minVal + (span * i) / tickCount);
    }

    const n = Math.max(1, analytics.monthlySeries.length);
    const stepX = plotW / n;
    const points = analytics.monthlySeries.map((m, idx) => {
      const cx = padL + stepX * idx + stepX / 2;
      return {
        ...m,
        label: formatMonthLabel(m.ym),
        cx,
        incY: yFor(m.income),
        expY: yFor(m.expense),
        netY: yFor(m.net),
      };
    });

    const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const midX = (p0.x + p1.x) / 2;
        d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
      }
      return d;
    };

    const netPath = buildSmoothPath(points.map((p) => ({ x: p.cx, y: p.netY })));
    const incPath = buildSmoothPath(points.map((p) => ({ x: p.cx, y: p.incY })));
    const expPath = buildSmoothPath(points.map((p) => ({ x: p.cx, y: p.expY })));

    return { W, H, padL, padR, padT, padB, plotW, plotH, zeroY, ticks, yFor, points, stepX, netPath, incPath, expPath };
  }, [analytics.monthlySeries]);

  // Cumulative Balance SVG geometry
  const cumChart = useMemo(() => {
    const W = 320;
    const H = 195;
    const padL = 48;
    const padR = 14;
    const padT = 14;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = analytics.cumulativeSeries.map((c) => c.balance).concat([0]);
    const rawMax = Math.max(...vals, 10000);
    const rawMin = Math.min(...vals, 0);
    const maxVal = Math.ceil(rawMax / 50000) * 50000 || 50000;
    const minVal = rawMin < 0 ? Math.floor(rawMin / 50000) * 50000 : 0;
    const span = Math.max(1, maxVal - minVal);
    const yFor = (v: number) => padT + ((maxVal - v) / span) * plotH;
    const zeroY = yFor(0);

    const n = Math.max(1, analytics.cumulativeSeries.length);
    const pts = analytics.cumulativeSeries.map((c, i) => ({
      ...c,
      x: padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW),
      y: yFor(c.balance),
    }));

    let linePath = '';
    if (pts.length > 0) {
      linePath = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const mx = (p0.x + p1.x) / 2;
        linePath += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
    }
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x} ${zeroY} L ${pts[0].x} ${zeroY} Z`
        : '';

    const ticks = [minVal, minVal + span * 0.25, minVal + span * 0.5, minVal + span * 0.75, maxVal];
    return { W, H, padL, padR, padT, padB, plotW, plotH, zeroY, yFor, pts, linePath, areaPath, ticks };
  }, [analytics.cumulativeSeries]);

  // Semi-circular Gauge arc calculation
  const gaugeRadius = 44;
  const gaugeSemiCirc = Math.PI * gaugeRadius;
  const gaugeFill = (analytics.score / 100) * gaugeSemiCirc;
  const gaugeColor =
    analytics.score >= 80 ? '#15803d' : analytics.score >= 60 ? '#d97706' : '#dc2626';

  const topExpenseCat = analytics.topExpenses[0];

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#f1f5f9] overflow-y-auto p-3 sm:p-4'
          : 'space-y-3'
      }
    >
      <div ref={reportRef} className="space-y-3 bg-[#f1f5f9] rounded-2xl p-2.5 sm:p-3 border border-slate-300 shadow-sm">
        {/* =================================================================
            TOP DARK NAVY HEADER BAR (Exact Screenshot 1 Design)
            ================================================================= */}
        <div className="rounded-xl bg-gradient-to-r from-[#17253b] via-[#1f324f] to-[#17253b] text-white px-3.5 py-2.5 shadow-md flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHub}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-extrabold text-white cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-300 shrink-0" />
                <h2 className="text-sm sm:text-base font-black tracking-wide truncate">
                  {lang === 'hi'
                    ? 'त्वरित वित्तीय प्रदर्शन अवलोकन'
                    : 'Quick Financial Performance Overview'}
                </h2>
              </div>
              <p className="text-[11px] font-semibold text-amber-200/90 truncate">
                {lang === 'hi' ? 'शैक्षणिक सत्र:' : 'Academic Session:'} {activeSession} | {schoolName} ({scopeLabel})
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 bg-slate-900/50 border border-white/20 rounded-lg px-2.5 py-1">
              <Filter className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[11px] font-bold text-slate-200 hidden sm:inline whitespace-nowrap">
                {lang === 'hi' ? 'अवलोकन आधार:' : 'Scope:'}
              </span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as ScopeMode)}
                className="bg-white text-slate-900 text-xs font-extrabold rounded-md px-2 py-1 focus:outline-none cursor-pointer"
              >
                <option value="CURRENT_SESSION">
                  {lang === 'hi' ? 'सिर्फ चालू सत्र (Current Session Only)' : 'Current Session Only'}
                </option>
                <option value="ALL_SESSIONS">
                  {lang === 'hi' ? 'सभी सत्र (All Sessions)' : 'All Sessions'}
                </option>
                <option value="LAST_6_MONTHS">
                  {lang === 'hi' ? 'पिछले 6 माह (Last 6 Months)' : 'Last 6 Months'}
                </option>
                <option value="CURRENT_MONTH">
                  {lang === 'hi' ? 'चालू माह (Current Month)' : 'Current Month'}
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenDetailedLedger}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-xs transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'विस्तृत लेजर देखें' : 'View Detailed Ledger'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintDashboard}
              title={lang === 'hi' ? 'वित्तीय रिपोर्ट प्रिंट करें' : 'Print Financial Overview'}
              className="p-2 rounded-lg bg-white/12 hover:bg-white/25 border border-white/20 text-white cursor-pointer transition"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={savingPdf}
              title={lang === 'hi' ? 'PDF डाउनलोड करें' : 'Download PDF Report'}
              className="p-2 rounded-lg bg-emerald-500/85 hover:bg-emerald-500 border border-emerald-300/60 text-white cursor-pointer transition disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownloadJpeg}
              disabled={savingPdf}
              title={lang === 'hi' ? 'HD JPEG फोटो डाउनलोड करें' : 'Download HD JPEG Image'}
              className="p-2 rounded-lg bg-amber-500/85 hover:bg-amber-500 border border-amber-300/60 text-white cursor-pointer transition disabled:opacity-60"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen View'}
              className="p-2 rounded-lg bg-white/12 hover:bg-white/25 border border-white/20 text-white cursor-pointer transition"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* =================================================================
            8 TOP KPI STRIP CARDS (Exact Screenshot 1 Bottom-Accent Strip)
            ================================================================= */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
          {/* 1. Total Income */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#15803d] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Wallet className="w-3 h-3 text-[#15803d] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'कुल नामे (आय / आवक)' : 'Total Income'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#15803d] mt-1 truncate">
              {formatCurrencyExact(analytics.totalIncome)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? 'इस माह' : 'Month'} {formatCurrencyExact(analytics.thisMonthIncome)}{' '}
              {analytics.thisMonthIncDelta !== 0 && (
                <span className={analytics.thisMonthIncDelta > 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                  {analytics.thisMonthIncDelta > 0 ? '▲' : '▼'}
                  {Math.abs(analytics.thisMonthIncDelta)}%
                </span>
              )}
            </div>
          </div>

          {/* 2. Total Expense */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#991b1b] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <BarChart3 className="w-3 h-3 text-[#991b1b] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'कुल जमा (खर्च / जावक)' : 'Total Expense'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#991b1b] mt-1 truncate">
              {formatCurrencyExact(analytics.totalExpense)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? 'इस माह' : 'Month'} {formatCurrencyExact(analytics.thisMonthExpense)}
            </div>
          </div>

          {/* 3. Net Balance */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#1e3a5f] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <TrendingUp className="w-3 h-3 text-[#1e3a5f] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'शुद्ध शेष (बचत)' : 'Net Balance'}</span>
            </div>
            <div
              className={`text-sm sm:text-base font-black font-mono tabular-nums mt-1 truncate ${
                analytics.netBalance >= 0 ? 'text-[#1e3a5f]' : 'text-rose-700'
              }`}
            >
              {formatCurrencyExact(analytics.netBalance)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
              {lang === 'hi' ? 'कुल आय - कुल खर्च' : 'Income - Expense'}
            </div>
          </div>

          {/* 4. Profit Margin */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#d97706] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Percent className="w-3 h-3 text-[#d97706] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'लाभ मार्जिन' : 'Profit Margin'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#d97706] mt-1 truncate">
              {analytics.profitMarginPct.toFixed(2)}%
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? 'खर्च अनुपात' : 'Expense Ratio'} {analytics.expenseRatioPct.toFixed(1)}%
            </div>
          </div>

          {/* 5. Cash in Hand */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#0f766e] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Wallet className="w-3 h-3 text-[#0f766e] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'नकद शेष (Cash in Hand)' : 'Cash in Hand'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#0f766e] mt-1 truncate">
              {formatCurrencyExact(analytics.cashBalance)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? `कुल शेष का ${analytics.cashSharePct}%` : `${analytics.cashSharePct}% of total`}
            </div>
          </div>

          {/* 6. Bank Balance */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#2563eb] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Building2 className="w-3 h-3 text-[#2563eb] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'बैंक शेष (Bank)' : 'Bank Balance'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#2563eb] mt-1 truncate">
              {formatCurrencyExact(analytics.bankBalance)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? `कुल शेष का ${analytics.bankSharePct}%` : `${analytics.bankSharePct}% of total`}
            </div>
          </div>

          {/* 7. Outstanding Loan */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#7c3aed] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Landmark className="w-3 h-3 text-[#7c3aed] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'बकाया लोन' : 'Outstanding Loan'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#7c3aed] mt-1 truncate">
              {formatCurrencyExact(analytics.outstandingLoans)}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi'
                ? `लिया ${formatShortInr(analytics.loansTaken)} - चुकाया ${formatShortInr(analytics.loansRepaid)}`
                : `Taken ${formatShortInr(analytics.loansTaken)} - Paid ${formatShortInr(analytics.loansRepaid)}`}
            </div>
          </div>

          {/* 8. Runway Months */}
          <div className="bg-white rounded-xl border border-slate-200 border-b-[3px] border-b-[#0284c7] px-3 py-2.5 shadow-2xs">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-600 truncate">
              <Hourglass className="w-3 h-3 text-[#0284c7] shrink-0" />
              <span className="truncate">{lang === 'hi' ? 'शेष कितने माह चलेगा' : 'Cash Runway'}</span>
            </div>
            <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#0369a1] mt-1 truncate">
              {analytics.runwayMonths.toFixed(1)} {lang === 'hi' ? 'माह' : 'mos'}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {lang === 'hi' ? 'औसत मासिक खर्च' : 'Avg Exp'} {formatShortInr(analytics.avgMonthlyExpense)}
            </div>
          </div>
        </div>

        {/* =================================================================
            MAIN 12-COLUMN ANALYTICS BENTO GRID (Matches Screenshot 1)
            ================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          {/* LEFT PANEL (3 COLS): वित्तीय विश्लेषण और सुझाव (School Owner's Guide) */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between overflow-hidden">
            <div>
              <div className="px-3.5 py-2.5 border-b-2 border-amber-400 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-xs sm:text-[13px] font-black text-slate-900 truncate">
                  {lang === 'hi'
                    ? "वित्तीय विश्लेषण और सुझाव (School Owner's Guide)"
                    : "Financial Analysis & School Owner's Guide"}
                </h3>
              </div>

              <div className="p-3.5 space-y-3">
                {/* Semi-Circular Health Score Gauge */}
                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <svg width="104" height="62" viewBox="0 0 104 62" className="shrink-0">
                    <path
                      d="M 10 54 A 42 42 0 0 1 94 54"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 10 54 A 42 42 0 0 1 94 54"
                      fill="none"
                      stroke={gaugeColor}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${gaugeFill} ${gaugeSemiCirc}`}
                    />
                  </svg>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black font-mono tabular-nums" style={{ color: gaugeColor }}>
                        {analytics.score}
                      </span>
                      <span className="text-xs font-bold text-slate-400">/100</span>
                    </div>
                    <div className="text-xs font-black" style={{ color: gaugeColor }}>
                      {lang === 'hi' ? analytics.scoreGradeHi : analytics.scoreGradeEn}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 leading-tight">
                      {lang === 'hi' ? 'वित्तीय स्वास्थ्य स्कोर (संकेतात्मक)' : 'Financial Health Index'}
                    </div>
                  </div>
                </div>

                {/* Insight Card 1: Profit Margin Performance */}
                <div className="rounded-xl bg-emerald-50/90 border border-emerald-200 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
                    <Rocket className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      {analytics.profitMarginPct >= 25
                        ? lang === 'hi'
                          ? 'उत्कृष्ट प्रदर्शन'
                          : 'Strong Performance'
                        : analytics.profitMarginPct >= 0
                        ? lang === 'hi'
                          ? 'संतुलित स्थिति'
                          : 'Balanced Position'
                        : lang === 'hi'
                        ? 'खर्च अधिक है'
                        : 'Expense Exceeds Income'}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-700 leading-relaxed">
                    {lang === 'hi'
                      ? `लाभ मार्जिन ${analytics.profitMarginPct.toFixed(2)}% है! ${
                          analytics.profitMarginPct >= 25
                            ? 'यह मजबूत वित्तीय स्वास्थ्य को दर्शाता है।'
                            : 'बकाया फीस संग्रह बढ़ाकर बचत और मजबूत की जा सकती है।'
                        }`
                      : `Profit margin is ${analytics.profitMarginPct.toFixed(2)}%, reflecting ${
                          analytics.profitMarginPct >= 25 ? 'healthy financial reserves.' : 'room to improve collection.'
                        }`}
                  </p>
                  <p className="text-[10.5px] font-bold text-emerald-800 pt-0.5">
                    › {lang === 'hi'
                      ? 'सुझाव: इस प्रदर्शन को बनाए रखने के लिए खर्चों की नियमित समीक्षा करें।'
                      : 'Tip: Review recurring expenses monthly to sustain healthy cash reserves.'}
                  </p>
                </div>

                {/* Insight Card 2: Top Expense Observation */}
                <div className="rounded-xl bg-sky-50/90 border border-sky-200 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-sky-900">
                    <Lightbulb className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                    <span>{lang === 'hi' ? 'मुख्य खर्च अवलोकन' : 'Primary Expense Insight'}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-700 leading-relaxed">
                    {topExpenseCat
                      ? lang === 'hi'
                        ? `सबसे बड़ा खर्च "${topExpenseCat.name}" (${topExpenseCat.pct.toFixed(2)}%) है।`
                        : `Largest expense category is "${topExpenseCat.name}" (${topExpenseCat.pct.toFixed(2)}%).`
                      : lang === 'hi'
                      ? 'अभी इस अवधि में कोई बड़ा खर्च दर्ज नहीं है।'
                      : 'No major expenses recorded in this period.'}
                  </p>
                  <p className="text-[10.5px] font-bold text-sky-800 pt-0.5">
                    › {lang === 'hi'
                      ? 'कार्रवाई: इस श्रेणी के खर्चों की लागत-प्रभावशीलता की जांच करें।'
                      : 'Action: Audit this category periodically for cost efficiency.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom 6-Stat Mini Summary Grid inside Left Panel */}
            <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500">
                  {lang === 'hi' ? 'कुल लेन-देन' : 'Total Entries'}
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-slate-900 mt-0.5">
                  {analytics.totalTransactions}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500">
                  {lang === 'hi' ? 'औसत मासिक आय' : 'Avg Monthly Inc'}
                </div>
                <div className="text-xs font-black font-mono tabular-nums text-emerald-700 mt-0.5 truncate">
                  {formatCurrencyExact(analytics.avgMonthlyIncome)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500 truncate">
                  {lang === 'hi' ? 'सबसे अधिक बचत वाला माह' : 'Best Savings Month'}
                </div>
                <div className="text-[11px] font-black font-mono tabular-nums text-emerald-800 mt-0.5 truncate">
                  {analytics.bestSavingsMonth
                    ? `${analytics.bestSavingsMonth.label} · ${formatShortInr(analytics.bestSavingsMonth.value)}`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500 truncate">
                  {lang === 'hi' ? 'सबसे अधिक खर्च वाला माह' : 'Peak Expense Month'}
                </div>
                <div className="text-[11px] font-black font-mono tabular-nums text-rose-800 mt-0.5 truncate">
                  {analytics.highestExpenseMonth
                    ? `${analytics.highestExpenseMonth.label} · ${formatShortInr(analytics.highestExpenseMonth.value)}`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500 truncate">
                  {lang === 'hi' ? 'सबसे बड़ी एकल आय' : 'Largest Income'}
                </div>
                <div className="text-xs font-black font-mono tabular-nums text-emerald-700 mt-0.5 truncate">
                  {formatCurrencyExact(analytics.largestSingleIncome)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                <div className="text-[10px] font-bold text-slate-500 truncate">
                  {lang === 'hi' ? 'सबसे बड़ा एकल खर्च' : 'Largest Expense'}
                </div>
                <div className="text-xs font-black font-mono tabular-nums text-rose-700 mt-0.5 truncate">
                  {formatCurrencyExact(analytics.largestSingleExpense)}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 9 COLUMNS: Upper (Trend 6 + Top 5 Expenses 3) & Lower (Cumulative 3 + Dual Donuts 3 + Recent Tx 3) */}
          <div className="lg:col-span-9 flex flex-col gap-3">
            {/* UPPER ROW */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
              {/* CENTER-TOP (8/12): मासिक आय और व्यय रुझान */}
              <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b-2 border-amber-400 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-700" />
                    <h3 className="text-xs sm:text-[13px] font-black text-slate-900">
                      {lang === 'hi' ? 'मासिक आय और व्यय रुझान' : 'Monthly Income & Expense Trend'}
                    </h3>
                  </div>

                  {/* Bar / Line Switcher */}
                  <div className="no-print inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 p-0.5 gap-0.5">
                    <button
                      type="button"
                      onClick={() => setChartType('BAR')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                        chartType === 'BAR'
                          ? 'bg-[#17253b] text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {lang === 'hi' ? 'बार' : 'Bar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartType('LINE')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                        chartType === 'LINE'
                          ? 'bg-[#17253b] text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {lang === 'hi' ? 'लाइन' : 'Line'}
                    </button>
                  </div>
                </div>

                {/* Legend */}
                <div className="px-4 pt-2.5 flex flex-wrap items-center justify-end gap-4 text-[11px] font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#17365d]" />
                    <span>{lang === 'hi' ? 'शुद्ध बचत (Net)' : 'Net Savings'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#15803d]" />
                    <span>{lang === 'hi' ? 'कुल आय (Income)' : 'Income'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#8f1d1d]" />
                    <span>{lang === 'hi' ? 'कुल खर्च (Expense)' : 'Expense'}</span>
                  </span>
                </div>

                {/* Interactive SVG Combo Chart */}
                <div className="relative px-2 pb-2 flex-1 flex items-center">
                  <svg
                    viewBox={`0 0 ${trendChart.W} ${trendChart.H}`}
                    className="w-full h-[230px] overflow-visible select-none"
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                  >
                    {/* Horizontal grid lines + Y labels */}
                    {trendChart.ticks.map((tk, i) => {
                      const y = trendChart.yFor(tk);
                      const isZero = Math.abs(tk) < 1;
                      return (
                        <g key={i}>
                          <line
                            x1={trendChart.padL}
                            x2={trendChart.W - trendChart.padR}
                            y1={y}
                            y2={y}
                            stroke={isZero ? '#94a3b8' : '#e2e8f0'}
                            strokeWidth={isZero ? 1.2 : 0.8}
                            strokeDasharray={isZero ? undefined : '3 3'}
                          />
                          <text
                            x={trendChart.padL - 8}
                            y={y + 3.5}
                            textAnchor="end"
                            fontSize="10"
                            fontFamily="monospace"
                            fontWeight="700"
                            fill="#64748b"
                          >
                            {formatShortInr(tk)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bars or Lines */}
                    {chartType === 'BAR' ? (
                      <>
                        {trendChart.points.map((p, idx) => {
                          const barW = Math.min(20, Math.max(10, trendChart.stepX * 0.28));
                          const incTop = Math.min(p.incY, trendChart.zeroY);
                          const incH = Math.max(p.income > 0 ? 3 : 0, Math.abs(trendChart.zeroY - p.incY));
                          const expTop = Math.min(p.expY, trendChart.zeroY);
                          const expH = Math.max(p.expense > 0 ? 3 : 0, Math.abs(trendChart.zeroY - p.expY));
                          return (
                            <g key={p.ym}>
                              {incH > 0 && (
                                <rect
                                  x={p.cx - barW - 1}
                                  y={incTop}
                                  width={barW}
                                  height={incH}
                                  rx="3"
                                  fill="#15803d"
                                  opacity={hoveredMonthIdx === null || hoveredMonthIdx === idx ? 0.95 : 0.45}
                                />
                              )}
                              {expH > 0 && (
                                <rect
                                  x={p.cx + 1}
                                  y={expTop}
                                  width={barW}
                                  height={expH}
                                  rx="3"
                                  fill="#8f1d1d"
                                  opacity={hoveredMonthIdx === null || hoveredMonthIdx === idx ? 0.95 : 0.45}
                                />
                              )}
                            </g>
                          );
                        })}
                        {/* Net savings curve over bars */}
                        <path
                          d={trendChart.netPath}
                          fill="none"
                          stroke="#17365d"
                          strokeWidth="2.4"
                        />
                      </>
                    ) : (
                      <>
                        <path d={trendChart.incPath} fill="none" stroke="#15803d" strokeWidth="2.5" />
                        <path d={trendChart.expPath} fill="none" stroke="#8f1d1d" strokeWidth="2.5" />
                        <path d={trendChart.netPath} fill="none" stroke="#17365d" strokeWidth="2.6" strokeDasharray="5 3" />
                      </>
                    )}

                    {/* Interactive Dots & Hover Hit Areas */}
                    {trendChart.points.map((p, idx) => (
                      <g
                        key={`pt_${p.ym}`}
                        onMouseEnter={() => setHoveredMonthIdx(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={p.cx - trendChart.stepX / 2}
                          y={trendChart.padT}
                          width={trendChart.stepX}
                          height={trendChart.plotH}
                          fill="transparent"
                        />
                        <circle
                          cx={p.cx}
                          cy={p.netY}
                          r={hoveredMonthIdx === idx ? 5.5 : 3.8}
                          fill="#17365d"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                        <text
                          x={p.cx}
                          y={trendChart.H - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill={hoveredMonthIdx === idx ? '#0f172a' : '#64748b'}
                        >
                          {p.label}
                        </text>
                      </g>
                    ))}
                  </svg>

                  {/* Crisp Dark Floating Hover Tooltip (Exact Screenshot 1 style) */}
                  {hoveredMonthIdx !== null && trendChart.points[hoveredMonthIdx] && (() => {
                    const hp = trendChart.points[hoveredMonthIdx];
                    const leftPct = Math.min(68, Math.max(8, (hp.cx / trendChart.W) * 100 - 14));
                    return (
                      <div
                        className="pointer-events-none absolute top-6 z-20 rounded-lg bg-slate-900/95 text-white px-3 py-2 shadow-xl border border-slate-700 text-[11px] space-y-1 min-w-[205px]"
                        style={{ left: `${leftPct}%` }}
                      >
                        <div className="font-black text-amber-300 border-b border-white/15 pb-1">
                          {hp.label}
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-slate-200">
                            <span className="w-2.5 h-2.5 rounded-xs bg-[#3b82f6]" />
                            {lang === 'hi' ? 'शुद्ध बचत (Net):' : 'Net:'}
                          </span>
                          <span className="font-mono tabular-nums font-black">
                            {formatCurrencyExact(hp.net)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-slate-200">
                            <span className="w-2.5 h-2.5 rounded-xs bg-[#22c55e]" />
                            {lang === 'hi' ? 'कुल आय (Income):' : 'Income:'}
                          </span>
                          <span className="font-mono tabular-nums font-black text-emerald-300">
                            {formatCurrencyExact(hp.income)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-slate-200">
                            <span className="w-2.5 h-2.5 rounded-xs bg-[#ef4444]" />
                            {lang === 'hi' ? 'कुल खर्च (Expense):' : 'Expense:'}
                          </span>
                          <span className="font-mono tabular-nums font-black text-rose-300">
                            {formatCurrencyExact(hp.expense)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* RIGHT-TOP (4/12): शीर्ष 5 खर्च मदें (Top 5 Expense Categories) */}
              <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b-2 border-amber-400 flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-[#8f1d1d]" />
                  <h3 className="text-xs sm:text-[13px] font-black text-slate-900">
                    {lang === 'hi' ? 'शीर्ष 5 खर्च मदें' : 'Top 5 Expense Categories'}
                  </h3>
                </div>

                <div className="p-3.5 flex-1 flex items-center justify-center gap-4">
                  <DonutSvgChart
                    slices={analytics.topExpenses.map((e) => ({
                      label: e.name,
                      value: e.value,
                      color: e.color,
                    }))}
                    size={146}
                    thickness={24}
                    centerTop={formatShortInr(analytics.top5ExpenseTotal)}
                    centerBottom={lang === 'hi' ? 'शीर्ष 5 खर्च' : 'Top 5 Exp'}
                  />

                  <div className="flex-1 min-w-0 space-y-2">
                    {analytics.topExpenses.map((item) => (
                      <div key={item.name} className="flex items-start gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-slate-800 truncate" title={item.name}>
                            {item.name}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums font-bold text-slate-500">
                            {formatShortInr(item.value)} · {item.pct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    ))}
                    {analytics.topExpenses.length === 0 && (
                      <div className="text-xs font-semibold text-slate-400">
                        {lang === 'hi' ? 'अभी कोई खर्च मद नहीं' : 'No expenses yet'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* LOWER ROW: 3 EQUAL PANELS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* BOTTOM-LEFT: संचित शेष का रुझान (Cumulative Balance) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b-2 border-amber-400 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#17365d]" />
                  <h3 className="text-xs font-black text-slate-900 truncate">
                    {lang === 'hi' ? 'संचित शेष का रुझान (Cumulative Balance)' : 'Cumulative Balance Trend'}
                  </h3>
                </div>
                <div className="relative p-2 flex-1 flex items-center">
                  <svg
                    viewBox={`0 0 ${cumChart.W} ${cumChart.H}`}
                    className="w-full h-[185px] overflow-visible select-none"
                    onMouseLeave={() => setHoveredCumIdx(null)}
                  >
                    <defs>
                      <linearGradient id="mmpsCumGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#1e3a5f" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {cumChart.ticks.map((tk, i) => {
                      const y = cumChart.yFor(tk);
                      return (
                        <g key={i}>
                          <line
                            x1={cumChart.padL}
                            x2={cumChart.W - cumChart.padR}
                            y1={y}
                            y2={y}
                            stroke="#e2e8f0"
                            strokeWidth="0.8"
                          />
                          <text
                            x={cumChart.padL - 6}
                            y={y + 3}
                            textAnchor="end"
                            fontSize="9"
                            fontFamily="monospace"
                            fontWeight="700"
                            fill="#64748b"
                          >
                            {formatShortInr(tk)}
                          </text>
                        </g>
                      );
                    })}
                    {cumChart.areaPath && <path d={cumChart.areaPath} fill="url(#mmpsCumGrad)" />}
                    {cumChart.linePath && (
                      <path d={cumChart.linePath} fill="none" stroke="#1e3a5f" strokeWidth="2.2" />
                    )}
                    {cumChart.pts.map((pt, idx) => (
                      <g
                        key={pt.ym}
                        onMouseEnter={() => setHoveredCumIdx(idx)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={hoveredCumIdx === idx ? 4.8 : 3.2}
                          fill={pt.balance < 0 ? '#991b1b' : '#ffffff'}
                          stroke={pt.balance < 0 ? '#991b1b' : '#1e3a5f'}
                          strokeWidth="2"
                        />
                        {(idx === 0 || idx === cumChart.pts.length - 1 || idx % 2 === 0) && (
                          <text
                            x={pt.x}
                            y={cumChart.H - 8}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="700"
                            fill="#64748b"
                          >
                            {pt.label}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                  {hoveredCumIdx !== null && cumChart.pts[hoveredCumIdx] && (
                    <div className="pointer-events-none absolute top-2 right-2 rounded-lg bg-slate-900/95 text-white px-2.5 py-1.5 text-[10.5px] font-bold shadow-lg">
                      <div className="text-amber-300">{cumChart.pts[hoveredCumIdx].label}</div>
                      <div className="font-mono tabular-nums">
                        {formatCurrencyExact(cumChart.pts[hoveredCumIdx].balance)}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* BOTTOM-CENTER: आय के स्रोत और खर्च के प्रकार (Dual Donuts) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b-2 border-amber-400 flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-amber-600" />
                  <h3 className="text-xs font-black text-slate-900 truncate">
                    {lang === 'hi' ? 'आय के स्रोत और खर्च के प्रकार' : 'Income Sources & Expense Types'}
                  </h3>
                </div>
                <div className="p-3 flex-1 grid grid-cols-2 gap-2 items-center">
                  {/* Income Sources Donut */}
                  <div className="flex flex-col items-center">
                    <div className="text-[11px] font-extrabold text-emerald-800 mb-1.5">
                      {lang === 'hi' ? 'आय के स्रोत' : 'Income Sources'}
                    </div>
                    <DonutSvgChart
                      slices={[
                        { label: lang === 'hi' ? 'फीस संग्रह' : 'Fees', value: analytics.feeIncome, color: '#15803d' },
                        { label: lang === 'hi' ? 'विविध आय' : 'Other Income', value: analytics.otherIncome, color: '#0d9488' },
                        { label: lang === 'hi' ? 'लोन प्राप्ति' : 'Loans', value: analytics.loansTaken, color: '#7c3aed' },
                      ]}
                      size={112}
                      thickness={19}
                      centerTop={formatShortInr(analytics.totalIncome)}
                      centerBottom={lang === 'hi' ? 'कुल आय' : 'Total Inc'}
                    />
                    <div className="mt-2 flex flex-wrap justify-center gap-x-2.5 gap-y-0.5 text-[9.5px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#15803d]" />
                        {lang === 'hi' ? 'फीस संग्रह' : 'Fees'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#0d9488]" />
                        {lang === 'hi' ? 'विविध आय' : 'Misc'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#7c3aed]" />
                        {lang === 'hi' ? 'लोन' : 'Loan'}
                      </span>
                    </div>
                  </div>

                  {/* Expense Types Donut */}
                  <div className="flex flex-col items-center">
                    <div className="text-[11px] font-extrabold text-rose-900 mb-1.5">
                      {lang === 'hi' ? 'खर्च के प्रकार' : 'Expense Types'}
                    </div>
                    <DonutSvgChart
                      slices={[
                        { label: lang === 'hi' ? 'सामान्य खर्च' : 'General Exp', value: analytics.schoolExpense, color: '#8f1d1d' },
                        { label: lang === 'hi' ? 'वेतन' : 'Salary', value: analytics.salaryExpense, color: '#d97706' },
                        { label: lang === 'hi' ? 'लोन किस्त' : 'Loan EMI', value: analytics.loansRepaid, color: '#475569' },
                      ]}
                      size={112}
                      thickness={19}
                      centerTop={formatShortInr(analytics.totalExpense)}
                      centerBottom={lang === 'hi' ? 'कुल खर्च' : 'Total Exp'}
                    />
                    <div className="mt-2 flex flex-wrap justify-center gap-x-2.5 gap-y-0.5 text-[9.5px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#8f1d1d]" />
                        {lang === 'hi' ? 'सामान्य खर्च' : 'General'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#d97706]" />
                        {lang === 'hi' ? 'वेतन' : 'Salary'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-xs bg-[#475569]" />
                        {lang === 'hi' ? 'लोन किस्त' : 'EMI'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM-RIGHT: हाल के लेन-देन (Recent Transactions Table) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b-2 border-amber-400 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Clock className="w-4 h-4 text-slate-700 shrink-0" />
                    <h3 className="text-xs font-black text-slate-900 truncate">
                      {lang === 'hi' ? 'हाल के लेन-देन' : 'Recent Transactions'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenDetailedLedger}
                    className="no-print text-[11px] font-extrabold text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'hi' ? 'सभी देखें →' : 'View All →'}
                  </button>
                </div>

                <div className="overflow-y-auto max-h-[215px]">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-1.5 px-2 text-left font-extrabold">
                          {lang === 'hi' ? 'तारीख' : 'Date'}
                        </th>
                        <th className="py-1.5 px-2 text-left font-extrabold">
                          {lang === 'hi' ? 'विवरण' : 'Particulars'}
                        </th>
                        <th className="py-1.5 px-2 text-right font-extrabold">
                          {lang === 'hi' ? 'राशि' : 'Amount'}
                        </th>
                        <th className="py-1.5 px-2 text-center font-extrabold">
                          {lang === 'hi' ? 'मोड' : 'Mode'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.recentTransactions.map((tx) => (
                        <tr
                          key={tx.id}
                          onClick={() => onOpenVoucher && onOpenVoucher(tx.id)}
                          className="hover:bg-amber-50/70 cursor-pointer transition-colors"
                        >
                          <td className="py-1.5 px-2 font-mono tabular-nums text-[10px] text-slate-500 whitespace-nowrap">
                            {formatDateDMYShort(tx.date)}
                          </td>
                          <td className="py-1.5 px-2 font-bold text-slate-800 max-w-[120px] truncate" title={tx.title}>
                            {tx.source === 'FEE'
                              ? lang === 'hi'
                                ? 'फीस संग्रह'
                                : 'Fee Collection'
                              : tx.title}
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-mono tabular-nums font-black whitespace-nowrap ${
                              tx.flow === 'INCOME' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {tx.flow === 'INCOME' ? '+' : '-'}
                            {formatCurrencyExact(tx.amount)}
                          </td>
                          <td className="py-1.5 px-2 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                tx.paymentMode === 'CASH'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-blue-50 text-blue-800 border border-blue-200'
                              }`}
                            >
                              {formatModeLabel(tx.paymentMode, lang)}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {analytics.recentTransactions.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-xs text-slate-400 font-semibold">
                            {lang === 'hi'
                              ? 'इस अवधि में कोई लेन-देन उपलब्ध नहीं है'
                              : 'No transactions in selected scope'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
