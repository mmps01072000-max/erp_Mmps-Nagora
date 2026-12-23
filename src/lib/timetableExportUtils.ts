import {
  CombinedClassGroup,
  SchoolSettings,
  Teacher,
  TimetableEntry,
} from '../types/erp';
import { escapeHtmlText } from './payoutSecurityUtils';
import { printHtmlDocument } from './printUtils';
import { exportStyledExcelWorkbook, StyledExcelSheet } from './styledExcelUtils';
import {
  SCHOOL_WEEKDAYS,
  TeacherDisplaySlot,
  WEEKDAY_HI_LABELS,
  buildTeacherPersonalSchedule,
  formatTime12h,
} from './teacherAssignmentUtils';

const DAY_HI_SHORT: Record<TimetableEntry['day'], string> = {
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
};

const norm = (val?: string | null) => (val || '').trim().toLowerCase();

function getSchoolHeaderHtml(settings: SchoolSettings, title: string, subtitle: string): string {
  const name = escapeHtmlText(settings.schoolName || 'Madani Memorial Public School');
  const address = escapeHtmlText(settings.address || 'Nagora, Badnawar, Dhar (M.P.)');
  const phone = escapeHtmlText(settings.phone || '');
  const session = escapeHtmlText(settings.activeAcademicYear || '2026-27');
  return `
    <div style="background: linear-gradient(90deg, #0B1D51 0%, #1E3A8A 65%, #312E81 100%); color: #ffffff; padding: 12px 16px; border-radius: 10px 10px 0 0; border-bottom: 3px solid #F59E0B;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
        <div>
          <div style="font-size:18px; font-weight:900; letter-spacing:0.3px;">${name}</div>
          <div style="font-size:11px; color:#DBEAFE; margin-top:2px;">${address}${phone ? ` · Ph: ${phone}` : ''}</div>
        </div>
        <div style="text-align:right;">
          <div style="display:inline-block; background:#F59E0B; color:#0B1D51; font-size:10px; font-weight:900; padding:3px 9px; border-radius:5px; letter-spacing:0.4px;">
            SESSION ${session}
          </div>
          <div style="font-size:10px; color:#E0E7FF; margin-top:3px;">${escapeHtmlText(new Date().toLocaleDateString('en-IN'))}</div>
        </div>
      </div>
    </div>
    <div style="background:#EEF2FF; border:1px solid #C7D2FE; border-top:none; padding:7px 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
      <div style="font-size:13px; font-weight:900; color:#1E1B4B;">${escapeHtmlText(title)}</div>
      <div style="font-size:11px; font-weight:700; color:#4338CA;">${escapeHtmlText(subtitle)}</div>
    </div>
  `;
}

function getSignatureFooterHtml(leftLabel: string, centerLabel = 'Timetable In-Charge', rightLabel = 'Principal / प्राचार्य'): string {
  return `
    <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:18px; padding-top:12px; border-top:1px dashed #CBD5E1; font-size:10px; font-weight:800; color:#334155;">
      <div style="text-align:center; width:28%;">
        <div style="height:22px;"></div>
        <div style="border-top:1px solid #64748B; padding-top:3px;">${escapeHtmlText(leftLabel)}</div>
      </div>
      <div style="text-align:center; width:28%;">
        <div style="height:22px;"></div>
        <div style="border-top:1px solid #64748B; padding-top:3px;">${escapeHtmlText(centerLabel)}</div>
      </div>
      <div style="text-align:center; width:28%;">
        <div style="height:22px;"></div>
        <div style="border-top:1px solid #64748B; padding-top:3px;">${escapeHtmlText(rightLabel)}</div>
      </div>
    </div>
  `;
}

