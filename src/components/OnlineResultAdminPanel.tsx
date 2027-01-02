import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  GraduationCap,
  Link2,
  Lock,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Unlock,
  Clock,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { OnlineResultConfig } from '../types/erp';
import { formatCurrency } from '../lib/mediaUtils';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import { getStudentAddressLabel } from '../lib/studentDisplayUtils';
import {
  computeExamMarksheetSummary,
  computeStudentFeeSummary,
  DEFAULT_ONLINE_RESULT_CONFIG,
  evaluateStudentPortalResultAccess,
  evaluateStudentResultAccess,
  getLiveOnlineResultUrl,
  getOfficialOnlineResultUrl,
  isExamPublishedOnline,
  normalizeOnlineResultConfig,
} from '../lib/onlineResultUtils';

interface OnlineResultAdminPanelProps {
  onOpenPortalPreview?: () => void;
}

type AccessFilter =
  | 'ALL'
  | 'CAN_VIEW'
  | 'PORTAL_ALLOWED'
  | 'FEE_CLEAR'
  | 'FEE_DUE'
  | 'ADMIN_ALLOWED'
  | 'ADMIN_BLOCKED';

export const OnlineResultAdminPanel: React.FC<OnlineResultAdminPanelProps> = () => {
  const {
    lang,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    updateAcademicOps,
    waitForCloudSave,
  } = useErp();

  const config = useMemo<OnlineResultConfig>(
    () =>
      academicOps.onlineResultConfig
        ? normalizeOnlineResultConfig(academicOps.onlineResultConfig)
        : DEFAULT_ONLINE_RESULT_CONFIG,
    [academicOps.onlineResultConfig]
  );

  const [classFilter, setClassFilter] = useState('ALL');
  const [examFilter, setExamFilter] = useState<string>(() => academicOps.exams?.[0]?.id || '');
  const [accessFilter, setAccessFilter] = useState<AccessFilter>('ALL');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const [releaseDateDraft, setReleaseDateDraft] = useState(config.releaseDateLabel || '');
  const [scheduledDraft, setScheduledDraft] = useState(() => {
    if (!config.scheduledReleaseAt) return '';
    const d = new Date(config.scheduledReleaseAt);
    if (!Number.isFinite(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [headingHiDraft, setHeadingHiDraft] = useState(config.portalHeadingHi || '');
  const [tickerHiDraft, setTickerHiDraft] = useState(config.tickerTextHi || '');
  const [helplineHoursDraft, setHelplineHoursDraft] = useState(config.helplineHours || '');
  const [noticeHiDraft, setNoticeHiDraft] = useState(config.customNoticeHi || '');
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  const toLocalDateTimeInput = (d: Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Keep draft inputs synced when Cloud hydrates onlineResultConfig
  useEffect(() => {
    setReleaseDateDraft(config.releaseDateLabel || '');
    setHeadingHiDraft(config.portalHeadingHi || '');
    setTickerHiDraft(config.tickerTextHi || '');
    setHelplineHoursDraft(config.helplineHours || '');
    setNoticeHiDraft(config.customNoticeHi || '');
    if (config.scheduledReleaseAt) {
      const d = new Date(config.scheduledReleaseAt);
      if (Number.isFinite(d.getTime())) {
        setScheduledDraft(toLocalDateTimeInput(d));
      }
    } else {
      setScheduledDraft('');
    }
  }, [
    config.updatedAt,
    config.scheduledReleaseAt,
    config.releaseDateLabel,
    config.portalHeadingHi,
    config.tickerTextHi,
    config.helplineHours,
    config.customNoticeHi,
  ]);

  const officialUrl = getOfficialOnlineResultUrl();
  const liveUrl = getLiveOnlineResultUrl();
  const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School';

  const saveConfig = async (patch: Partial<OnlineResultConfig>, toast?: string) => {
    const next: OnlineResultConfig = normalizeOnlineResultConfig({
      ...config,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    updateAcademicOps((prev) => ({
      ...prev,
      onlineResultConfig: next,
    }));
    const synced = await waitForCloudSave('academic_ops');
    if (toast) {
      setNoticeText(synced ? `${toast} (Cloud Synced ✓)` : `${toast} (Local Saved)`);
      setTimeout(() => setNoticeText(null), 3500);
    }
  };

  const toggleExamPublish = async (examId: string) => {
    const targetExam = (academicOps.exams || []).find((e) => e.id === examId);
    const isCurrentlyPublished = targetExam ? isExamPublishedOnline(targetExam, config) : false;

    const nextIds = isCurrentlyPublished
      ? (config.publishedExamIds || []).filter((id) => id !== examId)
      : Array.from(new Set([...(config.publishedExamIds || []), examId]));

    updateAcademicOps((prev) => ({
      ...prev,
      exams: (prev.exams || []).map((ex) =>
        ex.id === examId
          ? {
              ...ex,
              status: isCurrentlyPublished
                ? ex.status === 'RESULT_PUBLISHED'
                  ? 'COMPLETED'
                  : ex.status
                : 'RESULT_PUBLISHED',
            }
          : ex
      ),
      onlineResultConfig: normalizeOnlineResultConfig({
        ...config,
        publishedExamIds: nextIds,
        updatedAt: new Date().toISOString(),
      }),
    }));
    const synced = await waitForCloudSave('academic_ops');
    setNoticeText(
      isCurrentlyPublished
        ? `परीक्षा ऑनलाइन पोर्टल से हटाई गई${synced ? ' (Cloud Synced ✓)' : ''}`
        : `परीक्षा ऑनलाइन पोर्टल पर LIVE हो गई!${synced ? ' (Cloud Synced ✓)' : ''}`
    );
    setTimeout(() => setNoticeText(null), 3500);
  };

  const handleBulkPublishAllExams = async (publish: boolean) => {
    const allExams = academicOps.exams || [];
    if (allExams.length === 0) return;
    const allIds = publish ? allExams.map((e) => e.id) : [];

    updateAcademicOps((prev) => ({
      ...prev,
      exams: (prev.exams || []).map((ex) => ({
        ...ex,
        status: publish
          ? 'RESULT_PUBLISHED'
          : ex.status === 'RESULT_PUBLISHED'
          ? 'COMPLETED'
          : ex.status,
      })),
      onlineResultConfig: normalizeOnlineResultConfig({
        ...config,
        isPortalEnabled: publish ? true : config.isPortalEnabled,
        publishedExamIds: allIds,
        updatedAt: new Date().toISOString(),
      }),
    }));
    const synced = await waitForCloudSave('academic_ops');
    setNoticeText(
      publish
        ? `✓ सभी ${allExams.length} परीक्षाएं ऑनलाइन रिजल्ट पोर्टल पर LIVE कर दी गई हैं!${synced ? ' (Cloud Synced ✓)' : ''}`
        : `सभी परीक्षाएं ऑनलाइन पोर्टल से हटाई गई हैं।${synced ? ' (Cloud Synced ✓)' : ''}`
    );
    setTimeout(() => setNoticeText(null), 3500);
  };

  const setStudentOverride = (
    studentId: string,
    mode: 'ALLOW' | 'BLOCK' | 'AUTO'
  ) => {
    const allowSet = new Set(config.allowStudentIds || []);
    const blockSet = new Set(config.blockStudentIds || []);
    allowSet.delete(studentId);
    blockSet.delete(studentId);
    if (mode === 'ALLOW') allowSet.add(studentId);
    if (mode === 'BLOCK') blockSet.add(studentId);

    const remarkInput = remarkDrafts[studentId];
    const nextRemarks = { ...(config.studentRemarks || {}) };
    if (remarkInput !== undefined) {
      if (remarkInput.trim()) nextRemarks[studentId] = remarkInput.trim().slice(0, 180);
      else delete nextRemarks[studentId];
    }

    saveConfig(
      {
        allowStudentIds: Array.from(allowSet),
        blockStudentIds: Array.from(blockSet),
        studentRemarks: nextRemarks,
      },
      mode === 'ALLOW'
        ? 'Student ALLOWED to view & download result online.'
        : mode === 'BLOCK'
        ? 'Student result WITHHELD by Admin.'
        : 'Student reset to automatic Fee-Clearance rule.'
    );
  };

  const handleSaveRemarkOnly = (studentId: string) => {
    const nextRemarks = { ...(config.studentRemarks || {}) };
    const val = (remarkDrafts[studentId] ?? '').trim();
    if (val) nextRemarks[studentId] = val.slice(0, 180);
    else delete nextRemarks[studentId];
    saveConfig({ studentRemarks: nextRemarks }, 'Office note saved.');
  };

  const toggleStudentPortalAccess = (studentId: string) => {
    const portalSet = new Set(config.studentPortalAllowIds || []);
    const blockSet = new Set(config.blockStudentIds || []);
    const isCurrentlyAllowed = portalSet.has(studentId);
    if (isCurrentlyAllowed) {
      portalSet.delete(studentId);
    } else {
      portalSet.add(studentId);
      blockSet.delete(studentId);
    }
    saveConfig(
      {
        studentPortalAllowIds: Array.from(portalSet),
        blockStudentIds: Array.from(blockSet),
      },
      isCurrentlyAllowed
        ? 'Student Portal Result LOCKED (Redirected to Online Result Portal).'
        : 'Student Portal Result & Marksheet ALLOWED for this student.'
    );
  };

  const bulkUpdateOnlineAccess = (mode: 'ALLOW_FILTERED' | 'ALLOW_FEE_CLEAR' | 'LOCK_ALL') => {
    if (mode === 'LOCK_ALL') {
      saveConfig(
        { allowStudentIds: [] },
        'सभी छात्रों का Online Result Access लॉक कर दिया गया है।'
      );
      return;
    }
    const allowSet = new Set(config.allowStudentIds || []);
    const blockSet = new Set(config.blockStudentIds || []);
    const targets =
      mode === 'ALLOW_FEE_CLEAR'
        ? filteredRows.filter((r) => r.fee.isFeeCleared)
        : filteredRows;
    targets.forEach((r) => {
      allowSet.add(r.student.id);
      blockSet.delete(r.student.id);
    });
    saveConfig(
      {
        allowStudentIds: Array.from(allowSet),
        blockStudentIds: Array.from(blockSet),
      },
      `${targets.length} छात्रों को Online Result Portal पर Allow किया गया!`
    );
  };

  const bulkUpdatePortalAccess = (mode: 'ALLOW_FILTERED' | 'LOCK_ALL') => {
    if (mode === 'LOCK_ALL') {
      saveConfig(
        { allowStudentPortalResult: false, studentPortalAllowIds: [] },
        'सभी छात्रों के लिए Student Portal Result लॉक किया गया (केवल Online Result Portal से दिखेगा)।'
      );
      return;
    }
    const portalSet = new Set(config.studentPortalAllowIds || []);
    const blockSet = new Set(config.blockStudentIds || []);
    filteredRows.forEach((r) => {
      portalSet.add(r.student.id);
      blockSet.delete(r.student.id);
    });
    saveConfig(
      {
        studentPortalAllowIds: Array.from(portalSet),
        blockStudentIds: Array.from(blockSet),
      },
      `${filteredRows.length} छात्रों को Student Portal पर Result & Marksheet Allow किया गया!`
    );
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const selectedExam =
    (academicOps.exams || []).find((e) => e.id === examFilter) ||
    academicOps.exams?.[0] ||
    null;

  const studentRows = useMemo(() => {
    return (studentsData.students || [])
      .filter((st) => st.status !== 'TC_ISSUED')
      .map((st) => {
        const fee = computeStudentFeeSummary(st, coreDirectory, studentsData, financeData);
        const access = evaluateStudentResultAccess(st.id, fee.pendingTotal, config);
        const portalAccess = evaluateStudentPortalResultAccess(st.id, fee.pendingTotal, config);
        const marksheet = selectedExam
          ? computeExamMarksheetSummary(st, selectedExam, academicOps.examMarks || [])
          : null;
        return {
          student: st,
          fee,
          access,
          portalAccess,
          marksheet,
          remark: config.studentRemarks?.[st.id] || '',
        };
      });
  }, [
    studentsData,
    coreDirectory,
    financeData,
    config,
    selectedExam,
    academicOps.examMarks,
  ]);

  const stats = useMemo(() => {
    let feeClear = 0;
    let feeDue = 0;
    let adminAllowed = 0;
    let adminBlocked = 0;
    let canViewTotal = 0;
    let portalAllowedTotal = 0;
    studentRows.forEach((r) => {
      if (r.fee.isFeeCleared) feeClear++;
      else feeDue++;
      if (r.access.reason === 'ADMIN_ALLOWED') adminAllowed++;
      if (r.access.reason === 'ADMIN_BLOCKED') adminBlocked++;
      if (r.access.canView) canViewTotal++;
      if (r.portalAccess.canViewOnPortal) portalAllowedTotal++;
    });
    return {
      total: studentRows.length,
      feeClear,
      feeDue,
      adminAllowed,
      adminBlocked,
      canViewTotal,
      portalAllowedTotal,
    };
  }, [studentRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentRows.filter((r) => {
      if (classFilter !== 'ALL' && r.student.className !== classFilter) return false;
      if (accessFilter === 'CAN_VIEW' && !r.access.canView) return false;
      if (accessFilter === 'PORTAL_ALLOWED' && !r.portalAccess.canViewOnPortal) return false;
      if (accessFilter === 'FEE_CLEAR' && !r.fee.isFeeCleared) return false;
      if (accessFilter === 'FEE_DUE' && r.fee.isFeeCleared) return false;
      if (accessFilter === 'ADMIN_ALLOWED' && r.access.reason !== 'ADMIN_ALLOWED') return false;
      if (accessFilter === 'ADMIN_BLOCKED' && r.access.reason !== 'ADMIN_BLOCKED') return false;
      if (!q) return true;
      const fullName = `${r.student.firstName} ${r.student.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        String(r.student.rollNo || '').toLowerCase().includes(q) ||
        String(r.student.admissionNo || '').toLowerCase().includes(q) ||
        String(r.student.guardianPhone || '').toLowerCase().includes(q)
      );
    });
  }, [studentRows, classFilter, accessFilter, search]);

  const shareText = `🎓 ${schoolName}\nआधिकारिक ऑनलाइन परीक्षा परिणाम जारी!\n\nअपना रिजल्ट ऑनलाइन देखने व मार्कशीट PDF डाउनलोड करने के लिए नीचे दिए लिंक पर क्लिक करें:\n${officialUrl}\n\n(रोल नंबर / प्रवेश संख्या + जन्म तिथि या मोबाइल के अंतिम 4 अंक तैयार रखें।)`;

  return (
    <div className="space-y-5">
      {noticeText && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{noticeText}</span>
        </div>
      )}

      {/* 1. Shareable Official Result Link Card */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#1E3A8A] text-white rounded-2xl p-5 shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0B1D51] text-[10px] font-black uppercase">
              <Globe className="w-3 h-3" />
              <span>10th / 12th Board-Style Online Result Link</span>
            </span>
            <h2 className="text-base sm:text-lg font-black mt-1.5">
              {lang === 'hi'
                ? 'ऑनलाइन रिजल्ट लिंक व फीस-क्लियरेंस कंट्रोल'
                : 'Online Result Link & Fee-Clearance Control'}
            </h2>
            <p className="text-xs text-blue-100 mt-0.5">
              {lang === 'hi'
                ? 'इस लिंक को WhatsApp ग्रुप में भेजें — जिनकी फीस क्लियर है या जिन्हें आपने Allow किया है, वही छात्र मार्कशीट देख व डाउनलोड कर पाएंगे।'
                : 'Share this link with parents — only students with cleared fees or Admin approval can view & download marksheets.'}
            </p>
          </div>
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1D51] text-xs font-black shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'रिजल्ट पोर्टल खोलें' : 'Open Result Portal'}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-white/10 border border-white/20 rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-amber-300 block">
                Official Domain Link (WhatsApp / Parents)
              </span>
              <span className="font-mono font-bold truncate block">{officialUrl}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('official', officialUrl)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#0B1D51] font-extrabold shrink-0 cursor-pointer"
            >
              {copiedKey === 'official' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'official' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-300 block">
                Current App Preview Link
              </span>
              <span className="font-mono font-bold truncate block">{liveUrl}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy('live', liveUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 text-[#0B1D51] font-extrabold cursor-pointer"
              >
                {copiedKey === 'live' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'live' ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={buildWhatsAppUrl('', shareText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <span className="text-slate-500 font-bold block">Total Students</span>
          <strong className="text-xl font-black font-mono text-slate-900">{stats.total}</strong>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <span className="text-emerald-800 font-bold block">Online Allowed</span>
          <strong className="text-xl font-black font-mono text-emerald-700">
            {stats.canViewTotal}
          </strong>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-3">
          <span className="text-purple-800 font-bold block">Student Portal Allowed</span>
          <strong className="text-xl font-black font-mono text-purple-700">
            {stats.portalAllowedTotal}
          </strong>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
          <span className="text-[#0018A8] font-bold block">Fee Clear</span>
          <strong className="text-xl font-black font-mono text-[#0018A8]">
            {stats.feeClear}
          </strong>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
          <span className="text-rose-800 font-bold block">Fee Pending</span>
          <strong className="text-xl font-black font-mono text-rose-700">{stats.feeDue}</strong>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
          <span className="text-amber-900 font-bold block">Admin Overrides</span>
          <strong className="text-xl font-black font-mono text-amber-800">
            {stats.adminAllowed}
          </strong>
        </div>
      </div>

      {/* 3. Master Gate Controls + Publish Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>पोर्टल व फीस-गेट नियम (Security &amp; Gate Rules)</span>
          </h3>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div>
                <p className="font-extrabold text-slate-900">
                  Online Result Portal Enabled (लाइव / बंद)
                </p>
                <p className="text-[11px] text-slate-600">
                  बंद करने पर कोई भी अभिभावक ऑनलाइन रिजल्ट नहीं देख पाएगा।
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.isPortalEnabled}
                onChange={(e) =>
                  saveConfig(
                    { isPortalEnabled: e.target.checked },
                    e.target.checked ? 'Portal is now LIVE!' : 'Portal closed.'
                  )
                }
                className="w-5 h-5 accent-emerald-700"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-indigo-50 border-2 border-indigo-300 cursor-pointer">
              <div>
                <p className="font-extrabold text-indigo-950">
                  केवल Admin द्वारा Allowed छात्रों को ही ऑनलाइन रिजल्ट दिखाएं (Strict Admin Allow-Only)
                </p>
                <p className="text-[11px] text-indigo-900">
                  चालू होने पर ऑनलाइन रिजल्ट पोर्टल पर केवल उन्हीं छात्रों का रिजल्ट दिखेगा जिन्हें आपने नीचे Allow किया है। बाकी सभी के अंक लॉक रहेंगे।
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.strictAdminAllowOnly !== false}
                onChange={(e) =>
                  saveConfig(
                    { strictAdminAllowOnly: e.target.checked },
                    e.target.checked
                      ? 'Strict Admin Allow-Only चालू: अब केवल Allowed छात्रों को ही ऑनलाइन रिजल्ट दिखेगा!'
                      : 'Strict Allow-Only बंद: अब फीस क्लियर नियम के अनुसार रिजल्ट दिखेगा।'
                  )
                }
                className="w-5 h-5 accent-indigo-700 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-purple-50 border-2 border-purple-300 cursor-pointer">
              <div>
                <p className="font-extrabold text-purple-950">
                  Student Portal पर Result व Marksheet दिखाएं (Global Student Portal Access)
                </p>
                <p className="text-[11px] text-purple-900">
                  बंद (Default) होने पर स्टूडेंट पोर्टल पर रिजल्ट व मार्कशीट नहीं दिखेगी — सभी छात्रों को ऑनलाइन रिजल्ट पोर्टल से देखने का विकल्प मिलेगा। आप नीचे सूची से किसी विशेष छात्र के लिए अलग से &quot;Portal Allow&quot; भी कर सकते हैं।
                </p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(config.allowStudentPortalResult)}
                onChange={(e) =>
                  saveConfig(
                    { allowStudentPortalResult: e.target.checked },
                    e.target.checked
                      ? 'Student Portal पर Allowed छात्रों के लिए Result & Marksheet चालू किया गया!'
                      : 'Student Portal Result बंद: अब केवल Portal-Allowed छात्रों को ही दिखेगा, बाकी सभी Online Result Portal से देखेंगे।'
                  )
                }
                className="w-5 h-5 accent-purple-700 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300 cursor-pointer">
              <div>
                <p className="font-extrabold text-amber-950">
                  Require School Fees Clear (फीस क्लियर अनिवार्य — जब Strict Allow-Only बंद हो)
                </p>
                <p className="text-[11px] text-amber-900">
                  Strict Allow-Only बंद होने पर यह नियम लागू होगा: फीस क्लियर या Allowed छात्रों को पूरा रिजल्ट दिखेगा और फीस बकाया छात्रों के अंक छिपे रहेंगे।
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.requireFeesClear}
                onChange={(e) =>
                  saveConfig(
                    { requireFeesClear: e.target.checked },
                    e.target.checked
                      ? 'Fee-Clearance Gate enabled!'
                      : 'Fee-Clearance Gate disabled.'
                  )
                }
                className="w-5 h-5 accent-amber-600 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div>
                <p className="font-extrabold text-slate-900">
                  DOB / Mobile Last-4 Privacy Verification
                </p>
                <p className="text-[11px] text-slate-600">
                  दूसरा व्यक्ति किसी और का रिजल्ट न देख सके — रोल नंबर के साथ DOB या मोबाइल के अंतिम 4 अंक पूछे जाएंगे।
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.requireIdentityCheck}
                onChange={(e) =>
                  saveConfig(
                    { requireIdentityCheck: e.target.checked },
                    'Privacy check setting updated.'
                  )
                }
                className="w-5 h-5 accent-[#0018A8]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="sm:col-span-2 p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-black text-[#0B1D51] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0018A8]" />
                  <span>रिजल्ट घोषणा दिनांक व समय (Live Countdown Timer)</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + 60 * 60 * 1000);
                      setScheduledDraft(toLocalDateTimeInput(d));
                    }}
                    className="px-2 py-0.5 rounded bg-white border border-blue-300 text-[#0018A8] text-[10px] font-extrabold cursor-pointer"
                  >
                    +1 Hour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + 1);
                      d.setHours(10, 0, 0, 0);
                      setScheduledDraft(toLocalDateTimeInput(d));
                    }}
                    className="px-2 py-0.5 rounded bg-white border border-blue-300 text-[#0018A8] text-[10px] font-extrabold cursor-pointer"
                  >
                    Tomorrow 10 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduledDraft('')}
                    className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    Live Now (Clear)
                  </button>
                </div>
              </div>
              <input
                type="datetime-local"
                value={scheduledDraft}
                onChange={(e) => setScheduledDraft(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 rounded-lg border border-blue-300 bg-white font-mono font-bold"
              />
              <p className="text-[11px] text-slate-600">
                भविष्य का समय सेट करने पर रिजल्ट पोर्टल पर <b>Days / Hours / Minutes / Seconds</b> का लाइव काउंटडाउन चलेगा और समय पूरा होते ही रिजल्ट फॉर्म अपने आप खुल जाएगा।
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Heading (हिंदी शीर्षक)
              </label>
              <input
                type="text"
                value={headingHiDraft}
                onChange={(e) => setHeadingHiDraft(e.target.value)}
                placeholder="आधिकारिक ऑनलाइन परीक्षा परिणाम पोर्टल"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Helpline Timing (सहायता समय)
              </label>
              <input
                type="text"
                value={helplineHoursDraft}
                onChange={(e) => setHelplineHoursDraft(e.target.value)}
                placeholder="9:00 AM – 2:30 PM (Mon–Sat)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Top News Ticker (मुख्य पट्टी संदेश)
              </label>
              <input
                type="text"
                value={tickerHiDraft}
                onChange={(e) => setTickerHiDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Notice Message (अभिभावकों के लिए सूचना)
              </label>
              <textarea
                rows={2}
                value={noticeHiDraft}
                onChange={(e) => setNoticeHiDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-2 pt-1">
              {[
                { key: 'showCountdown', label: 'Countdown Timer' },
                { key: 'showStatsRibbon', label: 'Pass % Stats Ribbon' },
                { key: 'showToppersPreview', label: 'Merit Toppers Tab' },
                { key: 'showGradingScale', label: 'Grading Scale' },
                { key: 'showFaqHelp', label: 'Parent FAQ & Help' },
              ].map((opt) => {
                const checked = Boolean(config[opt.key as keyof OnlineResultConfig]);
                return (
                  <label
                    key={opt.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      checked
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        saveConfig({ [opt.key]: e.target.checked } as Partial<OnlineResultConfig>)
                      }
                      className="accent-emerald-700"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const iso = scheduledDraft ? new Date(scheduledDraft).toISOString() : '';
              saveConfig(
                {
                  portalHeadingHi: headingHiDraft,
                  releaseDateLabel: releaseDateDraft,
                  scheduledReleaseAt: iso,
                  tickerTextHi: tickerHiDraft,
                  helplineHours: helplineHoursDraft,
                  customNoticeHi: noticeHiDraft,
                },
                iso
                  ? 'Countdown Date/Time & Portal settings saved!'
                  : 'Portal settings saved (Result is LIVE now)!'
              );
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Schedule, Notice &amp; Settings</span>
          </button>
        </div>

        {/* Publish Exams Checklist */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#0B1D51]">
              कौन सी परीक्षाएं ऑनलाइन दिखें? (Publish Exams)
            </h3>
            {(academicOps.exams || []).length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkPublishAllExams(true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-black cursor-pointer"
                >
                  सभी LIVE करें
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkPublishAllExams(false)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  सभी हटाएँ
                </button>
              </div>
            )}
          </div>
          {(academicOps.exams || []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              पहले &quot;1. Exams &amp; Terms&quot; में परीक्षा बनाएं।
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {(academicOps.exams || []).map((ex) => {
                const live = isExamPublishedOnline(ex, config);
                const markedStudentCount = new Set(
                  (academicOps.examMarks || [])
                    .filter((m) => m.examId === ex.id)
                    .map((m) => m.studentId)
                ).size;
                return (
                  <div
                    key={ex.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      live
                        ? 'bg-emerald-50 border-emerald-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="font-black text-slate-900">{ex.name}</p>
                      <p className="text-[11px] text-slate-600">
                        {ex.className} · {ex.academicYear} ·{' '}
                        <span className={markedStudentCount > 0 ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                          {markedStudentCount} छात्र अंक दर्ज
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExamPublish(ex.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer shrink-0 ${
                        live
                          ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          : 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {live ? 'LIVE ✓' : 'Publish'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. Student-Wise Fee Status & Admin Override Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#0B1D51]">
              छात्र-वार फीस स्थिति व Admin अनुमति नियंत्रण (Allow / Block List)
            </h3>
            <span className="text-[11px] font-bold text-slate-600">
              Showing {filteredRows.length} of {studentRows.length} students
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Name / Roll / Adm..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
            >
              <option value="ALL">All Classes</option>
              {(coreDirectory.classes || []).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
            >
              {(academicOps.exams || []).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  Marks Preview: {ex.name} ({ex.className})
                </option>
              ))}
            </select>
            <select
              value={accessFilter}
              onChange={(e) => setAccessFilter(e.target.value as AccessFilter)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
            >
              <option value="ALL">Filter: All Status</option>
              <option value="CAN_VIEW">Online Allowed</option>
              <option value="PORTAL_ALLOWED">Student Portal Allowed</option>
              <option value="FEE_CLEAR">Fee Clear Only</option>
              <option value="FEE_DUE">Fee Pending Only</option>
              <option value="ADMIN_ALLOWED">Admin Online Allowed</option>
              <option value="ADMIN_BLOCKED">Admin Blocked</option>
            </select>
          </div>

          {/* 1-Click Bulk Allow / Lock Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-slate-600 mr-1">Online Portal Bulk:</span>
              <button
                type="button"
                onClick={() => bulkUpdateOnlineAccess('ALLOW_FILTERED')}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
              >
                ✓ Allow Filtered ({filteredRows.length})
              </button>
              <button
                type="button"
                onClick={() => bulkUpdateOnlineAccess('ALLOW_FEE_CLEAR')}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-extrabold cursor-pointer"
              >
                ✓ Allow Fee-Clear
              </button>
              <button
                type="button"
                onClick={() => bulkUpdateOnlineAccess('LOCK_ALL')}
                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-800 border border-rose-300 font-extrabold cursor-pointer"
              >
                🔒 Lock All Online
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-purple-800 mr-1">Student Portal Bulk:</span>
              <button
                type="button"
                onClick={() => bulkUpdatePortalAccess('ALLOW_FILTERED')}
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer"
              >
                🎓 Portal Allow ({filteredRows.length})
              </button>
              <button
                type="button"
                onClick={() => bulkUpdatePortalAccess('LOCK_ALL')}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-800 hover:text-white text-slate-700 border border-slate-300 font-extrabold cursor-pointer"
              >
                🔒 Lock All Student Portal
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-700 border-b border-slate-200 z-10">
              <tr>
                <th className="py-2.5 px-3">Student &amp; Class</th>
                <th className="py-2.5 px-3">Roll / Adm</th>
                <th className="py-2.5 px-3 text-right">Fee Pending</th>
                <th className="py-2.5 px-3">Marks</th>
                <th className="py-2.5 px-3">Online &amp; Portal Status</th>
                <th className="py-2.5 px-3">Office Note</th>
                <th className="py-2.5 px-3 text-right">Admin Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map(({ student, fee, access, portalAccess, marksheet, remark }) => {
                const draftRemark =
                  remarkDrafts[student.id] !== undefined ? remarkDrafts[student.id] : remark;
                const isExplicitPortalAllowed = (config.studentPortalAllowIds || []).includes(
                  student.id
                );
                return (
                  <tr key={student.id} className="hover:bg-blue-50/40">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">
                        {student.firstName} {student.lastName}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {student.className}
                        {student.section ? `-${student.section}` : ''} · पिता: {student.fatherName || '—'}
                        {getStudentAddressLabel(student) ? ` · 📍 ${getStudentAddressLabel(student)}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <div className="font-bold text-[#0018A8]">Roll: {student.rollNo}</div>
                      <div className="text-[10px] text-slate-500">{student.admissionNo}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black">
                      <span className={fee.isFeeCleared ? 'text-emerald-700' : 'text-rose-700'}>
                        {fee.isFeeCleared ? 'CLEAR ₹0' : formatCurrency(fee.pendingTotal)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">
                      {marksheet && marksheet.rows.length > 0 ? (
                        <div>
                          <strong className="text-slate-900">
                            {marksheet.percentage.toFixed(1)}%
                          </strong>{' '}
                          <span
                            className={`font-black ${
                              marksheet.overallStatus === 'PASS'
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            ({marksheet.overallStatus})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">No marks</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 space-y-1">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold whitespace-nowrap ${
                            access.reason === 'FEE_CLEAR' || access.reason === 'FEE_GATE_OFF'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : access.reason === 'ADMIN_ALLOWED'
                              ? 'bg-sky-100 text-sky-900 border-sky-300'
                              : access.reason === 'ADMIN_BLOCKED'
                              ? 'bg-slate-800 text-white border-slate-900'
                              : access.reason === 'ADMIN_APPROVAL_REQUIRED'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {access.canView ? (
                            <Unlock className="w-3 h-3" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          <span>
                            {access.reason === 'FEE_CLEAR'
                              ? 'Online: Fee Clear ✓'
                              : access.reason === 'ADMIN_ALLOWED'
                              ? 'Online: Allowed ✓'
                              : access.reason === 'FEE_GATE_OFF'
                              ? 'Online: Open'
                              : access.reason === 'ADMIN_BLOCKED'
                              ? 'Online: Blocked'
                              : access.reason === 'ADMIN_APPROVAL_REQUIRED'
                              ? 'Online: Locked (Not Allowed)'
                              : 'Online: Fee Due'}
                          </span>
                        </span>
                      </div>
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold whitespace-nowrap ${
                            portalAccess.canViewOnPortal
                              ? 'bg-purple-100 text-purple-900 border-purple-300'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          <GraduationCap className="w-3 h-3" />
                          <span>
                            {portalAccess.canViewOnPortal
                              ? 'Student Portal: Allowed ✓'
                              : 'Student Portal: Locked'}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[160px]">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={draftRemark}
                          onChange={(e) =>
                            setRemarkDrafts((prev) => ({
                              ...prev,
                              [student.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional note..."
                          className="w-full px-2 py-1 rounded border border-slate-200 text-[11px]"
                        />
                        {draftRemark !== remark && (
                          <button
                            type="button"
                            onClick={() => handleSaveRemarkOnly(student.id)}
                            className="p-1 rounded bg-slate-800 text-white cursor-pointer"
                            title="Save note"
                          >
                            <Save className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setStudentOverride(student.id, 'ALLOW')}
                          className={`inline-flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer ${
                            access.reason === 'ADMIN_ALLOWED'
                              ? 'bg-sky-700 text-white'
                              : 'bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-300'
                          }`}
                          title="Allow student to view & download result on Online Result Portal"
                        >
                          <Check className="w-3 h-3" />
                          Online Allow
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentOverride(student.id, 'BLOCK')}
                          className={`inline-flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer ${
                            access.reason === 'ADMIN_BLOCKED'
                              ? 'bg-rose-700 text-white'
                              : 'bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-800 border border-rose-300'
                          }`}
                          title="Disallow / Block result"
                        >
                          <Ban className="w-3 h-3" />
                          Block
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleStudentPortalAccess(student.id)}
                          className={`inline-flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer ${
                            isExplicitPortalAllowed
                              ? 'bg-purple-700 text-white'
                              : 'bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-800 border border-purple-300'
                          }`}
                          title="Allow or Lock Result & Marksheet inside Student Portal"
                        >
                          <GraduationCap className="w-3 h-3" />
                          {isExplicitPortalAllowed ? 'Portal ✓' : 'Portal Allow'}
                        </button>
                        {(access.reason === 'ADMIN_ALLOWED' ||
                          access.reason === 'ADMIN_BLOCKED') && (
                          <button
                            type="button"
                            onClick={() => setStudentOverride(student.id, 'AUTO')}
                            className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="Reset Online Result override"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
