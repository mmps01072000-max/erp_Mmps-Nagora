import { AttendanceStatus, SchoolHoliday } from '../types/erp';
import { isSundayOrHoliday } from './academicAutoGenerators';
import { exportObjectsToStyledExcel } from './styledExcelUtils';

export interface MonthDayColumn {
  day: number;
  isoDate: string;
  weekdayShort: string;
  isSunday: boolean;
  isHoliday: boolean;
  holidayLabel?: string;
  isOff: boolean;
}

export interface AttendanceRegisterRowItem {
  id: string;
  code: string;
  name: string;
  subLabel?: string;
  extraLabel?: string;
}

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const MONTH_NAMES_EN = [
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

const MONTH_NAMES_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
] as const;

export function formatMonthLabel(monthYm: string): { en: string; hi: string } {
  const [yStr, mStr] = (monthYm || '').split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) {
    return { en: monthYm, hi: monthYm };
  }
  return {
    en: `${MONTH_NAMES_EN[m - 1]} ${y}`,
    hi: `${MONTH_NAMES_HI[m - 1]} ${y}`,
  };
}

export function getMonthDayColumns(monthYm: string, holidays: SchoolHoliday[]): MonthDayColumn[] {
  const [yStr, mStr] = (monthYm || '').split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month || month < 1 || month > 12) return [];

  const totalDays = new Date(year, month, 0).getDate();
  const cols: MonthDayColumn[] = [];

  for (let d = 1; d <= totalDays; d += 1) {
    const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dt = new Date(`${isoDate}T00:00:00`);
    const weekdayShort = WEEKDAY_SHORT[dt.getDay()] || '';
    const offInfo = isSundayOrHoliday(isoDate, holidays);
    cols.push({
      day: d,
      isoDate,
      weekdayShort,
      isSunday: offInfo.isSunday,
      isHoliday: !offInfo.isSunday && Boolean(offInfo.holiday),
      holidayLabel: offInfo.holiday
        ? offInfo.holiday.titleHi || offInfo.holiday.title
        : offInfo.isSunday
        ? 'Sunday (रविवार)'
        : undefined,
      isOff: offInfo.isOff,
    });
  }

  return cols;
}

export function statusToShortCode(status?: AttendanceStatus): string {
  if (status === 'PRESENT') return 'P';
  if (status === 'ABSENT') return 'A';
  if (status === 'HALF_DAY') return 'HD';
  if (status === 'LEAVE') return 'L';
  if (status === 'LATE') return 'Lt';
  return '';
}

export function nextCycleStatus(
  current?: AttendanceStatus,
  includeHalfDay = false
): AttendanceStatus | 'CLEAR' {
  if (!current) return 'PRESENT';
  if (current === 'PRESENT') return 'ABSENT';
  if (current === 'ABSENT') return includeHalfDay ? 'HALF_DAY' : 'LEAVE';
  if (current === 'HALF_DAY') return 'LEAVE';
  if (current === 'LEAVE') return 'LATE';
  return 'CLEAR';
}