function getPeriodColumns(slots: Array<{ periodNo: number; startTime: string; endTime: string }>) {
  const maxP = Math.max(
    8,
    ...slots.map((s) => Number(s.periodNo) || 1)
  );
  const clampedMax = Math.min(10, Math.max(6, maxP));
  const timeByPeriod = new Map<number, string>();
  slots.forEach((s) => {
    const p = Number(s.periodNo) || 1;
    if (!timeByPeriod.has(p) && s.startTime && s.endTime) {
      timeByPeriod.set(p, `${formatTime12h(s.startTime)}–${formatTime12h(s.endTime)}`);
    }
  });
  return Array.from({ length: clampedMax }, (_, idx) => {
    const p = idx + 1;
    return {
      periodNo: p,
      timeLabel: timeByPeriod.get(p) || '',
    };
  });
}

function buildTeacherCardHtml(
  teacher: Teacher,
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings,
  canTakeAttendanceGlobal = true
): string {
  const slots = buildTeacherPersonalSchedule(teacher, timetableEntries);
  const periodCols = getPeriodColumns(slots);
  const hasStructured = (teacher.classSubjectAssignments || []).length > 0;

  const findCells = (day: TimetableEntry['day'], periodNo: number): TeacherDisplaySlot[] =>
    slots.filter(
      (s) => Number(s.periodNo) === periodNo && (s.day === 'ALL_DAYS' || s.day === day)
    );

  const uniqueClasses = Array.from(
    new Set(
      slots.map((s) => s.combinedGroupLabel || s.className).filter(Boolean)
    )
  );
  const uniqueSubjects = Array.from(
    new Set(slots.map((s) => (s.subject === 'ALL' ? 'All Subjects' : s.subject)).filter(Boolean))
  );

  const headerRows = periodCols
    .map(
      (col) => `
      <th style="background:#1E293B; color:#FFFFFF; border:1px solid #475569; padding:5px 4px; font-size:10px; text-align:center;">
        <div style="font-weight:900;">P-${col.periodNo}</div>
        ${col.timeLabel ? `<div style="font-size:8.5px; color:#CBD5E1; font-weight:600; margin-top:1px;">${escapeHtmlText(col.timeLabel)}</div>` : ''}
      </th>`
    )
    .join('');

  const bodyRows = SCHOOL_WEEKDAYS.map((day, idx) => {
    const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    const cellsHtml = periodCols
      .map((col) => {
        const matches = findCells(day, col.periodNo);
        if (matches.length === 0) {
          return `<td style="border:1px solid #CBD5E1; padding:5px 4px; text-align:center; color:#94A3B8; font-size:9px; background:${rowBg};">—</td>`;
        }
        const inner = matches
          .map((m) => {
            const isComb = Boolean(m.combinedGroupLabel);
            const clsLabel = m.combinedGroupLabel || m.className;
            const secText = m.section && m.section !== 'ALL' ? `-${m.section}` : '';
            const subText = m.subject === 'ALL' ? 'All Subjects' : m.subject;
            const timeText = `${formatTime12h(m.startTime)}–${formatTime12h(m.endTime)}`;
            const badgeBg = isComb ? '#EDE9FE' : '#EFF6FF';
            const badgeBorder = isComb ? '#8B5CF6' : '#93C5FD';
            const clsColor = isComb ? '#5B21B6' : '#1E3A8A';
            const tags: string[] = [];
            if (m.canTakeAttendance && canTakeAttendanceGlobal) tags.push('Att');
            if (m.canEnterMarks) tags.push('Marks');
            return `
              <div style="background:${badgeBg}; border:1px solid ${badgeBorder}; border-radius:4px; padding:3px 4px; margin-bottom:2px; text-align:center;">
                <div style="font-size:9.5px; font-weight:900; color:${clsColor}; line-height:1.15;">${isComb ? '🔗 ' : ''}${escapeHtmlText(clsLabel)}${escapeHtmlText(secText)}</div>
                <div style="font-size:9px; font-weight:700; color:#7E22CE; margin-top:1px;">${escapeHtmlText(subText)}</div>
                <div style="font-size:7.5px; color:#475569; font-family:monospace;">${escapeHtmlText(timeText)}</div>
                ${tags.length > 0 ? `<div style="font-size:7px; color:#047857; font-weight:800; margin-top:1px;">${tags.join(' · ')}</div>` : ''}
              </div>`;
          })
          .join('');
        return `<td style="border:1px solid #CBD5E1; padding:3px; vertical-align:top; background:${rowBg};">${inner}</td>`;
      })
      .join('');
    return `
      <tr>
        <td style="border:1px solid #CBD5E1; padding:6px 6px; font-size:10px; font-weight:900; color:#0F172A; background:#E2E8F0; white-space:nowrap;">
          <div>${DAY_HI_SHORT[day]}</div>
          <div style="font-size:8.5px; color:#475569; font-weight:700;">${day.slice(0, 3).toUpperCase()}</div>
        </td>
        ${cellsHtml}
      </tr>`;
  }).join('');

  return `
    <div style="border:1.5px solid #1E293B; border-radius:10px; padding:10px; background:#FFFFFF; margin-bottom:14px; page-break-inside:avoid; break-inside:avoid;">
      ${getSchoolHeaderHtml(
        settings,
        `शिक्षक व्यक्तिगत समय-सारणी · Teacher Timetable`,
        `${teacher.name}${teacher.employeeId ? ` (${teacher.employeeId})` : ''}`
      )}
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:6px 10px; margin-bottom:8px; font-size:10.5px;">
        <div><strong>शिक्षक (Teacher):</strong> ${escapeHtmlText(teacher.name)} &nbsp;|&nbsp; <strong>पद:</strong> ${escapeHtmlText(teacher.designation || 'Teacher')} &nbsp;|&nbsp; <strong>मोबाइल:</strong> ${escapeHtmlText(teacher.phone || '—')}</div>
        <div><strong>कुल स्लॉट:</strong> ${slots.length} &nbsp;|&nbsp; <strong>कक्षाएं:</strong> ${escapeHtmlText(uniqueClasses.join(', ') || '—')} &nbsp;|&nbsp; <strong>विषय:</strong> ${escapeHtmlText(uniqueSubjects.join(', ') || '—')}</div>
      </div>
      ${
        slots.length === 0
          ? `<div style="padding:20px; text-align:center; border:1px dashed #CBD5E1; border-radius:8px; color:#64748B; font-size:11px; font-weight:700;">अभी इस शिक्षक के लिए कोई पीरियड / कक्षा आवंटित नहीं है। (No periods assigned yet)</div>`
          : `<table style="width:100%; border-collapse:collapse; table-layout:fixed;">
              <thead>
                <tr>
                  <th style="width:68px; background:#0F172A; color:#FFFFFF; border:1px solid #475569; padding:5px 4px; font-size:10px;">दिन / Day</th>
                  ${headerRows}
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>`
      }
      <div style="margin-top:6px; font-size:8.5px; color:#64748B; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
        <span>🔗 = Combined Class (एक साथ पढ़ाई जाने वाली संयुक्त कक्षाएं)</span>
        <span>${hasStructured ? 'Permissions: Att = हाजिरी अनुमति · Marks = अंक प्रविष्टि अनुमति' : 'Source: Class Timetable'}</span>
      </div>
      ${getSignatureFooterHtml(`${teacher.name} (Teacher)`)}
    </div>
  `;
}

