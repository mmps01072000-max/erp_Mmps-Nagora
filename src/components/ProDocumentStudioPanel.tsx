import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  Columns,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Palette,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  IdCardStudioDesign,
  ProDocBorderFrame,
  ProDocFieldRow,
  ProDocFontFamily,
  ProDocPatternStyle,
  ProDocTarget,
  ProDocumentStudioPreset,
  ProDocumentStudioStore,
  ProReportColumn,
  ReportCardStudioDesign,
  Student,
  TcStudioDesign,
} from '../types/erp';
import {
  buildDefaultIdCardDesign,
  buildDefaultReportCardDesign,
  buildDefaultTcDesign,
  buildMpGovtOfficialReportCardDesign,
  buildMpGovtOfficialTcDesign,
  PRO_DOC_FONT_OPTIONS,
  PRO_DOC_TEMPLATES,
  resolveProDocumentStudioStore,
} from '../lib/documentStudioDefaults';
import {
  CustomIdCardRenderer,
  CustomReportCardRenderer,
  CustomTransferCertificateRenderer,
} from './CustomDocumentRenderers';
import {
  DEFAULT_SCHOOL_CREST,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../lib/mediaUtils';
import {
  exportNodeToJpegFile,
  printElementWithStyles,
  saveElementToPdf,
} from '../lib/printUtils';

type InspectorTab = 'templates' | 'background' | 'header_fonts' | 'columns_rows' | 'signatures';

interface ProDocumentStudioPanelProps {
  initialTarget?: ProDocTarget;
}

export const ProDocumentStudioPanel: React.FC<ProDocumentStudioPanelProps> = ({
  initialTarget = 'id_card',
}) => {
  const {
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    academicOps,
    mediaCache,
    updateCoreDirectory,
    uploadMediaPhoto,
  } = useErp();

  const savedStore = useMemo<ProDocumentStudioStore>(
    () =>
      resolveProDocumentStudioStore(
        coreDirectory.customTemplateConfigs?.proDocumentStudio,
        coreDirectory.settings
      ),
    [coreDirectory.customTemplateConfigs, coreDirectory.settings]
  );

  const [store, setStore] = useState<ProDocumentStudioStore>(savedStore);
  const [target, setTarget] = useState<ProDocTarget>(initialTarget);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('templates');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [previewZoom, setPreviewZoom] = useState<number>(85);
  const [batchPreviewMode, setBatchPreviewMode] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  // Sync if Cloud store changes externally (initial hydration)
  useEffect(() => {
    setStore(savedStore);
  }, [savedStore]);

  // Student & Exam selection for Live Preview
  const classesList = useMemo(() => {
    const s = new Set<string>();
    studentsData.students.forEach((st) => {
      if (st.className) s.add(st.className);
    });
    return Array.from(s);
  }, [studentsData.students]);

  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const filteredStudents = useMemo(() => {
    if (selectedClass === 'ALL') return studentsData.students;
    return studentsData.students.filter((st) => st.className === selectedClass);
  }, [studentsData.students, selectedClass]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const activeStudent: Student = useMemo(() => {
    const found =
      filteredStudents.find((s) => s.id === selectedStudentId) ||
      filteredStudents[0] ||
      studentsData.students[0];
    if (found) return found;
    return {
      id: 'demo_student',
      admissionNo: 'MMPS-2026-001',
      rollNo: '01',
      firstName: 'Aarav',
      lastName: 'Patidar',
      fatherName: 'Rajesh Patidar',
      motherName: 'Sunita Patidar',
      className: 'Class 8',
      section: 'A',
      dob: '2013-07-14',
      gender: 'Male',
      caste: 'OBC',
      guardianPhone: '9826012345',
      villageCategory: 'Nagora',
      address: 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)',
      bloodGroup: 'O+',
      sssmId: '142536789',
      familyId: '45128910',
      aadharNo: '4589-2310-8812',
      qrCodeToken: 'MMPS-2026-001',
      isFeeConcession: false,
      concessionPercent: 0,
      photoUrl: '',
      busRouteId: '',
      bankAccountNo: '',
      ifscCode: '',
      admissionDate: '2022-04-05',
      status: 'ACTIVE',
      academicYear: activeSession,
    };
  }, [filteredStudents, selectedStudentId, studentsData.students, activeSession]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const activeExam = useMemo(() => {
    return (
      academicOps.exams.find((e) => e.id === selectedExamId) ||
      academicOps.exams.find((e) => e.className === activeStudent.className) ||
      academicOps.exams[0] ||
      null
    );
  }, [academicOps.exams, selectedExamId, activeStudent.className]);

  const studentExamMarks = useMemo(() => {
    if (!activeExam) return [];
    return academicOps.examMarks.filter(
      (m) => m.examId === activeExam.id && m.studentId === activeStudent.id
    );
  }, [academicOps.examMarks, activeExam, activeStudent.id]);

  const studentAttendanceSummary = useMemo(() => {
    const recs = academicOps.studentAttendance.filter((a) => a.studentId === activeStudent.id);
    if (recs.length === 0) return undefined;
    const present = recs.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
    const total = recs.length;
    return { present, total, percent: Math.round((present / total) * 100) };
  }, [academicOps.studentAttendance, activeStudent.id]);

  // TC Live Inputs (incl. MP Govt Shiksha Portal / RSKMP statutory fields)
  const [tcNo, setTcNo] = useState<string>(`TC/${activeSession}/001`);
  const [tcIssueDate, setTcIssueDate] = useState<string>(todayIso());
  const [tcApplicationDate, setTcApplicationDate] = useState<string>(todayIso());
  const [tcLeavingDate, setTcLeavingDate] = useState<string>(todayIso());
  const [tcReason, setTcReason] = useState<string>('उच्च अध्ययन / अभिभावक स्थानांतरण (Higher Studies)');
  const [tcConduct, setTcConduct] = useState<string>('उत्तम (Good & Disciplined)');
  const [tcExamResult, setTcExamResult] = useState<string>('उत्तीर्ण (Passed Annual Exam)');
  const [tcPromotion, setTcPromotion] = useState<string>('हाँ, अगली उच्च कक्षा में पदोन्नत (Yes, Promoted)');
  const [tcAttendanceDays, setTcAttendanceDays] = useState<string>('196 / 220 Days');
  const [tcFeeStatus, setTcFeeStatus] = useState<string>('समस्त शुल्क भुगतान पूर्ण (No Dues)');
  const [tcSubjectsStudied, setTcSubjectsStudied] = useState<string>(
    'हिन्दी, अंग्रेज़ी, गणित, विज्ञान/पर्यावरण, सामाजिक विज्ञान, संस्कृत'
  );
  const [tcFailedStatus, setTcFailedStatus] = useState<string>('नहीं / No');
  const [tcFeeConcession, setTcFeeConcession] = useState<string>('कोई नहीं / Nil');
  const [tcNccScout, setTcNccScout] = useState<string>('नहीं / N.A. (विद्यालय खेलकूद एवं योग)');
  const [tcRemarks, setTcRemarks] = useState<string>('उज्ज्वल भविष्य की शुभकामनाएँ।');

  // Add Row / Column mini inputs
  const [newRowLabelEn, setNewRowLabelEn] = useState('');
  const [newRowLabelHi, setNewRowLabelHi] = useState('');
  const [newRowValue, setNewRowValue] = useState('');
  const [newColLabelEn, setNewColLabelEn] = useState('');
  const [newColLabelHi, setNewColLabelHi] = useState('');
  const [newColDefault, setNewColDefault] = useState('');
  const [newCoLabel, setNewCoLabel] = useState('');
  const [newCoGrade, setNewCoGrade] = useState('A+');

  const previewRef = useRef<HTMLDivElement | null>(null);

  const schoolLogoUrl = resolveDocumentLogo(coreDirectory.settings, mediaCache);
  const principalSigUrl = resolveMediaUri(coreDirectory.settings.principalSignaturePath, mediaCache);
  const principalSealUrl = resolveMediaUri(coreDirectory.settings.principalSealPath, mediaCache);

  const getStudentPhoto = (st: Student): string => {
    return resolveMediaUri(st.photoUrl, mediaCache) || '';
  };

  const getBusRoute = (st: Student): string => {
    const rid = studentsData.studentRouteMap?.[st.id];
    const r = coreDirectory.transportRoutes.find((tr) => tr.id === rid);
    return r ? r.routeName : 'Local / Self';
  };

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const activeDesign =
    target === 'id_card' ? store.idCard : target === 'report_card' ? store.reportCard : store.tc;

  const updateActiveDesign = (patch: Record<string, unknown>) => {
    setStore((prev) => {
      if (target === 'id_card') {
        return { ...prev, idCard: { ...prev.idCard, ...patch } as IdCardStudioDesign };
      }
      if (target === 'report_card') {
        return { ...prev, reportCard: { ...prev.reportCard, ...patch } as ReportCardStudioDesign };
      }
      return { ...prev, tc: { ...prev.tc, ...patch } as TcStudioDesign };
    });
  };

  const handleApplyMpGovtFormat = (docTarget?: 'report_card' | 'tc') => {
    const t = docTarget || (target === 'id_card' ? 'tc' : target);
    setTarget(t);
    setStore((prev) => {
      if (t === 'report_card') {
        return {
          ...prev,
          reportCard: buildMpGovtOfficialReportCardDesign(coreDirectory.settings),
        };
      }
      return {
        ...prev,
        tc: buildMpGovtOfficialTcDesign(coreDirectory.settings),
      };
    });
    showToast(
      lang === 'hi'
        ? t === 'report_card'
          ? 'म.प्र. शासन (RSKMP / MPBSE CCE) आधिकारिक प्रगति-पत्रक फॉर्मेट लागू हो गया! सेव करने के लिए "डिज़ाइन क्लाउड में सेव करें" दबाएँ।'
          : 'म.प्र. शासन (Shiksha Portal / लोक शिक्षण संचालनालय) आधिकारिक 22-बिंदु TC फॉर्मेट लागू हो गया! सेव करने के लिए "डिज़ाइन क्लाउड में सेव करें" दबाएँ।'
        : t === 'report_card'
        ? 'MP Govt Official (RSKMP / MPBSE CCE) Report Card format loaded! Click Save Design to persist.'
        : 'MP Govt Official (Shiksha Portal / DPI) 22-point TC format loaded! Click Save Design to persist.'
    );
  };

  const handleApplyTemplate = (tplId: string) => {
    if (tplId === 'MP_GOVT_OFFICIAL' && (target === 'report_card' || target === 'tc')) {
      handleApplyMpGovtFormat(target);
      return;
    }
    const tpl = PRO_DOC_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    // Preserve 2-color banner header if currently active so school logo+name stays crisp
    const patchToApply =
      activeDesign.headerLayout === 'BANNER_2COLOR'
        ? { ...tpl.patch, headerLayout: 'BANNER_2COLOR' as const, headerBgColor: '#FFFFFF' }
        : tpl.patch;
    updateActiveDesign(patchToApply);
    showToast(
      lang === 'hi'
        ? `"${tpl.nameHi}" टेम्पलेट लागू हो गया — सेव करने के लिए 'डिज़ाइन सेव करें' दबाएँ।`
        : `"${tpl.nameEn}" template applied. Click Save Design to persist.`
    );
  };

  const handleSaveToCloud = () => {
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...(prev.customTemplateConfigs || {}),
        proDocumentStudio: store,
      },
    }));
    showToast(
      lang === 'hi'
        ? 'ID Card, Report Card व TC का पूरा कस्टम डिज़ाइन क्लाउड डेटाबेस में सुरक्षित हो गया!'
        : 'All custom ID Card, Report Card & TC designs saved to Cloud DB!'
    );
  };

  const handleResetActiveTarget = () => {
    setStore((prev) => {
      if (target === 'id_card') {
        return { ...prev, idCard: buildDefaultIdCardDesign(coreDirectory.settings) };
      }
      if (target === 'report_card') {
        return { ...prev, reportCard: buildDefaultReportCardDesign(coreDirectory.settings) };
      }
      return { ...prev, tc: buildDefaultTcDesign(coreDirectory.settings) };
    });
    showToast(lang === 'hi' ? 'डिफ़ॉल्ट डिज़ाइन रीसेट किया गया।' : 'Reset to default design.');
  };

  const handleSaveNamedPreset = () => {
    const trimmed = presetNameInput.trim();
    if (!trimmed) return;
    const preset: ProDocumentStudioPreset = {
      id: generateId('preset'),
      name: trimmed,
      target,
      savedAt: todayIso(),
      design: JSON.parse(JSON.stringify(activeDesign)),
    };
    const nextStore: ProDocumentStudioStore = {
      ...store,
      savedPresets: [preset, ...store.savedPresets],
    };
    setStore(nextStore);
    setPresetNameInput('');
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...(prev.customTemplateConfigs || {}),
        proDocumentStudio: nextStore,
      },
    }));
    showToast(
      lang === 'hi'
        ? `कस्टम टेम्पलेट "${trimmed}" सेव हो गया!`
        : `Custom preset "${trimmed}" saved!`
    );
  };

  const handleLoadNamedPreset = (preset: ProDocumentStudioPreset) => {
    setTarget(preset.target);
    setStore((prev) => {
      if (preset.target === 'id_card') {
        return { ...prev, idCard: preset.design as IdCardStudioDesign };
      }
      if (preset.target === 'report_card') {
        return { ...prev, reportCard: preset.design as ReportCardStudioDesign };
      }
      return { ...prev, tc: preset.design as TcStudioDesign };
    });
    showToast(lang === 'hi' ? `"${preset.name}" लोड हो गया।` : `Loaded preset "${preset.name}".`);
  };

  const handleDeleteNamedPreset = (presetId: string) => {
    const nextStore: ProDocumentStudioStore = {
      ...store,
      savedPresets: store.savedPresets.filter((p) => p.id !== presetId),
    };
    setStore(nextStore);
    updateCoreDirectory((prev) => ({
      ...prev,
      customTemplateConfigs: {
        ...(prev.customTemplateConfigs || {}),
        proDocumentStudio: nextStore,
      },
    }));
  };

  // Image Uploads (Background / Custom Logo / Custom Signature)
  const handleUploadImageForField = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'bgImageUrl' | 'customLogoUrl' | 'customSignatureUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', `pro_doc_${target}_${field}_${Date.now()}`, file);
      const resolved = resolveMediaUri(uri, mediaCache) || uri;
      if (field === 'bgImageUrl') {
        updateActiveDesign({ bgMode: 'IMAGE', bgImageUrl: resolved });
      } else {
        updateActiveDesign({ [field]: resolved });
      }
      showToast(lang === 'hi' ? 'इमेज सफलतापूर्वक अपलोड हो गई!' : 'Image uploaded successfully!');
    } catch {
      // fallback data URL
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        if (!result) return;
        if (field === 'bgImageUrl') {
          updateActiveDesign({ bgMode: 'IMAGE', bgImageUrl: result });
        } else {
          updateActiveDesign({ [field]: result });
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // Row / Column list manipulation helpers
  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= arr.length) return arr;
    const copy = [...arr];
    const tmp = copy[idx];
    copy[idx] = copy[nextIdx];
    copy[nextIdx] = tmp;
    return copy;
  };

  const getRowsArray = (): ProDocFieldRow[] => {
    if (target === 'id_card') return store.idCard.rows;
    if (target === 'report_card') return store.reportCard.studentInfoRows;
    return store.tc.rows;
  };

  const setRowsArray = (rows: ProDocFieldRow[]) => {
    if (target === 'id_card') updateActiveDesign({ rows });
    else if (target === 'report_card') updateActiveDesign({ studentInfoRows: rows });
    else updateActiveDesign({ rows });
  };

  const handleAddCustomRow = () => {
    if (!newRowLabelEn.trim() && !newRowLabelHi.trim()) return;
    const row: ProDocFieldRow = {
      id: generateId('row'),
      key: `custom_${Date.now()}`,
      labelEn: newRowLabelEn.trim() || newRowLabelHi.trim(),
      labelHi: newRowLabelHi.trim() || newRowLabelEn.trim(),
      visible: true,
      customValue: newRowValue.trim() || '—',
      isCustom: true,
    };
    setRowsArray([...getRowsArray(), row]);
    setNewRowLabelEn('');
    setNewRowLabelHi('');
    setNewRowValue('');
  };

  const handleAddCustomReportColumn = () => {
    if (!newColLabelEn.trim() && !newColLabelHi.trim()) return;
    const col: ProReportColumn = {
      id: generateId('col'),
      key: `custom_col_${Date.now()}`,
      labelEn: newColLabelEn.trim() || newColLabelHi.trim(),
      labelHi: newColLabelHi.trim() || newColLabelEn.trim(),
      visible: true,
      align: 'center',
      widthPct: 10,
      isCustom: true,
      customDefault: newColDefault.trim() || '—',
    };
    updateActiveDesign({ columns: [...store.reportCard.columns, col] });
    setNewColLabelEn('');
    setNewColLabelHi('');
    setNewColDefault('');
  };

  const handleAddCustomCoScholastic = () => {
    if (!newCoLabel.trim()) return;
    const item = {
      id: generateId('co'),
      label: newCoLabel.trim(),
      grade: newCoGrade.trim() || 'A',
      visible: true,
    };
    updateActiveDesign({
      coScholasticRows: [...store.reportCard.coScholasticRows, item],
    });
    setNewCoLabel('');
    setNewCoGrade('A+');
  };

  const studentDisplayName = (st: Student) =>
    `${st.firstName || ''} ${st.lastName || ''}`.trim() || st.admissionNo || 'Student';

  // Print / PDF / JPEG Export handlers
  const getDocExportTitle = () => {
    const stuName = studentDisplayName(activeStudent);
    const label =
      target === 'id_card'
        ? batchPreviewMode
          ? `ID_Cards_Batch_${selectedClass}`
          : `ID_Card_${stuName}`
        : target === 'report_card'
        ? `Report_Card_${stuName}`
        : `Transfer_Certificate_${stuName}`;
    return label.replace(/\s+/g, '_');
  };

  const handlePrint = () => {
    if (!previewRef.current) return;
    const isLandscape =
      (target === 'report_card' && store.reportCard.paperOrientation === 'LANDSCAPE') ||
      (target === 'tc' && store.tc.paperOrientation === 'LANDSCAPE');
    printElementWithStyles(previewRef.current, getDocExportTitle(), {
      orientation: isLandscape ? 'LANDSCAPE' : 'PORTRAIT',
      marginPreset: 'TIGHT',
    });
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      const isLandscape =
        (target === 'report_card' && store.reportCard.paperOrientation === 'LANDSCAPE') ||
        (target === 'tc' && store.tc.paperOrientation === 'LANDSCAPE');
      await saveElementToPdf(previewRef.current, getDocExportTitle(), {
        orientation: isLandscape ? 'LANDSCAPE' : 'PORTRAIT',
        marginPreset: 'TIGHT',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadJpeg = async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      await exportNodeToJpegFile(previewRef.current, `${getDocExportTitle()}.jpg`);
    } finally {
      setExporting(false);
    }
  };

  const targetPresets = store.savedPresets.filter((p) => p.target === target);

  return (
    <div className="space-y-4">
      {/* Top Studio Header Bar */}
      <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-amber-400" />
            <span>
              {lang === 'hi'
                ? 'प्रो डॉक्यूमेंट डिज़ाइन स्टूडियो — ID Card, Report Card व TC कस्टमाइज़र'
                : 'Pro Document Design Studio — Custom ID Card, Report Card & TC Builder'}
            </span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {lang === 'hi'
              ? 'बैकग्राउंड, रंग, इमेज, हेडिंग, लोगो, फ़ॉन्ट, साइज, कॉलम, रो और हस्ताक्षर — हर चीज़ अपने अनुसार बदलें और लाइव प्रिंट/PDF/JPEG निकालें।'
              : 'Customize templates, backgrounds, headings, logos, fonts, sizes, columns, rows & signatures with instant live preview.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveToCloud}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'डिज़ाइन क्लाउड में सेव करें' : 'Save Design to Cloud'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'डायरेक्ट प्रिंट' : 'Direct Print'}</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadJpeg}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>JPEG</span>
          </button>
          <button
            type="button"
            onClick={handleResetActiveTarget}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-600 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Reset current document design to defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'रीसेट' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Document Type Switcher + Student / Exam Selector Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'id_card' as ProDocTarget, labelHi: '1. आईडी कार्ड (ID Card)', labelEn: '1. Student ID Card', icon: CreditCard },
            { id: 'report_card' as ProDocTarget, labelHi: '2. प्रगति पत्रक (Report Card)', labelEn: '2. Report Card', icon: Award },
            { id: 'tc' as ProDocTarget, labelHi: '3. टी.सी. (Transfer Certificate)', labelEn: '3. Transfer Certificate (TC)', icon: FileCheck2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = target === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTarget(item.id);
                  if (item.id !== 'id_card') setBatchPreviewMode(false);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1D51] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{lang === 'hi' ? item.labelHi : item.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Live Student & Exam Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSelectedStudentId('');
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-800"
          >
            <option value="ALL">{lang === 'hi' ? 'सभी कक्षाएँ (All Classes)' : 'All Classes'}</option>
            {classesList.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <select
            value={activeStudent.id}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-800 max-w-[220px]"
          >
            {filteredStudents.length === 0 ? (
              <option value="demo_student">Demo Student (Aarav Patidar)</option>
            ) : (
              filteredStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {studentDisplayName(st)} ({st.className} · {st.admissionNo})
                </option>
              ))
            )}
          </select>

          {target === 'report_card' && (
            <select
              value={activeExam?.id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-800 max-w-[190px]"
            >
              {academicOps.exams.length === 0 ? (
                <option value="">Sample Annual Exam</option>
              ) : (
                academicOps.exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.className})
                  </option>
                ))
              )}
            </select>
          )}

          {target === 'id_card' && (
            <button
              type="button"
              onClick={() => setBatchPreviewMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                batchPreviewMode
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {batchPreviewMode
                  ? lang === 'hi'
                    ? `क्लास शीट (${Math.min(filteredStudents.length, 9)} कार्ड)`
                    : `Class Sheet (${Math.min(filteredStudents.length, 9)} Cards)`
                  : lang === 'hi'
                  ? 'बल्क क्लास शीट प्रीव्यू'
                  : 'Class Batch Sheet'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split-Screen Workspace: Left Controls (5 cols) | Right Live Preview (7 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT INSPECTOR PANEL */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          {/* Inspector Tabs */}
          <div className="grid grid-cols-5 border-b border-slate-200 bg-slate-50">
            {[
              { id: 'templates' as InspectorTab, label: lang === 'hi' ? 'टेम्पलेट' : 'Templates', icon: LayoutTemplate },
              { id: 'background' as InspectorTab, label: lang === 'hi' ? 'बैकग्राउंड' : 'BG & Color', icon: Palette },
              { id: 'header_fonts' as InspectorTab, label: lang === 'hi' ? 'हेडिंग/फ़ॉन्ट' : 'Header/Font', icon: Type },
              { id: 'columns_rows' as InspectorTab, label: lang === 'hi' ? 'कॉलम/रो' : 'Cols & Rows', icon: Columns },
              { id: 'signatures' as InspectorTab, label: lang === 'hi' ? 'हस्ताक्षर' : 'Sign & Save', icon: PenTool },
            ].map((t) => {
              const Icon = t.icon;
              const isAct = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectorTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 text-[11px] font-bold border-b-2 transition-colors cursor-pointer ${
                    isAct
                      ? 'border-[#0B1D51] bg-white text-[#0B1D51]'
                      : 'border-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inspector Scroll Body */}
          <div className="p-4 space-y-4 max-h-[760px] overflow-y-auto">
            {/* TAB 1: TEMPLATES & SIZE */}
            {inspectorTab === 'templates' && (
              <div className="space-y-4">
                {/* 1-Click MP Government Official Format Callout */}
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 space-y-2">
                  <div className="text-xs font-extrabold text-amber-950">
                    {lang === 'hi'
                      ? 'म.प्र. शासन नियम अनुसार आधिकारिक फॉर्मेट (MP Govt / RSKMP / MPBSE)'
                      : 'Official Madhya Pradesh Govt Statutory Format (RSKMP / Shiksha Portal)'}
                  </div>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    {lang === 'hi'
                      ? '1-क्लिक में म.प्र. स्कूल शिक्षा विभाग व राज्य शिक्षा केंद्र के सभी अनिवार्य नियम (U-DISE, मान्यता क्र., समग्र आईडी, 22-बिंदु TC, RSKMP CCE ग्रेडिंग A+ से D व BEO प्रतिहस्ताक्षर) लागू करें:'
                      : 'Load complete MP School Education Dept. / RSKMP statutory rules (U-DISE, Recognition No., Samagra ID, 22-point TC, CCE A+ to D grading & BEO countersign) in 1 click:'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyMpGovtFormat('tc')}
                      className="px-2.5 py-2 rounded-lg bg-[#0F2744] hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      {lang === 'hi' ? 'म.प्र. शासन आधिकारिक TC लागू करें' : 'Apply MP Govt Official TC'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyMpGovtFormat('report_card')}
                      className="px-2.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      {lang === 'hi' ? 'म.प्र. RSKMP प्रगति-पत्रक लागू करें' : 'Apply MP RSKMP Report Card'}
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                    {lang === 'hi' ? '1-क्लिक प्रोफेशनल टेम्पलेट चुनें' : '1-Click Designer Templates'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {PRO_DOC_TEMPLATES.map((tpl) => {
                      const active = activeDesign.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl.id)}
                          className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                            active
                              ? 'border-[#0B1D51] bg-blue-50/70 ring-1 ring-[#0B1D51]'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <span className="w-4 h-4 rounded-sm border border-slate-300" style={{ backgroundColor: tpl.swatchPrimary }} />
                            <span className="w-4 h-4 rounded-sm border border-slate-300" style={{ backgroundColor: tpl.swatchAccent }} />
                            <span className="w-4 h-4 rounded-sm border border-slate-300" style={{ backgroundColor: tpl.swatchBg }} />
                          </div>
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {lang === 'hi' ? tpl.nameHi : tpl.nameEn}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Language & Orientation */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {lang === 'hi' ? 'डॉक्यूमेंट भाषा' : 'Document Language'}
                    </label>
                    <select
                      value={activeDesign.docLang}
                      onChange={(e) => updateActiveDesign({ docLang: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      <option value="BILINGUAL">Bilingual (EN + हिन्दी)</option>
                      <option value="EN">English Only</option>
                      <option value="HI">हिन्दी (Hindi Only)</option>
                    </select>
                  </div>

                  {target === 'id_card' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'कार्ड ओरिएंटेशन' : 'Card Orientation'}
                      </label>
                      <select
                        value={store.idCard.orientation}
                        onChange={(e) => {
                          const ori = e.target.value as 'VERTICAL' | 'HORIZONTAL';
                          updateActiveDesign({
                            orientation: ori,
                            cardWidthMm: ori === 'HORIZONTAL' ? 92 : 62,
                            cardHeightMm: ori === 'HORIZONTAL' ? 58 : 96,
                          });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        <option value="VERTICAL">Vertical (Portrait CR80)</option>
                        <option value="HORIZONTAL">Horizontal (Landscape)</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'पेज ओरिएंटेशन' : 'Page Orientation'}
                      </label>
                      <select
                        value={target === 'report_card' ? store.reportCard.paperOrientation : store.tc.paperOrientation}
                        onChange={(e) => updateActiveDesign({ paperOrientation: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        <option value="PORTRAIT">A4 Portrait (खड़ा पेज)</option>
                        <option value="LANDSCAPE">A4 Landscape (आड़ा पेज)</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* ID Card Dimensions */}
                {target === 'id_card' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'चौड़ाई (Width)' : 'Card Width'}</span>
                        <span className="font-mono tabular-nums">{store.idCard.cardWidthMm} mm</span>
                      </div>
                      <input
                        type="range"
                        min={54}
                        max={105}
                        value={store.idCard.cardWidthMm}
                        onChange={(e) => updateActiveDesign({ cardWidthMm: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>{lang === 'hi' ? 'ऊँचाई (Height)' : 'Card Height'}</span>
                        <span className="font-mono tabular-nums">{store.idCard.cardHeightMm} mm</span>
                      </div>
                      <input
                        type="range"
                        min={54}
                        max={120}
                        value={store.idCard.cardHeightMm}
                        onChange={(e) => updateActiveDesign({ cardHeightMm: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>
                )}

                {/* Border Frame & Padding Sliders */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {lang === 'hi' ? 'बॉर्डर फ्रेम स्टाइल' : 'Border Frame Style'}
                    </label>
                    <select
                      value={activeDesign.borderFrame}
                      onChange={(e) => updateActiveDesign({ borderFrame: e.target.value as ProDocBorderFrame })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      <option value="DOUBLE_OFFICIAL">Double Official Border (डबल सरकारी)</option>
                      <option value="ORNAMENTAL_GOLD">Ornamental Gold Frame (गोल्डन फ्रेम)</option>
                      <option value="MODERN_CLEAN">Modern Clean Single</option>
                      <option value="BOLD_SOLID">Bold Executive Solid</option>
                      <option value="CLASSIC_LEDGER">Classic Ledger Double Line</option>
                      <option value="NONE">No Heavy Border (Minimal)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>Border</span>
                        <span className="font-mono tabular-nums">{activeDesign.borderWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={8}
                        value={activeDesign.borderWidth}
                        onChange={(e) => updateActiveDesign({ borderWidth: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>Corners</span>
                        <span className="font-mono tabular-nums">{activeDesign.borderRadius}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={activeDesign.borderRadius}
                        onChange={(e) => updateActiveDesign({ borderRadius: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>Padding</span>
                        <span className="font-mono tabular-nums">{activeDesign.pagePadding}px</span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={44}
                        value={activeDesign.pagePadding}
                        onChange={(e) => updateActiveDesign({ pagePadding: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>
                </div>

                {/* MP Govt Statutory Controls (Displayed Cleanly Below School Name — No Top Boxes) */}
                {(target === 'report_card' || target === 'tc') && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-slate-800">
                        {lang === 'hi'
                          ? 'स्कूल नाम के नीचे विवरण (U-DISE / मान्यता / जिला)'
                          : 'Below School Name Details (U-DISE / Recognition / District)'}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={
                              target === 'report_card'
                                ? store.reportCard.showBoardHeaderLine !== false
                                : store.tc.showBoardHeaderLine !== false
                            }
                            onChange={(e) =>
                              updateActiveDesign({
                                mpGovtMode: true,
                                showBoardHeaderLine: e.target.checked,
                              })
                            }
                            className="w-3.5 h-3.5 accent-[#0B1D51]"
                          />
                          <span>{lang === 'hi' ? 'बोर्ड लाइन' : 'Board Line'}</span>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={
                              target === 'report_card'
                                ? store.reportCard.showUdiseLine !== false
                                : store.tc.showUdiseLine !== false
                            }
                            onChange={(e) =>
                              updateActiveDesign({
                                mpGovtMode: true,
                                showUdiseLine: e.target.checked,
                              })
                            }
                            className="w-3.5 h-3.5 accent-[#0B1D51]"
                          />
                          <span>{lang === 'hi' ? 'U-DISE / मान्यता' : 'U-DISE Line'}</span>
                        </label>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={
                        (target === 'report_card'
                          ? store.reportCard.boardHeaderLine
                          : store.tc.boardHeaderLine) || ''
                      }
                      onChange={(e) => updateActiveDesign({ boardHeaderLine: e.target.value })}
                      placeholder="Board / Govt Dept Recognition Line (shown below address)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={
                          (target === 'report_card'
                            ? store.reportCard.udiseCode
                            : store.tc.udiseCode) || ''
                        }
                        onChange={(e) => updateActiveDesign({ udiseCode: e.target.value })}
                        placeholder="U-DISE Code (11 digits)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={
                          (target === 'report_card'
                            ? store.reportCard.recognitionNo
                            : store.tc.recognitionNo) || ''
                        }
                        onChange={(e) => updateActiveDesign({ recognitionNo: e.target.value })}
                        placeholder="मान्यता क्र. / Recognition No."
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={
                          (target === 'report_card'
                            ? store.reportCard.districtBlock
                            : store.tc.districtBlock) || ''
                        }
                        onChange={(e) => updateActiveDesign({ districtBlock: e.target.value })}
                        placeholder="जिला / विकासखंड (District / Block)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={
                          (target === 'report_card'
                            ? store.reportCard.mediumLabel
                            : store.tc.mediumLabel) || ''
                        }
                        onChange={(e) => updateActiveDesign({ mediumLabel: e.target.value })}
                        placeholder="माध्यम (Hindi / English)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>

                    {target === 'report_card' && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={store.reportCard.gradingSystem || 'MP_RSKMP'}
                          onChange={(e) => updateActiveDesign({ gradingSystem: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="MP_RSKMP">MP Govt RSKMP Scale (A+, A, B+, B, C+, C, D)</option>
                          <option value="CBSE_9PT">CBSE 9-Point Scale (A1, A2, B1..E)</option>
                        </select>
                        <input
                          type="text"
                          value={store.reportCard.promotedToClass || ''}
                          onChange={(e) => updateActiveDesign({ promotedToClass: e.target.value })}
                          placeholder="पदोन्नत कक्षा (e.g. Class 9)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                    )}

                    {target === 'tc' && (
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={store.tc.bookNo || ''}
                          onChange={(e) => updateActiveDesign({ bookNo: e.target.value })}
                          placeholder="TC Book No. (e.g. 01)"
                          className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(store.tc.showBeoCountersign)}
                            onChange={(e) => updateActiveDesign({ showBeoCountersign: e.target.checked })}
                            className="w-3.5 h-3.5 accent-[#0B1D51]"
                          />
                          <span>BEO / DEO प्रतिहस्ताक्षर बॉक्स दिखाएँ</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* TC Editable Meta Fields right here if TC selected */}
                {target === 'tc' && (
                  <div className="space-y-2 pt-3 border-t border-slate-200">
                    <h4 className="text-xs font-extrabold text-slate-800">
                      {lang === 'hi' ? 'TC विवरण (लाइव प्रीव्यू डेटा)' : 'TC Particulars (Live Preview Data)'}
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={tcNo}
                        onChange={(e) => setTcNo(e.target.value)}
                        placeholder="TC Serial No."
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="date"
                        value={tcLeavingDate}
                        onChange={(e) => setTcLeavingDate(e.target.value)}
                        title="Date of Leaving"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="date"
                        value={tcApplicationDate}
                        onChange={(e) => setTcApplicationDate(e.target.value)}
                        title="Date of Application for TC"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="date"
                        value={tcIssueDate}
                        onChange={(e) => setTcIssueDate(e.target.value)}
                        title="Date of Issue of TC"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcExamResult}
                        onChange={(e) => setTcExamResult(e.target.value)}
                        placeholder="Exam Result"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcPromotion}
                        onChange={(e) => setTcPromotion(e.target.value)}
                        placeholder="Promotion Status"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcReason}
                        onChange={(e) => setTcReason(e.target.value)}
                        placeholder="Reason for Leaving"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcConduct}
                        onChange={(e) => setTcConduct(e.target.value)}
                        placeholder="Conduct & Character"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcAttendanceDays}
                        onChange={(e) => setTcAttendanceDays(e.target.value)}
                        placeholder="Attendance Days"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcFeeStatus}
                        onChange={(e) => setTcFeeStatus(e.target.value)}
                        placeholder="Fee Dues Status"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcSubjectsStudied}
                        onChange={(e) => setTcSubjectsStudied(e.target.value)}
                        placeholder="अध्ययन किए गए विषय (Subjects Studied)"
                        className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcFailedStatus}
                        onChange={(e) => setTcFailedStatus(e.target.value)}
                        placeholder="Failed Once/Twice? (नहीं / No)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcFeeConcession}
                        onChange={(e) => setTcFeeConcession(e.target.value)}
                        placeholder="Fee Concession / Scholarship"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcNccScout}
                        onChange={(e) => setTcNccScout(e.target.value)}
                        placeholder="NCC / Scout / Games"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={tcRemarks}
                        onChange={(e) => setTcRemarks(e.target.value)}
                        placeholder="Other Remarks"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BACKGROUND, PATTERNS, COLORS & WATERMARK */}
            {inspectorTab === 'background' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                    {lang === 'hi' ? 'बैकग्राउंड प्रकार (Background Mode)' : 'Background Mode'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['SOLID', lang === 'hi' ? 'सॉलिड रंग' : 'Solid Color'],
                        ['GRADIENT', lang === 'hi' ? 'ग्रेडिएंट' : 'Gradient'],
                        ['IMAGE', lang === 'hi' ? 'कस्टम इमेज' : 'Custom Image'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateActiveDesign({ bgMode: mode })}
                        className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                          activeDesign.bgMode === mode
                            ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeDesign.bgMode === 'SOLID' && (
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-xs font-bold text-slate-700">Page / Card Background</span>
                    <input
                      type="color"
                      value={activeDesign.bgColor}
                      onChange={(e) => updateActiveDesign({ bgColor: e.target.value })}
                      className="w-10 h-7 rounded cursor-pointer border border-slate-300"
                    />
                  </div>
                )}

                {activeDesign.bgMode === 'GRADIENT' && (
                  <div className="space-y-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Start Color</span>
                        <input
                          type="color"
                          value={activeDesign.bgGradientFrom}
                          onChange={(e) => updateActiveDesign({ bgGradientFrom: e.target.value })}
                          className="w-9 h-7 rounded cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>End Color</span>
                        <input
                          type="color"
                          value={activeDesign.bgGradientTo}
                          onChange={(e) => updateActiveDesign({ bgGradientTo: e.target.value })}
                          className="w-9 h-7 rounded cursor-pointer"
                        />
                      </label>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Gradient Angle</span>
                        <span className="font-mono tabular-nums">{activeDesign.bgGradientAngle}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={activeDesign.bgGradientAngle}
                        onChange={(e) => updateActiveDesign({ bgGradientAngle: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>
                )}

                {activeDesign.bgMode === 'IMAGE' && (
                  <div className="space-y-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'बैकग्राउंड इमेज अपलोड करें' : 'Upload Background Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadImageForField(e, 'bgImageUrl')}
                        />
                      </label>
                      {activeDesign.bgImageUrl && (
                        <button
                          type="button"
                          onClick={() => updateActiveDesign({ bgImageUrl: '', bgMode: 'SOLID' })}
                          className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Image Opacity</span>
                        <span className="font-mono tabular-nums">{Math.round(activeDesign.bgImageOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={90}
                        value={Math.round(activeDesign.bgImageOpacity * 100)}
                        onChange={(e) => updateActiveDesign({ bgImageOpacity: Number(e.target.value) / 100 })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>
                )}

                {/* Color Palette Pickers */}
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-extrabold text-slate-800 mb-2">
                    {lang === 'hi' ? 'कस्टम रंग नियंत्रण (Colors)' : 'Custom Color Controls'}
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'Primary Color', key: 'primaryColor', val: activeDesign.primaryColor },
                      { label: 'Accent / Gold', key: 'accentColor', val: activeDesign.accentColor },
                      { label: 'Border Color', key: 'borderColor', val: activeDesign.borderColor },
                      { label: 'Body Text', key: 'textColor', val: activeDesign.textColor },
                      { label: 'Header BG', key: 'headerBgColor', val: activeDesign.headerBgColor },
                      { label: 'Header Text', key: 'headerTextColor', val: activeDesign.headerTextColor },
                    ].map((c) => (
                      <label
                        key={c.key}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
                      >
                        <span>{c.label}</span>
                        <input
                          type="color"
                          value={c.val}
                          onChange={(e) => updateActiveDesign({ [c.key]: e.target.value })}
                          className="w-7 h-6 rounded cursor-pointer"
                        />
                      </label>
                    ))}

                    {target === 'report_card' && (
                      <>
                        <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700">
                          <span>Table Header BG</span>
                          <input
                            type="color"
                            value={store.reportCard.tableHeaderBg}
                            onChange={(e) => updateActiveDesign({ tableHeaderBg: e.target.value })}
                            className="w-7 h-6 rounded cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700">
                          <span>Table Stripe BG</span>
                          <input
                            type="color"
                            value={store.reportCard.tableStripeBg}
                            onChange={(e) => updateActiveDesign({ tableStripeBg: e.target.value })}
                            className="w-7 h-6 rounded cursor-pointer"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {/* Pattern & Watermark */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'hi' ? 'बैकग्राउंड पैटर्न' : 'Background Pattern'}
                      </label>
                      <select
                        value={activeDesign.patternStyle}
                        onChange={(e) => updateActiveDesign({ patternStyle: e.target.value as ProDocPatternStyle })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        <option value="NONE">None (Plain)</option>
                        <option value="DOTS">Subtle Dots</option>
                        <option value="GRID">Fine Ledger Grid</option>
                        <option value="DIAGONAL">Diagonal Security Lines</option>
                        <option value="ROYAL_CORNERS">Royal Star Motif</option>
                        <option value="GUILLOCHE">Official Guilloche Pattern</option>
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                        <span>Pattern Strength</span>
                        <span className="font-mono tabular-nums">{Math.round(activeDesign.patternOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={25}
                        value={Math.round(activeDesign.patternOpacity * 100)}
                        onChange={(e) => updateActiveDesign({ patternOpacity: Number(e.target.value) / 100 })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>

                  {/* Watermark */}
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                    <label className="flex items-center justify-between text-xs font-extrabold text-slate-800 cursor-pointer">
                      <span>{lang === 'hi' ? 'सेंटर गोल लोगो वॉटरमार्क (फुल ट्रांसपेरेंट)' : 'Center Logo Watermark (Full Transparent)'}</span>
                      <input
                        type="checkbox"
                        checked={activeDesign.showWatermark}
                        onChange={(e) => updateActiveDesign({ showWatermark: e.target.checked })}
                        className="w-4 h-4 accent-[#0B1D51]"
                      />
                    </label>
                    {activeDesign.showWatermark && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={activeDesign.watermarkMode}
                            onChange={(e) => updateActiveDesign({ watermarkMode: e.target.value })}
                            className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                          >
                            <option value="LOGO">Rounded School Logo Only</option>
                            <option value="TEXT">Custom Text Only</option>
                            <option value="BOTH">Logo + Text Both</option>
                          </select>
                          <input
                            type="text"
                            value={activeDesign.watermarkText}
                            onChange={(e) => updateActiveDesign({ watermarkText: e.target.value })}
                            placeholder="Watermark text"
                            className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-600">
                              <span>{lang === 'hi' ? 'ट्रांसपेरेंसी (Opacity)' : 'Transparency / Opacity'}</span>
                              <span className="font-mono tabular-nums">{Math.round(activeDesign.watermarkOpacity * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={2}
                              max={45}
                              value={Math.round(activeDesign.watermarkOpacity * 100)}
                              onChange={(e) => updateActiveDesign({ watermarkOpacity: Number(e.target.value) / 100 })}
                              className="w-full accent-[#0B1D51]"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-600">
                              <span>{lang === 'hi' ? 'लोगो साइज (कम/ज्यादा)' : 'Center Logo Size'}</span>
                              <span className="font-mono tabular-nums">{activeDesign.watermarkSize}px</span>
                            </div>
                            <input
                              type="range"
                              min={50}
                              max={560}
                              value={activeDesign.watermarkSize}
                              onChange={(e) => updateActiveDesign({ watermarkSize: Number(e.target.value) })}
                              className="w-full accent-[#0B1D51]"
                            />
                          </div>
                        </div>
                        <p className="text-[10.5px] text-slate-600 leading-snug bg-white px-2 py-1 rounded border border-slate-200">
                          {lang === 'hi'
                            ? 'फुल ट्रांसपेरेंट मोड सक्रिय: सेंटर गोल लोगो हर कॉलम व रो के ऊपर साफ़ दिखाई देगा और कहीं भी नहीं छुपेगा।'
                            : 'Full transparent overlay active: the center logo stays clearly visible across all columns and rows without getting hidden.'}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: HEADING, LOGO & FONTS */}
            {inspectorTab === 'header_fonts' && (
              <div className="space-y-3.5">
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">
                    {lang === 'hi' ? 'स्कूल का नाम (English Heading)' : 'School Heading (English)'}
                  </label>
                  <input
                    type="text"
                    value={activeDesign.schoolNameEn}
                    onChange={(e) => updateActiveDesign({ schoolNameEn: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                  />

                  <label className="block text-[11px] font-bold text-slate-700">
                    {lang === 'hi' ? 'स्कूल का नाम (हिन्दी हेडिंग)' : 'School Heading (Hindi)'}
                  </label>
                  <input
                    type="text"
                    value={activeDesign.schoolNameHi}
                    onChange={(e) => updateActiveDesign({ schoolNameHi: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-bold text-slate-700">
                      {lang === 'hi' ? 'सब-हेडिंग (स्कूल पता / स्थान)' : 'Sub-Heading (School Address)'}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeDesign.showSubHeading !== false}
                        onChange={(e) => updateActiveDesign({ showSubHeading: e.target.checked })}
                        className="w-3.5 h-3.5 accent-[#0B1D51]"
                      />
                      <span>{lang === 'hi' ? 'दिखाएँ' : 'Show'}</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={activeDesign.subHeading}
                    onChange={(e) => updateActiveDesign({ subHeading: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Doc Title (EN)</label>
                      <input
                        type="text"
                        value={activeDesign.docTitleEn}
                        onChange={(e) => updateActiveDesign({ docTitleEn: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Doc Title (हिन्दी)</label>
                      <input
                        type="text"
                        value={activeDesign.docTitleHi}
                        onChange={(e) => updateActiveDesign({ docTitleHi: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* Header Layout, 2-Color Banner & Watermark Crest Note */}
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Header Layout</label>
                      <select
                        value={activeDesign.headerLayout}
                        onChange={(e) => {
                          const layout = e.target.value;
                          updateActiveDesign(
                            layout === 'BANNER_2COLOR'
                              ? { headerLayout: layout, headerBgColor: '#FFFFFF' }
                              : { headerLayout: layout }
                          );
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value="BANNER_2COLOR">2-Color Logo + School Name (Recommended)</option>
                        <option value="LEFT_LOGO">Logo Left + Text</option>
                        <option value="CENTER_LOGO">Logo Top Center</option>
                        <option value="DUAL_LOGO">Dual Crest (Left & Right)</option>
                        <option value="BANNER_STRIP">Text Banner Only</option>
                      </select>
                    </div>
                    <div className="flex flex-col justify-between">
                      <label className="flex items-center justify-between text-[11px] font-bold text-slate-700 cursor-pointer">
                        <span>{activeDesign.headerLayout === 'BANNER_2COLOR' ? 'Show 2-Color Banner' : 'Show School Logo'}</span>
                        <input
                          type="checkbox"
                          checked={activeDesign.showLogo}
                          onChange={(e) => updateActiveDesign({ showLogo: e.target.checked })}
                          className="w-4 h-4 accent-[#0B1D51]"
                        />
                      </label>
                      <label className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>{lang === 'hi' ? 'कस्टम बैनर/लोगो' : 'Upload Banner/Logo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadImageForField(e, 'customLogoUrl')}
                        />
                      </label>
                    </div>
                  </div>

                  {activeDesign.headerLayout === 'BANNER_2COLOR' ? (
                    <div className="space-y-2">
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-600">
                          <span>{lang === 'hi' ? '2-कलर बैनर ऊँचाई (Banner Height)' : '2-Color Banner Height'}</span>
                          <span className="font-mono tabular-nums">{activeDesign.bannerHeightPx || (target === 'id_card' ? 38 : 74)}px</span>
                        </div>
                        <input
                          type="range"
                          min={28}
                          max={128}
                          value={activeDesign.bannerHeightPx || (target === 'id_card' ? 38 : 74)}
                          onChange={(e) => updateActiveDesign({ bannerHeightPx: Number(e.target.value) })}
                          className="w-full accent-[#0B1D51]"
                        />
                      </div>
                      <label className="flex items-center justify-between text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <span>{lang === 'hi' ? 'सफेद बैकग्राउंड ट्रांसपेरेंट ब्लेंड' : 'Blend White Background Seamlessly'}</span>
                        <input
                          type="checkbox"
                          checked={activeDesign.bannerTransparentBlend !== false}
                          onChange={(e) => updateActiveDesign({ bannerTransparentBlend: e.target.checked })}
                          className="w-3.5 h-3.5 accent-[#0B1D51]"
                        />
                      </label>
                      <div className="p-2 rounded bg-white border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold text-slate-800">
                            {lang === 'hi' ? 'सेंटर गोल लोगो (वॉटरमार्क साइज व ट्रांसपेरेंसी)' : 'Center Rounded Logo (Size & Transparency)'}
                          </span>
                          <label className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeDesign.showWatermark}
                              onChange={(e) => updateActiveDesign({ showWatermark: e.target.checked })}
                              className="w-3.5 h-3.5 accent-[#0B1D51]"
                            />
                            <span>{lang === 'hi' ? 'दिखाएँ' : 'Show'}</span>
                          </label>
                        </div>
                        {activeDesign.showWatermark && (
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <div className="flex justify-between text-[10.5px] font-bold text-slate-600">
                                <span>{lang === 'hi' ? 'साइज (कम/ज्यादा)' : 'Logo Size'}</span>
                                <span className="font-mono tabular-nums">{activeDesign.watermarkSize}px</span>
                              </div>
                              <input
                                type="range"
                                min={50}
                                max={560}
                                value={activeDesign.watermarkSize}
                                onChange={(e) => updateActiveDesign({ watermarkSize: Number(e.target.value) })}
                                className="w-full accent-[#0B1D51]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[10.5px] font-bold text-slate-600">
                                <span>{lang === 'hi' ? 'ट्रांसपेरेंसी' : 'Opacity'}</span>
                                <span className="font-mono tabular-nums">{Math.round(activeDesign.watermarkOpacity * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={2}
                                max={45}
                                value={Math.round(activeDesign.watermarkOpacity * 100)}
                                onChange={(e) => updateActiveDesign({ watermarkOpacity: Number(e.target.value) / 100 })}
                                className="w-full accent-[#0B1D51]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>{lang === 'hi' ? 'लोगो साइज (Logo Size)' : 'Logo Size'}</span>
                        <span className="font-mono tabular-nums">{activeDesign.logoSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={26}
                        max={105}
                        value={activeDesign.logoSize}
                        onChange={(e) => updateActiveDesign({ logoSize: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  )}
                </div>

                {/* Typography & Font Sizes */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {lang === 'hi' ? 'फ़ॉन्ट स्टाइल (Font Family)' : 'Font Family'}
                    </label>
                    <select
                      value={activeDesign.fontFamily}
                      onChange={(e) => updateActiveDesign({ fontFamily: e.target.value as ProDocFontFamily })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      {PRO_DOC_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {lang === 'hi' ? f.labelHi : f.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>School Heading</span>
                        <span className="font-mono tabular-nums">{activeDesign.headingFontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={30}
                        value={activeDesign.headingFontSize}
                        onChange={(e) => updateActiveDesign({ headingFontSize: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>Doc Title Size</span>
                        <span className="font-mono tabular-nums">{activeDesign.titleFontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={9}
                        max={22}
                        value={activeDesign.titleFontSize}
                        onChange={(e) => updateActiveDesign({ titleFontSize: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>Body Text Size</span>
                        <span className="font-mono tabular-nums">{activeDesign.bodyFontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={7.5}
                        max={15}
                        step={0.5}
                        value={activeDesign.bodyFontSize}
                        onChange={(e) => updateActiveDesign({ bodyFontSize: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>Row Spacing</span>
                        <span className="font-mono tabular-nums">{activeDesign.rowPaddingY}px</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={12}
                        value={activeDesign.rowPaddingY}
                        onChange={(e) => updateActiveDesign({ rowPaddingY: Number(e.target.value) })}
                        className="w-full accent-[#0B1D51]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: COLUMNS & ROWS BUILDER */}
            {inspectorTab === 'columns_rows' && (
              <div className="space-y-4">
                {/* Document-specific structural controls */}
                {target === 'id_card' && (
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Photo Shape</label>
                        <select
                          value={store.idCard.photoShape}
                          onChange={(e) => updateActiveDesign({ photoShape: e.target.value })}
                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                        >
                          <option value="ROUNDED">Rounded</option>
                          <option value="CIRCLE">Circle</option>
                          <option value="SQUARE">Square</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Detail Columns</label>
                        <select
                          value={store.idCard.detailColumns}
                          onChange={(e) => updateActiveDesign({ detailColumns: Number(e.target.value) as 1 | 2 })}
                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                        >
                          <option value={1}>1 Column</option>
                          <option value={2}>2 Columns</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Photo Size ({store.idCard.photoSizePx}px)</label>
                        <input
                          type="range"
                          min={48}
                          max={110}
                          value={store.idCard.photoSizePx}
                          onChange={(e) => updateActiveDesign({ photoSizePx: Number(e.target.value) })}
                          className="w-full accent-[#0B1D51]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={store.idCard.showBloodBadge}
                          onChange={(e) => updateActiveDesign({ showBloodBadge: e.target.checked })}
                        />
                        <span>Blood Badge</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={store.idCard.showBarcodeStrip}
                          onChange={(e) => updateActiveDesign({ showBarcodeStrip: e.target.checked })}
                        />
                        <span>Bottom Strip</span>
                      </label>
                      <input
                        type="text"
                        value={store.idCard.validUptoText}
                        onChange={(e) => updateActiveDesign({ validUptoText: e.target.value })}
                        placeholder="Valid Upto text"
                        className="flex-1 min-w-[120px] px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  </div>
                )}

                {target === 'tc' && (
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={store.tc.layoutColumns}
                        onChange={(e) => updateActiveDesign({ layoutColumns: Number(e.target.value) as 1 | 2 })}
                        className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value={1}>1-Column Official Table</option>
                        <option value={2}>2-Column Compact Grid</option>
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={store.tc.showRowNumbers}
                          onChange={(e) => updateActiveDesign({ showRowNumbers: e.target.checked })}
                        />
                        <span>Row Numbers (1, 2, 3...)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={store.tc.showStudentPhoto}
                          onChange={(e) => updateActiveDesign({ showStudentPhoto: e.target.checked })}
                        />
                        <span>Student Photo</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={store.tc.showDeclarationNote}
                          onChange={(e) => updateActiveDesign({ showDeclarationNote: e.target.checked })}
                        />
                        <span>Declaration Box</span>
                      </label>
                    </div>
                    {store.tc.showStudentPhoto && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                        <div>
                          <div className="flex justify-between text-[11px] font-bold text-slate-700">
                            <span>{lang === 'hi' ? 'फोटो चौड़ाई (Photo W)' : 'Photo Width'}</span>
                            <span className="font-mono tabular-nums">{store.tc.photoWidthPx || 98}px</span>
                          </div>
                          <input
                            type="range"
                            min={72}
                            max={140}
                            value={store.tc.photoWidthPx || 98}
                            onChange={(e) => updateActiveDesign({ photoWidthPx: Number(e.target.value) })}
                            className="w-full accent-[#0B1D51]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] font-bold text-slate-700">
                            <span>{lang === 'hi' ? 'फोटो ऊँचाई (Photo H)' : 'Photo Height'}</span>
                            <span className="font-mono tabular-nums">{store.tc.photoHeightPx || 120}px</span>
                          </div>
                          <input
                            type="range"
                            min={88}
                            max={168}
                            value={store.tc.photoHeightPx || 120}
                            onChange={(e) => updateActiveDesign({ photoHeightPx: Number(e.target.value) })}
                            className="w-full accent-[#0B1D51]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Report Card Marks Table Columns Builder */}
                {target === 'report_card' && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                      <div className="flex flex-wrap gap-3">
                        <select
                          value={store.reportCard.studentInfoColumns}
                          onChange={(e) => updateActiveDesign({ studentInfoColumns: Number(e.target.value) as 2 | 3 })}
                          className="px-2 py-1 rounded border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value={2}>Student Info: 2 Columns</option>
                          <option value={3}>Student Info: 3 Columns</option>
                        </select>
                        {[
                          { key: 'showStudentPhoto', label: 'Photo' },
                          { key: 'showAttendanceSummary', label: 'Attendance' },
                          { key: 'showRankAndDivision', label: 'Rank/Div' },
                          { key: 'showCoScholastic', label: 'Co-Scholastic' },
                          { key: 'showRemarksBox', label: 'Remarks' },
                          { key: 'showGradingScale', label: 'Grade Scale' },
                        ].map((opt) => (
                          <label key={opt.key} className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean((store.reportCard as unknown as Record<string, boolean>)[opt.key])}
                              onChange={(e) => updateActiveDesign({ [opt.key]: e.target.checked })}
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                      {store.reportCard.showStudentPhoto && (
                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-700">
                              <span>{lang === 'hi' ? 'फोटो चौड़ाई (Photo W)' : 'Photo Width'}</span>
                              <span className="font-mono tabular-nums">{store.reportCard.photoWidthPx || 102}px</span>
                            </div>
                            <input
                              type="range"
                              min={74}
                              max={144}
                              value={store.reportCard.photoWidthPx || 102}
                              onChange={(e) => updateActiveDesign({ photoWidthPx: Number(e.target.value) })}
                              className="w-full accent-[#0B1D51]"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-700">
                              <span>{lang === 'hi' ? 'फोटो ऊँचाई (Photo H)' : 'Photo Height'}</span>
                              <span className="font-mono tabular-nums">{store.reportCard.photoHeightPx || 124}px</span>
                            </div>
                            <input
                              type="range"
                              min={90}
                              max={170}
                              value={store.reportCard.photoHeightPx || 124}
                              onChange={(e) => updateActiveDesign({ photoHeightPx: Number(e.target.value) })}
                              className="w-full accent-[#0B1D51]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <h4 className="text-xs font-extrabold text-slate-800 mb-1.5">
                        {lang === 'hi' ? 'अंक तालिका कॉलम (Report Card Table Columns)' : 'Marks Table Columns (Toggle, Reorder, Rename)'}
                      </h4>
                      <div className="space-y-1.5">
                        {store.reportCard.columns.map((col, idx) => (
                          <div
                            key={col.id}
                            className="flex items-center gap-1.5 p-1.5 rounded-lg border border-slate-200 bg-white"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const next = store.reportCard.columns.map((c) =>
                                  c.id === col.id ? { ...c, visible: !c.visible } : c
                                );
                                updateActiveDesign({ columns: next });
                              }}
                              className={`p-1 rounded cursor-pointer ${col.visible ? 'text-emerald-700 bg-emerald-50' : 'text-slate-400 bg-slate-100'}`}
                            >
                              {col.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <input
                              type="text"
                              value={col.labelEn}
                              onChange={(e) => {
                                const next = store.reportCard.columns.map((c) =>
                                  c.id === col.id ? { ...c, labelEn: e.target.value } : c
                                );
                                updateActiveDesign({ columns: next });
                              }}
                              className="w-24 px-1.5 py-1 rounded border border-slate-200 text-[11px] font-semibold"
                              placeholder="EN"
                            />
                            <input
                              type="text"
                              value={col.labelHi}
                              onChange={(e) => {
                                const next = store.reportCard.columns.map((c) =>
                                  c.id === col.id ? { ...c, labelHi: e.target.value } : c
                                );
                                updateActiveDesign({ columns: next });
                              }}
                              className="w-24 px-1.5 py-1 rounded border border-slate-200 text-[11px]"
                              placeholder="हिन्दी"
                            />
                            <select
                              value={col.align}
                              onChange={(e) => {
                                const next = store.reportCard.columns.map((c) =>
                                  c.id === col.id ? { ...c, align: e.target.value as 'left' | 'center' | 'right' } : c
                                );
                                updateActiveDesign({ columns: next });
                              }}
                              className="px-1 py-1 rounded border border-slate-200 text-[10px]"
                            >
                              <option value="left">L</option>
                              <option value="center">C</option>
                              <option value="right">R</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => updateActiveDesign({ columns: moveItem(store.reportCard.columns, idx, -1) })}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateActiveDesign({ columns: moveItem(store.reportCard.columns, idx, 1) })}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            {col.isCustom && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveDesign({
                                    columns: store.reportCard.columns.filter((c) => c.id !== col.id),
                                  })
                                }
                                className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Add Custom Column */}
                      <div className="mt-2 p-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={newColLabelEn}
                          onChange={(e) => setNewColLabelEn(e.target.value)}
                          placeholder="New Col (EN)"
                          className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                        />
                        <input
                          type="text"
                          value={newColLabelHi}
                          onChange={(e) => setNewColLabelHi(e.target.value)}
                          placeholder="कॉलम (हिन्दी)"
                          className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                        />
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={newColDefault}
                            onChange={(e) => setNewColDefault(e.target.value)}
                            placeholder="Value"
                            className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomReportColumn}
                            className="px-2 py-1 rounded bg-[#0B1D51] text-white text-xs font-bold cursor-pointer shrink-0"
                            title="Add Custom Column"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Rows Builder — Show/Hide, Reorder, Rename EN/HI, AND Direct Value Edit/Override for EVERY Point! */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h4 className="text-xs font-extrabold text-slate-800">
                      {target === 'id_card'
                        ? lang === 'hi'
                          ? 'ID कार्ड हर बिंदु (Show/Hide/Edit)'
                          : 'ID Card Points (Show / Hide / Edit)'
                        : target === 'report_card'
                        ? lang === 'hi'
                          ? 'छात्र परिचय हर बिंदु (Show/Hide/Edit)'
                          : 'Student Info Points (Show / Hide / Edit)'
                        : lang === 'hi'
                        ? 'TC के सभी बिंदु (Show/Hide/Edit व मान बदलें)'
                        : 'All TC Points (Show / Hide / Edit Labels & Values)'}
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setRowsArray(getRowsArray().map((r) => ({ ...r, visible: true })))
                        }
                        className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी दिखाएँ' : 'Show All'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRowsArray(getRowsArray().map((r) => ({ ...r, visible: false })))
                        }
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[10px] font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी छुपाएँ' : 'Hide All'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {getRowsArray().map((row, idx) => (
                      <div
                        key={row.id}
                        className={`p-1.5 rounded-lg border space-y-1.5 transition-colors ${
                          row.visible
                            ? 'border-slate-200 bg-white'
                            : 'border-slate-200 bg-slate-50 opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-slate-400 w-5 text-center shrink-0">
                            {idx + 1}.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = getRowsArray().map((r) =>
                                r.id === row.id ? { ...r, visible: !r.visible } : r
                              );
                              setRowsArray(next);
                            }}
                            title={row.visible ? 'Hide this point' : 'Show this point'}
                            className={`p-1 rounded cursor-pointer shrink-0 ${
                              row.visible
                                ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                                : 'text-slate-400 bg-slate-100 border border-slate-200'
                            }`}
                          >
                            {row.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                          <input
                            type="text"
                            value={row.labelEn}
                            onChange={(e) => {
                              const next = getRowsArray().map((r) =>
                                r.id === row.id ? { ...r, labelEn: e.target.value } : r
                              );
                              setRowsArray(next);
                            }}
                            className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-200 text-[11px] font-semibold bg-white"
                            placeholder="English Label"
                          />
                          <input
                            type="text"
                            value={row.labelHi}
                            onChange={(e) => {
                              const next = getRowsArray().map((r) =>
                                r.id === row.id ? { ...r, labelHi: e.target.value } : r
                              );
                              setRowsArray(next);
                            }}
                            className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-200 text-[11px] bg-white"
                            placeholder="हिन्दी लेबल"
                          />
                          <button
                            type="button"
                            onClick={() => setRowsArray(moveItem(getRowsArray(), idx, -1))}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRowsArray(moveItem(getRowsArray(), idx, 1))}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {row.isCustom && (
                            <button
                              type="button"
                              onClick={() => setRowsArray(getRowsArray().filter((r) => r.id !== row.id))}
                              className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer shrink-0"
                              title="Delete custom point"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        {/* Direct Printed Value Edit / Override */}
                        <div className="flex items-center gap-1.5 pl-6">
                          <input
                            type="text"
                            value={row.customValue || ''}
                            onChange={(e) => {
                              const next = getRowsArray().map((r) =>
                                r.id === row.id ? { ...r, customValue: e.target.value } : r
                              );
                              setRowsArray(next);
                            }}
                            className="flex-1 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 focus:bg-white text-[10.5px] text-slate-800"
                            placeholder={
                              lang === 'hi'
                                ? 'ऑटो छात्र डेटा (सीधे बदलने के लिए यहाँ लिखें...)'
                                : 'Auto student data (type here to directly edit printed value...)'
                            }
                          />
                          {row.customValue && row.customValue.trim() !== '' && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = getRowsArray().map((r) =>
                                  r.id === row.id ? { ...r, customValue: '' } : r
                                );
                                setRowsArray(next);
                              }}
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 cursor-pointer shrink-0"
                            >
                              Auto
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Custom Row */}
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700">
                      {lang === 'hi' ? '+ नया कस्टम बिंदु जोड़ें (Add Custom Point)' : '+ Add Custom Point'}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={newRowLabelEn}
                        onChange={(e) => setNewRowLabelEn(e.target.value)}
                        placeholder="Label (EN)"
                        className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={newRowLabelHi}
                        onChange={(e) => setNewRowLabelHi(e.target.value)}
                        placeholder="लेबल (हिन्दी)"
                        className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={newRowValue}
                          onChange={(e) => setNewRowValue(e.target.value)}
                          placeholder="Value"
                          className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomRow}
                          className="px-2 py-1 rounded bg-[#0B1D51] text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Report Card Co-Scholastic Points Show/Hide/Edit Builder */}
                {target === 'report_card' && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <h4 className="text-xs font-extrabold text-slate-800">
                      {lang === 'hi'
                        ? 'सह-शैक्षणिक मूल्यांकन बिंदु (Co-Scholastic Show/Hide/Edit)'
                        : 'Co-Scholastic Points (Show / Hide / Edit Label & Grade)'}
                    </h4>
                    <div className="space-y-1.5">
                      {store.reportCard.coScholasticRows.map((cs, idx) => (
                        <div
                          key={cs.id}
                          className={`flex items-center gap-1.5 p-1.5 rounded-lg border ${
                            cs.visible ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const next = store.reportCard.coScholasticRows.map((item) =>
                                item.id === cs.id ? { ...item, visible: !item.visible } : item
                              );
                              updateActiveDesign({ coScholasticRows: next });
                            }}
                            className={`p-1 rounded cursor-pointer shrink-0 ${
                              cs.visible
                                ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                                : 'text-slate-400 bg-slate-100 border border-slate-200'
                            }`}
                          >
                            {cs.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                          <input
                            type="text"
                            value={cs.label}
                            onChange={(e) => {
                              const next = store.reportCard.coScholasticRows.map((item) =>
                                item.id === cs.id ? { ...item, label: e.target.value } : item
                              );
                              updateActiveDesign({ coScholasticRows: next });
                            }}
                            className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-200 text-[11px] font-semibold bg-white"
                            placeholder="Co-Scholastic Point"
                          />
                          <input
                            type="text"
                            value={cs.grade}
                            onChange={(e) => {
                              const next = store.reportCard.coScholasticRows.map((item) =>
                                item.id === cs.id ? { ...item, grade: e.target.value } : item
                              );
                              updateActiveDesign({ coScholasticRows: next });
                            }}
                            className="w-14 px-1.5 py-1 rounded border border-slate-200 text-[11px] font-bold text-center bg-white"
                            placeholder="A+"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDesign({
                                coScholasticRows: moveItem(store.reportCard.coScholasticRows, idx, -1),
                              })
                            }
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDesign({
                                coScholasticRows: moveItem(store.reportCard.coScholasticRows, idx, 1),
                              })
                            }
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDesign({
                                coScholasticRows: store.reportCard.coScholasticRows.filter((item) => item.id !== cs.id),
                              })
                            }
                            className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCoLabel}
                        onChange={(e) => setNewCoLabel(e.target.value)}
                        placeholder={lang === 'hi' ? 'नया सह-शैक्षणिक बिंदु जोड़ें...' : 'Add Co-Scholastic point...'}
                        className="flex-1 px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={newCoGrade}
                        onChange={(e) => setNewCoGrade(e.target.value)}
                        placeholder="A+"
                        className="w-14 px-2 py-1 rounded border border-slate-300 text-xs font-bold text-center bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomCoScholastic}
                        className="px-2 py-1 rounded bg-[#0B1D51] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: SIGNATURES, QR & NAMED PRESETS */}
            {inspectorTab === 'signatures' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeDesign.showQrCode}
                      onChange={(e) => updateActiveDesign({ showQrCode: e.target.checked })}
                      className="w-4 h-4 accent-[#0B1D51]"
                    />
                    <span>Show QR Verification Code</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeDesign.showSchoolStamp}
                      onChange={(e) => updateActiveDesign({ showSchoolStamp: e.target.checked })}
                      className="w-4 h-4 accent-[#0B1D51]"
                    />
                    <span>Show School Seal / Stamp</span>
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Left Signature Label</label>
                      <input
                        type="text"
                        value={activeDesign.leftSignLabel}
                        onChange={(e) => updateActiveDesign({ leftSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Center Signature Label</label>
                      <input
                        type="text"
                        value={activeDesign.centerSignLabel}
                        onChange={(e) => updateActiveDesign({ centerSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Right / Principal Signature Label</label>
                      <input
                        type="text"
                        value={activeDesign.rightSignLabel}
                        onChange={(e) => updateActiveDesign({ rightSignLabel: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'प्रिंसिपल हस्ताक्षर इमेज अपलोड करें' : 'Upload Principal Signature Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImageForField(e, 'customSignatureUrl')}
                      />
                    </label>
                    {activeDesign.customSignatureUrl && (
                      <button
                        type="button"
                        onClick={() => updateActiveDesign({ customSignatureUrl: '' })}
                        className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Footer Note / Tagline</label>
                    <input
                      type="text"
                      value={activeDesign.footerNote}
                      onChange={(e) => updateActiveDesign({ footerNote: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                {/* Save Named Custom Template Preset */}
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <h4 className="text-xs font-extrabold text-slate-800">
                    {lang === 'hi' ? 'अपना कस्टम टेम्पलेट नाम से सेव करें' : 'Save Current Design as Named Preset'}
                  </h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={presetNameInput}
                      onChange={(e) => setPresetNameInput(e.target.value)}
                      placeholder={lang === 'hi' ? 'जैसे: वार्षिक 2026 गोल्डन डिज़ाइन' : 'e.g. Annual 2026 Golden Design'}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNamedPreset}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Save Preset
                    </button>
                  </div>

                  {targetPresets.length > 0 && (
                    <div className="space-y-1.5">
                      {targetPresets.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                            <div className="text-[10px] text-slate-500">Saved: {p.savedAt}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLoadNamedPreset(p)}
                              className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNamedPreset(p.id)}
                              className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT LIVE PREVIEW CANVAS */}
        <div className="xl:col-span-7 bg-slate-100 border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-slate-800">
              {lang === 'hi' ? 'लाइव प्रीव्यू (प्रिंट रेडी)' : 'Live Print-Ready Preview'}
              <span className="ml-2 text-slate-500 font-semibold">
                · {studentDisplayName(activeStudent)} ({activeStudent.className})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-600">Zoom:</span>
              <input
                type="range"
                min={50}
                max={120}
                value={previewZoom}
                onChange={(e) => setPreviewZoom(Number(e.target.value))}
                className="w-24 accent-[#0B1D51]"
              />
              <span className="text-[11px] font-mono tabular-nums font-bold text-slate-700 w-9">
                {previewZoom}%
              </span>
            </div>
          </div>

          <div className="p-6 overflow-auto min-h-[580px] max-h-[760px] flex justify-center items-start bg-slate-200/70">
            <div
              style={{
                transform: `scale(${previewZoom / 100})`,
                transformOrigin: 'top center',
                transition: 'transform 120ms ease',
              }}
            >
              <div ref={previewRef} className="inline-block">
                {target === 'id_card' && !batchPreviewMode && (
                  <CustomIdCardRenderer
                    design={store.idCard}
                    student={activeStudent}
                    studentPhotoUrl={getStudentPhoto(activeStudent)}
                    schoolLogoUrl={schoolLogoUrl}
                    headerBannerUrl={DEFAULT_SCHOOL_CREST}
                    principalSignatureUrl={principalSigUrl}
                    principalSealUrl={principalSealUrl}
                    busRouteName={getBusRoute(activeStudent)}
                    session={activeSession}
                  />
                )}

                {target === 'id_card' && batchPreviewMode && (
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      padding: '16px',
                      display: 'grid',
                      gridTemplateColumns:
                        store.idCard.orientation === 'HORIZONTAL' ? 'repeat(2, auto)' : 'repeat(3, auto)',
                      gap: '14px',
                      justifyContent: 'center',
                    }}
                  >
                    {(filteredStudents.length > 0 ? filteredStudents.slice(0, 9) : [activeStudent]).map((st) => (
                      <CustomIdCardRenderer
                        key={st.id}
                        design={store.idCard}
                        student={st}
                        studentPhotoUrl={getStudentPhoto(st)}
                        schoolLogoUrl={schoolLogoUrl}
                        headerBannerUrl={DEFAULT_SCHOOL_CREST}
                        principalSignatureUrl={principalSigUrl}
                        principalSealUrl={principalSealUrl}
                        busRouteName={getBusRoute(st)}
                        session={activeSession}
                      />
                    ))}
                  </div>
                )}

                {target === 'report_card' && (
                  <CustomReportCardRenderer
                    design={store.reportCard}
                    student={activeStudent}
                    studentPhotoUrl={getStudentPhoto(activeStudent)}
                    schoolLogoUrl={schoolLogoUrl}
                    headerBannerUrl={DEFAULT_SCHOOL_CREST}
                    principalSignatureUrl={principalSigUrl}
                    principalSealUrl={principalSealUrl}
                    examName={activeExam?.name || 'Annual Examination'}
                    marks={studentExamMarks}
                    session={activeSession}
                    attendanceSummary={studentAttendanceSummary}
                    schoolSettings={coreDirectory.settings}
                  />
                )}

                {target === 'tc' && (
                  <CustomTransferCertificateRenderer
                    design={store.tc}
                    student={activeStudent}
                    studentPhotoUrl={getStudentPhoto(activeStudent)}
                    schoolLogoUrl={schoolLogoUrl}
                    headerBannerUrl={DEFAULT_SCHOOL_CREST}
                    principalSignatureUrl={principalSigUrl}
                    principalSealUrl={principalSealUrl}
                    tcMeta={{
                      tcNo,
                      issueDate: tcIssueDate,
                      applicationDate: tcApplicationDate,
                      leavingDate: tcLeavingDate,
                      reasonLeaving: tcReason,
                      conduct: tcConduct,
                      examResult: tcExamResult,
                      promotionStatus: tcPromotion,
                      attendanceDays: tcAttendanceDays,
                      feeStatus: tcFeeStatus,
                      subjectsStudied: tcSubjectsStudied,
                      failedStatus: tcFailedStatus,
                      feeConcession: tcFeeConcession,
                      nccScout: tcNccScout,
                      remarks: tcRemarks,
                    }}
                    session={activeSession}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
