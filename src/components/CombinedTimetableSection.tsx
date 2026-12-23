import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  Layers,
  Link2,
  Plus,
  Trash2,
  Users,
  X,
  Printer,
  FileSpreadsheet,
  Download,
} from 'lucide-react';
import {
  CombinedClassGroup,
  CoreDirectoryPayload,
  TimetableEntry,
} from '../types/erp';
import { generateId } from '../lib/mediaUtils';
import {
  exportAllTeachersTimetableExcel,
  exportClassTimetableExcel,
  exportSingleTeacherTimetableExcel,
  printAllClassesBooklet,
  printAllTeachersTimetable,
  printSingleClassTimetable,
  printSingleTeacherTimetable,
} from '../lib/timetableExportUtils';

const DAYS: TimetableEntry['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DAY_SHORT_HI: Record<TimetableEntry['day'], string> = {
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
};

interface CombinedTimetableSectionProps {
  lang: 'hi' | 'en';
  coreDirectory: CoreDirectoryPayload;
  timetableEntries: TimetableEntry[];
  combinedClassGroups: CombinedClassGroup[];
  onSaveTimetable: (updater: (prev: TimetableEntry[]) => TimetableEntry[]) => void;
  onSaveGroups: (updater: (prev: CombinedClassGroup[]) => CombinedClassGroup[]) => void;
}

interface GroupedDisplayRow {
  key: string;
  primary: TimetableEntry;
  linkedIds: string[];
  linkedClasses: string[];
  isCombined: boolean;
  hasConflict: boolean;
  conflictDetail?: string;
}

const norm = (val?: string) => (val || '').trim().toLowerCase();

function toMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const sA = toMinutes(startA);
  const eA = toMinutes(endA);
  const sB = toMinutes(startB);
  const eB = toMinutes(endB);
  if (sA === null || eA === null || sB === null || eB === null) return false;
  if (eA <= sA || eB <= sB) return false;
  return sA < eB && sB < eA;
}

function sameTeacher(
  aId?: string,
  aName?: string,
  bId?: string,
  bName?: string
): boolean {
  if (aId && bId) return aId === bId;
  const na = norm(aName);
  const nb = norm(bName);
  if (!na || !nb || na === 'assigned teacher' || nb === 'assigned teacher') return false;
  return na === nb;
}

/**
 * Returns true if two timetable entries represent the exact same combined class teaching session
 * (so a teacher teaching Nursery + LKG + UKG together is NOT falsely flagged as double-booked).
 */
function isSameCombinedSession(a: TimetableEntry, b: TimetableEntry): boolean {
  if (a.id === b.id) return true;
  if (a.combinedBatchId && b.combinedBatchId && a.combinedBatchId === b.combinedBatchId) return true;
  if (
    a.combinedGroupId &&
    b.combinedGroupId &&
    a.combinedGroupId === b.combinedGroupId &&
    a.day === b.day &&
    a.periodNo === b.periodNo &&
    norm(a.subject) === norm(b.subject)
  ) {
    return true;
  }
  return false;
}

function buildPresetGroups(classes: CoreDirectoryPayload['classes']): Array<{ label: string; classes: string[] }> {
  const names = classes.map((c) => c.name);
  const findMatch = (patterns: RegExp[]): string | null => {
    for (const pat of patterns) {
      const found = names.find((n) => pat.test(n.trim()));
      if (found) return found;
    }
    return null;
  };

  const candidates: Array<string | null>[] = [
    [
      findMatch([/^nursery$/i, /^nur$/i, /play/i]),
      findMatch([/^l\.?k\.?g\.?$/i, /^kg[-\s]?1$/i, /lower\s*kg/i]),
      findMatch([/^u\.?k\.?g\.?$/i, /^u\.?g\.?$/i, /^kg[-\s]?2$/i, /upper\s*kg/i]),
    ],
    [findMatch([/^class\s*1$/i, /^1st$/i, /^std\s*1$/i]), findMatch([/^class\s*2$/i, /^2nd$/i, /^std\s*2$/i])],
    [findMatch([/^class\s*3$/i, /^3rd$/i, /^std\s*3$/i]), findMatch([/^class\s*4$/i, /^4th$/i, /^std\s*4$/i])],
    [findMatch([/^class\s*5$/i, /^5th$/i, /^std\s*5$/i]), findMatch([/^class\s*6$/i, /^6th$/i, /^std\s*6$/i])],
    [findMatch([/^class\s*7$/i, /^7th$/i, /^std\s*7$/i]), findMatch([/^class\s*8$/i, /^8th$/i, /^std\s*8$/i])],
    [findMatch([/^class\s*9$/i, /^9th$/i, /^std\s*9$/i]), findMatch([/^class\s*10$/i, /^10th$/i, /^std\s*10$/i])],
  ];

  const results: Array<{ label: string; classes: string[] }> = [];
  for (const list of candidates) {
    const matched = Array.from(new Set(list.filter((v): v is string => Boolean(v))));
    if (matched.length >= 2) {
      results.push({ label: matched.join(' + '), classes: matched });
    }
  }
  return results;
}

