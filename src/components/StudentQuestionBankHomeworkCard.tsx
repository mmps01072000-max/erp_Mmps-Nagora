import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Printer,
  Search,
  Sparkles,
} from 'lucide-react';
import { HomeworkItem } from '../types/erp';
import {
  QUESTION_BANK_QUOTA_SPECS,
  QuestionBankCategoryId,
} from '../lib/rskQuestionBankEngine';
import {
  printElementWithStyles,
  saveElementToJpeg,
  saveElementToPdf,
} from '../lib/printUtils';

interface StudentQuestionBankHomeworkCardProps {
  hw: HomeworkItem;
  studentId: string;
  studentName: string;
  schoolName: string;
  schoolLogo: string;
  activeSession: string;
  lang: 'hi' | 'en';
}

export const StudentQuestionBankHomeworkCard: React.FC<
  StudentQuestionBankHomeworkCardProps
> = ({ hw, studentId, studentName, schoolName, schoolLogo, activeSession, lang }) => {
  const payload = hw.questionBankHomework;
  const [isOpen, setIsOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<'ALL' | QuestionBankCategoryId>('ALL');
  const [query, setQuery] = useState('');
  const [exportingFmt, setExportingFmt] = useState<'PDF' | 'JPEG' | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);

  const storageKey = `mmps_stu_qb_mastered_${studentId}_${hw.id}`;
  const [masteredIds, setMasteredIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const toggleMastered = (qId: string) => {
    setMasteredIds((prev) => {
      const next = prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const items = useMemo(() => payload?.items || [], [payload]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCat !== 'ALL' && item.category !== activeCat) return false;
      if (!q) return true;
      return (
        item.questionHi.toLowerCase().includes(q) ||
        item.questionEn.toLowerCase().includes(q) ||
        (item.chapter || '').toLowerCase().includes(q)
      );
    });
  }, [items, activeCat, query]);

  if (!payload || items.length === 0) return null;

  const masteredCount = items.filter((it) => masteredIds.includes(it.id)).length;
  const masteredPct = Math.round((masteredCount / Math.max(1, items.length)) * 100);

  return (
    <div className="mt-2.5 rounded-xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/50 overflow-hidden">
      {/* Compact Header / Toggle */}
      <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#0B1D51] text-amber-300 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-black text-[#0B1D51] flex flex-wrap items-center gap-1.5">
              <span>
                {lang === 'hi'
                  ? `🏆 परीक्षा तैयारी प्रश्न बैंक (${items.length} प्रश्न)`
                  : `🏆 Exam Prep Question Bank (${items.length} Questions)`}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-mono font-black">
                याद किए: {masteredCount}/{items.length} ({masteredPct}%)
              </span>
            </div>
            <div className="h-1.5 w-44 max-w-full rounded-full bg-indigo-100 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-[#0018A8] to-emerald-600 transition-all"
                style={{ width: `${masteredPct}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-[11px] font-extrabold cursor-pointer shadow-2xs"
        >
          <span>{isOpen ? 'प्रश्न बैंक बंद करें' : 'परीक्षा तैयारी प्रश्न बैंक खोलें'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable Interactive Study + Printable Sheet */}
      {isOpen && (
        <div className="px-3 pb-3 pt-1 border-t border-indigo-200/80 space-y-3">
          {/* Toolbar: Search + Category Filters + Print/PDF/HD JPEG */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[170px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="प्रश्न या अध्याय खोजें..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (printRef.current) {
                    printElementWithStyles(
                      printRef.current,
                      `Exam_Prep_Bank_${hw.className}_${hw.subject}`
                    );
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-slate-900 text-white text-[11px] font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                disabled={exportingFmt !== null}
                onClick={async () => {
                  if (!printRef.current) return;
                  setExportingFmt('PDF');
                  try {
                    await saveElementToPdf(
                      printRef.current,
                      `Exam_Prep_Bank_${hw.className}_${hw.subject}`
                    );
                  } finally {
                    setExportingFmt(null);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-rose-800 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{exportingFmt === 'PDF' ? '...' : 'PDF'}</span>
              </button>
              <button
                type="button"
                disabled={exportingFmt !== null}
                onClick={async () => {
                  if (!printRef.current) return;
                  setExportingFmt('JPEG');
                  try {
                    await saveElementToJpeg(
                      printRef.current,
                      `Exam_Prep_Bank_${hw.className}_${hw.subject}`
                    );
                  } finally {
                    setExportingFmt(null);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{exportingFmt === 'JPEG' ? '...' : 'HD JPG'}</span>
              </button>
            </div>
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCat('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
                activeCat === 'ALL'
                  ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              सभी ({items.length})
            </button>
            {QUESTION_BANK_QUOTA_SPECS.map((sp) => {
              const count = items.filter((i) => i.category === sp.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setActiveCat(sp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
                    activeCat === sp.id
                      ? 'bg-indigo-700 text-white border-indigo-800'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {sp.shortLabelHi} ({count})
                </button>
              );
            })}
          </div>

          {/* Printable Question Bank Document with School Logo Watermark */}
          <div
            ref={printRef}
            className="relative overflow-hidden bg-white border border-slate-300 rounded-xl p-4 space-y-3.5 text-slate-900"
          >
            {/* School Logo Watermark */}
            {schoolLogo && (
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
              >
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 object-contain opacity-[0.08]"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            {/* Header */}
            <div className="relative z-10 border-b-2 border-[#0B1D51] pb-2 flex items-center justify-between gap-2.5">
              {schoolLogo ? (
                <img
                  src={schoolLogo}
                  alt="School Logo"
                  className="w-11 h-11 object-contain shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-11 shrink-0" />
              )}
              <div className="flex-1 text-center space-y-0.5">
                <h4 className="text-xs sm:text-sm font-black uppercase text-[#0B1D51]">
                  {schoolName}
                </h4>
                <p className="text-[11px] font-extrabold text-slate-800">
                  परीक्षा तैयारी प्रश्न बैंक (EXAM PREP QUESTION BANK — MP RSKMP)
                </p>
                <p className="text-[10.5px] font-bold text-slate-600">
                  कक्षा: {hw.className} · विषय: {hw.subject} · विद्यार्थी: {studentName} · सत्र:{' '}
                  {activeSession}
                </p>
              </div>
              <div className="w-11 shrink-0" />
            </div>

            {payload.instructionNote && (
              <div className="relative z-10 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-[11px] font-bold text-amber-950">
                📌 निर्देश: {payload.instructionNote}
              </div>
            )}

            {/* Grouped Questions */}
            <div className="relative z-10 space-y-3.5">
              {QUESTION_BANK_QUOTA_SPECS.map((spec) => {
                const catItems = filteredItems.filter((i) => i.category === spec.id);
                if (catItems.length === 0) return null;
                return (
                  <div key={spec.id} className="space-y-1.5">
                    <div className="bg-slate-100 border-y border-slate-300 px-2.5 py-1 flex items-center justify-between text-[11.5px] font-black text-[#0B1D51]">
                      <span>
                        {spec.labelHi} ({catItems.length})
                      </span>
                      <span className="font-mono text-[10.5px]">प्रत्येक {spec.defaultMarks} अंक</span>
                    </div>
                    <div className="space-y-1.5 px-1">
                      {catItems.map((q, idx) => {
                        const isMastered = masteredIds.includes(q.id);
                        return (
                          <div
                            key={q.id}
                            className={`flex items-start justify-between gap-2 text-xs border-b border-dotted border-slate-200 pb-1.5 ${
                              isMastered ? 'bg-emerald-50/40 rounded px-1.5 py-1' : ''
                            }`}
                          >
                            <div className="flex-1 space-y-0.5">
                              <div className="font-bold text-slate-900">
                                <span className="font-mono text-[#0B1D51] mr-1">{idx + 1}.</span>
                                {q.questionHi}
                                {q.chapter && (
                                  <span className="ml-1.5 text-[10px] font-semibold text-slate-500">
                                    [{q.chapter}]
                                  </span>
                                )}
                              </div>
                              {q.questionEn && q.questionEn !== q.questionHi && (
                                <p className="text-slate-600 italic pl-4 text-[11px]">
                                  {q.questionEn}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleMastered(q.id)}
                              className={`no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold border cursor-pointer transition-colors ${
                                isMastered
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isMastered ? 'याद किया' : 'याद करें'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
