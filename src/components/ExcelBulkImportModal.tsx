import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  CloudUpload,
} from 'lucide-react';
import {
  ParseExamAttendanceResult,
  ParseExamMarksResult,
  ParseStudentAttendanceResult,
} from '../lib/excelBulkImportUtils';

export interface ExcelTemplateAction {
  id: string;
  label: string;
  sublabel?: string;
  variant?: 'primary' | 'secondary';
  onClick: () => string | void;
}

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleHi: string;
  titleEn: string;
  contextSubtitle: string;
  templateActions: ExcelTemplateAction[];
  extraHeaderControls?: React.ReactNode;
}

type ExcelBulkImportModalProps =
  | (BaseModalProps & {
      kind: 'EXAM_MARKS';
      onParseFile: (file: File) => Promise<ParseExamMarksResult>;
      onConfirmSave: (parsed: ParseExamMarksResult) => Promise<{ ok: boolean; message: string }>;
    })
  | (BaseModalProps & {
      kind: 'EXAM_ATTENDANCE';
      onParseFile: (file: File) => Promise<ParseExamAttendanceResult>;
      onConfirmSave: (parsed: ParseExamAttendanceResult) => Promise<{ ok: boolean; message: string }>;
    })
  | (BaseModalProps & {
      kind: 'STUDENT_ATTENDANCE';
      onParseFile: (file: File) => Promise<ParseStudentAttendanceResult>;
      onConfirmSave: (parsed: ParseStudentAttendanceResult) => Promise<{ ok: boolean; message: string }>;
    });