export const CombinedTimetableSection: React.FC<CombinedTimetableSectionProps> = ({
  lang,
  coreDirectory,
  timetableEntries,
  combinedClassGroups,
  onSaveTimetable,
  onSaveGroups,
}) => {
  const defaultClass = coreDirectory.classes[0]?.name || 'Class 1';
  const defaultSection = coreDirectory.sections[0]?.name || 'A';
  const defaultSubject = coreDirectory.subjects[0]?.name || 'Hindi';

  // Collapsible Combined Group Manager
  const [showGroupManager, setShowGroupManager] = useState(true);
  const [newGrpClasses, setNewGrpClasses] = useState<string[]>([]);
  const [newGrpLabel, setNewGrpLabel] = useState('');
  const [newGrpSection, setNewGrpSection] = useState(defaultSection);
  const [newGrpRoom, setNewGrpRoom] = useState('');
  const [confirmDeleteGrpId, setConfirmDeleteGrpId] = useState<string | null>(null);

  // View Filter: either "group:<id>" or "class:<className>"
  const [viewMode, setViewMode] = useState<string>(() =>
    combinedClassGroups.length > 0 ? `group:${combinedClassGroups[0].id}` : `class:${defaultClass}`
  );
  const [viewSection, setViewSection] = useState(defaultSection);

  // Period Form State
  const [formMode, setFormMode] = useState<'SINGLE' | 'COMBINED'>('SINGLE');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editingLinkedIds, setEditingLinkedIds] = useState<string[]>([]);

  const [ttClass, setTtClass] = useState(defaultClass);
  const [ttSelectedGroupId, setTtSelectedGroupId] = useState<string>('');
  const [ttTargetClasses, setTtTargetClasses] = useState<string[]>([defaultClass]);
  const [ttSection, setTtSection] = useState(defaultSection);
  const [ttDay, setTtDay] = useState<TimetableEntry['day']>('Monday');
  const [applyAllDays, setApplyAllDays] = useState(false);
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('09:40');
  const [ttSubject, setTtSubject] = useState(defaultSubject);
  const [ttTeacherName, setTtTeacherName] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [printTeacherId, setPrintTeacherId] = useState<string>(
    () => coreDirectory.teachers[0]?.id || ''
  );

  const showFeedback = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  // Class order helper for consistent labels like "Nursery + LKG + UKG"
  const classOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    coreDirectory.classes.forEach((c, idx) => map.set(c.name, c.order ?? idx + 1));
    return map;
  }, [coreDirectory.classes]);

  const sortClasses = (list: string[]) =>
    [...list].sort((a, b) => (classOrderMap.get(a) ?? 999) - (classOrderMap.get(b) ?? 999));

  const presetSuggestions = useMemo(() => {
    const allPresets = buildPresetGroups(coreDirectory.classes);
    return allPresets.filter((preset) => {
      const presetSig = sortClasses(preset.classes).map(norm).join('|');
      return !combinedClassGroups.some(
        (g) => sortClasses(g.classes).map(norm).join('|') === presetSig
      );
    });
  }, [coreDirectory.classes, combinedClassGroups]);

  // Active viewed group (if viewMode starts with "group:")
  const activeViewGroup = useMemo(() => {
    if (!viewMode.startsWith('group:')) return null;
    const gId = viewMode.slice(6);
    return combinedClassGroups.find((g) => g.id === gId) || null;
  }, [viewMode, combinedClassGroups]);

  const activeViewClass = useMemo(() => {
    if (viewMode.startsWith('class:')) return viewMode.slice(6);
    return defaultClass;
  }, [viewMode, defaultClass]);

  // Match teacherId from coreDirectory.teachers when teacher name matches
  const matchedTeacher = useMemo(() => {
    const n = norm(ttTeacherName);
    if (!n) return null;
    return coreDirectory.teachers.find((t) => norm(t.name) === n) || null;
  }, [coreDirectory.teachers, ttTeacherName]);

  // Effective target classes for form submission
  const effectiveTargetClasses = useMemo(() => {
    if (formMode === 'SINGLE') return ttClass ? [ttClass] : [];
    return sortClasses(Array.from(new Set(ttTargetClasses.filter(Boolean))));
  }, [formMode, ttClass, ttTargetClasses]);

  const effectiveGroupLabel = useMemo(() => {
    if (formMode !== 'COMBINED' || effectiveTargetClasses.length < 2) return undefined;
    if (ttSelectedGroupId) {
      const found = combinedClassGroups.find((g) => g.id === ttSelectedGroupId);
      if (found) {
        const gSig = sortClasses(found.classes).map(norm).join('|');
        const tSig = effectiveTargetClasses.map(norm).join('|');
        if (gSig === tSig) return found.label;
      }
    }
    return effectiveTargetClasses.join(' + ');
  }, [formMode, effectiveTargetClasses, ttSelectedGroupId, combinedClassGroups]);

  // Live Smart Teacher Clash Detection (ignores same combined batch/group!)
  const formClashes = useMemo(() => {
    const teacherNameTrimmed = ttTeacherName.trim();
    if (!teacherNameTrimmed) return [];
    const daysToCheck: TimetableEntry['day'][] =
      !editingEntryId && applyAllDays ? DAYS : [ttDay];
    const targetSet = new Set(effectiveTargetClasses.map(norm));
    const editingIdSet = new Set(editingLinkedIds);
    if (editingEntryId) editingIdSet.add(editingEntryId);

    const clashes: Array<{ day: TimetableEntry['day']; periodNo: number; label: string; subject: string }> = [];
    const seenKey = new Set<string>();

    for (const day of daysToCheck) {
      for (const entry of timetableEntries) {
        if (entry.day !== day) continue;
        if (editingIdSet.has(entry.id)) continue;
        if (editingBatchId && entry.combinedBatchId && entry.combinedBatchId === editingBatchId) continue;
        if (!sameTeacher(matchedTeacher?.id, teacherNameTrimmed, entry.teacherId, entry.teacherName)) continue;

        const samePeriod = Number(entry.periodNo) === Number(ttPeriod);
        const overlap = timesOverlap(ttStart, ttEnd, entry.startTime, entry.endTime);
        if (!samePeriod && !overlap) continue;

        // If this entry is already in our exact same target combined group at this period, skip false clash
        if (
          formMode === 'COMBINED' &&
          ttSelectedGroupId &&
          entry.combinedGroupId === ttSelectedGroupId &&
          samePeriod
        ) {
          continue;
        }
        // If replacing same class+section+period (not a separate class), skip
        if (targetSet.has(norm(entry.className)) && norm(entry.section) === norm(ttSection) && samePeriod) {
          continue;
        }

        const displayLabel = entry.combinedGroupLabel || `${entry.className}-${entry.section}`;
        const key = `${day}__${entry.periodNo}__${entry.combinedBatchId || entry.combinedGroupId || displayLabel}`;
        if (seenKey.has(key)) continue;
        seenKey.add(key);
        clashes.push({
          day,
          periodNo: entry.periodNo,
          label: displayLabel,
          subject: entry.subject,
        });
      }
    }
    return clashes;
  }, [
    ttTeacherName,
    matchedTeacher,
    editingEntryId,
    editingBatchId,
    editingLinkedIds,
    applyAllDays,
    ttDay,
    ttPeriod,
    ttStart,
    ttEnd,
    ttSection,
    timetableEntries,
    effectiveTargetClasses,
    formMode,
    ttSelectedGroupId,
  ]);

  // Pre-compute genuine clash map for existing schedule display cards
  const entryClashMap = useMemo(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < timetableEntries.length; i++) {
      const a = timetableEntries[i];
      if (!a.teacherName || norm(a.teacherName) === 'assigned teacher') continue;
      for (let j = i + 1; j < timetableEntries.length; j++) {
        const b = timetableEntries[j];
        if (a.day !== b.day) continue;
        if (isSameCombinedSession(a, b)) continue;
        if (!sameTeacher(a.teacherId, a.teacherName, b.teacherId, b.teacherName)) continue;
        const sameP = Number(a.periodNo) === Number(b.periodNo);
        const ov = timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime);
        if (!sameP && !ov) continue;
        const lblB = b.combinedGroupLabel || `${b.className}-${b.section}`;
        const lblA = a.combinedGroupLabel || `${a.className}-${a.section}`;
        if (!map.has(a.id)) map.set(a.id, `${lblB} (P${b.periodNo})`);
        if (!map.has(b.id)) map.set(b.id, `${lblA} (P${a.periodNo})`);
      }
    }
    return map;
  }, [timetableEntries]);

  // Build grouped display rows for the currently viewed class or combined group
  const dayRowsMap = useMemo(() => {
    const map: Record<TimetableEntry['day'], GroupedDisplayRow[]> = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
    };

    const relevant = timetableEntries.filter((entry) => {
      if (activeViewGroup) {
        const classMatch = activeViewGroup.classes.some((c) => norm(c) === norm(entry.className));
        const secMatch =
          !activeViewGroup.section ||
          activeViewGroup.section === 'ALL' ||
          norm(entry.section) === norm(activeViewGroup.section);
        return (entry.combinedGroupId === activeViewGroup.id || classMatch) && secMatch;
      }
      return (
        norm(entry.className) === norm(activeViewClass) &&
        norm(entry.section) === norm(viewSection)
      );
    });

    for (const day of DAYS) {
      const items = relevant
        .filter((e) => e.day === day)
        .sort((a, b) => a.periodNo - b.periodNo || a.startTime.localeCompare(b.startTime));

      const grouped = new Map<string, GroupedDisplayRow>();
      for (const item of items) {
        const hasCombinedLink = Boolean(
          item.combinedBatchId || (item.combinedClasses && item.combinedClasses.length > 1)
        );
        const key = activeViewGroup
          ? item.combinedBatchId
            ? `batch__${item.combinedBatchId}`
            : item.combinedGroupId
            ? `grp__${item.combinedGroupId}__${item.periodNo}__${norm(item.subject)}`
            : item.id
          : item.id;

        const conflictText = entryClashMap.get(item.id);
        const existing = grouped.get(key);
        if (existing) {
          if (!existing.linkedIds.includes(item.id)) existing.linkedIds.push(item.id);
          if (!existing.linkedClasses.includes(item.className)) {
            existing.linkedClasses = sortClasses([...existing.linkedClasses, item.className]);
          }
          existing.isCombined = existing.linkedClasses.length > 1 || hasCombinedLink;
          if (conflictText && !existing.hasConflict) {
            existing.hasConflict = true;
            existing.conflictDetail = conflictText;
          }
        } else {
          const allLinkedClasses =
            item.combinedClasses && item.combinedClasses.length > 1
              ? sortClasses(item.combinedClasses)
              : [item.className];
          grouped.set(key, {
            key,
            primary: item,
            linkedIds: [item.id],
            linkedClasses: allLinkedClasses,
            isCombined: hasCombinedLink,
            hasConflict: Boolean(conflictText),
            conflictDetail: conflictText,
          });
        }
      }

      map[day] = Array.from(grouped.values()).sort(
        (a, b) => a.primary.periodNo - b.primary.periodNo
      );
    }

    return map;
  }, [timetableEntries, activeViewGroup, activeViewClass, viewSection, entryClashMap]);

  const viewStats = useMemo(() => {
    let total = 0;
    let combined = 0;
    let conflicts = 0;
    for (const d of DAYS) {
      for (const row of dayRowsMap[d]) {
        total += 1;
        if (row.isCombined) combined += 1;
        if (row.hasConflict) conflicts += 1;
      }
    }
    return { total, combined, conflicts };
  }, [dayRowsMap]);

  // Handlers
  const toggleNewGrpClass = (clsName: string) => {
    setNewGrpClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : sortClasses([...prev, clsName])
    );
  };

  const handleAddCombinedGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const sorted = sortClasses(Array.from(new Set(newGrpClasses.filter(Boolean))));
    if (sorted.length < 2) {
      showFeedback(
        'err',
        lang === 'hi'
          ? 'संयुक्त ग्रुप बनाने के लिए कम से कम 2 कक्षाएं चुनें।'
          : 'Select at least 2 classes to create a combined group.'
      );
      return;
    }
    const label = newGrpLabel.trim() || sorted.join(' + ');
    const newGrp: CombinedClassGroup = {
      id: generateId('cg'),
      label,
      classes: sorted,
      section: newGrpSection || 'A',
      roomNo: newGrpRoom.trim() || undefined,
    };
    onSaveGroups((prev) => [...prev, newGrp]);
    setViewMode(`group:${newGrp.id}`);
    setViewSection(newGrp.section === 'ALL' ? defaultSection : newGrp.section || defaultSection);
    setFormMode('COMBINED');
    setTtSelectedGroupId(newGrp.id);
    setTtTargetClasses(newGrp.classes);
    setTtSection(newGrp.section === 'ALL' ? defaultSection : newGrp.section || defaultSection);
    setNewGrpClasses([]);
    setNewGrpLabel('');
    setNewGrpRoom('');
    showFeedback(
      'ok',
      lang === 'hi'
        ? `ग्रुप "${label}" सेव हो गया! अब इसका टाइम-टेबल नीचे बनाएं।`
        : `Combined group "${label}" saved! Create its timetable below.`
    );
  };

  const handleQuickAddPreset = (preset: { label: string; classes: string[] }) => {
    const newGrp: CombinedClassGroup = {
      id: generateId('cg'),
      label: preset.label,
      classes: sortClasses(preset.classes),
      section: defaultSection,
    };
    onSaveGroups((prev) => [...prev, newGrp]);
    setViewMode(`group:${newGrp.id}`);
    setFormMode('COMBINED');
    setTtSelectedGroupId(newGrp.id);
    setTtTargetClasses(newGrp.classes);
    setTtSection(defaultSection);
    showFeedback(
      'ok',
      lang === 'hi'
        ? `"${preset.label}" ग्रुप बन गया!`
        : `Created group "${preset.label}"!`
    );
  };

  const handleSelectGroupPresetInForm = (grp: CombinedClassGroup) => {
    setFormMode('COMBINED');
    setTtSelectedGroupId(grp.id);
    setTtTargetClasses(sortClasses(grp.classes));
    if (grp.section && grp.section !== 'ALL') setTtSection(grp.section);
  };

  const toggleFormTargetClass = (clsName: string) => {
    setTtSelectedGroupId('');
    setTtTargetClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : sortClasses([...prev, clsName])
    );
  };

  const resetForm = () => {
    setEditingEntryId(null);
    setEditingBatchId(null);
    setEditingLinkedIds([]);
    setApplyAllDays(false);
  };

  const handleSubmitPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveTargetClasses.length === 0) {
      showFeedback(
        'err',
        lang === 'hi' ? 'कृपया कम से कम 1 कक्षा चुनें।' : 'Please select at least 1 class.'
      );
      return;
    }
    if (formMode === 'COMBINED' && effectiveTargetClasses.length < 2) {
      showFeedback(
        'err',
        lang === 'hi'
          ? 'संयुक्त पीरियड के लिए कम से कम 2 कक्षाएं चुनें (या Single Class मोड चुनें)।'
          : 'Select at least 2 classes for Combined mode (or switch to Single Class).'
      );
      return;
    }

    const isCombined = effectiveTargetClasses.length >= 2;
    const teacherNameFinal = ttTeacherName.trim() || 'Assigned Teacher';
    const teacherIdFinal = matchedTeacher?.id;
    const daysToSave: TimetableEntry['day'][] =
      !editingEntryId && applyAllDays ? DAYS : [ttDay];

    const newEntries: TimetableEntry[] = [];
    for (const day of daysToSave) {
      const batchId = isCombined
        ? editingBatchId && daysToSave.length === 1
          ? editingBatchId
          : generateId('cb')
        : undefined;
      const groupIdFinal = isCombined
        ? ttSelectedGroupId || `custom_${effectiveTargetClasses.map(norm).join('_')}`
        : undefined;
      const groupLabelFinal = isCombined ? effectiveGroupLabel : undefined;

      for (const clsName of effectiveTargetClasses) {
        const preserveId =
          !isCombined && editingEntryId && daysToSave.length === 1
            ? editingEntryId
            : generateId('tt');
        newEntries.push({
          id: preserveId,
          className: clsName,
          section: ttSection,
          day,
          periodNo: Number(ttPeriod),
          startTime: ttStart.trim() || '09:00',
          endTime: ttEnd.trim() || '09:40',
          subject: ttSubject,
          teacherName: teacherNameFinal,
          teacherId: teacherIdFinal,
          combinedGroupId: groupIdFinal,
          combinedGroupLabel: groupLabelFinal,
          combinedClasses: isCombined ? effectiveTargetClasses : undefined,
          combinedBatchId: batchId,
        });
      }
    }

    onSaveTimetable((prev) => {
      const idsToRemove = new Set<string>(editingLinkedIds);
      if (editingEntryId) idsToRemove.add(editingEntryId);
      const retained = prev.filter((item) => {
        if (idsToRemove.has(item.id)) return false;
        if (editingBatchId && item.combinedBatchId === editingBatchId) return false;
        return true;
      });
      return [...retained, ...newEntries];
    });

    // Switch view to show what the admin just added cleanly
    if (isCombined && ttSelectedGroupId) {
      setViewMode(`group:${ttSelectedGroupId}`);
    } else if (!isCombined) {
      setViewMode(`class:${effectiveTargetClasses[0]}`);
      setViewSection(ttSection);
    }

    const msgLabel = isCombined ? effectiveGroupLabel : `${effectiveTargetClasses[0]}-${ttSection}`;
    showFeedback(
      'ok',
      editingEntryId
        ? lang === 'hi'
          ? `पीरियड अपडेट हो गया: ${msgLabel} (P${ttPeriod})`
          : `Updated period for ${msgLabel} (P${ttPeriod})`
        : lang === 'hi'
        ? daysToSave.length > 1
          ? `${msgLabel} के लिए सोम–शनि (सभी 6 दिन) पीरियड जुड़ गया!`
          : `${msgLabel} के लिए ${ttDay} P${ttPeriod} जुड़ गया!`
        : daysToSave.length > 1
        ? `Added P${ttPeriod} across Mon–Sat for ${msgLabel}!`
        : `Added ${ttDay} P${ttPeriod} for ${msgLabel}!`
    );
    resetForm();
  };

  const handleEditRow = (row: GroupedDisplayRow) => {
    const item = row.primary;
    // Collect ALL linked entries for this batch so editing stays 100% synced across all classes
    const batchEntries = item.combinedBatchId
      ? timetableEntries.filter((e) => e.combinedBatchId === item.combinedBatchId)
      : row.linkedIds.length > 1
      ? timetableEntries.filter((e) => row.linkedIds.includes(e.id))
      : [item];

    const linkedClasses = sortClasses(
      Array.from(
        new Set(
          item.combinedClasses && item.combinedClasses.length > 1
            ? item.combinedClasses
            : batchEntries.map((e) => e.className)
        )
      )
    );
    const isCombined = linkedClasses.length >= 2;

    setEditingEntryId(item.id);
    setEditingBatchId(item.combinedBatchId || null);
    setEditingLinkedIds(batchEntries.map((e) => e.id));
    setFormMode(isCombined ? 'COMBINED' : 'SINGLE');
    if (isCombined) {
      setTtTargetClasses(linkedClasses);
      setTtSelectedGroupId(
        combinedClassGroups.some((g) => g.id === item.combinedGroupId)
          ? item.combinedGroupId || ''
          : ''
      );
    } else {
      setTtClass(item.className);
      setTtSelectedGroupId('');
    }
    setTtSection(item.section);
    setTtDay(item.day);
    setApplyAllDays(false);
    setTtPeriod(item.periodNo);
    setTtStart(item.startTime);
    setTtEnd(item.endTime);
    setTtSubject(item.subject);
    setTtTeacherName(item.teacherName === 'Assigned Teacher' ? '' : item.teacherName || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteAllLinked = (row: GroupedDisplayRow) => {
    const batchId = row.primary.combinedBatchId;
    const idsSet = new Set(row.linkedIds);
    onSaveTimetable((prev) =>
      prev.filter((item) => {
        if (batchId && item.combinedBatchId === batchId) return false;
        return !idsSet.has(item.id);
      })
    );
    setConfirmDeleteKey(null);
    showFeedback(
      'ok',
      lang === 'hi' ? 'संयुक्त पीरियड सभी कक्षाओं से हटा दिया गया।' : 'Combined period removed from all linked classes.'
    );
  };

  const handleDeleteSingleClassOnly = (row: GroupedDisplayRow) => {
    const targetId = row.primary.id;
    const removedClass = row.primary.className;
    const batchId = row.primary.combinedBatchId;
    onSaveTimetable((prev) => {
      const remainingInBatch = batchId
        ? prev.filter((x) => x.combinedBatchId === batchId && x.id !== targetId)
        : [];
      const newClasses = sortClasses(remainingInBatch.map((x) => x.className));
      return prev
        .filter((x) => x.id !== targetId)
        .map((x) => {
          if (batchId && x.combinedBatchId === batchId) {
            return newClasses.length >= 2
              ? { ...x, combinedClasses: newClasses, combinedGroupLabel: newClasses.join(' + ') }
              : {
                  ...x,
                  combinedClasses: undefined,
                  combinedGroupLabel: undefined,
                  combinedGroupId: undefined,
                  combinedBatchId: undefined,
                };
          }
          return x;
        });
    });
    setConfirmDeleteKey(null);
    showFeedback(
      'ok',
      lang === 'hi'
        ? `पीरियड केवल ${removedClass} से हटाया गया।`
        : `Period removed from ${removedClass} only.`
    );
  };

  return (
    <div className="space-y-4">
      {/* Feedback banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Combined Class Groups Manager */}
      <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGroupManager((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-indigo-50 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F2744] truncate">
                {lang === 'hi'
                  ? 'संयुक्त कक्षा ग्रुप (Combined Class Groups)'
                  : 'Combined Class Groups'}
              </h3>
              <p className="text-[11px] text-slate-600 truncate">
                {lang === 'hi'
                  ? 'जैसे Nursery + LKG + UKG या Class 1 + Class 2 को एक साथ जोड़कर 1 क्लिक में टाइम-टेबल बनाएं'
                  : 'Group classes like Nursery + LKG + UKG or Class 1 + Class 2 to schedule them together'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700">
              {combinedClassGroups.length} {lang === 'hi' ? 'ग्रुप' : 'Groups'}
            </span>
            {showGroupManager ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </div>
        </button>

        {showGroupManager && (
          <div className="px-4 pb-4 pt-2 border-t border-indigo-100 space-y-3 bg-white/70">
            {/* Existing groups */}
            {combinedClassGroups.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {combinedClassGroups.map((grp) => {
                  const isViewing = viewMode === `group:${grp.id}`;
                  return (
                    <div
                      key={grp.id}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-all ${
                        isViewing
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-800 border-indigo-200 hover:border-indigo-400'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode(`group:${grp.id}`);
                          if (grp.section && grp.section !== 'ALL') setViewSection(grp.section);
                          handleSelectGroupPresetInForm(grp);
                        }}
                        className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"
                        title={lang === 'hi' ? 'इस ग्रुप का टाइम-टेबल देखें' : 'View timetable for this group'}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{grp.label}</span>
                        {grp.section && grp.section !== 'ALL' && (
                          <span className={`text-[10px] px-1.5 py-0.2 rounded ${isViewing ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
                            Sec {grp.section}
                          </span>
                        )}
                        {grp.roomNo && (
                          <span className={`text-[10px] ${isViewing ? 'text-indigo-100' : 'text-slate-500'}`}>
                            · {grp.roomNo}
                          </span>
                        )}
                      </button>

                      {confirmDeleteGrpId === grp.id ? (
                        <div className="inline-flex items-center gap-1 ml-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSaveGroups((prev) => prev.filter((g) => g.id !== grp.id));
                              if (viewMode === `group:${grp.id}`) setViewMode(`class:${defaultClass}`);
                              if (ttSelectedGroupId === grp.id) setTtSelectedGroupId('');
                              setConfirmDeleteGrpId(null);
                            }}
                            className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {lang === 'hi' ? 'हटाएं' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGrpId(null)}
                            className={`px-1 py-0.5 rounded text-[10px] cursor-pointer ${isViewing ? 'text-white/90 hover:bg-indigo-500' : 'text-slate-500 hover:bg-slate-100'}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGrpId(grp.id)}
                          title={lang === 'hi' ? 'ग्रुप हटाएं' : 'Delete Group'}
                          className={`p-0.5 rounded cursor-pointer ${isViewing ? 'text-indigo-200 hover:text-white' : 'text-slate-400 hover:text-rose-600'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick 1-click presets */}
            {presetSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">
                  {lang === 'hi' ? 'त्वरित विकल्प (1-Click):' : 'Quick Presets:'}
                </span>
                {presetSuggestions.slice(0, 4).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleQuickAddPreset(preset)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-dashed border-indigo-300 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            {/* Create custom combined group */}
            <form onSubmit={handleAddCombinedGroup} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700">
                  {lang === 'hi' ? 'नया संयुक्त ग्रुप बनाएं (कम से कम 2 कक्षाएं चुनें):' : 'Create Custom Combined Group (pick 2+ classes):'}
                </span>
                {newGrpClasses.length >= 2 && (
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                    {newGrpLabel.trim() || newGrpClasses.join(' + ')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {coreDirectory.classes.map((cls) => {
                  const checked = newGrpClasses.includes(cls.name);
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleNewGrpClass(cls.name)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {cls.name}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                <input
                  value={newGrpLabel}
                  onChange={(e) => setNewGrpLabel(e.target.value)}
                  placeholder={lang === 'hi' ? 'ग्रुप नाम (वैकल्पिक: Pre-Primary)' : 'Group Name (optional)'}
                  className="h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                />
                <select
                  value={newGrpSection}
                  onChange={(e) => setNewGrpSection(e.target.value)}
                  className="h-8 px-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="ALL">{lang === 'hi' ? 'सभी Section (ALL)' : 'All Sections'}</option>
                  {coreDirectory.sections.map((s) => (
                    <option key={s.id} value={s.name}>Section {s.name}</option>
                  ))}
                </select>
                <input
                  value={newGrpRoom}
                  onChange={(e) => setNewGrpRoom(e.target.value)}
                  placeholder={lang === 'hi' ? 'कमरा नं. (जैसे Room 1)' : 'Room / Hall (optional)'}
                  className="h-8 px-2.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={newGrpClasses.length < 2}
                  className="h-8 px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  {lang === 'hi' ? 'ग्रुप सेव करें' : 'Save Group'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* 2. Add / Edit Timetable Period Form */}
      <form
        onSubmit={handleSubmitPeriod}
        className={`bg-white border rounded-2xl p-4 space-y-3 shadow-xs ${
          editingEntryId ? 'border-amber-400 ring-1 ring-amber-200' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#0F2744]">
              {editingEntryId
                ? lang === 'hi'
                  ? 'पीरियड एडिट करें'
                  : 'Edit Period'
                : lang === 'hi'
                ? 'नया पीरियड जोड़ें'
                : 'Add Timetable Period'}
            </h3>
            {editingEntryId && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                {formMode === 'COMBINED'
                  ? lang === 'hi'
                    ? 'संयुक्त अपडेट'
                    : 'Combined Update'
                  : 'Editing'}
              </span>
            )}
          </div>

          {/* Single vs Combined Mode Toggle */}
          <div className="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setFormMode('SINGLE');
                setTtSelectedGroupId('');
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                formMode === 'SINGLE' ? 'bg-white text-[#0F2744] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'hi' ? 'अकेली कक्षा (Single)' : 'Single Class'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormMode('COMBINED');
                if (ttTargetClasses.length < 2 && combinedClassGroups.length > 0) {
                  handleSelectGroupPresetInForm(combinedClassGroups[0]);
                }
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors ${
                formMode === 'COMBINED' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3 h-3" />
              {lang === 'hi' ? 'संयुक्त कक्षाएं (Combined)' : 'Combined Classes'}
            </button>
          </div>
        </div>

        {/* Combined Class Picker */}
        {formMode === 'COMBINED' && (
          <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3 space-y-2">
            {combinedClassGroups.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-indigo-900 mr-1">
                  {lang === 'hi' ? 'सेव ग्रुप चुनें:' : 'Saved Groups:'}
                </span>
                {combinedClassGroups.map((grp) => {
                  const selected = ttSelectedGroupId === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => handleSelectGroupPresetInForm(grp)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        selected
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                      }`}
                    >
                      {grp.label}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 mr-1">
                {lang === 'hi' ? 'या कक्षाएं टिक करें:' : 'Or tick classes:'}
              </span>
              {coreDirectory.classes.map((cls) => {
                const checked = ttTargetClasses.includes(cls.name);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => toggleFormTargetClass(cls.name)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      checked
                        ? 'bg-[#0F2744] text-white border-[#0F2744]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {checked ? '✓ ' : ''}
                    {cls.name}
                  </button>
                );
              })}
            </div>
            {effectiveTargetClasses.length >= 2 && (
              <p className="text-[11px] font-semibold text-indigo-800">
                <Users className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                {lang === 'hi'
                  ? `यह पीरियड एक साथ ${effectiveGroupLabel} (${effectiveTargetClasses.length} कक्षाओं) में जुड़ जाएगा — और Teacher Clash वॉर्निंग गलत अलर्ट नहीं देगी।`
                  : `Saves linked across ${effectiveGroupLabel} (${effectiveTargetClasses.length} classes) — won't trigger false teacher clash warnings.`}
              </p>
            )}
          </div>
        )}

        {/* Main Period Fields */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end">
          {formMode === 'SINGLE' && (
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {lang === 'hi' ? 'कक्षा (Class)' : 'Class'}
              </label>
              <select
                value={ttClass}
                onChange={(e) => setTtClass(e.target.value)}
                className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {coreDirectory.classes.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Section</label>
            <select
              value={ttSection}
              onChange={(e) => setTtSection(e.target.value)}
              className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {coreDirectory.sections.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'hi' ? 'दिन (Day)' : 'Day'}
            </label>
            <select
              value={ttDay}
              disabled={!editingEntryId && applyAllDays}
              onChange={(e) => setTtDay(e.target.value as TimetableEntry['day'])}
              className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {lang === 'hi' ? `${DAY_SHORT_HI[d]} (${d.slice(0, 3)})` : d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Period #</label>
            <input
              type="number"
              min={1}
              max={10}
              value={ttPeriod}
              onChange={(e) => setTtPeriod(Number(e.target.value))}
              className="w-full h-9 px-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'hi' ? 'समय (Start - End)' : 'Start - End'}
            </label>
            <div className="flex gap-1">
              <input
                value={ttStart}
                onChange={(e) => setTtStart(e.target.value)}
                placeholder="09:00"
                className="w-1/2 h-9 px-1.5 text-[11px] font-mono border border-slate-200 rounded-lg"
              />
              <input
                value={ttEnd}
                onChange={(e) => setTtEnd(e.target.value)}
                placeholder="09:40"
                className="w-1/2 h-9 px-1.5 text-[11px] font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'hi' ? 'विषय (Subject)' : 'Subject'}
            </label>
            <select
              value={ttSubject}
              onChange={(e) => setTtSubject(e.target.value)}
              className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {coreDirectory.subjects.map((sub) => (
                <option key={sub.id} value={sub.name}>{sub.name}</option>
              ))}
            </select>
          </div>
          <div className={formMode === 'COMBINED' ? 'col-span-2 sm:col-span-2' : ''}>
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'hi' ? 'शिक्षक (Teacher)' : 'Teacher'}
            </label>
            <input
              list="mmps-tt-teachers"
              value={ttTeacherName}
              onChange={(e) => setTtTeacherName(e.target.value)}
              placeholder={lang === 'hi' ? 'शिक्षक चुनें या लिखें' : 'Select or type teacher'}
              className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg"
            />
            <datalist id="mmps-tt-teachers">
              {coreDirectory.teachers.map((tch) => (
                <option key={tch.id} value={tch.name} />
              ))}
            </datalist>
          </div>
          <div className="flex gap-1.5">
            <button
              type="submit"
              className="flex-1 h-9 px-3 rounded-lg bg-[#0F2744] text-white text-xs font-bold hover:bg-[#1a3a63] cursor-pointer whitespace-nowrap"
            >
              {editingEntryId
                ? lang === 'hi' ? 'अपडेट करें' : 'Update'
                : lang === 'hi' ? 'जोड़ें' : 'Add Period'}
            </button>
            {editingEntryId && (
              <button
                type="button"
                onClick={resetForm}
                className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द' : 'Cancel'}
              </button>
            )}
          </div>
        </div>

        {/* Apply to Mon–Sat shortcut */}
        {!editingEntryId && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={applyAllDays}
                onChange={(e) => setApplyAllDays(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-indigo-600"
              />
              {lang === 'hi'
                ? 'सोमवार से शनिवार (सभी 6 दिन) एक साथ लागू करें'
                : 'Apply to Monday–Saturday (all 6 days at once)'}
            </label>
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {lang === 'hi' ? '24 घंटे प्रारूप (जैसे 09:00 - 09:40)' : '24h format (e.g. 09:00 - 09:40)'}
            </span>
          </div>
        )}

        {/* Smart Clash Warning Banner */}
        {formClashes.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                {lang === 'hi'
                  ? `चेतावनी: ${ttTeacherName.trim()} पहले से किसी अन्य कक्षा में व्यस्त हैं!`
                  : `Teacher Clash Warning: ${ttTeacherName.trim()} is already scheduled in another class!`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {formClashes.slice(0, 6).map((c, idx) => (
                  <span
                    key={`${c.day}_${c.periodNo}_${idx}`}
                    className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[11px] font-semibold"
                  >
                    {lang === 'hi' ? DAY_SHORT_HI[c.day] : c.day.slice(0, 3)} P{c.periodNo}: {c.label} ({c.subject})
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-amber-700">
                {lang === 'hi'
                  ? 'यदि ये दोनों कक्षाएं साथ में पढ़ाई जानी हैं, तो "Combined Classes" मोड चुनें ताकि गलत क्लैश न आए।'
                  : 'If these classes are taught together, switch to Combined Classes mode to link them cleanly.'}
              </p>
            </div>
          </div>
        )}
      </form>

      {/* 3. Schedule View Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600">
            {lang === 'hi' ? 'टाइम-टेबल देखें:' : 'View Timetable:'}
          </span>
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value)}
            className="h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white text-[#0F2744]"
          >
            {combinedClassGroups.length > 0 && (
              <optgroup label={lang === 'hi' ? 'संयुक्त कक्षा ग्रुप (Combined)' : 'Combined Class Groups'}>
                {combinedClassGroups.map((g) => (
                  <option key={g.id} value={`group:${g.id}`}>
                    {g.label} {g.section && g.section !== 'ALL' ? `(Sec ${g.section})` : ''}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={lang === 'hi' ? 'अलग-अलग कक्षा (Individual)' : 'Individual Classes'}>
              {coreDirectory.classes.map((c) => (
                <option key={c.id} value={`class:${c.name}`}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </select>

          {!activeViewGroup && (
            <select
              value={viewSection}
              onChange={(e) => setViewSection(e.target.value)}
              className="h-9 px-2.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              {coreDirectory.sections.map((s) => (
                <option key={s.id} value={s.name}>
                  Section {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
            {viewStats.total} {lang === 'hi' ? 'पीरियड' : 'Periods'}
          </span>
          {viewStats.combined > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 inline-flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              {viewStats.combined} {lang === 'hi' ? 'संयुक्त' : 'Combined'}
            </span>
          )}
          {viewStats.conflicts > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 inline-flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {viewStats.conflicts} {lang === 'hi' ? 'क्लैश' : 'Clash'}
            </span>
          )}
        </div>
      </div>

      {/* 3B. Timetable Download & Print Center (Class / Teacher / All Together) */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0F2744] to-indigo-950 text-white rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-amber-300 shrink-0" />
            <h4 className="text-xs sm:text-sm font-extrabold">
              {lang === 'hi'
                ? 'टाइम-टेबल डाउनलोड एवं प्रिंट सेंटर (PDF / Print / Excel)'
                : 'Timetable Download & Print Center (PDF / Print / Excel)'}
            </h4>
          </div>
          <span className="text-[10px] font-bold text-indigo-200">
            {lang === 'hi'
              ? 'हर शिक्षक का अलग-अलग या पूरा एक साथ मास्टर पैक प्रिंट करें'
              : 'Download individual teachers or the entire master booklet'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
          {/* Box A: Current Class / Combined Group */}
          <div className="bg-white/10 border border-white/15 rounded-xl p-2.5 space-y-2">
            <div className="text-[10px] font-bold text-amber-200 uppercase tracking-wide">
              {lang === 'hi' ? '1. चुनी हुई कक्षा / ग्रुप' : '1. Selected Class / Group'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const label = activeViewGroup
                    ? `${activeViewGroup.label}${activeViewGroup.section && activeViewGroup.section !== 'ALL' ? ` (Sec ${activeViewGroup.section})` : ''}`
                    : `${activeViewClass}-${viewSection}`;
                  const filtered = timetableEntries.filter((entry) => {
                    if (activeViewGroup) {
                      const clsMatch = activeViewGroup.classes.some(
                        (c) => norm(c) === norm(entry.className)
                      );
                      const secMatch =
                        !activeViewGroup.section ||
                        activeViewGroup.section === 'ALL' ||
                        norm(entry.section) === norm(activeViewGroup.section);
                      return (entry.combinedGroupId === activeViewGroup.id || clsMatch) && secMatch;
                    }
                    return (
                      norm(entry.className) === norm(activeViewClass) &&
                      norm(entry.section) === norm(viewSection)
                    );
                  });
                  printSingleClassTimetable(
                    label,
                    filtered,
                    coreDirectory.settings,
                    Boolean(activeViewGroup)
                  );
                }}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#0F2744] hover:bg-amber-100 text-[11px] font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'PDF / प्रिंट' : 'PDF / Print'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const label = activeViewGroup
                    ? activeViewGroup.label
                    : `${activeViewClass}-${viewSection}`;
                  const filtered = timetableEntries.filter((entry) => {
                    if (activeViewGroup) {
                      return (
                        entry.combinedGroupId === activeViewGroup.id ||
                        activeViewGroup.classes.some((c) => norm(c) === norm(entry.className))
                      );
                    }
                    return (
                      norm(entry.className) === norm(activeViewClass) &&
                      norm(entry.section) === norm(viewSection)
                    );
                  });
                  exportClassTimetableExcel(label, filtered, coreDirectory.settings);
                }}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-[11px] font-extrabold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printAllClassesBooklet(
                    coreDirectory.classes.map((c) => c.name),
                    combinedClassGroups,
                    timetableEntries,
                    coreDirectory.settings
                  )
                }
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/80 hover:bg-indigo-400 text-white text-[11px] font-bold cursor-pointer"
              >
                <span>{lang === 'hi' ? 'सभी कक्षाएं' : 'All Classes'}</span>
              </button>
            </div>
          </div>

          {/* Box B: Single Teacher Picker */}
          <div className="bg-white/10 border border-white/15 rounded-xl p-2.5 space-y-2">
            <div className="text-[10px] font-bold text-amber-200 uppercase tracking-wide">
              {lang === 'hi' ? '2. किसी एक शिक्षक का टाइम-टेबल' : '2. Single Teacher Timetable'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <select
                value={printTeacherId || coreDirectory.teachers[0]?.id || ''}
                onChange={(e) => setPrintTeacherId(e.target.value)}
                disabled={coreDirectory.teachers.length === 0}
                className="flex-1 min-w-[120px] h-8 px-2 rounded-lg bg-white text-slate-900 text-[11px] font-bold"
              >
                {coreDirectory.teachers.length === 0 ? (
                  <option value="">No teachers</option>
                ) : (
                  coreDirectory.teachers.map((tch) => (
                    <option key={tch.id} value={tch.id}>
                      {tch.name}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={coreDirectory.teachers.length === 0}
                onClick={() => {
                  const tch =
                    coreDirectory.teachers.find((t) => t.id === printTeacherId) ||
                    coreDirectory.teachers[0];
                  if (tch) {
                    printSingleTeacherTimetable(tch, timetableEntries, coreDirectory.settings);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#0F2744] hover:bg-amber-100 disabled:opacity-40 text-[11px] font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={coreDirectory.teachers.length === 0}
                onClick={() => {
                  const tch =
                    coreDirectory.teachers.find((t) => t.id === printTeacherId) ||
                    coreDirectory.teachers[0];
                  if (tch) {
                    exportSingleTeacherTimetableExcel(tch, timetableEntries, coreDirectory.settings);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white text-[11px] font-extrabold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Box C: ALL Teachers Together */}
          <div className="bg-white/10 border border-white/15 rounded-xl p-2.5 space-y-2">
            <div className="text-[10px] font-bold text-amber-200 uppercase tracking-wide">
              {lang === 'hi'
                ? '3. सभी शिक्षकों का एक साथ (All Staff)'
                : '3. All Teachers Together'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={coreDirectory.teachers.length === 0}
                onClick={() =>
                  printAllTeachersTimetable(
                    coreDirectory.teachers,
                    timetableEntries,
                    coreDirectory.settings,
                    'BOOKLET'
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[11px] font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'पूरा बुकलेट (PDF)' : 'Full Booklet'}</span>
              </button>
              <button
                type="button"
                disabled={coreDirectory.teachers.length === 0}
                onClick={() =>
                  printAllTeachersTimetable(
                    coreDirectory.teachers,
                    timetableEntries,
                    coreDirectory.settings,
                    'MATRIX'
                  )
                }
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#0F2744] hover:bg-indigo-100 disabled:opacity-40 text-[11px] font-extrabold cursor-pointer"
              >
                <span>{lang === 'hi' ? 'मास्टर शीट' : 'Matrix'}</span>
              </button>
              <button
                type="button"
                disabled={coreDirectory.teachers.length === 0}
                onClick={() =>
                  exportAllTeachersTimetableExcel(
                    coreDirectory.teachers,
                    timetableEntries,
                    coreDirectory.settings
                  )
                }
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white text-[11px] font-extrabold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Weekly Day Cards (Monday – Saturday) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((day) => {
          const rows = dayRowsMap[day];
          const viewTitle = activeViewGroup
            ? `${activeViewGroup.label}${activeViewGroup.section && activeViewGroup.section !== 'ALL' ? ` · Sec ${activeViewGroup.section}` : ''}`
            : `${activeViewClass}-${viewSection}`;

          return (
            <div key={day} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
                <h3 className="text-sm font-bold text-[#0F2744]">
                  {lang === 'hi' ? `${DAY_SHORT_HI[day]} (${day.slice(0, 3)})` : day}
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[160px]" title={viewTitle}>
                  {viewTitle}
                </span>
              </div>

              {rows.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  {lang === 'hi' ? 'कोई पीरियड निर्धारित नहीं' : 'No periods scheduled'}
                </p>
              ) : (
                <div className="space-y-2">
                  {rows.map((row) => {
                    const item = row.primary;
                    const displayGroupText =
                      item.combinedGroupLabel || row.linkedClasses.join(' + ');
                    const isDeleting = confirmDeleteKey === row.key;

                    return (
                      <div
                        key={row.key}
                        className={`rounded-xl p-2.5 border transition-colors ${
                          row.hasConflict
                            ? 'bg-amber-50/70 border-amber-300'
                            : row.isCombined
                            ? 'bg-indigo-50/50 border-indigo-200'
                            : 'bg-slate-50 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-[#0F2744] text-white text-[10px] font-mono font-bold">
                                P{item.periodNo}
                              </span>
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {item.subject}
                              </span>
                              {row.isCombined && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                                  <Link2 className="w-2.5 h-2.5" />
                                  {displayGroupText}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 font-mono">
                              {item.startTime}–{item.endTime} ·{' '}
                              <span className="font-sans font-semibold text-slate-700">
                                {item.teacherName}
                              </span>
                            </p>
                            {row.hasConflict && row.conflictDetail && (
                              <p className="text-[10px] font-bold text-amber-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                {lang === 'hi'
                                  ? `क्लैश: ${row.conflictDetail}`
                                  : `Clash with ${row.conflictDetail}`}
                              </p>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title={lang === 'hi' ? 'पीरियड एडिट करें' : 'Edit Period'}
                              onClick={() => handleEditRow(row)}
                              className="text-[#0018A8] p-1 hover:bg-blue-100 rounded cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={lang === 'hi' ? 'पीरियड हटाएं' : 'Delete Period'}
                              onClick={() => {
                                if (row.isCombined) {
                                  setConfirmDeleteKey(isDeleting ? null : row.key);
                                } else {
                                  onSaveTimetable((prev) => prev.filter((x) => x.id !== item.id));
                                }
                              }}
                              className="text-rose-600 p-1 hover:bg-rose-100 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Inline delete options for combined periods (zero window.confirm) */}
                        {isDeleting && row.isCombined && (
                          <div className="mt-2 pt-2 border-t border-indigo-200/70 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteAllLinked(row)}
                              className="px-2 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              {lang === 'hi'
                                ? `सभी ${row.linkedClasses.length} कक्षाओं से हटाएं`
                                : `Delete All (${row.linkedClasses.length})`}
                            </button>
                            {!activeViewGroup && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSingleClassOnly(row)}
                                className="px-2 py-1 rounded-md bg-white border border-rose-300 text-rose-700 text-[10px] font-bold cursor-pointer"
                              >
                                {lang === 'hi'
                                  ? `सिर्फ ${item.className} से हटाएं`
                                  : `${item.className} Only`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="px-2 py-1 rounded-md text-slate-600 text-[10px] font-semibold hover:bg-slate-200/70 cursor-pointer"
                            >
                              {lang === 'hi' ? 'रद्द' : 'Cancel'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
