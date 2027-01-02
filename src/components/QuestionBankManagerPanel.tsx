import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileText,
  GraduationCap,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import {
  ClassSubjectQuestionBank,
  generateDefault54QuestionBank,
  getQuestionBankQuotaSummary,
  makeQuestionBankKey,
  QUESTION_BANK_QUOTA_SPECS,
  QuestionBankCategoryId,
  QuestionBankEntry,
  QuestionBankStaffAssignment,
  QuestionBankStoreMap,
} from '../lib/rskQuestionBankEngine';
import {
  printElementWithStyles,
  saveElementToJpeg,
  saveElementToPdf,
} from '../lib/printUtils';
import { generateId } from '../lib/mediaUtils';
import { Teacher } from '../types/erp';

export interface AssignedExamSubjectOption {
  name: string;
  source: 'EXAM' | 'ASSIGNED';
}

interface QuestionBankManagerPanelProps {
  lang: 'hi' | 'en';
  schoolName: string;
  schoolLogo?: string;
  activeSession: string;
  classes: string[];
  getAssignedSubjectsForClass: (className: string) => AssignedExamSubjectOption[];
  selectedClass: string;
  selectedSubject: string;
  onSelectClass: (className: string) => void;
  onSelectSubject: (subject: string) => void;
  bankStore: QuestionBankStoreMap;
  onSaveBank: (bank: ClassSubjectQuestionBank) => void;
  onGenerate3SetPaperFromBank: (bank: ClassSubjectQuestionBank) => void;
  onPushSingleQuestionToPaper: (entry: QuestionBankEntry) => void;
  teachers?: Teacher[];
  staffAssignments?: QuestionBankStaffAssignment[];
  onAssignBankToStaff?: (params: {
    bank: ClassSubjectQuestionBank;
    teacherId: string;
    teacherName: string;
    dueDate: string;
    instructionNote: string;
  }) => void;
  onRevokeStaffAssignment?: (assignmentId: string) => void;
  onSendBankAsHomeworkToStudents?: (params: {
    bank: ClassSubjectQuestionBank;
    categoryScope: 'ALL' | QuestionBankCategoryId;
    dueDate: string;
    instructionNote: string;
  }) => void;
}

