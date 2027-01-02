import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Printer,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ClassSubjectQuestionBank,
  generateDefault54QuestionBank,
  makeQuestionBankKey,
  QUESTION_BANK_QUOTA_SPECS,
  QuestionBankCategoryId,
  QuestionBankStaffAssignment,
  QuestionBankStoreMap,
} from '../lib/rskQuestionBankEngine';
import {
  printElementWithStyles,
  saveElementToJpeg,
  saveElementToPdf,
} from '../lib/printUtils';

interface TeacherQuestionBankPanelProps {
  lang: 'hi' | 'en';
  schoolName: string;
  schoolLogo: string;
  activeSession: string;
  teacherId: string;
  teacherName: string;
  assignments: QuestionBankStaffAssignment[];
  bankStore: QuestionBankStoreMap;
  assignedClassSubjects: Array<{ className: string; subject: string }>;
  onSendToStudents: (params: {
    bank: ClassSubjectQuestionBank;
    assignmentId?: string;
    categoryScope: 'ALL' | QuestionBankCategoryId;
    section: string;
    dueDate: string;
    instructionNote: string;
  }) => void;
}

export const TeacherQuestionBankPanel: React.FC<TeacherQuestionBankPanelProps> = ({
  lang,
  schoolName,
  schoolLogo,
  activeSession,
  teacherId,
  teacherName,
  assignments,
  bankStore,
  assignedClassSubjects,
  onSendToStudents,
}) => {
  const [previewBankKey, setPreviewBankKey] = useState<string | null>(null);
  const [previewCategory, setPreviewCategory] = useState<'ALL' | QuestionBankCategoryId>('ALL');
  const [scopeByKey, setScopeByKey] = useState<Record<string, 'ALL' | QuestionBankCategoryId>>({});
  const [sectionByKey, setSectionByKey] = useState<Record<string, string>>({});
  const [dueDateByKey, setDueDateByKey] = useState<Record<string, string>>({});
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});
  const [sentFlashKey, setSentFlashKey] = useState<string | null>(null);
  const [exportingFmt, setExportingFmt] = useState<'PDF' | 'JPEG' | null>(null);
  const previewPrintRef = useRef<HTMLDivElement | null>(null);

  const defaultDueDate = useMemo(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 5);
    return dt.toISOString().split('T')[0];
  }, []);

  // Merge Admin-assigned question banks (primary) + teacher's own class-subject banks (secondary)
  const myQuestionBankCards = useMemo(() => {
    const cards: Array<{
      bankKey: string;
      className: string;
      subject: string;
      assignment?: QuestionBankStaffAssignment;
      bank: ClassSubjectQuestionBank;
      isAdminAssigned: boolean;
    }> = [];
    const seen = new Set<string>();

    const myAdminAssignments = assignments.filter(
      (a) =>
        (teacherId && a.teacherId === teacherId) ||
        a.teacherName.trim().toLowerCase() === teacherName.trim().toLowerCase()
    );

    for (const asgn of myAdminAssignments) {
      const bank =
        bankStore[asgn.bankKey] && bankStore[asgn.bankKey].items.length > 0
          ? bankStore[asgn.bankKey]
          : generateDefault54QuestionBank(asgn.className, asgn.subject);
      cards.push({
        bankKey: asgn.bankKey,
        className: asgn.className,
        subject: asgn.subject,
        assignment: asgn,
        bank,
        isAdminAssigned: true,
      });
      seen.add(asgn.bankKey);
    }

    for (const pair of assignedClassSubjects) {
      const key = makeQuestionBankKey(pair.className, pair.subject);
      if (seen.has(key)) continue;
      const bank =
        bankStore[key] && bankStore[key].items.length > 0
          ? bankStore[key]
          : generateDefault54QuestionBank(pair.className, pair.subject);
      cards.push({
        bankKey: key,
        className: pair.className,
        subject: pair.subject,
        bank,
        isAdminAssigned: false,
      });
      seen.add(key);
    }

    return cards;
  }, [assignments, teacherId, teacherName, bankStore, assignedClassSubjects]);

  const activePreviewCard = useMemo(
    () => myQuestionBankCards.find((c) => c.bankKey === previewBankKey) || null,
    [myQuestionBankCards, previewBankKey]
  );

  if (myQuestionBankCards.length === 0) {
    return null;
  }

  const adminAssignedCount = myQuestionBankCards.filter((c) => c.isAdminAssigned).length;

  return (
    <div className="bg-white border-2 border-indigo-200 rounded-2xl overflow-hidden shadow-2xs">
      {/* Header */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-[#0B1D51] via-indigo-900 to-[#0018A8] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-amber-400 text-[#0B1D51] flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black tracking-tight flex flex-wrap items-center gap-2">
              <span>
                {lang === 'hi'
                  ? '🏦 परीक्षा तैयारी प्रश्न बैंक — विद्यार्थियों को विषय-वार होमवर्क भेजें'
                  : '🏦 Exam Prep Question Banks — Send Subject-Wise Homework to Students'}
              </span>
              {adminAssignedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#0B1D51] text-[10px] font-black">
                  ⭐ Admin द्वारा असाइन: {adminAssignedCount}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-indigo-100/90">
              {lang === 'hi'
                ? 'Admin द्वारा असाइन या आपके विषय के 54-प्रश्न बैंक (10 MCQ + 10 रिक्त स्थान + 12 Short + 12 Medium + 10 Long) को विद्यार्थियों के ERP में सीधे होमवर्क के रूप में भेजें या स्कूल लोगो वॉटरमार्क के साथ प्रिंट करें।'
                : 'Send Admin-assigned or your subject 54-Question Banks directly to students as Exam Prep Homework or print with School Logo Watermark.'}
            </p>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {myQuestionBankCards.map((card) => {
          const scope = scopeByKey[card.bankKey] || 'ALL';
          const sec = sectionByKey[card.bankKey] || 'All';
          const due = dueDateByKey[card.bankKey] || card.assignment?.dueDate || defaultDueDate;
          const note =
            noteByKey[card.bankKey] ??
            card.assignment?.instructionNote ??
            'परीक्षा की अच्छी तैयारी के लिए सभी प्रश्न ध्यान से याद करें और कॉपी में लिखकर अभ्यास करें।';
          const isJustSent = sentFlashKey === card.bankKey;

          return (
            <div
              key={card.bankKey}
              className={`rounded-xl border-2 p-3.5 space-y-3 transition-all ${
                card.isAdminAssigned
                  ? 'border-amber-300 bg-gradient-to-br from-amber-50/50 via-white to-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/40'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-300 text-[10.5px] font-black">
                      {card.className}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-950 text-[10.5px] font-black">
                      {card.subject}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-mono font-black">
                      {card.bank.items.length} प्रश्न
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {card.isAdminAssigned ? (
                      <span className="text-[10.5px] font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">
                        📌 Admin द्वारा असाइन
                      </span>
                    ) : (
                      <span className="text-[10.5px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                        📘 आपका विषय प्रश्न बैंक
                      </span>
                    )}
                    {card.assignment?.status === 'SENT_TO_STUDENTS' && (
                      <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>विद्यार्थियों को भेजा ({card.assignment.sentToStudentsCount || 1})</span>
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewBankKey(card.bankKey);
                    setPreviewCategory('ALL');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 text-[11px] font-extrabold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>देखें / प्रिंट</span>
                </button>
              </div>

              {card.assignment?.instructionNote && (
                <div className="text-[11px] bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-amber-950 font-semibold">
                  <strong>Admin निर्देश:</strong> {card.assignment.instructionNote}
                </div>
              )}

              {/* Controls to send to students as Homework */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-extrabold text-slate-600 mb-0.5">
                    कौन-से प्रश्न होमवर्क में भेजें:
                  </label>
                  <select
                    value={scope}
                    onChange={(e) =>
                      setScopeByKey((prev) => ({
                        ...prev,
                        [card.bankKey]: e.target.value as 'ALL' | QuestionBankCategoryId,
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-800"
                  >
                    <option value="ALL">
                      संपूर्ण {card.bank.items.length} प्रश्न (Full Exam Prep Bank)
                    </option>
                    {QUESTION_BANK_QUOTA_SPECS.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        केवल {sp.shortLabelHi} — {sp.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-600 mb-0.5">
                    अंतिम तिथि (Due)
                  </label>
                  <input
                    type="date"
                    value={due}
                    onChange={(e) =>
                      setDueDateByKey((prev) => ({ ...prev, [card.bankKey]: e.target.value }))
                    }
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={note}
                  onChange={(e) =>
                    setNoteByKey((prev) => ({ ...prev, [card.bankKey]: e.target.value }))
                  }
                  placeholder="विद्यार्थियों के लिए होमवर्क निर्देश..."
                  className="sm:col-span-9 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px]"
                />
                <select
                  value={sec}
                  onChange={(e) =>
                    setSectionByKey((prev) => ({ ...prev, [card.bankKey]: e.target.value }))
                  }
                  className="sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold"
                >
                  <option value="All">सभी सेक्शन</option>
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSendToStudents({
                    bank: card.bank,
                    assignmentId: card.assignment?.id,
                    categoryScope: scope,
                    section: sec,
                    dueDate: due,
                    instructionNote: note,
                  });
                  setSentFlashKey(card.bankKey);
                  window.setTimeout(() => {
                    setSentFlashKey((curr) => (curr === card.bankKey ? null : curr));
                  }, 3200);
                }}
                className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all shadow-xs ${
                  isJustSent
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#0018A8] hover:bg-[#0B1D51] text-white'
                }`}
              >
                {isJustSent ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>✅ विद्यार्थियों के ERP होमवर्क में भेज दिया गया!</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      विद्यार्थियों को होमवर्क भेजें ({card.className} — {card.subject})
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Preview & Watermarked Print/PDF/HD JPEG Modal */}
      {activePreviewCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl border-2 border-[#0B1D51] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-[#0B1D51] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-black truncate">
                  🏦 प्रश्न बैंक प्रीव्यू — {activePreviewCard.className} · {activePreviewCard.subject} (
                  {activePreviewCard.bank.items.length} प्रश्न)
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (previewPrintRef.current) {
                      printElementWithStyles(
                        previewPrintRef.current,
                        `Question_Bank_${activePreviewCard.className}_${activePreviewCard.subject}`
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B1D51] text-[11px] font-black cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  disabled={exportingFmt !== null}
                  onClick={async () => {
                    if (!previewPrintRef.current) return;
                    setExportingFmt('PDF');
                    try {
                      await saveElementToPdf(
                        previewPrintRef.current,
                        `Question_Bank_${activePreviewCard.className}_${activePreviewCard.subject}`
                      );
                    } finally {
                      setExportingFmt(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{exportingFmt === 'PDF' ? '...' : 'PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={exportingFmt !== null}
                  onClick={async () => {
                    if (!previewPrintRef.current) return;
                    setExportingFmt('JPEG');
                    try {
                      await saveElementToJpeg(
                        previewPrintRef.current,
                        `Question_Bank_${activePreviewCard.className}_${activePreviewCard.subject}`
                      );
                    } finally {
                      setExportingFmt(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{exportingFmt === 'JPEG' ? '...' : 'HD JPG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBankKey(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Category filter strip */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewCategory('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                  previewCategory === 'ALL'
                    ? 'bg-[#0B1D51] text-white'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                सभी ({activePreviewCard.bank.items.length})
              </button>
              {QUESTION_BANK_QUOTA_SPECS.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setPreviewCategory(sp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    previewCategory === sp.id
                      ? 'bg-indigo-700 text-white'
                      : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  {sp.shortLabelHi}
                </button>
              ))}
            </div>

            {/* Printable Body with School Logo Watermark */}
            <div className="overflow-y-auto p-4 flex-1">
              <div
                ref={previewPrintRef}
                className="relative overflow-hidden bg-white border border-slate-300 rounded-xl p-5 space-y-4 text-slate-900"
              >
                {schoolLogo && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                  >
                    <img
                      src={schoolLogo}
                      alt=""
                      className="w-80 h-80 object-contain opacity-[0.08]"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <div className="relative z-10 border-b-2 border-[#0B1D51] pb-2.5 flex items-center justify-between gap-3">
                  <img
                    src={schoolLogo}
                    alt="School Logo"
                    className="w-12 h-12 object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 text-center space-y-0.5">
                    <h3 className="text-sm sm:text-base font-black uppercase text-[#0B1D51]">
                      {schoolName}
                    </h3>
                    <p className="text-xs font-extrabold text-slate-800">
                      म.प्र. राज्य शिक्षा केंद्र (RSKMP) परीक्षा तैयारी प्रश्न बैंक (QUESTION BANK)
                    </p>
                    <p className="text-[11px] font-bold text-slate-600">
                      कक्षा: {activePreviewCard.className} · विषय: {activePreviewCard.subject} · सत्र:{' '}
                      {activeSession} · शिक्षक: {teacherName}
                    </p>
                  </div>
                  <div className="w-12 shrink-0" />
                </div>

                <div className="relative z-10 space-y-4">
                  {QUESTION_BANK_QUOTA_SPECS.map((spec) => {
                    if (previewCategory !== 'ALL' && previewCategory !== spec.id) return null;
                    const catItems = activePreviewCard.bank.items.filter(
                      (i) => i.category === spec.id
                    );
                    if (catItems.length === 0) return null;
                    return (
                      <div key={spec.id} className="space-y-1.5">
                        <div className="bg-slate-100 border-y border-slate-300 px-3 py-1.5 flex items-center justify-between text-xs font-black text-[#0B1D51]">
                          <span>
                            {spec.labelHi} — {spec.labelEn} ({catItems.length})
                          </span>
                          <span className="font-mono text-[11px]">प्रत्येक {spec.defaultMarks} अंक</span>
                        </div>
                        <div className="space-y-1.5 px-1">
                          {catItems.map((q, idx) => (
                            <div
                              key={q.id}
                              className="text-xs border-b border-dotted border-slate-200 pb-1.5 space-y-0.5"
                            >
                              <div className="font-bold text-slate-900">
                                <span className="font-mono text-[#0B1D51] mr-1">{idx + 1}.</span>
                                {q.questionHi}
                                {q.chapter && (
                                  <span className="ml-2 text-[10px] font-semibold text-slate-500">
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
      )}
    </div>
  );
};