function buildAllTeachersMatrixHtml(
  teachers: Teacher[],
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): string {
  const allSlots = teachers.flatMap((t) => buildTeacherPersonalSchedule(t, timetableEntries));
  const periodCols = getPeriodColumns(allSlots);

  const headerRows = periodCols
    .map(
      (col) => `
      <th style="background:#1E293B; color:#FFFFFF; border:1px solid #475569; padding:5px 3px; font-size:9.5px; text-align:center;">
        <div style="font-weight:900;">P-${col.periodNo}</div>
        ${col.timeLabel ? `<div style="font-size:8px; color:#CBD5E1;">${escapeHtmlText(col.timeLabel)}</div>` : ''}
      </th>`
    )
    .join('');

  const bodyRows = teachers
    .map((tch, idx) => {
      const slots = buildTeacherPersonalSchedule(tch, timetableEntries);
      const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';

      const cells = periodCols
        .map((col) => {
          const matches = slots.filter((s) => Number(s.periodNo) === col.periodNo);
          if (matches.length === 0) {
            return `<td style="border:1px solid #CBD5E1; padding:4px 3px; text-align:center; color:#CBD5E1; font-size:8.5px; background:${rowBg};">Free</td>`;
          }
          // Deduplicate identical Daily / Combined entries for clean compact matrix display
          const uniq = new Map<string, { label: string; sub: string; days: string[]; isComb: boolean }>();
          matches.forEach((m) => {
            const label = `${m.combinedGroupLabel || m.className}${m.section && m.section !== 'ALL' ? `-${m.section}` : ''}`;
            const sub = m.subject === 'ALL' ? 'All Sub' : m.subject;
            const k = `${label}__${sub}`;
            const existing = uniq.get(k);
            if (existing) {
              if (!existing.days.includes(m.day)) existing.days.push(m.day);
            } else {
              uniq.set(k, { label, sub, days: [m.day], isComb: Boolean(m.combinedGroupLabel) });
            }
          });
          const html = Array.from(uniq.values())
            .map((entry) => {
              const isAll = entry.days.includes('ALL_DAYS') || entry.days.length >= 6;
              const dayHint = isAll ? '' : ` (${entry.days.map((d) => d.slice(0, 2)).join(',')})`;
              return `
                <div style="background:${entry.isComb ? '#EDE9FE' : '#EFF6FF'}; border:1px solid ${entry.isComb ? '#8B5CF6' : '#BFDBFE'}; border-radius:3px; padding:2px 3px; margin-bottom:2px;">
                  <div style="font-size:8.5px; font-weight:900; color:${entry.isComb ? '#5B21B6' : '#1E3A8A'}; line-height:1.15;">${entry.isComb ? '🔗 ' : ''}${escapeHtmlText(entry.label)}</div>
                  <div style="font-size:8px; font-weight:700; color:#6B21A8;">${escapeHtmlText(entry.sub)}${escapeHtmlText(dayHint)}</div>
                </div>`;
            })
            .join('');
          return `<td style="border:1px solid #CBD5E1; padding:2.5px; vertical-align:top; background:${rowBg};">${html}</td>`;
        })
        .join('');

      return `
        <tr>
          <td style="border:1px solid #CBD5E1; padding:4px 6px; font-size:9.5px; font-weight:900; color:#0F172A; background:#E2E8F0;">
            <div>${escapeHtmlText(tch.name)}</div>
            <div style="font-size:8px; color:#475569; font-weight:700;">${escapeHtmlText(tch.employeeId || '')}${tch.designation ? ` · ${escapeHtmlText(tch.designation)}` : ''}</div>
          </td>
          ${cells}
        </tr>`;
    })
    .join('');

  return `
    <div style="border:1.5px solid #1E293B; border-radius:10px; padding:10px; background:#FFFFFF; margin-bottom:14px;">
      ${getSchoolHeaderHtml(
        settings,
        'सम्पूर्ण स्टाफ मास्टर टाइम-टेबल · Master Staff Timetable Matrix',
        `कुल शिक्षक: ${teachers.length}`
      )}
      <table style="width:100%; border-collapse:collapse; table-layout:fixed;">
        <thead>
          <tr>
            <th style="width:125px; background:#0F172A; color:#FFFFFF; border:1px solid #475569; padding:5px 4px; font-size:9.5px;">शिक्षक (Teacher)</th>
            ${headerRows}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
      <div style="margin-top:6px; font-size:8.5px; color:#64748B;">
        🔗 = Combined Class (संयुक्त कक्षाएं) · Free = खाली पीरियड (Substitution के लिए उपलब्ध)
      </div>
      ${getSignatureFooterHtml('Prepared By')}
    </div>
  `;
}

