import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, BookOpen, Edit2, Save, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { TimetableEntry } from '../../types/erp';
import { generateId, todayIso } from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';

const DAYS: TimetableEntry['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const AcademicsView: React.FC = () => {
  const { lang, coreDirectory, academicOps, updateCoreDirectory, updateAcademicOps, user } = useErp();

  const [subTab, setSubTab] = useState<'classes' | 'timetable' | 'homework'>('classes');

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === 'academics' && custom.detail?.subTab) {
        setSubTab(custom.detail.subTab as 'classes' | 'timetable' | 'homework');
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);

  const [newClassName, setNewClassName] = useState('');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');

  const [newSectionName, setNewSectionName] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editSectionName, setEditSectionName] = useState('');

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editSubjectCode, setEditSubjectCode] = useState('');
  const [editSubjectMaxMarks, setEditSubjectMaxMarks] = useState(100);

  // Timetable state (Supports Add & Edit/Update)
  const [editingTtId, setEditingTtId] = useState<string | null>(null);
  const [ttClass, setTtClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [ttSection, setTtSection] = useState('A');
  const [ttDay, setTtDay] = useState<TimetableEntry['day']>('Monday');
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('09:40');
  const [ttSubject, setTtSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [ttTeacher, setTtTeacher] = useState('');

  // Homework state (Supports Add & Edit/Update)
  const [editingHwId, setEditingHwId] = useState<string | null>(null);
  const [hwClass, setHwClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [hwSection, setHwSection] = useState('A');
  const [hwSubject, setHwSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState(todayIso());

  const classTimetable = useMemo(() => {
    return academicOps.timetableEntries
      .filter((e) => e.className === ttClass && e.section === ttSection)
      .sort((a, b) => a.periodNo - b.periodNo);
  }, [academicOps.timetableEntries, ttClass, ttSection]);

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      classes: [...prev.classes, { id: generateId('cls'), name: newClassName.trim(), order: prev.classes.length + 1 }],
    }));
    setNewClassName('');
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      sections: [...prev.sections, { id: generateId('sec'), name: newSectionName.trim().toUpperCase() }],
    }));
    setNewSectionName('');
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      subjects: [
        ...prev.subjects,
        {
          id: generateId('sub'),
          name: newSubjectName.trim(),
          code: newSubjectCode.trim().toUpperCase() || newSubjectName.trim().slice(0, 3).toUpperCase(),
          maxMarks: 100,
        },
      ],
    }));
    setNewSubjectName('');
    setNewSubjectCode('');
  };

  const handleSaveTimetable = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: TimetableEntry = {
      id: editingTtId || generateId('tt'),
      className: ttClass,
      section: ttSection,
      day: ttDay,
      periodNo: Number(ttPeriod),
      startTime: ttStart,
      endTime: ttEnd,
      subject: ttSubject,
      teacherName: ttTeacher.trim() || 'Assigned Teacher',
    };
    updateAcademicOps((prev) => {
      const exists = prev.timetableEntries.some((x) => x.id === entry.id);
      return {
        ...prev,
        timetableEntries: exists
          ? prev.timetableEntries.map((x) => (x.id === entry.id ? entry : x))
          : [...prev.timetableEntries, entry],
      };
    });
    setEditingTtId(null);
  };

  const handleSaveHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    const hwId = editingHwId || generateId('hw');
    const existing = coreDirectory.homework.find((x) => x.id === hwId);
    const hwObj = {
      id: hwId,
      className: hwClass,
      section: hwSection,
      subject: hwSubject,
      title: hwTitle.trim(),
      description: hwDesc.trim(),
      dueDate: hwDueDate,
      assignedDate: existing?.assignedDate || todayIso(),
      teacherName: existing?.teacherName || user?.displayName || 'Teacher',
    };
    updateCoreDirectory((prev) => {
      const exists = prev.homework.some((x) => x.id === hwId);
      return {
        ...prev,
        homework: exists
          ? prev.homework.map((x) => (x.id === hwId ? hwObj : x))
          : [hwObj, ...prev.homework],
      };
    });
    setEditingHwId(null);
    setHwTitle('');
    setHwDesc('');
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#2563EB] text-white rounded-2xl p-5 shadow-md border border-cyan-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-cyan-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Classes &amp; Subjects · Period Timetable · Daily Homework
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navAcademics')}</h1>
          <p className="text-xs text-cyan-100 mt-0.5">
            Classes, sections, subjects, weekly period timetable &amp; class homework (Full Edit &amp; Update enabled)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 border border-cyan-200 rounded-xl shadow-xs">
          {(
            [
              ['classes', '1. Classes & Subjects', 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100'],
              ['timetable', '2. Weekly Timetable', 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'],
              ['homework', '3. Class Homework', 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'],
            ] as const
          ).map(([id, label, tone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 text-xs font-extrabold rounded-lg cursor-pointer whitespace-nowrap border transition-all ${
                subTab === id
                  ? 'bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white border-transparent shadow-sm'
                  : tone
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SubTab 1: Classes, Sections & Subjects */}
      {subTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Classes */}
          <div className="bg-white/95 border-2 border-cyan-200/80 rounded-xl p-5 space-y-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B1D51]">Classes ({coreDirectory.classes.length})</h2>
            <form onSubmit={handleAddClass} className="flex gap-2">
              <input
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="e.g. Class 11"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.classes.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingClassId === c.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editClassName}
                        onChange={(e) => setEditClassName(e.target.value)}
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editClassName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            classes: prev.classes.map((x) =>
                              x.id === c.id ? { ...x, name: editClassName.trim() } : x
                            ),
                          }));
                          setEditingClassId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingClassId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800">{c.name}</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Class"
                          onClick={() => {
                            setEditingClassId(c.id);
                            setEditClassName(c.name);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Class"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              classes: prev.classes.filter((x) => x.id !== c.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Sections */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Sections ({coreDirectory.sections.length})</h2>
            <form onSubmit={handleAddSection} className="flex gap-2">
              <input
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="e.g. D"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.sections.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingSectionId === s.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editSectionName}
                        onChange={(e) => setEditSectionName(e.target.value)}
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editSectionName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            sections: prev.sections.map((x) =>
                              x.id === s.id ? { ...x, name: editSectionName.trim().toUpperCase() } : x
                            ),
                          }));
                          setEditingSectionId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSectionId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800">Section {s.name}</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Section"
                          onClick={() => {
                            setEditingSectionId(s.id);
                            setEditSectionName(s.name);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Section"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              sections: prev.sections.filter((x) => x.id !== s.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Subjects */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Subjects ({coreDirectory.subjects.length})</h2>
            <form onSubmit={handleAddSubject} className="flex gap-2">
              <input
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Subject Name"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <input
                value={newSubjectCode}
                onChange={(e) => setNewSubjectCode(e.target.value)}
                placeholder="Code"
                className="w-16 h-9 px-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.subjects.map((sub) => (
                <div key={sub.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingSubjectId === sub.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editSubjectName}
                        onChange={(e) => setEditSubjectName(e.target.value)}
                        placeholder="Name"
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <input
                        value={editSubjectCode}
                        onChange={(e) => setEditSubjectCode(e.target.value)}
                        placeholder="Code"
                        className="w-14 h-7 px-1.5 font-mono border border-blue-300 rounded text-xs"
                      />
                      <input
                        type="number"
                        value={editSubjectMaxMarks}
                        onChange={(e) => setEditSubjectMaxMarks(Number(e.target.value))}
                        placeholder="Max"
                        className="w-14 h-7 px-1.5 font-mono border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editSubjectName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            subjects: prev.subjects.map((x) =>
                              x.id === sub.id
                                ? {
                                    ...x,
                                    name: editSubjectName.trim(),
                                    code: editSubjectCode.trim().toUpperCase() || x.code,
                                    maxMarks: Number(editSubjectMaxMarks) || 100,
                                  }
                                : x
                            ),
                          }));
                          setEditingSubjectId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSubjectId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="font-medium text-slate-800">{sub.name}</span>
                        <span className="ml-2 font-mono text-slate-400">{sub.code}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">({sub.maxMarks}M)</span>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Subject"
                          onClick={() => {
                            setEditingSubjectId(sub.id);
                            setEditSubjectName(sub.name);
                            setEditSubjectCode(sub.code || '');
                            setEditSubjectMaxMarks(sub.maxMarks || 100);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Subject"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              subjects: prev.subjects.filter((x) => x.id !== sub.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Weekly Timetable */}
      {subTab === 'timetable' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveTimetable} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Class</label>
              <select value={ttClass} onChange={(e) => setTtClass(e.target.value)} className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.classes.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Section</label>
              <select value={ttSection} onChange={(e) => setTtSection(e.target.value)} className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.sections.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Day</label>
              <select value={ttDay} onChange={(e) => setTtDay(e.target.value as TimetableEntry['day'])} className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white">
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Period #</label>
              <input type="number" min={1} max={10} value={ttPeriod} onChange={(e) => setTtPeriod(Number(e.target.value))} className="w-full h-9 px-2 text-xs font-mono border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Start - End</label>
              <div className="flex gap-1">
                <input value={ttStart} onChange={(e) => setTtStart(e.target.value)} className="w-1/2 h-9 px-1.5 text-[11px] font-mono border border-slate-200 rounded-lg" />
                <input value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} className="w-1/2 h-9 px-1.5 text-[11px] font-mono border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Subject</label>
              <select value={ttSubject} onChange={(e) => setTtSubject(e.target.value)} className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.subjects.map((sub) => <option key={sub.id} value={sub.name}>{sub.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Teacher</label>
              <input value={ttTeacher} onChange={(e) => setTtTeacher(e.target.value)} placeholder="Teacher name" className="w-full h-9 px-2 text-xs border border-slate-200 rounded-lg" />
            </div>
            <div className="flex gap-1">
              <button type="submit" className="flex-1 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                {editingTtId ? 'Update' : 'Add Period'}
              </button>
              {editingTtId && (
                <button
                  type="button"
                  onClick={() => setEditingTtId(null)}
                  className="h-9 px-2 rounded-lg border border-slate-200 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAYS.map((day) => {
              const items = classTimetable.filter((e) => e.day === day);
              return (
                <div key={day} className="bg-white border border-slate-200 rounded-xl p-4">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 mb-2">
                    {day} · {ttClass}-{ttSection}
                  </h3>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400">No periods scheduled</p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-lg">
                          <div>
                            <p className="font-semibold text-slate-900">P{item.periodNo}: {item.subject}</p>
                            <p className="text-slate-500 font-mono text-[11px]">{item.startTime}–{item.endTime} · {item.teacherName}</p>
                          </div>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Edit Period"
                              onClick={() => {
                                setEditingTtId(item.id);
                                setTtClass(item.className);
                                setTtSection(item.section);
                                setTtDay(item.day);
                                setTtPeriod(item.periodNo);
                                setTtStart(item.startTime);
                                setTtEnd(item.endTime);
                                setTtSubject(item.subject);
                                setTtTeacher(item.teacherName || '');
                              }}
                              className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete Period"
                              onClick={() =>
                                updateAcademicOps((prev) => ({
                                  ...prev,
                                  timetableEntries: prev.timetableEntries.filter((x) => x.id !== item.id),
                                }))
                              }
                              className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SubTab 3: Homework */}
      {subTab === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveHomework} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0F2744]" />
                <span>{editingHwId ? 'Edit Homework' : 'Assign Class Homework'}</span>
              </h2>
              {editingHwId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingHwId(null);
                    setHwTitle('');
                    setHwDesc('');
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={hwClass} onChange={(e) => setHwClass(e.target.value)} className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.classes.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <select value={hwSection} onChange={(e) => setHwSection(e.target.value)} className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.sections.map((s) => <option key={s.id} value={s.name}>Section {s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white">
                {coreDirectory.subjects.map((sub) => <option key={sub.id} value={sub.name}>{sub.name}</option>)}
              </select>
              <input type="date" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} className="h-9 px-2.5 text-xs font-mono border border-slate-200 rounded-lg" />
            </div>
            <input
              required
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="Homework Title / Chapter"
              className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
            />
            <textarea
              rows={3}
              value={hwDesc}
              onChange={(e) => setHwDesc(e.target.value)}
              placeholder="Instructions & exercises..."
              className="w-full p-3 text-xs border border-slate-200 rounded-lg"
            />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>{editingHwId ? 'Update Homework' : 'Publish Homework'}</span>
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {coreDirectory.homework.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No homework assigned yet.</div>
            ) : (
              coreDirectory.homework.map((hw) => (
                <div key={hw.id} className="p-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{hw.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{hw.description}</p>
                    <p className="text-[11px] text-slate-500 font-mono mt-1.5">
                      {hw.className}-{hw.section} · {hw.subject} · Due: {hw.dueDate}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      title="Edit Homework"
                      onClick={() => {
                        setEditingHwId(hw.id);
                        setHwClass(hw.className);
                        setHwSection(hw.section);
                        setHwSubject(hw.subject);
                        setHwTitle(hw.title);
                        setHwDesc(hw.description);
                        setHwDueDate(hw.dueDate);
                      }}
                      className="text-[#0018A8] p-1.5 hover:bg-blue-50 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete Homework"
                      onClick={() =>
                        updateCoreDirectory((prev) => ({
                          ...prev,
                          homework: prev.homework.filter((x) => x.id !== hw.id),
                        }))
                      }
                      className="text-red-600 p-1.5 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