export function buildMonthlyRegisterSheetRows(params: {
  mode: 'STUDENT' | 'STAFF';
  rows: AttendanceRegisterRowItem[];
  dayCols: MonthDayColumn[];
  recordsMap: Map<string, AttendanceStatus>;
}): Record<string, string | number>[] {
  const { mode, rows, dayCols, recordsMap } = params;
  const out: Record<string, string | number>[] = [];

  const dailyPresentCounts = new Array<number>(dayCols.length).fill(0);
  const dailyAbsentCounts = new Array<number>(dayCols.length).fill(0);
  let sumPresent = 0;
  let sumHalfDay = 0;
  let sumAbsent = 0;
  let sumLeave = 0;
  let sumLate = 0;
  let sumWorking = 0;

  rows.forEach((row, idx) => {
    const rec: Record<string, string | number> =
      mode === 'STUDENT'
        ? {
            'S.No.': idx + 1,
            'Roll / Adm No': row.code,
            'Student Name': row.name,
            'Father / Class': [row.subLabel, row.extraLabel].filter(Boolean).join(' | '),
          }
        : {
            'S.No.': idx + 1,
            'Emp ID': row.code,
            'Staff / Teacher Name': row.name,
            'Designation / Phone': [row.subLabel, row.extraLabel].filter(Boolean).join(' | '),
          };

    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    let markedWorking = 0;

    dayCols.forEach((col, cIdx) => {
      const st = recordsMap.get(`${row.id}__${col.isoDate}`);
      const colKey = `${String(col.day).padStart(2, '0')} (${col.weekdayShort})`;
      if (st) {
        rec[colKey] = statusToShortCode(st);
        if (!col.isOff) {
          markedWorking += 1;
          if (st === 'PRESENT') {
            present += 1;
            dailyPresentCounts[cIdx] += 1;
          } else if (st === 'HALF_DAY') {
            halfDay += 1;
            dailyPresentCounts[cIdx] += 0.5;
          } else if (st === 'LATE') {
            late += 1;
            present += 1;
            dailyPresentCounts[cIdx] += 1;
          } else if (st === 'ABSENT') {
            absent += 1;
            dailyAbsentCounts[cIdx] += 1;
          } else if (st === 'LEAVE') {
            leave += 1;
          }
        }
      } else if (col.isSunday) {
        rec[colKey] = 'S';
      } else if (col.isHoliday) {
        rec[colKey] = 'H';
      } else {
        rec[colKey] = '-';
      }
    });

    const effectivePresent = present + halfDay * 0.5;
    const pct = markedWorking > 0 ? Math.round((effectivePresent / markedWorking) * 1000) / 10 : 0;
    rec['Present (P)'] = present;
    if (mode === 'STAFF') {
      rec['Half Day (HD)'] = halfDay;
    }
    rec['Absent (A)'] = absent;
    rec['Leave (L)'] = leave;
    rec['Late (Lt)'] = late;
    rec['Working Days'] = markedWorking;
    rec['Attendance %'] = markedWorking > 0 ? `${pct}%` : '0%';

    sumPresent += present;
    sumHalfDay += halfDay;
    sumAbsent += absent;
    sumLeave += leave;
    sumLate += late;
    sumWorking += markedWorking;

    out.push(rec);
  });

  // Daily Present Total Summary Row (like bottom of physical school attendance register)
  const totalPresentRow: Record<string, string | number> =
    mode === 'STUDENT'
      ? {
          'S.No.': '',
          'Roll / Adm No': 'TOTAL',
          'Student Name': 'Daily Present Total (दैनिक उपस्थित योग)',
          'Father / Class': `${rows.length} Students`,
        }
      : {
          'S.No.': '',
          'Emp ID': 'TOTAL',
          'Staff / Teacher Name': 'Daily Present Total (दैनिक उपस्थित योग)',
          'Designation / Phone': `${rows.length} Staff`,
        };

  dayCols.forEach((col, cIdx) => {
    const colKey = `${String(col.day).padStart(2, '0')} (${col.weekdayShort})`;
    totalPresentRow[colKey] = col.isSunday
      ? 'S'
      : col.isHoliday
      ? 'H'
      : `${dailyPresentCounts[cIdx]}P / ${dailyAbsentCounts[cIdx]}A`;
  });

  const avgPct =
    sumWorking > 0 ? Math.round(((sumPresent + sumHalfDay * 0.5) / sumWorking) * 1000) / 10 : 0;
  totalPresentRow['Present (P)'] = sumPresent;
  if (mode === 'STAFF') {
    totalPresentRow['Half Day (HD)'] = sumHalfDay;
  }
  totalPresentRow['Absent (A)'] = sumAbsent;
  totalPresentRow['Leave (L)'] = sumLeave;
  totalPresentRow['Late (Lt)'] = sumLate;
  totalPresentRow['Working Days'] = sumWorking;
  totalPresentRow['Attendance %'] = `${avgPct}%`;
  out.push(totalPresentRow);

  return out;
}

export function exportMonthlyRegisterToExcel(params: {
  fileName: string;
  sheetName: string;
  mode: 'STUDENT' | 'STAFF';
  rows: AttendanceRegisterRowItem[];
  dayCols: MonthDayColumn[];
  recordsMap: Map<string, AttendanceStatus>;
  schoolName?: string;
  schoolAddress?: string;
  sessionLabel?: string;
  monthLabel?: string;
}): void {
  const sheetRows = buildMonthlyRegisterSheetRows(params);
  const titlePrefix =
    params.mode === 'STUDENT'
      ? 'MONTHLY STUDENT ATTENDANCE REGISTER (मासिक छात्र उपस्थिति रजिस्टर)'
      : 'MONTHLY STAFF / TEACHER ATTENDANCE REGISTER (मासिक शिक्षक उपस्थिति रजिस्टर)';
  exportObjectsToStyledExcel({
    fileName: params.fileName,
    sheetName: params.sheetName.slice(0, 31),
    reportTitle: titlePrefix,
    reportSubtitle: params.monthLabel || params.sheetName,
    schoolName: params.schoolName,
    schoolAddress: params.schoolAddress,
    sessionLabel: params.sessionLabel,
    legendText:
      params.mode === 'STAFF'
        ? 'Color Key: P = Present (Green) | HD = Half Day (Purple) | A = Absent (Red) | L = Leave (Amber) | Lt = Late (Blue) | S = Sunday (Pink) | H = Holiday (Sky)'
        : 'Color Key: P = Present (Green) | A = Absent (Red) | L = Leave (Amber) | Lt = Late (Blue) | S = Sunday (Pink) | H = Holiday (Sky)',
    theme: 'EMERALD_ATTENDANCE',
    orientation: 'landscape',
    rows: sheetRows,
    isAttendanceMatrix: true,
  });
}