function buildTeacherExcelSheet(
  teacher: Teacher,
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings,
  sheetNameOverride?: string
): StyledExcelSheet {
  const slots = buildTeacherPersonalSchedule(teacher, timetableEntries);
  const periodCols = getPeriodColumns(slots);
  const headers = [
    'Day (दिन)',
    ...periodCols.map((c) => (c.timeLabel ? `P-${c.periodNo} (${c.timeLabel})` : `Period ${c.periodNo}`)),
  ];

  const rows = SCHOOL_WEEKDAYS.map((day) => {
    const row: Array<string> = [`${DAY_HI_SHORT[day]} (${day.slice(0, 3)})`];
    periodCols.forEach((col) => {
      const matches = slots.filter(
        (s) => Number(s.periodNo) === col.periodNo && (s.day === 'ALL_DAYS' || s.day === day)
      );
      if (matches.length === 0) {
        row.push('—');
      } else {
        row.push(
          matches
            .map((m) => {
              const cls = m.combinedGroupLabel || m.className;
              const sec = m.section && m.section !== 'ALL' ? `-${m.section}` : '';
              const sub = m.subject === 'ALL' ? 'All Subjects' : m.subject;
              return `${cls}${sec} | ${sub} (${formatTime12h(m.startTime)}–${formatTime12h(m.endTime)})`;
            })
            .join('\n')
        );
      }
    });
    return row;
  });

  const cleanSheetName = (sheetNameOverride || teacher.name || 'Teacher')
    .replace(/[\\/?*[\]:]/g, '')
    .trim()
    .slice(0, 31) || 'Teacher';

  return {
    sheetName: cleanSheetName,
    reportTitle: `Teacher Timetable — ${teacher.name}`,
    reportSubtitle: `${teacher.employeeId || ''} · ${teacher.designation || 'Teacher'} · Ph: ${teacher.phone || ''}`,
    schoolName: settings.schoolName || 'Madani Memorial Public School',
    schoolAddress: settings.address || 'Nagora, Badnawar, Dhar (M.P.)',
    sessionLabel: settings.activeAcademicYear || '2026-27',
    theme: 'ROYAL_NAVY',
    orientation: 'landscape',
    headers,
    rows,
  };
}