export const ExcelBulkImportModal: React.FC<ExcelBulkImportModalProps> = (props) => {
  const {
    isOpen,
    onClose,
    titleHi,
    titleEn,
    contextSubtitle,
    templateActions,
    extraHeaderControls,
  } = props;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const [parsedMarks, setParsedMarks] = useState<ParseExamMarksResult | null>(null);
  const [parsedExamAtt, setParsedExamAtt] = useState<ParseExamAttendanceResult | null>(null);
  const [parsedStuAtt, setParsedStuAtt] = useState<ParseStudentAttendanceResult | null>(null);

  if (!isOpen) return null;

  const resetParsed = () => {
    setParsedMarks(null);
    setParsedExamAtt(null);
    setParsedStuAtt(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (saving) return;
    resetParsed();
    setDownloadMsg(null);
    onClose();
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setDownloadMsg(null);
    setParsing(true);
    setParsedMarks(null);
    setParsedExamAtt(null);
    setParsedStuAtt(null);

    try {
      if (props.kind === 'EXAM_MARKS') {
        const res = await props.onParseFile(file);
        setParsedMarks(res);
      } else if (props.kind === 'EXAM_ATTENDANCE') {
        const res = await props.onParseFile(file);
        setParsedExamAtt(res);
      } else {
        const res = await props.onParseFile(file);
        setParsedStuAtt(res);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Excel फाइल पढ़ने में त्रुटि आई।';
      setErrorMsg(`फाइल प्रोसेस नहीं हो सकी: ${msg}`);
    } finally {
      setParsing(false);
    }
  };

  const handleConfirm = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      let res: { ok: boolean; message: string } = { ok: false, message: '' };
      if (props.kind === 'EXAM_MARKS' && parsedMarks) {
        res = await props.onConfirmSave(parsedMarks);
      } else if (props.kind === 'EXAM_ATTENDANCE' && parsedExamAtt) {
        res = await props.onConfirmSave(parsedExamAtt);
      } else if (props.kind === 'STUDENT_ATTENDANCE' && parsedStuAtt) {
        res = await props.onConfirmSave(parsedStuAtt);
      }
      if (res.ok) {
        resetParsed();
        setDownloadMsg(null);
        onClose();
      } else {
        setErrorMsg(res.message || 'Cloud सेव में त्रुटि आई। कृपया पुनः प्रयास करें।');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'सेव करने में त्रुटि आई।');
    } finally {
      setSaving(false);
    }
  };

  const hasValidPayload =
    (props.kind === 'EXAM_MARKS' &&
      parsedMarks &&
      (parsedMarks.marksToUpsert.length > 0 || parsedMarks.attendanceToUpsert.length > 0)) ||
    (props.kind === 'EXAM_ATTENDANCE' && parsedExamAtt && parsedExamAtt.recordsToUpsert.length > 0) ||
    (props.kind === 'STUDENT_ATTENDANCE' && parsedStuAtt && parsedStuAtt.recordsToUpsert.length > 0);

  const activeWarnings =
    parsedMarks?.warnings || parsedExamAtt?.warnings || parsedStuAtt?.warnings || [];
  const activeUnmatched =
    parsedMarks?.unmatchedRows || parsedExamAtt?.unmatchedRows || parsedStuAtt?.unmatchedRows || [];

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold leading-tight">{titleHi}</h3>
              <p className="text-[11px] sm:text-xs text-blue-100 font-semibold mt-0.5">{titleEn}</p>
              <p className="text-[11px] text-amber-200 font-bold mt-1">{contextSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleClose}
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* STEP 1: Download Pre-Filled Excel Format */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-emerald-950">
                  चरण 1: तैयार Excel फॉर्मेट डाउनलोड करें (Download Pre-Filled Excel Format)
                </h4>
                <p className="text-[11px] text-emerald-800">
                  इस शीट में सभी बच्चों के नाम, रोल नंबर और Student ID पहले से भरे मिलेंगे। केवल अंक / उपस्थिति भरें और सेव करें।
                </p>
              </div>
            </div>

            {extraHeaderControls && <div className="pt-1">{extraHeaderControls}</div>}

            <div className="flex flex-wrap gap-2">
              {templateActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    const fileName = act.onClick();
                    setDownloadMsg(
                      fileName
                        ? `✓ "${fileName}" डाउनलोड हो गई है! अब इसे Excel / Google Sheets में भरें और नीचे Step 2 में अपलोड करें।`
                        : '✓ Excel फॉर्मेट डाउनलोड हो गया है! अब इसे भरें और नीचे Step 2 में अपलोड करें।'
                    );
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all shadow-2xs ${
                    act.variant === 'secondary'
                      ? 'bg-white border-2 border-emerald-700 text-emerald-900 hover:bg-emerald-100'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{act.label}</span>
                  {act.sublabel && (
                    <span className="text-[10px] opacity-85 font-semibold hidden sm:inline">
                      ({act.sublabel})
                    </span>
                  )}
                </button>
              ))}
            </div>

            {downloadMsg && (
              <div className="text-xs font-bold text-emerald-900 bg-white border border-emerald-300 rounded-lg px-3 py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{downloadMsg}</span>
              </div>
            )}
          </div>

          {/* STEP 2: Upload Filled Excel */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#0018A8] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <h4 className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">
                    चरण 2: भरी हुई Excel शीट अपलोड करें (Upload Filled Excel / CSV)
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    समर्थित फाइलें: .xlsx, .xls, .csv • अपलोड करते ही पहले पूरा प्रीव्यू (Preview) दिखेगा
                  </p>
                </div>
              </div>
              {(parsedMarks || parsedExamAtt || parsedStuAtt) && (
                <button
                  type="button"
                  onClick={resetParsed}
                  className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
                >
                  दूसरी फाइल चुनें
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileSelected(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                dragging
                  ? 'border-[#0018A8] bg-blue-50'
                  : 'border-slate-300 bg-white hover:border-[#0018A8] hover:bg-blue-50/40'
              }`}
            >
              {parsing ? (
                <div className="flex flex-col items-center gap-2 py-2 text-[#0018A8]">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <p className="text-xs font-extrabold">Excel फाइल पढ़ी और जांची जा रही है...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0018A8]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">
                    यहाँ क्लिक करें या भरी हुई Excel फाइल खींचकर छोड़ें
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Click to select `.xlsx`, `.xls`, or `.csv` file from your Mobile or Computer
                  </p>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-[#D90429] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* STEP 3: Live Preview & Validation Results */}
          {props.kind === 'EXAM_MARKS' && parsedMarks && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">
                  प्रीव्यू (Preview): {parsedMarks.fileName}
                </h4>
                <span className="text-[11px] font-bold text-slate-600">
                  विषय: {parsedMarks.subjectsDetected.join(', ') || 'कोई नहीं'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="text-[11px] font-bold text-blue-700">मैच हुए छात्र (Students)</p>
                  <p className="text-lg font-extrabold text-[#0B1D51] font-mono">
                    {parsedMarks.studentsMatched}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-bold text-emerald-700">कुल अंक प्रविष्टियाँ (Marks)</p>
                  <p className="text-lg font-extrabold text-emerald-900 font-mono">
                    {parsedMarks.marksToUpsert.length}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-bold text-amber-800">विषय (Subjects)</p>
                  <p className="text-lg font-extrabold text-amber-900 font-mono">
                    {parsedMarks.subjectsDetected.length}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-[11px] font-bold text-[#D90429]">अनुपस्थित (AB Marked)</p>
                  <p className="text-lg font-extrabold text-[#D90429] font-mono">
                    {parsedMarks.absentCount}
                  </p>
                </div>
              </div>

              {parsedMarks.previewRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="max-h-56 overflow-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#0B1D51] text-white text-[11px]">
                        <tr>
                          <th className="py-2 px-3">Roll</th>
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3">Subject</th>
                          <th className="py-2 px-3 text-right">Theory</th>
                          <th className="py-2 px-3 text-right">Prac</th>
                          <th className="py-2 px-3 text-right">Total / Max</th>
                          <th className="py-2 px-3 text-center">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedMarks.previewRows.slice(0, 60).map((row, i) => (
                          <tr key={`${row.studentId}-${row.subject}-${i}`} className="hover:bg-slate-50">
                            <td className="py-1.5 px-3 font-mono font-bold text-slate-600">{row.rollNo}</td>
                            <td className="py-1.5 px-3 font-bold text-[#0B1D51]">{row.studentName}</td>
                            <td className="py-1.5 px-3 font-semibold text-slate-700">{row.subject}</td>
                            <td className="py-1.5 px-3 text-right font-mono">
                              {row.isAbsent ? 'AB' : row.theoryMarks}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono">
                              {row.isAbsent ? '—' : row.practicalMarks}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono font-extrabold">
                              {row.isAbsent ? (
                                <span className="text-[#D90429]">ABSENT</span>
                              ) : (
                                `${row.obtainedMarks} / ${row.maxMarks}`
                              )}
                            </td>
                            <td className="py-1.5 px-3 text-center font-extrabold">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] ${
                                  row.isAbsent
                                    ? 'bg-red-100 text-[#D90429]'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {row.grade}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedMarks.previewRows.length > 60 && (
                    <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] font-semibold text-slate-600">
                      दिखाए जा रहे हैं 60 / कुल {parsedMarks.previewRows.length} प्रविष्टियाँ — सेव करने पर सभी {parsedMarks.previewRows.length} सुरक्षित होंगी।
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {props.kind === 'EXAM_ATTENDANCE' && parsedExamAtt && (
            <div className="space-y-3">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">
                प्रीव्यू (Preview): {parsedExamAtt.fileName}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="text-[11px] font-bold text-blue-700">कुल छात्र (Matched)</p>
                  <p className="text-lg font-extrabold text-[#0B1D51] font-mono">
                    {parsedExamAtt.studentsMatched}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-bold text-emerald-700">उपस्थित (Present)</p>
                  <p className="text-lg font-extrabold text-emerald-900 font-mono">
                    {parsedExamAtt.counts.PRESENT}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-[11px] font-bold text-[#D90429]">अनुपस्थित (Absent)</p>
                  <p className="text-lg font-extrabold text-[#D90429] font-mono">
                    {parsedExamAtt.counts.ABSENT}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-bold text-amber-800">Leave / UFM</p>
                  <p className="text-lg font-extrabold text-amber-900 font-mono">
                    {parsedExamAtt.counts.LEAVE + parsedExamAtt.counts.UFM}
                  </p>
                </div>
              </div>

              {parsedExamAtt.previewRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#0B1D51] text-white text-[11px]">
                      <tr>
                        <th className="py-2 px-3">Roll</th>
                        <th className="py-2 px-3">Student Name</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Copy No</th>
                        <th className="py-2 px-3">Seat No</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedExamAtt.previewRows.slice(0, 60).map((r, i) => (
                        <tr key={`${r.rollNo}-${i}`} className="hover:bg-slate-50">
                          <td className="py-1.5 px-3 font-mono font-bold">{r.rollNo}</td>
                          <td className="py-1.5 px-3 font-bold text-[#0B1D51]">{r.studentName}</td>
                          <td className="py-1.5 px-3 font-extrabold">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] ${
                                r.status === 'PRESENT'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.status === 'ABSENT'
                                  ? 'bg-red-100 text-[#D90429]'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-mono">{r.answerSheetNo || '—'}</td>
                          <td className="py-1.5 px-3 font-mono">{r.seatNo || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {props.kind === 'STUDENT_ATTENDANCE' && parsedStuAtt && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#0B1D51]">
                  प्रीव्यू (Preview): {parsedStuAtt.fileName}
                </h4>
                {parsedStuAtt.datesCovered.length > 0 && (
                  <span className="text-[11px] font-bold text-slate-600">
                    तारीखें ({parsedStuAtt.datesCovered.length} दिन):{' '}
                    {parsedStuAtt.datesCovered[0]}
                    {parsedStuAtt.datesCovered.length > 1
                      ? ` से ${parsedStuAtt.datesCovered[parsedStuAtt.datesCovered.length - 1]}`
                      : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="text-[11px] font-bold text-blue-700">मैच हुए छात्र (Students)</p>
                  <p className="text-lg font-extrabold text-[#0B1D51] font-mono">
                    {parsedStuAtt.studentsMatched}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-bold text-emerald-700">उपस्थित (P Entries)</p>
                  <p className="text-lg font-extrabold text-emerald-900 font-mono">
                    {parsedStuAtt.countsByStatus.PRESENT}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-[11px] font-bold text-[#D90429]">अनुपस्थित (A Entries)</p>
                  <p className="text-lg font-extrabold text-[#D90429] font-mono">
                    {parsedStuAtt.countsByStatus.ABSENT}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-bold text-amber-800">L / HD / Lt Entries</p>
                  <p className="text-lg font-extrabold text-amber-900 font-mono">
                    {parsedStuAtt.countsByStatus.LEAVE +
                      parsedStuAtt.countsByStatus.HALF_DAY +
                      parsedStuAtt.countsByStatus.LATE}
                  </p>
                </div>
              </div>

              {parsedStuAtt.previewRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="max-h-56 overflow-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#0B1D51] text-white text-[11px]">
                        <tr>
                          <th className="py-2 px-3">Class</th>
                          <th className="py-2 px-3">Roll</th>
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3 text-right">Present (P)</th>
                          <th className="py-2 px-3 text-right">Absent (A)</th>
                          <th className="py-2 px-3 text-right">L / HD / Lt</th>
                          <th className="py-2 px-3 text-right">Total Days</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedStuAtt.previewRows.slice(0, 60).map((row, idx) => (
                          <tr key={`${row.className}-${row.rollNo}-${idx}`} className="hover:bg-slate-50">
                            <td className="py-1.5 px-3 font-semibold text-slate-700">
                              {row.className} ({row.section})
                            </td>
                            <td className="py-1.5 px-3 font-mono font-bold text-slate-600">{row.rollNo}</td>
                            <td className="py-1.5 px-3 font-bold text-[#0B1D51]">{row.studentName}</td>
                            <td className="py-1.5 px-3 text-right font-mono font-bold text-emerald-700">
                              {row.presentDays}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#D90429]">
                              {row.absentDays}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-700">
                              {row.otherDays}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono font-extrabold text-[#0B1D51]">
                              {row.totalUpdated}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedStuAtt.previewRows.length > 60 && (
                    <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] font-semibold text-slate-600">
                      दिखाए जा रहे हैं 60 / कुल {parsedStuAtt.previewRows.length} छात्र ({parsedStuAtt.recordsToUpsert.length} उपस्थिति प्रविष्टियाँ)।
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Warnings / Unmatched Rows */}
          {(activeWarnings.length > 0 || activeUnmatched.length > 0) && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  सावधानी / सूचना ({activeWarnings.length + activeUnmatched.length})
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-950 max-h-28 overflow-y-auto">
                {activeWarnings.slice(0, 15).map((w, idx) => (
                  <li key={`w-${idx}`}>{w}</li>
                ))}
                {activeUnmatched.slice(0, 15).map((u, idx) => (
                  <li key={`u-${idx}`}>छात्र मैच नहीं हुआ: {u}</li>
                ))}
                {activeWarnings.length + activeUnmatched.length > 30 && (
                  <li className="font-bold">...और अन्य सूचनाएँ</li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] font-semibold text-slate-600">
            डेटा सीधे Cloud Database (Supabase + Firebase) में सुरक्षित रूप से सेव होगा।
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={saving}
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              बंद करें (Cancel)
            </button>
            <button
              type="button"
              disabled={!hasValidPayload || saving}
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0018A8] to-[#D90429] hover:opacity-95 text-white text-xs font-extrabold cursor-pointer shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cloud पर सेव हो रहा है...</span>
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4" />
                  <span>Cloud पर अपलोड व सेव करें (Confirm & Save)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
