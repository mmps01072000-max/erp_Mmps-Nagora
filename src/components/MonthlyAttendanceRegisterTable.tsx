import React, { useMemo } from 'react';
import { AttendanceStatus, SchoolHoliday } from '../types/erp';
import {
  AttendanceRegisterRowItem,
  formatMonthLabel,
  getMonthDayColumns,
  statusToShortCode,
} from '../lib/attendanceRegisterUtils';

export type RegisterBrushMode =
  | 'CYCLE'
  | 'PRESENT'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'LEAVE'
  | 'LATE'
  | 'CLEAR';

interface MonthlyAttendanceRegisterTableProps {
  mode: 'STUDENT' | 'STAFF';
  month: string;
  holidays: SchoolHoliday[];
  rows: AttendanceRegisterRowItem[];
  recordsMap: Map<string, AttendanceStatus>;
  /** Optional unsaved draft overrides keyed by `${rowId}__${isoDate}` */
  draftsMap?: Record<string, AttendanceStatus | 'CLEAR'>;
  /** Enable click-to-mark cells and column-header Mark All Present */
  interactive?: boolean;
  /** Currently selected date (YYYY-MM-DD) highlighted in blue */
  activeDate?: string;
  /** Current brush mode when clicking a cell in interactive mode */
  brushMode?: RegisterBrushMode;
  onCellClick?: (rowId: string, isoDate: string, effectiveStatus?: AttendanceStatus) => void;
  onMarkColumnAllPresent?: (isoDate: string) => void;
  onSelectDateColumn?: (isoDate: string) => void;
  /** Tighter font/padding for A4 Landscape print sheets */
  compactPrint?: boolean;
  titleText?: string;
  subtitleText?: string;
}