function buildMasterMatrixExcelSheet(
  teachers: Teacher[],
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): StyledExcelSheet {
  const allSlots = teachers.flatMap((t) => buildTeacherPersonalSchedule(t, timetableEntries));
  const periodCols = getPeriodColumns(allSlots);

  const headers = [
    'Teacher (शिक्षक)',
    'Emp ID',
    ...periodCols.map((c) => (c.timeLabel ? `P-${c.periodNo} (${c.timeLabel})` : `Period ${c.periodNo}`)),
  ];

  const rows = teachers.map((tch) => {
    const slots = buildTeacherPersonalSchedule(tch, timetableEntries);
    const row: Array<string> = [tch.name, tch.employeeId || '—'];
    periodCols.forEach((col) => {
      const matches = slots.filter((s) => Number(s.periodNo) === col.periodNo);
      if (matches.length === 0) {
        row.push('Free');
      } else {
        const uniq = new Set<string>();
        matches.forEach((m) => {
          const cls = m.combinedGroupLabel || m.className;
          const sec = m.section && m.section !== 'ALL' ? `-${m.section}` : '';
          const sub = m.subject === 'ALL' ? 'All Sub' : m.subject;
          const dayShort = m.day === 'ALL_DAYS' ? '' : ` [${WEEKDAY_HI_LABELS[m.day]?.slice(0, 3) || m.day.slice(0, 2)}]`;
          uniq.add(`${cls}${sec} · ${sub}${dayShort}`);
        });
        row.push(Array.from(uniq).join('\n'));
      }
    });
    return row;
  });

  return {
    sheetName: 'Master Staff Matrix',
    reportTitle: 'All Teachers Master Timetable Matrix',
    reportSubtitle: `Total Faculty: ${teachers.length}`,
    schoolName: settings.schoolName || 'Madani Memorial Public School',
    schoolAddress: settings.address || 'Nagora, Badnawar, Dhar (M.P.)',
    sessionLabel: settings.activeAcademicYear || '2026-27',
    theme: 'INDIGO_DOCUMENTS',
    orientation: 'landscape',
    headers,
    rows,
  };
}