export const QuestionBankManagerPanel: React.FC<QuestionBankManagerPanelProps> = ({
  lang,
  schoolName,
  schoolLogo,
  activeSession,
  classes,
  getAssignedSubjectsForClass,
  selectedClass,
  selectedSubject,
  onSelectClass,
  onSelectSubject,
  bankStore,
  onSaveBank,
  onGenerate3SetPaperFromBank,
  onPushSingleQuestionToPaper,
  teachers = [],
  staffAssignments = [],
  onAssignBankToStaff,
  onRevokeStaffAssignment,
  onSendBankAsHomeworkToStudents,
}) => {
  const [activeCategory, setActiveCategory] = useState<'ALL' | QuestionBankCategoryId>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  // Add / Edit form state
  const [formCategory, setFormCategory] = useState<QuestionBankCategoryId>('MCQ');
  const [formChapter, setFormChapter] = useState('अध्याय 1');
  const [formQuestionHi, setFormQuestionHi] = useState('');
  const [formQuestionEn, setFormQuestionEn] = useState('');
  const [formMarks, setFormMarks] = useState(1);

  const [exportingFormat, setExportingFormat] = useState<'PDF' | 'JPEG' | null>(null);
  const bankPrintRef = useRef<HTMLDivElement | null>(null);

  // Admin -> Staff Assignment & Direct Student Homework state
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 7);
    return dt.toISOString().split('T')[0];
  });
  const [assignNote, setAssignNote] = useState('');
  const [directHwScope, setDirectHwScope] = useState<'ALL' | QuestionBankCategoryId>('ALL');

  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.isActive !== false),
    [teachers]
  );

  // Sort teachers so those assigned to selectedClass / activeSubject appear first
  const sortedTeachersForBank = useMemo(() => {
    const clsNorm = selectedClass.trim().toLowerCase();
    const subNorm = (selectedSubject || '').trim().toLowerCase();
    return [...activeTeachers]
      .map((t) => {
        const isSubjectMatch =
          (t.classSubjectAssignments || []).some(
            (a) =>
              String(a.className || '').trim().toLowerCase() === clsNorm &&
              String(a.subject || '').trim().toLowerCase() === subNorm
          ) ||
          ((t.assignedClasses || []).some(
            (c) => String(c || '').trim().toLowerCase() === clsNorm
          ) &&
            (t.subjects || []).some(
              (s) => String(s || '').trim().toLowerCase() === subNorm
            ));
        const isClassMatch =
          (t.assignedClasses || []).some(
            (c) => String(c || '').trim().toLowerCase() === clsNorm
          ) ||
          (t.classSubjectAssignments || []).some(
            (a) => String(a.className || '').trim().toLowerCase() === clsNorm
          );
        const score = isSubjectMatch ? 2 : isClassMatch ? 1 : 0;
        return { teacher: t, score, isSubjectMatch, isClassMatch };
      })
      .sort((a, b) => b.score - a.score || a.teacher.name.localeCompare(b.teacher.name));
  }, [activeTeachers, selectedClass, selectedSubject]);

  const assignedSubjects = useMemo(
    () => getAssignedSubjectsForClass(selectedClass),
    [getAssignedSubjectsForClass, selectedClass]
  );

  const activeSubject = useMemo(() => {
    if (assignedSubjects.some((s) => s.name === selectedSubject)) return selectedSubject;
    return assignedSubjects[0]?.name || selectedSubject || 'Mathematics';
  }, [assignedSubjects, selectedSubject]);

  const bankKey = useMemo(
    () => makeQuestionBankKey(selectedClass, activeSubject),
    [selectedClass, activeSubject]
  );

  // Auto-resolve stored bank or generate standard 54-question RSKMP bank on the fly
  const currentBank = useMemo<ClassSubjectQuestionBank>(() => {
    const stored = bankStore[bankKey];
    if (stored && Array.isArray(stored.items) && stored.items.length > 0) {
      return stored;
    }
    return generateDefault54QuestionBank(selectedClass, activeSubject);
  }, [bankStore, bankKey, selectedClass, activeSubject]);

  const isSavedInCloud = Boolean(bankStore[bankKey]);

  const quotaSummary = useMemo(
    () => getQuestionBankQuotaSummary(currentBank.items),
    [currentBank.items]
  );

  const currentBankStaffAssignments = useMemo(
    () => staffAssignments.filter((a) => a.bankKey === bankKey),
    [staffAssignments, bankKey]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentBank.items.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.questionHi.toLowerCase().includes(q) ||
        item.questionEn.toLowerCase().includes(q) ||
        (item.chapter || '').toLowerCase().includes(q)
      );
    });
  }, [currentBank.items, activeCategory, searchQuery]);

  const commitBankItems = (nextItems: QuestionBankEntry[]) => {
    onSaveBank({
      bankKey,
      className: selectedClass,
      subject: activeSubject,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAutoFill54 = () => {
    const fresh = generateDefault54QuestionBank(selectedClass, activeSubject);
    onSaveBank(fresh);
    setEditingEntryId(null);
  };

  const handleStartEdit = (entry: QuestionBankEntry) => {
    setEditingEntryId(entry.id);
    setFormCategory(entry.category);
    setFormChapter(entry.chapter || 'अध्याय 1');
    setFormQuestionHi(entry.questionHi);
    setFormQuestionEn(entry.questionEn);
    setFormMarks(entry.marks);
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestionHi.trim() && !formQuestionEn.trim()) return;

    if (editingEntryId) {
      const updated = currentBank.items.map((item) =>
        item.id === editingEntryId
          ? {
              ...item,
              category: formCategory,
              chapter: formChapter.trim() || undefined,
              questionHi: formQuestionHi.trim() || formQuestionEn.trim(),
              questionEn: formQuestionEn.trim() || formQuestionHi.trim(),
              marks: Math.max(1, Number(formMarks || 1)),
            }
          : item
      );
      commitBankItems(updated);
      setEditingEntryId(null);
    } else {
      const newEntry: QuestionBankEntry = {
        id: generateId('qbq'),
        category: formCategory,
        chapter: formChapter.trim() || undefined,
        questionHi: formQuestionHi.trim() || formQuestionEn.trim(),
        questionEn: formQuestionEn.trim() || formQuestionHi.trim(),
        marks: Math.max(1, Number(formMarks || 1)),
      };
      commitBankItems([...currentBank.items, newEntry]);
    }

    setFormQuestionHi('');
    setFormQuestionEn('');
  };

  const handleDeleteEntry = (entryId: string) => {
    commitBankItems(currentBank.items.filter((i) => i.id !== entryId));
    if (editingEntryId === entryId) setEditingEntryId(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Question Bank Header + Class & Assigned Exam Subjects Selector */}
      <div className="bg-white rounded-2xl border-2 border-indigo-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-700" />
              <span>
                {lang === 'hi'
                  ? 'कक्षा व विषय-वार प्रश्न बैंक (Question Bank — 54 प्रश्न प्रति विषय)'
                  : 'Class & Subject Question Bank (54 Questions per Subject)'}
              </span>
            </h3>
            <p className="text-[11px] font-semibold text-slate-600">
              मानक कोटा: <strong>10 MCQ</strong> + <strong>10 रिक्त स्थान</strong> +{' '}
              <strong>12 Short (2 अंक)</strong> + <strong>12 Medium (3 अंक)</strong> +{' '}
              <strong>10 Long (5 अंक)</strong> = <strong>54 प्रश्न</strong> · सभी परीक्षा-चयनित विषयों के लिए
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onGenerate3SetPaperFromBank(currentBank)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:opacity-95 text-white text-xs font-black cursor-pointer shadow-sm"
            >
              <Wand2 className="w-4 h-4" />
              <span>⚡ इस बैंक से 3 सेट (Set-A, B, C) पेपर बनाएं</span>
            </button>
            <button
              type="button"
              onClick={handleAutoFill54}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-[#0B1D51] border border-amber-300 text-xs font-extrabold cursor-pointer"
              title="इस कक्षा व विषय के लिए 10+10+12+12+10 = 54 प्रश्न ऑटो-भरें"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>54 प्रश्न ऑटो-भरें</span>
            </button>
            <button
              type="button"
              onClick={() => onSaveBank(currentBank)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1D51] hover:bg-slate-900 text-amber-300 text-xs font-extrabold cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>{isSavedInCloud ? 'क्लाउड में अपडेट करें' : 'क्लाउड में सेव करें'}</span>
            </button>
          </div>
        </div>

        {/* Class Picker + Assigned/Exam Subjects Chips */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
              1. कक्षा चुनें (Select Class)
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                const nextCls = e.target.value;
                onSelectClass(nextCls);
                const subs = getAssignedSubjectsForClass(nextCls);
                if (subs.length > 0 && !subs.some((s) => s.name === activeSubject)) {
                  onSelectSubject(subs[0].name);
                }
              }}
              className="w-full px-3 py-2 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 text-xs font-black text-[#0B1D51]"
            >
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-9">
            <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
              2. {selectedClass} के परीक्षा हेतु चयनित / असाइन विषय (Assigned &amp; Exam Subjects — {assignedSubjects.length})
            </label>
            <div className="flex flex-wrap gap-1.5">
              {assignedSubjects.map((sub) => {
                const key = makeQuestionBankKey(selectedClass, sub.name);
                const saved = bankStore[key];
                const count = saved ? saved.items.length : 54;
                const isSelected = activeSubject === sub.name;
                return (
                  <button
                    key={sub.name}
                    type="button"
                    onClick={() => {
                      onSelectSubject(sub.name);
                      setEditingEntryId(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51] shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-indigo-50'
                    }`}
                  >
                    <span>{sub.name}</span>
                    {sub.source === 'EXAM' && (
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-black ${
                          isSelected ? 'bg-amber-400 text-slate-950' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Exam
                      </span>
                    )}
                    <span
                      className={`text-[9.5px] font-mono font-black px-1 rounded ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {count}Q
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 54-Question Quota Tracker Bar (10 MCQ + 10 Fill Blanks + 12 Short + 12 Medium + 10 Long) */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveCategory('ALL')}
            className={`rounded-xl p-2 text-left border-2 cursor-pointer transition-all ${
              activeCategory === 'ALL'
                ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div className="text-[10px] font-bold opacity-80">कुल प्रश्न (Total)</div>
            <div className="text-sm font-black font-mono flex items-center justify-between">
              <span>
                {quotaSummary.totalCount}/{quotaSummary.targetTotal}
              </span>
              {quotaSummary.isFull54 && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            </div>
          </button>

          {quotaSummary.byCategory.map((cat) => {
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  setFormCategory(cat.id);
                  setFormMarks(cat.defaultMarks);
                }}
                className={`rounded-xl p-2 text-left border-2 cursor-pointer transition-all ${
                  selected
                    ? 'bg-indigo-700 text-white border-indigo-900 shadow-xs'
                    : cat.isComplete
                    ? 'bg-emerald-50/70 text-slate-900 border-emerald-200 hover:bg-emerald-100/70'
                    : 'bg-amber-50/70 text-slate-900 border-amber-200 hover:bg-amber-100/70'
                }`}
              >
                <div className="text-[10px] font-bold truncate">
                  {cat.shortLabelHi} ({cat.defaultMarks} अंक)
                </div>
                <div className="text-sm font-black font-mono flex items-center justify-between">
                  <span>
                    {cat.count}/{cat.quota}
                  </span>
                  <span className="text-[10px]">{cat.isComplete ? '✅' : '⚠️'}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Admin -> Staff Subject-Wise Assignment & Direct Student Homework Bar */}
        {(onAssignBankToStaff || onSendBankAsHomeworkToStudents) && (
          <div className="rounded-xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/80 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    {lang === 'hi'
                      ? `👨‍🏫 Admin → स्टाफ असाइन करें व विद्यार्थियों को होमवर्क भेजें (${selectedClass} — ${activeSubject})`
                      : `👨‍🏫 Assign Question Bank to Staff & Send Exam Prep Homework (${selectedClass} — ${activeSubject})`}
                  </span>
                </h4>
                <p className="text-[11px] font-medium text-slate-600">
                  {lang === 'hi'
                    ? 'असाइन किया गया विषय-वार प्रश्न बैंक सीधे संबंधित शिक्षक के Staff Portal में दिखाई देगा, जहाँ से शिक्षक विद्यार्थियों को परीक्षा तैयारी होमवर्क भेज सकेंगे।'
                    : 'Assigned question banks appear instantly in the Teacher Portal so staff can send exam prep homework to students.'}
                </p>
              </div>
              {currentBankStaffAssignments.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10.5px] font-extrabold">
                  ✅ {currentBankStaffAssignments.length} स्टाफ को असाइन
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              {onAssignBankToStaff && (
                <>
                  <div className="md:col-span-4">
                    <label className="block text-[10.5px] font-extrabold text-slate-700 mb-0.5">
                      स्टाफ / विषय शिक्षक चुनें (Select Staff)
                    </label>
                    <select
                      value={selectedTeacherId}
                      onChange={(e) => setSelectedTeacherId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-bold text-slate-900"
                    >
                      <option value="">
                        {sortedTeachersForBank.length > 0
                          ? '-- शिक्षक चुनें (Select Teacher) --'
                          : 'कोई सक्रिय स्टाफ नहीं मिला'}
                      </option>
                      {sortedTeachersForBank.map(({ teacher, isSubjectMatch, isClassMatch }) => (
                        <option key={teacher.id} value={teacher.id}>
                          {isSubjectMatch ? '⭐ ' : isClassMatch ? '📘 ' : ''}
                          {teacher.name}
                          {teacher.designation ? ` (${teacher.designation})` : ''}
                          {isSubjectMatch ? ' — विषय शिक्षक' : isClassMatch ? ' — कक्षा शिक्षक' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[10.5px] font-extrabold text-slate-700 mb-0.5">
                      अंतिम तिथि (Due Date)
                    </label>
                    <input
                      type="date"
                      value={assignDueDate}
                      onChange={(e) => setAssignDueDate(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10.5px] font-extrabold text-slate-700 mb-0.5">
                      निर्देश / नोट (Optional Note)
                    </label>
                    <input
                      type="text"
                      value={assignNote}
                      onChange={(e) => setAssignNote(e.target.value)}
                      placeholder="जैसे: परीक्षा तैयारी हेतु बच्चों को भेजें..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>

                  <div className="md:col-span-3 flex gap-1.5">
                    <button
                      type="button"
                      disabled={!selectedTeacherId}
                      onClick={() => {
                        const tch = activeTeachers.find((t) => t.id === selectedTeacherId);
                        if (!tch) return;
                        onAssignBankToStaff({
                          bank: currentBank,
                          teacherId: tch.id,
                          teacherName: tch.name,
                          dueDate: assignDueDate,
                          instructionNote: assignNote.trim(),
                        });
                        setAssignNote('');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>स्टाफ को असाइन करें</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Active Staff Assignments for this Class+Subject */}
            {currentBankStaffAssignments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-emerald-200/70">
                <span className="text-[10.5px] font-extrabold text-emerald-950">असाइन स्टाफ:</span>
                {currentBankStaffAssignments.map((asgn) => (
                  <span
                    key={asgn.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-[11px] font-bold text-slate-800"
                  >
                    <span className="font-extrabold text-[#0B1D51]">{asgn.teacherName}</span>
                    {asgn.status === 'SENT_TO_STUDENTS' ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-black">
                        विद्यार्थियों को भेजा ({asgn.sentToStudentsCount || 1})
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9.5px] font-black">
                        स्टाफ पोर्टल में सक्रिय
                      </span>
                    )}
                    {onRevokeStaffAssignment && (
                      <button
                        type="button"
                        onClick={() => onRevokeStaffAssignment(asgn.id)}
                        className="text-rose-600 hover:text-rose-800 font-black ml-0.5 cursor-pointer"
                        title="असाइनमेंट हटाएं"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Admin Direct-to-Students Homework Dispatch */}
            {onSendBankAsHomeworkToStudents && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold text-sky-950 flex items-center gap-1">
                    <GraduationCap className="w-3.5 h-3.5 text-sky-700" />
                    <span>सीधे {selectedClass} विद्यार्थियों को होमवर्क भेजें:</span>
                  </span>
                  <select
                    value={directHwScope}
                    onChange={(e) =>
                      setDirectHwScope(e.target.value as 'ALL' | QuestionBankCategoryId)
                    }
                    className="px-2.5 py-1 rounded-lg border border-sky-300 bg-white text-[11px] font-bold text-slate-800"
                  >
                    <option value="ALL">संपूर्ण 54 प्रश्न (Full Exam Prep Bank)</option>
                    {QUESTION_BANK_QUOTA_SPECS.map((s) => (
                      <option key={s.id} value={s.id}>
                        केवल {s.shortLabelHi} ({s.labelEn})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSendBankAsHomeworkToStudents({
                      bank: currentBank,
                      categoryScope: directHwScope,
                      dueDate: assignDueDate,
                      instructionNote: assignNote.trim(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                >
                  <Send className="w-3.5 h-3.5 text-amber-300" />
                  <span>विद्यार्थियों के ERP में होमवर्क भेजें</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Left Add/Edit Question Form + Right Printable 54-Question Bank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Add / Edit Question in Bank */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-[#0B1D51]">
              {editingEntryId ? '✏️ प्रश्न अपडेट करें (Edit Question)' : '➕ प्रश्न बैंक में नया प्रश्न जोड़ें'}
            </h4>
            {editingEntryId && (
              <button
                type="button"
                onClick={() => {
                  setEditingEntryId(null);
                  setFormQuestionHi('');
                  setFormQuestionEn('');
                }}
                className="text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                रद्द करें
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitEntry} className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                प्रश्न श्रेणी (Category &amp; Quota)
              </label>
              <select
                value={formCategory}
                onChange={(e) => {
                  const cat = e.target.value as QuestionBankCategoryId;
                  setFormCategory(cat);
                  const spec = QUESTION_BANK_QUOTA_SPECS.find((s) => s.id === cat);
                  if (spec) setFormMarks(spec.defaultMarks);
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
              >
                {QUESTION_BANK_QUOTA_SPECS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.labelHi} — {s.quota} प्रश्न ({s.defaultMarks} अंक)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                  अध्याय / इकाई (Chapter)
                </label>
                <input
                  type="text"
                  value={formChapter}
                  onChange={(e) => setFormChapter(e.target.value)}
                  placeholder="अध्याय 1"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                  अंक (Marks)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={formMarks}
                  onChange={(e) => setFormMarks(Number(e.target.value || 1))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                प्रश्न (हिन्दी में)
              </label>
              <textarea
                rows={3}
                value={formQuestionHi}
                onChange={(e) => setFormQuestionHi(e.target.value)}
                placeholder="यहाँ हिन्दी में प्रश्न (MCQ हो तो (a)(b)(c)(d) सहित) लिखें..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                Question (English — Optional)
              </label>
              <textarea
                rows={2}
                value={formQuestionEn}
                onChange={(e) => setFormQuestionEn(e.target.value)}
                placeholder="Type English translation (optional)..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{editingEntryId ? 'परिवर्तन सेव करें' : 'बैंक में जोड़ें व सेव करें'}</span>
            </button>
          </form>

          {/* Export Full 54-Question Bank */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-[11px] font-extrabold text-slate-700">
              🖨️ संपूर्ण 54-प्रश्न बैंक डाउनलोड / प्रिंट करें:
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (bankPrintRef.current) {
                    printElementWithStyles(
                      bankPrintRef.current,
                      `Question_Bank_${selectedClass}_${activeSubject}_54Q`
                    );
                  }
                }}
                className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-[#0B1D51] hover:bg-slate-900 text-white text-[11px] font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={async () => {
                  if (!bankPrintRef.current) return;
                  setExportingFormat('PDF');
                  try {
                    await saveElementToPdf(
                      bankPrintRef.current,
                      `Question_Bank_${selectedClass}_${activeSubject}_54Q`
                    );
                  } finally {
                    setExportingFormat(null);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-[#D90429] hover:bg-rose-800 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{exportingFormat === 'PDF' ? '...' : 'PDF'}</span>
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={async () => {
                  if (!bankPrintRef.current) return;
                  setExportingFormat('JPEG');
                  try {
                    await saveElementToJpeg(
                      bankPrintRef.current,
                      `Question_Bank_${selectedClass}_${activeSubject}_54Q`
                    );
                  } finally {
                    setExportingFormat(null);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{exportingFormat === 'JPEG' ? '...' : 'HD JPG'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Searchable & Printable 54-Question Bank Viewer */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="प्रश्न या अध्याय खोजें (Search questions)..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-slate-50"
              />
            </div>
            <span className="text-[11px] font-bold text-slate-600">
              दिखाए जा रहे प्रश्न: <strong className="text-[#0B1D51]">{filteredItems.length}</strong> /{' '}
              {currentBank.items.length}
            </span>
          </div>

          {/* Printable Question Bank Document with School Logo Watermark */}
          <div
            ref={bankPrintRef}
            className="relative overflow-hidden bg-white border border-slate-300 rounded-xl p-4 space-y-4 text-slate-900"
          >
            {/* School Logo Watermark (Visible cleanly in Screen Preview, Print, PDF & HD JPEG) */}
            {schoolLogo && (
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
              >
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 sm:w-80 sm:h-80 object-contain opacity-[0.075]"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            {/* Printable Header */}
            <div className="relative z-10 border-b-2 border-[#0B1D51] pb-2 flex items-center justify-between gap-3">
              {schoolLogo ? (
                <img
                  src={schoolLogo}
                  alt="School Logo"
                  className="w-12 h-12 object-contain shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-12 shrink-0" />
              )}
              <div className="flex-1 text-center space-y-0.5">
                <h3 className="text-sm sm:text-base font-black uppercase text-[#0B1D51]">
                  {schoolName}
                </h3>
                <p className="text-xs font-extrabold text-slate-800">
                  म.प्र. राज्य शिक्षा केंद्र (RSKMP) परीक्षा प्रश्न बैंक (QUESTION BANK — 54 QUESTIONS)
                </p>
                <p className="text-[11px] font-bold text-slate-600">
                  कक्षा (Class): {selectedClass} · विषय (Subject): {activeSubject} · सत्र: {activeSession} ·
                  कोटा: 10 MCQ + 10 रिक्त स्थान + 12 Short + 12 Medium + 10 Long
                </p>
              </div>
              <div className="w-12 shrink-0" />
            </div>

            <div className="relative z-10 space-y-4">
            {QUESTION_BANK_QUOTA_SPECS.map((spec) => {
              const catItems = filteredItems.filter((i) => i.category === spec.id);
              if (catItems.length === 0) return null;
              return (
                <div key={spec.id} className="space-y-2">
                  <div className="bg-slate-100 border-y border-slate-300 px-3 py-1.5 flex items-center justify-between text-xs font-black text-[#0B1D51]">
                    <span>
                      {spec.labelHi} — {spec.labelEn} ({catItems.length}/{spec.quota} प्रश्न)
                    </span>
                    <span className="font-mono text-[11px]">प्रत्येक {spec.defaultMarks} अंक</span>
                  </div>

                  <div className="space-y-1.5 px-1">
                    {catItems.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-2.5 text-xs border-b border-dotted border-slate-200 pb-2"
                      >
                        <div className="flex-1 space-y-0.5">
                          <div className="font-bold text-slate-900">
                            <span className="font-mono text-[#0B1D51] mr-1">{idx + 1}.</span>
                            {entry.questionHi}
                            {entry.chapter && (
                              <span className="ml-2 text-[10px] font-semibold text-slate-500">
                                [{entry.chapter}]
                              </span>
                            )}
                          </div>
                          {entry.questionEn && entry.questionEn !== entry.questionHi && (
                            <p className="text-slate-600 italic pl-4 text-[11px]">{entry.questionEn}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <button
                            type="button"
                            onClick={() => onPushSingleQuestionToPaper(entry)}
                            className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold cursor-pointer"
                            title="इस प्रश्न को वर्तमान प्रश्न-पत्र में जोड़ें"
                          >
                            + पेपर में जोड़ें
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(entry)}
                            className="p-1 rounded hover:bg-blue-50 text-blue-700 cursor-pointer"
                            title="एडिट करें"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="p-1 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                            title="हटाएं"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