export const MonthlyAttendanceRegisterTable: React.FC<MonthlyAttendanceRegisterTableProps> = ({
  mode,
  month,
  holidays,
  rows,
  recordsMap,
  draftsMap,
  interactive = false,
  activeDate,
  onCellClick,
  onMarkColumnAllPresent,
  onSelectDateColumn,
  compactPrint = false,
  titleText,
  subtitleText,
}) => {
  const dayCols = useMemo(() => getMonthDayColumns(month, holidays), [month, holidays]);
  const monthLabels = useMemo(() => formatMonthLabel(month), [month]);

  const getEffectiveStatus = (
    rowId: string,
    isoDate: string
  ): { status?: AttendanceStatus; isDraft: boolean } => {
    const key = `${rowId}__${isoDate}`;
    if (draftsMap && Object.prototype.hasOwnProperty.call(draftsMap, key)) {
      const draftVal = draftsMap[key];
      return {
        status: draftVal === 'CLEAR' ? undefined : draftVal,
        isDraft: true,
      };
    }
    return {
      status: recordsMap.get(key),
      isDraft: false,
    };
  };

  // Precompute per-row summary & per-day column totals (just like a physical school attendance register)
  const { rowStats, dayTotals, grandTotals } = useMemo(() => {
    const dPresent = new Array<number>(dayCols.length).fill(0);
    const dAbsent = new Array<number>(dayCols.length).fill(0);
    const dLeave = new Array<number>(dayCols.length).fill(0);

    let gPresent = 0;
    let gHalfDay = 0;
    let gAbsent = 0;
    let gLeave = 0;
    let gWorking = 0;

    const rStats = rows.map((row) => {
      let present = 0;
      let halfDay = 0;
      let absent = 0;
      let leave = 0;
      let working = 0;

      dayCols.forEach((col, cIdx) => {
        const { status } = getEffectiveStatus(row.id, col.isoDate);
        if (!status) return;
        if (!col.isOff) {
          working += 1;
          if (status === 'PRESENT' || status === 'LATE') {
            present += 1;
            dPresent[cIdx] += 1;
          } else if (status === 'HALF_DAY') {
            halfDay += 1;
            dPresent[cIdx] += 0.5;
          } else if (status === 'ABSENT') {
            absent += 1;
            dAbsent[cIdx] += 1;
          } else if (status === 'LEAVE') {
            leave += 1;
            dLeave[cIdx] += 1;
          }
        }
      });

      gPresent += present;
      gHalfDay += halfDay;
      gAbsent += absent;
      gLeave += leave;
      gWorking += working;

      const pct = working > 0 ? Math.round(((present + halfDay * 0.5) / working) * 1000) / 10 : 0;
      return { present, halfDay, absent, leave, working, pct };
    });

    const overallPct =
      gWorking > 0 ? Math.round(((gPresent + gHalfDay * 0.5) / gWorking) * 1000) / 10 : 0;

    return {
      rowStats: rStats,
      dayTotals: { present: dPresent, absent: dAbsent, leave: dLeave },
      grandTotals: {
        present: gPresent,
        halfDay: gHalfDay,
        absent: gAbsent,
        leave: gLeave,
        working: gWorking,
        pct: overallPct,
      },
    };
  }, [rows, dayCols, recordsMap, draftsMap]);

  if (rows.length === 0) {
    return (
      <div className="p-8 text-center text-xs font-bold text-slate-500 border border-dashed border-slate-300 rounded-xl bg-slate-50">
        {mode === 'STUDENT'
          ? 'इस कक्षा/फ़िल्टर में कोई छात्र उपलब्ध नहीं है (No students found).'
          : 'कोई शिक्षक / स्टाफ रिकॉर्ड उपलब्ध नहीं है (No staff members found).'}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {(titleText || subtitleText) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            {titleText && (
              <h3 className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">{titleText}</h3>
            )}
            {subtitleText && <p className="text-[11px] text-slate-600">{subtitleText}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
              P = उपस्थित
            </span>
            {mode === 'STAFF' && (
              <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300">
                HD = अर्ध दिवस
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300">
              A = अनुपस्थित
            </span>
            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300">
              L = अवकाश
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
              Lt = देरी
            </span>
            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
              S = रविवार
            </span>
            <span className="px-1.5 py-0.5 rounded bg-yellow-50 text-amber-800 border border-amber-300">
              H = छुट्टी
            </span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto border-2 border-[#0B1D51]/80 rounded-xl bg-white shadow-2xs">
        <table
          className={`w-full border-collapse ${
            compactPrint ? 'text-[9px]' : 'text-[11px]'
          } select-none`}
        >
          <thead>
            {/* Register Month Banner Row */}
            <tr className="bg-[#0B1D51] text-white">
              <th
                colSpan={2}
                className="border border-slate-400 px-2 py-1.5 text-left font-extrabold sticky left-0 z-20 bg-[#0B1D51]"
              >
                {mode === 'STUDENT'
                  ? `📖 छात्र उपस्थिति रजिस्टर — ${monthLabels.hi} (${monthLabels.en})`
                  : `📖 स्टाफ / शिक्षक उपस्थिति रजिस्टर — ${monthLabels.hi} (${monthLabels.en})`}
              </th>
              <th
                colSpan={dayCols.length}
                className="border border-slate-400 px-2 py-1 text-center font-extrabold tracking-wide bg-[#0018A8]"
              >
                {interactive
                  ? mode === 'STAFF'
                    ? 'दिनांक 1 से माह के अंत तक — किसी भी बॉक्स पर क्लिक करके P / A / HD / L / Lt दर्ज करें (Click Date Header "✓P" for All Present)'
                    : 'दिनांक 1 से माह के अंत तक — किसी भी बॉक्स पर क्लिक करके P / A / L / Lt दर्ज करें (Click Date Header "✓P" for All Present)'
                  : `मासिक दैनिक उपस्थिति पंजिका (Day 1 to ${dayCols.length})`}
              </th>
              <th
                colSpan={mode === 'STAFF' ? 6 : 5}
                className="border border-slate-400 px-2 py-1 text-center font-extrabold bg-[#064E3B]"
              >
                मासिक योग (Summary)
              </th>
            </tr>

            {/* Column Headers: Roll/ID, Name, Days 1..31, P, A, L, WD, % */}
            <tr className="bg-slate-100 text-[#0B1D51]">
              <th
                className={`border border-slate-400 ${
                  compactPrint ? 'px-1 py-1 w-10' : 'px-2 py-1.5 min-w-[54px]'
                } text-center font-extrabold sticky left-0 z-20 bg-slate-100`}
              >
                {mode === 'STUDENT' ? 'Roll' : 'ID'}
              </th>
              <th
                className={`border border-slate-400 ${
                  compactPrint ? 'px-1.5 py-1 min-w-[115px]' : 'px-2.5 py-1.5 min-w-[165px]'
                } text-left font-extrabold sticky ${
                  compactPrint ? 'left-10' : 'left-[54px]'
                } z-20 bg-slate-100 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.18)]`}
              >
                {mode === 'STUDENT'
                  ? 'छात्र का नाम / पिता (Student)'
                  : 'शिक्षक / स्टाफ नाम (Staff)'}
              </th>

              {dayCols.map((col) => {
                const isSelectedDay = activeDate === col.isoDate;
                return (
                  <th
                    key={col.isoDate}
                    title={col.holidayLabel || `${col.isoDate} (${col.weekdayShort})`}
                    className={`border border-slate-400 p-0.5 text-center align-top ${
                      compactPrint ? 'min-w-[18px]' : 'min-w-[27px]'
                    } ${
                      isSelectedDay
                        ? 'bg-blue-600 text-white'
                        : col.isSunday
                        ? 'bg-rose-100 text-rose-800'
                        : col.isHoliday
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div
                      onClick={() => onSelectDateColumn?.(col.isoDate)}
                      className={onSelectDateColumn ? 'cursor-pointer' : ''}
                    >
                      <div className="font-mono font-black leading-tight">{col.day}</div>
                      <div
                        className={`text-[8px] font-bold leading-tight ${
                          isSelectedDay
                            ? 'text-amber-200'
                            : col.isSunday
                            ? 'text-rose-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {col.weekdayShort}
                      </div>
                    </div>
                    {interactive && !col.isOff && onMarkColumnAllPresent && (
                      <button
                        type="button"
                        onClick={() => onMarkColumnAllPresent(col.isoDate)}
                        title={`Mark ALL Present for ${col.isoDate}`}
                        className={`mt-0.5 w-full rounded text-[8px] font-black leading-tight py-0.5 cursor-pointer ${
                          isSelectedDay
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        ✓P
                      </button>
                    )}
                  </th>
                );
              })}

              <th className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-emerald-100 text-emerald-900 min-w-[28px]">
                P
              </th>
              {mode === 'STAFF' && (
                <th
                  title="Half Day (अर्ध दिवस)"
                  className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-purple-100 text-purple-900 min-w-[28px]"
                >
                  HD
                </th>
              )}
              <th className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-rose-100 text-rose-900 min-w-[28px]">
                A
              </th>
              <th className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-sky-100 text-sky-900 min-w-[26px]">
                L
              </th>
              <th className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-slate-200 text-slate-900 min-w-[28px]">
                WD
              </th>
              <th className="border border-slate-400 px-1.5 py-1 text-center font-extrabold bg-indigo-100 text-[#0018A8] min-w-[38px]">
                %
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row, rIdx) => {
              const stSummary = rowStats[rIdx];
              const rowBg = rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70';

              return (
                <tr key={row.id} className={`${rowBg} hover:bg-blue-50/40`}>
                  <td
                    className={`border border-slate-300 ${
                      compactPrint ? 'px-1 py-0.5' : 'px-1.5 py-1'
                    } text-center font-mono font-bold text-slate-700 sticky left-0 z-10 ${rowBg}`}
                  >
                    {row.code || rIdx + 1}
                  </td>
                  <td
                    className={`border border-slate-300 ${
                      compactPrint ? 'px-1.5 py-0.5' : 'px-2 py-1'
                    } sticky ${
                      compactPrint ? 'left-10' : 'left-[54px]'
                    } z-10 ${rowBg} shadow-[2px_0_4px_-2px_rgba(0,0,0,0.14)]`}
                  >
                    <div className="font-extrabold text-[#0B1D51] leading-tight whitespace-nowrap">
                      {row.name}
                    </div>
                    {(row.subLabel || row.extraLabel) && (
                      <div className="text-[9px] text-slate-500 leading-tight whitespace-nowrap">
                        {[row.subLabel, row.extraLabel].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>

                  {dayCols.map((col) => {
                    const { status, isDraft } = getEffectiveStatus(row.id, col.isoDate);
                    const code = statusToShortCode(status);
                    const isSelectedDay = activeDate === col.isoDate;

                    let cellClass = 'text-slate-300';
                    let displayLabel = '·';

                    if (code === 'P') {
                      cellClass = 'bg-emerald-50 text-emerald-800 font-black';
                      displayLabel = 'P';
                    } else if (code === 'HD') {
                      cellClass = 'bg-purple-100 text-purple-900 font-black';
                      displayLabel = 'HD';
                    } else if (code === 'A') {
                      cellClass = 'bg-rose-100 text-[#D90429] font-black';
                      displayLabel = 'A';
                    } else if (code === 'L') {
                      cellClass = 'bg-sky-100 text-sky-800 font-black';
                      displayLabel = 'L';
                    } else if (code === 'Lt') {
                      cellClass = 'bg-amber-100 text-amber-900 font-black';
                      displayLabel = 'Lt';
                    } else if (col.isSunday) {
                      cellClass = 'bg-rose-50/90 text-rose-400 font-bold';
                      displayLabel = 'S';
                    } else if (col.isHoliday) {
                      cellClass = 'bg-amber-50/90 text-amber-600 font-bold';
                      displayLabel = 'H';
                    }

                    return (
                      <td
                        key={col.isoDate}
                        onClick={
                          interactive && onCellClick
                            ? () => onCellClick(row.id, col.isoDate, status)
                            : undefined
                        }
                        title={
                          interactive
                            ? `${row.name} | ${col.isoDate}${
                                col.holidayLabel ? ` (${col.holidayLabel})` : ''
                              } — Click to mark`
                            : `${row.name} | ${col.isoDate}: ${status || col.holidayLabel || 'Unmarked'}`
                        }
                        className={`border border-slate-300 text-center font-mono ${
                          compactPrint ? 'px-0.5 py-0.5' : 'px-0.5 py-1'
                        } ${cellClass} ${
                          isSelectedDay ? 'ring-1 ring-inset ring-blue-500' : ''
                        } ${
                          isDraft ? 'ring-2 ring-inset ring-amber-500' : ''
                        } ${
                          interactive
                            ? 'cursor-pointer hover:ring-2 hover:ring-inset hover:ring-[#0018A8]'
                            : ''
                        }`}
                      >
                        {displayLabel}
                      </td>
                    );
                  })}

                  <td className="border border-slate-300 px-1 py-1 text-center font-mono font-extrabold text-emerald-800 bg-emerald-50/70">
                    {stSummary.present}
                  </td>
                  {mode === 'STAFF' && (
                    <td className="border border-slate-300 px-1 py-1 text-center font-mono font-extrabold text-purple-900 bg-purple-50/70">
                      {stSummary.halfDay}
                    </td>
                  )}
                  <td className="border border-slate-300 px-1 py-1 text-center font-mono font-bold text-rose-700 bg-rose-50/50">
                    {stSummary.absent}
                  </td>
                  <td className="border border-slate-300 px-1 py-1 text-center font-mono font-bold text-sky-800 bg-sky-50/50">
                    {stSummary.leave}
                  </td>
                  <td className="border border-slate-300 px-1 py-1 text-center font-mono font-bold text-slate-700 bg-slate-100/70">
                    {stSummary.working}
                  </td>
                  <td
                    className={`border border-slate-300 px-1 py-1 text-center font-mono font-black ${
                      stSummary.working > 0 && stSummary.pct < 75
                        ? 'bg-rose-100 text-[#D90429]'
                        : 'bg-indigo-50/70 text-[#0018A8]'
                    }`}
                  >
                    {stSummary.working > 0 ? `${stSummary.pct}%` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Classic School Register Bottom Daily Totals Row */}
          <tfoot>
            <tr className="bg-slate-200/90 text-[#0B1D51] font-extrabold border-t-2 border-[#0B1D51]">
              <td
                colSpan={2}
                className="border border-slate-400 px-2 py-1.5 text-left sticky left-0 z-10 bg-slate-200"
              >
                दैनिक योग (Daily P / A) · कुल: {rows.length}
              </td>
              {dayCols.map((col, cIdx) => {
                const pCnt = dayTotals.present[cIdx];
                const aCnt = dayTotals.absent[cIdx];
                return (
                  <td
                    key={col.isoDate}
                    className={`border border-slate-400 px-0.5 py-1 text-center font-mono leading-tight ${
                      col.isSunday
                        ? 'bg-rose-100/80 text-rose-600'
                        : col.isHoliday
                        ? 'bg-amber-100/80 text-amber-800'
                        : 'bg-slate-100'
                    }`}
                  >
                    {col.isSunday ? (
                      'S'
                    ) : col.isHoliday ? (
                      'H'
                    ) : pCnt > 0 || aCnt > 0 ? (
                      <div className="flex flex-col items-center text-[8px]">
                        <span className="text-emerald-800 font-black">{pCnt}</span>
                        {aCnt > 0 && <span className="text-[#D90429] font-bold">-{aCnt}</span>}
                      </div>
                    ) : (
                      <span className="text-slate-400">·</span>
                    )}
                  </td>
                );
              })}
              <td className="border border-slate-400 px-1 py-1 text-center font-mono text-emerald-900 bg-emerald-100">
                {grandTotals.present}
              </td>
              {mode === 'STAFF' && (
                <td className="border border-slate-400 px-1 py-1 text-center font-mono text-purple-900 bg-purple-100">
                  {grandTotals.halfDay}
                </td>
              )}
              <td className="border border-slate-400 px-1 py-1 text-center font-mono text-rose-900 bg-rose-100">
                {grandTotals.absent}
              </td>
              <td className="border border-slate-400 px-1 py-1 text-center font-mono text-sky-900 bg-sky-100">
                {grandTotals.leave}
              </td>
              <td className="border border-slate-400 px-1 py-1 text-center font-mono text-slate-900 bg-slate-200">
                {grandTotals.working}
              </td>
              <td className="border border-slate-400 px-1 py-1 text-center font-mono font-black text-white bg-[#0018A8]">
                {grandTotals.working > 0 ? `${grandTotals.pct}%` : '—'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