// ============================================================
// PUBLIC EXPORT FUNCTIONS — TEACHERS
// ============================================================

export function printSingleTeacherTimetable(
  teacher: Teacher,
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): void {
  const html = buildTeacherCardHtml(teacher, timetableEntries, settings);
  printHtmlDocument(`Timetable_${teacher.name}`, html, {
    orientation: 'LANDSCAPE',
    perPage: 1,
    fontScale: 'NORMAL',
  });
}

export function exportSingleTeacherTimetableExcel(
  teacher: Teacher,
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): void {
  const sheet = buildTeacherExcelSheet(teacher, timetableEntries, settings);
  exportStyledExcelWorkbook(`Timetable_${teacher.name}`, [sheet]);
}

export function printAllTeachersTimetable(
  teachers: Teacher[],
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings,
  mode: 'MATRIX' | 'BOOKLET' = 'BOOKLET'
): void {
  if (teachers.length === 0) return;
  const matrixHtml = buildAllTeachersMatrixHtml(teachers, timetableEntries, settings);
  if (mode === 'MATRIX') {
    printHtmlDocument('All_Teachers_Master_Timetable_Matrix', matrixHtml, {
      orientation: 'LANDSCAPE',
      perPage: 1,
      fontScale: 'NORMAL',
    });
    return;
  }
  const individualHtml = teachers
    .map(
      (tch) =>
        `<div style="page-break-before: always; break-before: page; margin-top: 14px;">${buildTeacherCardHtml(
          tch,
          timetableEntries,
          settings
        )}</div>`
    )
    .join('');
  printHtmlDocument('All_Teachers_Timetable_Booklet', `${matrixHtml}${individualHtml}`, {
    orientation: 'LANDSCAPE',
    perPage: 1,
    fontScale: 'NORMAL',
  });
}

