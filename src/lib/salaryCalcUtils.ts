import { SalaryInstallment, SalaryRecord, Teacher, TeacherAttendanceRecord } from '../types/erp';

export const SALARY_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const ACADEMIC_SALARY_MONTHS = [
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
  'January',
  'February',
  'March',
] as const;

/**
 * Resolve 0-based month index (0 = January .. 11 = December) from month name or 1-12 string.
 */
export function resolveMonthIndex(monthName: string): number {
  const clean = (monthName || '').trim().toLowerCase();
  const byName = SALARY_MONTH_NAMES.findIndex(
    (m) => m.toLowerCase() === clean || m.toLowerCase().startsWith(clean.slice(0, 3))
  );
  if (byName >= 0) return byName;
  const num = Number(clean);
  if (Number.isInteger(num) && num >= 1 && num <= 12) return num - 1;
  return new Date().getMonth();
}

/**
 * Return exact calendar days in the specified month & year (handles leap years).
 */
export function getCalendarDaysInMonth(monthName: string, yearStr: string | number): number {
  const yearNum = Number(yearStr) || new Date().getFullYear();
  const monthIdx = resolveMonthIndex(monthName);
  return new Date(yearNum, monthIdx + 1, 0).getDate();
}

export interface MonthlySalaryCalculation {
  year: string;
  month: string;
  monthKey: string; // YYYY-MM
  daysInMonth: number;
  fixedSalary: number;
  perDaySalary: number;
  totalMarkedDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  effectiveAbsentDays: number;
  absentDates: string[];
  halfDayDates: string[];
  leaveDates: string[];
  absentDeduction: number;
  extraDeduction: number;
  totalDeductions: number;
  bonus: number;
  netPayable: number;
}

/**
 * Compute per-day salary, monthly attendance absent deduction, extra deduction, bonus, and net payable amount.
 * - Full ABSENT = 1.0 day deduction
 * - HALF_DAY = 0.5 day deduction
 * - LEAVE = 1.0 day deduction ONLY if deductLeave is true
 */
export function calculateMonthlyStaffSalary(params: {
  teacher?: Pick<Teacher, 'id' | 'name' | 'salary'> | null;
  fixedSalary: number;
  month: string;
  year: string | number;
  attendanceRecords: TeacherAttendanceRecord[];
  autoDeductAbsent?: boolean;
  deductLeave?: boolean;
  extraDeduction?: number;
  bonus?: number;
}): MonthlySalaryCalculation {
  const yearNum = Number(params.year) || new Date().getFullYear();
  const year = String(yearNum);
  const monthIdx = resolveMonthIndex(params.month);
  const month = SALARY_MONTH_NAMES[monthIdx] || params.month;
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const daysInMonth = getCalendarDaysInMonth(month, yearNum);

  const fixedSalary = Math.max(0, Number(params.fixedSalary) || 0);
  const perDaySalary = daysInMonth > 0 ? fixedSalary / daysInMonth : 0;

  // Match teacher attendance records for the exact YYYY-MM, deduplicated by date
  const byDate = new Map<string, TeacherAttendanceRecord>();
  const targetId = (params.teacher?.id || '').trim();
  const targetNameNorm = (params.teacher?.name || '').trim().toLowerCase();

  if (targetId || targetNameNorm) {
    for (const rec of params.attendanceRecords || []) {
      if (!rec?.date || !rec.date.startsWith(monthKey)) continue;
      const idMatch = Boolean(targetId && rec.teacherId === targetId);
      const nameMatch = Boolean(
        !idMatch &&
          targetNameNorm &&
          (rec.teacherName || '').trim().toLowerCase() === targetNameNorm
      );
      if (!idMatch && !nameMatch) continue;
      // Prefer direct teacherId match if both exist on same date
      const existing = byDate.get(rec.date);
      if (!existing || (idMatch && existing.teacherId !== targetId)) {
        byDate.set(rec.date, rec);
      }
    }
  }

  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  let leaveDays = 0;
  const absentDates: string[] = [];
  const halfDayDates: string[] = [];
  const leaveDates: string[] = [];

  const sortedDates = Array.from(byDate.keys()).sort();
  for (const dateIso of sortedDates) {
    const rec = byDate.get(dateIso)!;
    const dayLabel = dateIso.slice(8, 10);
    switch (rec.status) {
      case 'PRESENT':
        presentDays += 1;
        break;
      case 'LATE':
        presentDays += 1;
        lateDays += 1;
        break;
      case 'ABSENT':
        absentDays += 1;
        absentDates.push(dayLabel);
        break;
      case 'HALF_DAY':
        halfDays += 1;
        halfDayDates.push(dayLabel);
        break;
      case 'LEAVE':
        leaveDays += 1;
        leaveDates.push(dayLabel);
        break;
      default:
        break;
    }
  }

  const deductLeave = Boolean(params.deductLeave);
  const autoDeductAbsent = params.autoDeductAbsent !== false;
  const effectiveAbsentDays =
    absentDays + halfDays * 0.5 + (deductLeave ? leaveDays : 0);

  const absentDeduction = autoDeductAbsent
    ? Math.round(perDaySalary * effectiveAbsentDays)
    : 0;
  const extraDeduction = Math.max(0, Math.round(Number(params.extraDeduction) || 0));
  const bonus = Math.max(0, Math.round(Number(params.bonus) || 0));
  const totalDeductions = absentDeduction + extraDeduction;
  const netPayable = Math.max(0, Math.round(fixedSalary - totalDeductions + bonus));

  return {
    year,
    month,
    monthKey,
    daysInMonth,
    fixedSalary,
    perDaySalary,
    totalMarkedDays: sortedDates.length,
    presentDays,
    lateDays,
    absentDays,
    halfDays,
    leaveDays,
    effectiveAbsentDays,
    absentDates,
    halfDayDates,
    leaveDates,
    absentDeduction,
    extraDeduction,
    totalDeductions,
    bonus,
    netPayable,
  };
}