export function exportAllTeachersTimetableExcel(
  teachers: Teacher[],
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): void {
  if (teachers.length === 0) return;
  const usedNames = new Set<string>(['Master Staff Matrix']);
  const sheets: StyledExcelSheet[] = [
    buildMasterMatrixExcelSheet(teachers, timetableEntries, settings),
  ];

  teachers.forEach((tch, idx) => {
    const base = (tch.name || `Teacher_${idx + 1}`)
      .replace(/[\\/?*[\]:]/g, '')
      .trim()
      .slice(0, 26) || `Teacher_${idx + 1}`;
    let candidate = base;
    let counter = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base.slice(0, 23)}_${counter}`;
      counter += 1;
    }
    usedNames.add(candidate);
    sheets.push(buildTeacherExcelSheet(tch, timetableEntries, settings, candidate));
  });

  exportStyledExcelWorkbook('All_Teachers_Master_Timetable', sheets);
}

// ============================================================
// PUBLIC EXPORT FUNCTIONS — CLASSES & COMBINED GROUPS
// ============================================================

function buildClassTimetableCardHtml(
  titleLabel: string,
  subtitle: string,
  entries: TimetableEntry[],
  settings: SchoolSettings
): string {
  const periodCols = getPeriodColumns(entries);

  const headerRows = periodCols
    .map(
      (col) => `
      <th style="background:#1E293B; color:#FFFFFF; border:1px solid #475569; padding:5px 4px; font-size:10px; text-align:center;">
        <div style="font-weight:900;">P-${col.periodNo}</div>
        ${col.timeLabel ? `<div style="font-size:8.5px; color:#CBD5E1; margin-top:1px;">${escapeHtmlText(col.timeLabel)}</div>` : ''}
      </th>`
    )
    .join('');

  const bodyRows = SCHOOL_WEEKDAYS.map((day, idx) => {
    const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    const cellsHtml = periodCols
      .map((col) => {
        const dayItems = entries.filter(
          (e) => e.day === day && Number(e.periodNo) === col.periodNo
        );
        if (dayItems.length === 0) {
          return `<td style="border:1px solid #CBD5E1; padding:5px 4px; text-align:center; color:#94A3B8; font-size:9px; background:${rowBg};">—</td>`;
        }
        // Collapse combined batches inside this cell
        const uniq = new Map<string, TimetableEntry>();
        dayItems.forEach((it) => {
          const k = it.combinedBatchId || `${it.subject}__${it.teacherName}`;
          if (!uniq.has(k)) uniq.set(k, it);
        });
        const inner = Array.from(uniq.values())
          .map((m) => {
            const isComb = Boolean(m.combinedGroupLabel);
            return `
              <div style="background:${isComb ? '#EDE9FE' : '#EFF6FF'}; border:1px solid ${isComb ? '#8B5CF6' : '#93C5FD'}; border-radius:4px; padding:3px 4px; margin-bottom:2px; text-align:center;">
                <div style="font-size:9.5px; font-weight:900; color:${isComb ? '#5B21B6' : '#1E3A8A'};">${escapeHtmlText(m.subject)}</div>
                <div style="font-size:8.5px; font-weight:700; color:#334155; margin-top:1px;">${escapeHtmlText(m.teacherName || '—')}</div>
                ${isComb ? `<div style="font-size:7.5px; font-weight:800; color:#6D28D9; margin-top:1px;">🔗 ${escapeHtmlText(m.combinedGroupLabel)}</div>` : ''}
                <div style="font-size:7.5px; color:#64748B; font-family:monospace;">${escapeHtmlText(`${formatTime12h(m.startTime)}–${formatTime12h(m.endTime)}`)}</div>
              </div>`;
          })
          .join('');
        return `<td style="border:1px solid #CBD5E1; padding:3px; vertical-align:top; background:${rowBg};">${inner}</td>`;
      })
      .join('');
    return `
      <tr>
        <td style="border:1px solid #CBD5E1; padding:6px 6px; font-size:10px; font-weight:900; color:#0F172A; background:#E2E8F0; white-space:nowrap;">
          <div>${DAY_HI_SHORT[day]}</div>
          <div style="font-size:8.5px; color:#475569; font-weight:700;">${day.slice(0, 3).toUpperCase()}</div>
        </td>
        ${cellsHtml}
      </tr>`;
  }).join('');

  return `
    <div style="border:1.5px solid #1E293B; border-radius:10px; padding:10px; background:#FFFFFF; margin-bottom:14px; page-break-inside:avoid; break-inside:avoid;">
      ${getSchoolHeaderHtml(settings, `कक्षा समय-सारणी · ${titleLabel}`, subtitle)}
      ${
        entries.length === 0
          ? `<div style="padding:20px; text-align:center; border:1px dashed #CBD5E1; border-radius:8px; color:#64748B; font-size:11px; font-weight:700;">इस कक्षा के लिए अभी कोई पीरियड निर्धारित नहीं है।</div>`
          : `<table style="width:100%; border-collapse:collapse; table-layout:fixed;">
              <thead>
                <tr>
                  <th style="width:68px; background:#0F172A; color:#FFFFFF; border:1px solid #475569; padding:5px 4px; font-size:10px;">दिन / Day</th>
                  ${headerRows}
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>`
      }
      ${getSignatureFooterHtml('Class Teacher')}
    </div>
  `;
}

export function printSingleClassTimetable(
  label: string,
  entries: TimetableEntry[],
  settings: SchoolSettings,
  isCombined = false
): void {
  const html = buildClassTimetableCardHtml(
    label,
    isCombined ? 'Combined Class Group Schedule' : 'Weekly Class Schedule',
    entries,
    settings
  );
  printHtmlDocument(`Timetable_${label}`, html, {
    orientation: 'LANDSCAPE',
    perPage: 1,
    fontScale: 'NORMAL',
  });
}

export function printAllClassesBooklet(
  classNames: string[],
  combinedGroups: CombinedClassGroup[],
  timetableEntries: TimetableEntry[],
  settings: SchoolSettings
): void {
  const blocks: string[] = [];

  combinedGroups.forEach((grp) => {
    const grpEntries = timetableEntries.filter(
      (e) =>
        e.combinedGroupId === grp.id ||
        grp.classes.some((c) => norm(c) === norm(e.className))
    );
    if (grpEntries.length > 0) {
      blocks.push(
        buildClassTimetableCardHtml(
          grp.label,
          `Combined Group${grp.section && grp.section !== 'ALL' ? ` · Sec ${grp.section}` : ''}${grp.roomNo ? ` · ${grp.roomNo}` : ''}`,
          grpEntries,
          settings
        )
      );
    }
  });

  classNames.forEach((clsName) => {
    const clsEntries = timetableEntries.filter((e) => norm(e.className) === norm(clsName));
    if (clsEntries.length > 0) {
      blocks.push(
        buildClassTimetableCardHtml(clsName, 'Weekly Class Schedule', clsEntries, settings)
      );
    }
  });

  if (blocks.length === 0) return;

  const combinedHtml = blocks
    .map((block, idx) =>
      idx === 0
        ? block
        : `<div style="page-break-before: always; break-before: page; margin-top: 14px;">${block}</div>`
    )
    .join('');

  printHtmlDocument('All_Classes_Timetable_Booklet', combinedHtml, {
    orientation: 'LANDSCAPE',
    perPage: 1,
    fontScale: 'NORMAL',
  });
}

export function exportClassTimetableExcel(
  label: string,
  entries: TimetableEntry[],
  settings: SchoolSettings
): void {
  const periodCols = getPeriodColumns(entries);
  const headers = [
    'Day (दिन)',
    ...periodCols.map((c) => (c.timeLabel ? `P-${c.periodNo} (${c.timeLabel})` : `Period ${c.periodNo}`)),
  ];
  const rows = SCHOOL_WEEKDAYS.map((day) => {
    const row: Array<string> = [`${DAY_HI_SHORT[day]} (${day.slice(0, 3)})`];
    periodCols.forEach((col) => {
      const items = entries.filter(
        (e) => e.day === day && Number(e.periodNo) === col.periodNo
      );
      if (items.length === 0) {
        row.push('—');
      } else {
        const uniq = new Map<string, TimetableEntry>();
        items.forEach((it) => {
          const k = it.combinedBatchId || `${it.subject}__${it.teacherName}`;
          if (!uniq.has(k)) uniq.set(k, it);
        });
        row.push(
          Array.from(uniq.values())
            .map((m) => `${m.subject} | ${m.teacherName}${m.combinedGroupLabel ? ` [${m.combinedGroupLabel}]` : ''}`)
            .join('\n')
        );
      }
    });
    return row;
  });

  const cleanName = label.replace(/[\\/?*[\]:]/g, '').trim().slice(0, 31) || 'Class';
  exportStyledExcelWorkbook(`Timetable_${label}`, [
    {
      sheetName: cleanName,
      reportTitle: `Class Timetable — ${label}`,
      reportSubtitle: 'Weekly Schedule (Monday – Saturday)',
      schoolName: settings.schoolName || 'Madani Memorial Public School',
      schoolAddress: settings.address || 'Nagora, Badnawar, Dhar (M.P.)',
      sessionLabel: settings.activeAcademicYear || '2026-27',
      theme: 'ROYAL_NAVY',
      orientation: 'landscape',
      headers,
      rows,
    },
  ]);
}