export interface StaffRunningBalance {
  totalEarned: number;
  totalPaid: number;
  /** Positive = Due (school owes staff); Negative = Advance (staff took extra) */
  netBalance: number;
  dueBalance: number;
  advanceBalance: number;
  slipCount: number;
}

/**
 * Compute a single slip's payable, paid, due, and advance values cleanly (backwards-compatible with legacy slips).
 */
export function getSlipSettlement(sal: {
  netPaid?: number;
  payableAmount?: number;
  dueBalance?: number;
  advanceBalance?: number;
  previousBalanceAdjusted?: number;
}) {
  const paid = Math.max(0, Math.round(Number(sal.netPaid || 0)));
  const payable =
    sal.payableAmount !== undefined
      ? Math.max(0, Math.round(Number(sal.payableAmount)))
      : paid;
  const dueBalance =
    sal.dueBalance !== undefined
      ? Math.max(0, Math.round(Number(sal.dueBalance)))
      : Math.max(0, payable - paid);
  const advanceBalance =
    sal.advanceBalance !== undefined
      ? Math.max(0, Math.round(Number(sal.advanceBalance)))
      : Math.max(0, paid - payable);
  const earnedForMonth =
    sal.payableAmount !== undefined
      ? Math.round(Number(sal.payableAmount) - Number(sal.previousBalanceAdjusted || 0))
      : paid;

  return {
    paid,
    payable,
    earnedForMonth,
    dueBalance,
    advanceBalance,
  };
}

/**
 * Compute cumulative running Due / Advance balance for a staff member across all saved salary slips.
 * Uses Σ(earnedForMonth) - Σ(paid) so adjusting a previous balance on a new slip never double-counts.
 */
export function computeStaffRunningBalance(params: {
  teacherId?: string;
  teacherName?: string;
  salaries: Array<{
    id: string;
    teacherId?: string;
    teacherName?: string;
    netPaid?: number;
    payableAmount?: number;
    previousBalanceAdjusted?: number;
    dueBalance?: number;
    advanceBalance?: number;
  }>;
  excludeSalaryId?: string | null;
}): StaffRunningBalance {
  const targetId = (params.teacherId || '').trim();
  const targetNameNorm = (params.teacherName || '').trim().toLowerCase();

  let totalEarned = 0;
  let totalPaid = 0;
  let slipCount = 0;

  for (const sal of params.salaries || []) {
    if (params.excludeSalaryId && sal.id === params.excludeSalaryId) continue;
    const idMatch = Boolean(targetId && sal.teacherId === targetId);
    const nameMatch = Boolean(
      !idMatch &&
        targetNameNorm &&
        (sal.teacherName || '').trim().toLowerCase() === targetNameNorm
    );
    if (!idMatch && !nameMatch) continue;

    const st = getSlipSettlement(sal);
    totalEarned += st.earnedForMonth;
    totalPaid += st.paid;
    slipCount += 1;
  }

  const netBalance = Math.round(totalEarned - totalPaid);
  return {
    totalEarned,
    totalPaid,
    netBalance,
    dueBalance: Math.max(0, netBalance),
    advanceBalance: Math.max(0, -netBalance),
    slipCount,
  };
}

/**
 * Return normalized installment list for a SalaryRecord.
 * Automatically wraps legacy single-payment records as Installment #1 when netPaid > 0.
 */
export function getSalaryInstallments(sal: Pick<
  SalaryRecord,
  'id' | 'netPaid' | 'paymentDate' | 'paymentMode' | 'utrNumber' | 'paymentDescription' | 'installments'
>): SalaryInstallment[] {
  if (Array.isArray(sal.installments) && sal.installments.length > 0) {
    return sal.installments;
  }
  const paid = Math.max(0, Math.round(Number(sal.netPaid || 0)));
  if (paid <= 0) return [];
  return [
    {
      id: `inst_${sal.id}_1`,
      amount: paid,
      paymentDate: sal.paymentDate || '',
      paymentMode: sal.paymentMode || 'CASH',
      utrNumber: sal.utrNumber,
      description: sal.paymentDescription,
    },
  ];
}
