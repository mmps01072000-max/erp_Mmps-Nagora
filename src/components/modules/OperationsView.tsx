import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Bus,
  BookMarked,
  Check,
  X as XIcon,
  Trash2,
  Edit2,
  MessageCircle,
  Image as ImageIcon,
  Video,
  FileText,
  Upload,
  ExternalLink,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import {
  compressImageToDataUri,
  generateId,
  formatCurrency,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { NoticeCategory } from '../../types/erp';
import { getEmbedVideoUrl } from '../../lib/routeUtils';

export const OperationsView: React.FC = () => {
  const {
    lang,
    user,
    coreDirectory,
    studentsData,
    academicOps,
    mediaCache,
    updateCoreDirectory,
    updateAcademicOps,
  } = useErp();

  const [subTab, setSubTab] = useState<'notices' | 'transport' | 'library' | 'leaves'>('notices');

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === 'operations' && custom.detail?.subTab) {
        setSubTab(custom.detail.subTab as 'notices' | 'transport' | 'library' | 'leaves');
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);

  // Notice state (Supports Add & Edit/Update + Image, Video, Order & Circular Attachments)
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('NOTICE');
  const [noticeRefNo, setNoticeRefNo] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [contentHi, setContentHi] = useState('');
  const [targetRole, setTargetRole] = useState('ALL');
  const [isImportant, setIsImportant] = useState(false);
  const [attachmentType, setAttachmentType] = useState<'NONE' | 'IMAGE' | 'VIDEO' | 'PDF_ORDER'>('NONE');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [activeWaNoticeId, setActiveWaNoticeId] = useState<string | null>(null);
  const [sentNoticeStudentIds, setSentNoticeStudentIds] = useState<Record<string, boolean>>({});

  // Transport state (Supports Add & Edit/Update)
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeName, setRouteName] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [stopsText, setStopsText] = useState('');
  const [routeFee, setRouteFee] = useState(700);

  // Library state (Supports Add & Edit/Update)
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [accessionNo, setAccessionNo] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCategory, setBookCategory] = useState('Academic');
  const [totalCopies, setTotalCopies] = useState(5);

  const [issueBookId, setIssueBookId] = useState('');
  const [issueBorrowerId, setIssueBorrowerId] = useState('');
  const [issueDueDate, setIssueDueDate] = useState(todayIso());

  // Leave request quick add & edit
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [leaveName, setLeaveName] = useState('');
  const [leaveType, setLeaveType] = useState<'STUDENT' | 'TEACHER'>('TEACHER');
  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');

  const handleNoticeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    try {
      setAttachmentName(file.name);
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageToDataUri(file, 75 * 1024);
        setAttachmentUrl(compressed);
        setAttachmentType('IMAGE');
      } else if (file.type === 'application/pdf') {
        const reader = new FileReader();
        const pdfUri = await new Promise<string>((resolve, reject) => {
          reader.onerror = () => reject(new Error('Failed to read PDF'));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
        setAttachmentUrl(pdfUri);
        setAttachmentType('PDF_ORDER');
      }
    } catch {
      // Ignore error
    } finally {
      setUploadingAttachment(false);
    }
  };

  const resetNoticeForm = () => {
    setEditingNoticeId(null);
    setNoticeCategory('NOTICE');
    setNoticeRefNo('');
    setTitleEn('');
    setTitleHi('');
    setContentEn('');
    setContentHi('');
    setIsImportant(false);
    setAttachmentType('NONE');
    setAttachmentUrl('');
    setAttachmentName('');
    setVideoUrl('');
  };

  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() && !titleHi.trim()) return;
    const noticeId = editingNoticeId || generateId('ntc');
    const existing = coreDirectory.notices.find((x) => x.id === noticeId);
    const defaultRefPrefix =
      noticeCategory === 'ORDER'
        ? 'MMPS/ORD'
        : noticeCategory === 'CIRCULAR'
        ? 'MMPS/CIR'
        : 'MMPS/NTC';
    const autoRef =
      noticeRefNo.trim() ||
      existing?.refNo ||
      `${defaultRefPrefix}/${new Date().getFullYear()}/${String(coreDirectory.notices.length + 101)}`;

    const effectiveType =
      attachmentUrl.trim() && attachmentType === 'NONE'
        ? attachmentUrl.startsWith('data:application/pdf') || attachmentUrl.toLowerCase().endsWith('.pdf')
          ? 'PDF_ORDER'
          : 'IMAGE'
        : videoUrl.trim() && attachmentType === 'NONE'
        ? 'VIDEO'
        : attachmentType;

    const noticeObj = {
      id: noticeId,
      titleEn: titleEn.trim() || titleHi.trim(),
      titleHi: titleHi.trim() || titleEn.trim(),
      contentEn: contentEn.trim() || contentHi.trim(),
      contentHi: contentHi.trim() || contentEn.trim(),
      targetRole,
      date: existing?.date || todayIso(),
      isImportant,
      createdBy: existing?.createdBy || user?.displayName || user?.email || 'Admin',
      category: noticeCategory,
      refNo: autoRef,
      attachmentType: effectiveType,
      attachmentUrl: attachmentUrl.trim() || undefined,
      attachmentName: attachmentName.trim() || undefined,
      videoUrl: videoUrl.trim() || undefined,
    };
    updateCoreDirectory((prev) => {
      const exists = prev.notices.some((x) => x.id === noticeId);
      return {
        ...prev,
        notices: exists
          ? prev.notices.map((x) => (x.id === noticeId ? noticeObj : x))
          : [noticeObj, ...prev.notices],
      };
    });
    resetNoticeForm();
  };

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    const rId = editingRouteId || generateId('rte');
    const routeObj = {
      id: rId,
      routeName: routeName.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      stops: stopsText.split(',').map((s) => s.trim()).filter(Boolean),
      monthlyFee: Number(routeFee),
    };
    updateCoreDirectory((prev) => {
      const exists = prev.transportRoutes.some((x) => x.id === rId);
      return {
        ...prev,
        transportRoutes: exists
          ? prev.transportRoutes.map((x) => (x.id === rId ? routeObj : x))
          : [...prev.transportRoutes, routeObj],
      };
    });
    setEditingRouteId(null);
    setRouteName('');
    setVehicleNo('');
    setDriverName('');
    setDriverPhone('');
    setStopsText('');
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim()) return;
    const bId = editingBookId || generateId('bk');
    updateAcademicOps((prev) => {
      const existing = prev.libraryBooks.find((x) => x.id === bId);
      const bookObj = {
        id: bId,
        accessionNo: accessionNo.trim() || existing?.accessionNo || `LIB-${prev.libraryBooks.length + 101}`,
        title: bookTitle.trim(),
        author: bookAuthor.trim(),
        category: bookCategory,
        totalCopies: Number(totalCopies),
        availableCopies: existing
          ? Math.max(0, Number(totalCopies) - (existing.totalCopies - existing.availableCopies))
          : Number(totalCopies),
      };
      const exists = prev.libraryBooks.some((x) => x.id === bId);
      return {
        ...prev,
        libraryBooks: exists
          ? prev.libraryBooks.map((x) => (x.id === bId ? bookObj : x))
          : [bookObj, ...prev.libraryBooks],
      };
    });
    setEditingBookId(null);
    setAccessionNo('');
    setBookTitle('');
    setBookAuthor('');
  };

  const handleIssueBook = (e: React.FormEvent) => {
    e.preventDefault();
    const book = academicOps.libraryBooks.find((b) => b.id === issueBookId);
    const stu = studentsData.students.find((s) => s.id === issueBorrowerId);
    if (!book || !stu || book.availableCopies <= 0) return;

    updateAcademicOps((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((b) =>
        b.id === book.id ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) } : b
      ),
      libraryIssues: [
        {
          id: generateId('iss'),
          bookId: book.id,
          bookTitle: book.title,
          borrowerType: 'STUDENT',
          borrowerId: stu.id,
          borrowerName: `${stu.firstName} ${stu.lastName} (${stu.className})`,
          issueDate: todayIso(),
          dueDate: issueDueDate,
          status: 'ISSUED',
        },
        ...prev.libraryIssues,
      ],
    }));
  };

  const handleReturnBook = (issueId: string, bookId: string) => {
    updateAcademicOps((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((b) =>
        b.id === bookId ? { ...b, availableCopies: b.availableCopies + 1 } : b
      ),
      libraryIssues: prev.libraryIssues.map((i) =>
        i.id === issueId ? { ...i, status: 'RETURNED', returnDate: todayIso() } : i
      ),
    }));
  };

  const handleSaveLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveName.trim()) return;
    const lvId = editingLeaveId || generateId('lv');
    updateAcademicOps((prev) => {
      const existing = prev.leaveRequests.find((x) => x.id === lvId);
      const lvObj = {
        id: lvId,
        applicantType: leaveType,
        applicantId: existing?.applicantId || generateId('app'),
        applicantName: leaveName.trim(),
        classOrRole: leaveType,
        fromDate: leaveFrom,
        toDate: leaveTo,
        reason: leaveReason.trim(),
        status: existing?.status || ('PENDING' as const),
        createdAt: existing?.createdAt || todayIso(),
      };
      const exists = prev.leaveRequests.some((x) => x.id === lvId);
      return {
        ...prev,
        leaveRequests: exists
          ? prev.leaveRequests.map((x) => (x.id === lvId ? lvObj : x))
          : [lvObj, ...prev.leaveRequests],
      };
    });
    setEditingLeaveId(null);
    setLeaveName('');
    setLeaveReason('');
  };

  const handleLeaveDecision = (id: string, status: 'APPROVED' | 'REJECTED' | 'PENDING') => {
    updateAcademicOps((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === id ? { ...l, status, reviewedBy: user?.email || 'Admin' } : l
      ),
    }));
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#7C2D12] via-[#EA580C] to-[#D90429] text-white rounded-2xl p-5 shadow-md border border-orange-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-orange-100 text-[10px] font-black uppercase tracking-wider mb-1">
            School Operations · Bus Routes · Library · Leave Desk
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navOperations')}</h1>
          <p className="text-xs text-orange-100 mt-0.5">
            Bilingual Notices, School Bus Routes, Library Issue/Return &amp; Leave Requests (Full Edit &amp; Update enabled)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 border border-orange-200 rounded-xl shadow-xs">
          {(
            [
              ['notices', '1. Bilingual Notices', 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'],
              ['transport', '2. Bus Routes', 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'],
              ['library', '3. Library Catalog', 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'],
              ['leaves', '4. Leave Requests', 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'],
            ] as const
          ).map(([id, label, tone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 text-xs font-extrabold rounded-lg cursor-pointer whitespace-nowrap border transition-all ${
                subTab === id
                  ? 'bg-gradient-to-r from-[#D90429] via-[#9B111E] to-[#0B1D51] text-white border-transparent shadow-sm'
                  : tone
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SubTab 1: Bilingual Notices, Orders, Circulars + Image / Video / PDF Attachments */}
      {subTab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveNotice} className="lg:col-span-5 bg-white border-2 border-orange-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#D90429]" />
                <span>
                  {editingNoticeId
                    ? 'सूचना / आदेश संशोधित करें (Edit Notice / Circular)'
                    : 'नया नोटिस, आदेश (Order) या सर्कुलर जारी करें'}
                </span>
              </h2>
              {editingNoticeId && (
                <button
                  type="button"
                  onClick={resetNoticeForm}
                  className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {/* Document Category (Notice | Circular | Order | Event) & Reference No */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  प्रकार चुनें (Document Type)
                </label>
                <select
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                  className="w-full h-9 px-2.5 text-xs font-extrabold border border-slate-300 rounded-lg bg-slate-50 text-[#0B1D51]"
                >
                  <option value="NOTICE">📢 सामान्य सूचना (School Notice)</option>
                  <option value="CIRCULAR">📜 परिपत्र / सर्कुलर (Official Circular)</option>
                  <option value="ORDER">⚖️ कार्यालय आदेश (Principal / Govt Order)</option>
                  <option value="EVENT">🎉 कार्यक्रम / फोटो-वीडियो (Event / Media)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  आदेश / जावक क्र. (Order / Ref No.)
                </label>
                <input
                  value={noticeRefNo}
                  onChange={(e) => setNoticeRefNo(e.target.value)}
                  placeholder="Auto e.g. MMPS/CIR/2026/101"
                  className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <input
              value={titleHi}
              onChange={(e) => setTitleHi(e.target.value)}
              placeholder="सूचना / आदेश का शीर्षक (हिन्दी में) *"
              className="w-full h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg"
            />
            <input
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Notice / Circular Title (in English)"
              className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
            />
            <textarea
              rows={3}
              value={contentHi}
              onChange={(e) => setContentHi(e.target.value)}
              placeholder="हिन्दी में सूचना / आदेश का पूरा विवरण लिखें..."
              className="w-full p-3 text-xs border border-slate-300 rounded-lg"
            />
            <textarea
              rows={2}
              value={contentEn}
              onChange={(e) => setContentEn(e.target.value)}
              placeholder="Notice / Order description in English (Optional)..."
              className="w-full p-3 text-xs border border-slate-300 rounded-lg"
            />

            {/* Media, Image, Scanned Order/Circular PDF & Video Attachment Box */}
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0B1D51] flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#0018A8]" />
                  <span>फोटो, आदेश/सर्कुलर (Image/PDF) या वीडियो जोड़ें:</span>
                </span>
                {(attachmentUrl || videoUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentType('NONE');
                      setAttachmentUrl('');
                      setAttachmentName('');
                      setVideoUrl('');
                    }}
                    className="text-[11px] font-bold text-[#D90429] hover:underline cursor-pointer"
                  >
                    हटाएं (Clear Media)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-xs font-extrabold text-[#0018A8] cursor-pointer shadow-2xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingAttachment
                      ? 'Uploading...'
                      : '📷 फोटो / आदेश कॉपी / PDF अपलोड करें'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleNoticeFileUpload}
                    className="hidden"
                  />
                </label>
                {attachmentName && (
                  <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded truncate max-w-[180px]">
                    ✓ {attachmentName}
                  </span>
                )}
              </div>

              {attachmentUrl && attachmentUrl.startsWith('data:image/') && (
                <div className="rounded-lg overflow-hidden border border-blue-200 bg-white p-1.5 max-h-40 flex items-center justify-center">
                  <img
                    src={attachmentUrl}
                    alt="Notice Attachment Preview"
                    className="max-h-36 w-auto object-contain rounded"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-[#D90429]" />
                  <span>वीडियो लिंक (YouTube Video / MP4 Link) या बाहरी इमेज/PDF लिंक:</span>
                </label>
                <input
                  value={videoUrl}
                  onChange={(e) => {
                    setVideoUrl(e.target.value);
                    if (e.target.value.trim() && !attachmentUrl) {
                      setAttachmentType('VIDEO');
                    }
                  }}
                  placeholder="https://www.youtube.com/watch?v=... या वीडियो लिंक"
                  className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white"
              >
                <option value="ALL">All (Website, Parents, Students &amp; Staff)</option>
                <option value="STUDENT">Students &amp; Parents Portal</option>
                <option value="TEACHER">Teachers &amp; Staff Portal</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-bold text-[#D90429] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isImportant}
                  onChange={(e) => setIsImportant(e.target.checked)}
                  className="w-4 h-4 accent-[#D90429]"
                />
                <span>🚨 अति महत्वपूर्ण (Urgent)</span>
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer shadow-sm"
            >
              {editingNoticeId
                ? '✓ सूचना / आदेश अपडेट करें (Update Notice / Order)'
                : '🚀 वेबसाइट व सभी पोर्टल पर जारी करें (Publish Notice / Order)'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {activeWaNoticeId &&
              (() => {
                const selectedNotice = coreDirectory.notices.find(
                  (x) => x.id === activeWaNoticeId
                );
                if (!selectedNotice) return null;
                const activeStudents = studentsData.students.filter(
                  (s) => (s.status || 'ACTIVE') === 'ACTIVE'
                );
                const sentCount = activeStudents.filter(
                  (s) => sentNoticeStudentIds[s.id]
                ).length;
                const nextStu =
                  activeStudents.find((s) => !sentNoticeStudentIds[s.id]) ||
                  null;

                const buildNoticeWaForStudent = (
                  stu: (typeof activeStudents)[number]
                ) =>
                  `📢 *विद्यालय आवश्यक सूचना (OFFICIAL SCHOOL NOTICE)*\n` +
                  `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n` +
                  `📅 दिनांक: *${selectedNotice.date}*\n\n` +
                  `प्रिय अभिभावक *${stu.fatherName || 'जी'}* (पाल्य: *${stu.firstName} ${stu.lastName}*, कक्षा: *${stu.className}*),\n\n` +
                  `*${selectedNotice.titleHi || selectedNotice.titleEn}*\n` +
                  `${selectedNotice.contentHi || selectedNotice.contentEn}\n` +
                  (selectedNotice.contentEn &&
                  selectedNotice.contentEn !== selectedNotice.contentHi
                    ? `\n${selectedNotice.titleEn}\n${selectedNotice.contentEn}\n`
                    : '') +
                  `\nआज्ञा से,\nप्राचार्य — ${coreDirectory.settings.schoolName || 'मदनी मेमोरियल पब्लिक स्कूल, नागोरा'} 🙏`;

                return (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-[#075E54] to-[#0B1D51] text-white border-2 border-amber-400 shadow-lg space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                          BULK SCHOOL NOTICE WHATSAPP SENDER (सभी अभिभावकों को नोटिस भेजें)
                        </span>
                        <h4 className="text-sm font-black mt-1">
                          📢 &ldquo;{selectedNotice.titleHi || selectedNotice.titleEn}&rdquo; — कुल {activeStudents.length} अभिभावकों को भेजें (भेजे गए: {sentCount} / {activeStudents.length})
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSentNoticeStudentIds({})}
                          className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                        >
                          रीसेट (Reset)
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveWaNoticeId(null)}
                          className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          <XIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {nextStu ? (
                      <div className="bg-white text-slate-900 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 flex-1 min-w-0">
                          <p className="text-xs font-black text-[#0B1D51]">
                            अगला अभिभावक #{sentCount + 1}: {nextStu.firstName}{' '}
                            {nextStu.lastName} ({nextStu.className}) — पिता:{' '}
                            {nextStu.fatherName || '—'} · 📞{' '}
                            <span className="font-mono text-[#D90429]">
                              {nextStu.guardianPhone || 'No Phone'}
                            </span>
                          </p>
                          <pre className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 whitespace-pre-wrap font-sans max-h-28 overflow-y-auto">
                            {buildNoticeWaForStudent(nextStu)}
                          </pre>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={buildWhatsAppUrl(
                              nextStu.guardianPhone,
                              buildNoticeWaForStudent(nextStu)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              setSentNoticeStudentIds((prev) => ({
                                ...prev,
                                [nextStu.id]: true,
                              }))
                            }
                            className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-md"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>📲 WhatsApp नोटिस भेजें व अगले पर जाएँ →</span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setSentNoticeStudentIds((prev) => ({
                                ...prev,
                                [nextStu.id]: true,
                              }))
                            }
                            className="px-2.5 py-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-2 text-xs font-black text-amber-300">
                        ✅ सभी {activeStudents.length} अभिभावकों को यह स्कूल नोटिस WhatsApp पर भेजा जा चुका है!
                      </div>
                    )}
                  </div>
                );
              })()}

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {coreDirectory.notices.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No notices published yet.</div>
              ) : (
                coreDirectory.notices.map((n) => {
                  const fullNoticeWaMsg =
                    `📢 *विद्यालय आवश्यक सूचना (OFFICIAL SCHOOL NOTICE)*\n` +
                    `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n` +
                    `📅 दिनांक: *${n.date}*\n\n` +
                    `*${n.titleHi || n.titleEn}*\n` +
                    `${n.contentHi || n.contentEn}\n` +
                    (n.contentEn && n.contentEn !== n.contentHi
                      ? `\n*${n.titleEn}*\n${n.contentEn}\n`
                      : '') +
                    `\nआज्ञा से,\nप्राचार्य — ${coreDirectory.settings.schoolName || 'मदनी मेमोरियल पब्लिक स्कूल, नागोरा'} 🙏`;

                  const resolvedAttachment = resolveMediaUri(n.attachmentUrl, mediaCache);
                  const embedVideo = getEmbedVideoUrl(n.videoUrl);
                  const catBadge =
                    n.category === 'ORDER'
                      ? { label: '⚖️ कार्यालय आदेश / ORDER', cls: 'bg-purple-100 text-purple-900 border-purple-300' }
                      : n.category === 'CIRCULAR'
                      ? { label: '📜 परिपत्र / CIRCULAR', cls: 'bg-amber-100 text-amber-900 border-amber-300' }
                      : n.category === 'EVENT'
                      ? { label: '🎉 कार्यक्रम / EVENT', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
                      : { label: '📢 सूचना / NOTICE', cls: 'bg-blue-100 text-[#0018A8] border-blue-300' };

                  return (
                    <div key={n.id} className="p-5 flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={`px-2 py-0.5 rounded border text-[10px] font-black ${catBadge.cls}`}>
                              {catBadge.label}
                            </span>
                            {n.refNo && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                क्र.: {n.refNo}
                              </span>
                            )}
                            <span className="font-mono text-slate-500">{n.date}</span>
                            <span className="text-slate-400">·</span>
                            <span className="font-semibold text-slate-600">{n.targetRole}</span>
                            {n.isImportant && (
                              <span className="px-2 py-0.5 rounded bg-red-100 text-[#D90429] text-[10px] font-black">
                                🚨 URGENT
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-extrabold text-[#0B1D51]">
                            {n.titleHi || n.titleEn}
                            {n.titleEn && n.titleEn !== n.titleHi ? ` / ${n.titleEn}` : ''}
                          </h3>
                          <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                            {n.contentHi || n.contentEn}
                          </p>
                          {n.contentEn && n.contentEn !== n.contentHi && (
                            <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                              {n.contentEn}
                            </p>
                          )}
                        </div>
                        <div className="inline-flex flex-wrap items-center gap-1.5 shrink-0">
                          <a
                            href={buildWhatsAppUrl('', fullNoticeWaMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 text-xs font-extrabold inline-flex items-center gap-1"
                            title="Share Notice to WhatsApp Group or Contact"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                            <span>WA ग्रुप शेयर</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWaNoticeId(n.id);
                              setSentNoticeStudentIds({});
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Send Notice to All Parents on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>🚀 सभी अभिभावकों को भेजें</span>
                          </button>
                          <button
                            type="button"
                            title="Edit Notice"
                            onClick={() => {
                              setEditingNoticeId(n.id);
                              setNoticeCategory(n.category || 'NOTICE');
                              setNoticeRefNo(n.refNo || '');
                              setTitleEn(n.titleEn);
                              setTitleHi(n.titleHi);
                              setContentEn(n.contentEn);
                              setContentHi(n.contentHi);
                              setTargetRole(n.targetRole);
                              setIsImportant(Boolean(n.isImportant));
                              setAttachmentType(n.attachmentType || 'NONE');
                              setAttachmentUrl(n.attachmentUrl || '');
                              setAttachmentName(n.attachmentName || '');
                              setVideoUrl(n.videoUrl || '');
                            }}
                            className="p-1.5 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Notice"
                            onClick={() =>
                              updateCoreDirectory((prev) => ({
                                ...prev,
                                notices: prev.notices.filter((x) => x.id !== n.id),
                              }))
                            }
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Attached Image / Order Scan / PDF / Video Preview */}
                      {(resolvedAttachment || embedVideo) && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-start gap-4">
                          {resolvedAttachment &&
                            (n.attachmentType === 'PDF_ORDER' ||
                            resolvedAttachment.startsWith('data:application/pdf') ? (
                              <a
                                href={resolvedAttachment}
                                download={n.attachmentName || `MMPS_Order_${n.date}.pdf`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold hover:bg-amber-100"
                              >
                                <FileText className="w-4 h-4 text-[#D90429]" />
                                <span>
                                  📄 आधिकारिक आदेश / सर्कुलर PDF डाउनलोड करें ({n.attachmentName || 'Order.pdf'})
                                </span>
                              </a>
                            ) : (
                              <div className="rounded-xl overflow-hidden border-2 border-blue-200 bg-slate-50 p-1.5 max-w-md">
                                <img
                                  src={resolvedAttachment}
                                  alt={n.titleHi || n.titleEn}
                                  className="max-h-60 w-auto object-contain rounded-lg"
                                  referrerPolicy="no-referrer"
                                />
                                <div className="flex items-center justify-between px-1 pt-1 text-[10px] font-bold text-slate-600">
                                  <span>{n.attachmentName || 'संलग्न चित्र / आदेश प्रति'}</span>
                                  <a
                                    href={resolvedAttachment}
                                    download={n.attachmentName || `MMPS_Notice_${n.date}.jpg`}
                                    className="text-[#0018A8] hover:underline"
                                  >
                                    Download Image
                                  </a>
                                </div>
                              </div>
                            ))}

                          {embedVideo && (
                            <div className="w-full max-w-md rounded-xl overflow-hidden border-2 border-rose-200 bg-slate-950">
                              {embedVideo.type === 'YOUTUBE' ? (
                                <iframe
                                  src={embedVideo.src}
                                  title={n.titleHi || n.titleEn}
                                  className="w-full aspect-video"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              ) : (
                                <div className="p-3 bg-rose-50 text-slate-900 flex items-center justify-between">
                                  <span className="text-xs font-extrabold flex items-center gap-1.5">
                                    <Video className="w-4 h-4 text-[#D90429]" />
                                    <span>संलग्न विद्यालय वीडियो (School Video)</span>
                                  </span>
                                  <a
                                    href={embedVideo.src}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D90429] text-white text-xs font-bold"
                                  >
                                    <span>वीडियो देखें</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Transport Routes */}
      {subTab === 'transport' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveRoute} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bus className="w-4 h-4 text-[#0F2744]" />
                <span>{editingRouteId ? 'Edit Bus Route' : 'Add Bus Route'}</span>
              </h2>
              {editingRouteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRouteId(null);
                    setRouteName('');
                    setVehicleNo('');
                    setDriverName('');
                    setDriverPhone('');
                    setStopsText('');
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <input required value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="Route Name (e.g. Badnawar - Nagora)" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <input value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="Vehicle No (MP-11...)" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
              <input type="number" value={routeFee} onChange={(e) => setRouteFee(Number(e.target.value))} placeholder="Monthly ₹" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder="Driver Name" className="h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="Driver Phone" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
            </div>
            <input value={stopsText} onChange={(e) => setStopsText(e.target.value)} placeholder="Stops (comma separated)" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
              {editingRouteId ? 'Update Bus Route' : 'Save Bus Route'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {coreDirectory.transportRoutes.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No bus routes configured yet.</div>
            ) : (
              coreDirectory.transportRoutes.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between text-xs">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{r.routeName} · <span className="font-mono text-slate-600">{r.vehicleNo}</span></p>
                    <p className="text-slate-600 mt-0.5">Driver: {r.driverName || '—'} ({r.driverPhone || '—'})</p>
                    <p className="text-slate-500 mt-0.5">Stops: {(r.stops || []).join(' → ') || '—'}</p>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <p className="font-mono font-bold text-slate-900">{formatCurrency(r.monthlyFee || 0)}/mo</p>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        title="Edit Route"
                        onClick={() => {
                          setEditingRouteId(r.id);
                          setRouteName(r.routeName);
                          setVehicleNo(r.vehicleNo || '');
                          setDriverName(r.driverName || '');
                          setDriverPhone(r.driverPhone || '');
                          setStopsText((r.stops || []).join(', '));
                          setRouteFee(r.monthlyFee || 0);
                        }}
                        className="p-1.5 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete Route"
                        onClick={() =>
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            transportRoutes: prev.transportRoutes.filter((x) => x.id !== r.id),
                          }))
                        }
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SubTab 3: Library */}
      {subTab === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-5">
            <form onSubmit={handleSaveBook} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-[#0F2744]" />
                  <span>{editingBookId ? 'Edit Library Book' : 'Add Library Book'}</span>
                </h2>
                {editingBookId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBookId(null);
                      setAccessionNo('');
                      setBookTitle('');
                      setBookAuthor('');
                    }}
                    className="text-xs text-slate-500 hover:underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={accessionNo} onChange={(e) => setAccessionNo(e.target.value)} placeholder="Accession No" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
                <input type="number" min={1} value={totalCopies} onChange={(e) => setTotalCopies(Number(e.target.value))} placeholder="Copies" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
              </div>
              <input required value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} placeholder="Book Title *" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              <div className="grid grid-cols-2 gap-2">
                <input value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} placeholder="Author" className="h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                <input value={bookCategory} onChange={(e) => setBookCategory(e.target.value)} placeholder="Category" className="h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              </div>
              <button type="submit" className="w-full py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                {editingBookId ? 'Update Book' : 'Add to Catalog'}
              </button>
            </form>

            <form onSubmit={handleIssueBook} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Issue Book to Student</h2>
              <select required value={issueBookId} onChange={(e) => setIssueBookId(e.target.value)} className="w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white">
                <option value="">-- Select Available Book --</option>
                {academicOps.libraryBooks.filter((b) => b.availableCopies > 0).map((b) => (
                  <option key={b.id} value={b.id}>{b.accessionNo} · {b.title} ({b.availableCopies} avail)</option>
                ))}
              </select>
              <select required value={issueBorrowerId} onChange={(e) => setIssueBorrowerId(e.target.value)} className="w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white">
                <option value="">-- Select Student --</option>
                {studentsData.students.map((s) => (
                  <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.className})</option>
                ))}
              </select>
              <input type="date" value={issueDueDate} onChange={(e) => setIssueDueDate(e.target.value)} className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
              <button type="submit" className="w-full py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Issue Book
              </button>
            </form>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold">Book Catalog ({academicOps.libraryBooks.length})</div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-4">Acc No</th>
                    <th className="py-2.5 px-3">Title &amp; Author</th>
                    <th className="py-2.5 px-3 text-right">Available / Total</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {academicOps.libraryBooks.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 px-4 font-mono">{b.accessionNo}</td>
                      <td className="py-2 px-3"><strong>{b.title}</strong> · {b.author}</td>
                      <td className="py-2 px-3 text-right font-mono">{b.availableCopies} / {b.totalCopies}</td>
                      <td className="py-2 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit Book"
                            onClick={() => {
                              setEditingBookId(b.id);
                              setAccessionNo(b.accessionNo);
                              setBookTitle(b.title);
                              setBookAuthor(b.author);
                              setBookCategory(b.category);
                              setTotalCopies(b.totalCopies);
                            }}
                            className="p-1 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Book"
                            onClick={() =>
                              updateAcademicOps((prev) => ({
                                ...prev,
                                libraryBooks: prev.libraryBooks.filter((x) => x.id !== b.id),
                              }))
                            }
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold">Issued Books</div>
              <div className="divide-y divide-slate-100">
                {academicOps.libraryIssues.map((iss) => (
                  <div key={iss.id} className="p-3.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{iss.bookTitle}</p>
                      <p className="text-slate-500">{iss.borrowerName} · Due: <span className="font-mono">{iss.dueDate}</span></p>
                    </div>
                    <div className="flex items-center gap-2">
                      {iss.status === 'ISSUED' ? (
                        <button
                          type="button"
                          onClick={() => handleReturnBook(iss.id, iss.bookId)}
                          className="px-3 py-1 rounded bg-[#0F2744] text-white font-medium cursor-pointer"
                        >
                          Mark Returned
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Returned {iss.returnDate}</span>
                      )}
                      <button
                        type="button"
                        title="Delete Issue Record"
                        onClick={() =>
                          updateAcademicOps((prev) => ({
                            ...prev,
                            libraryIssues: prev.libraryIssues.filter((x) => x.id !== iss.id),
                          }))
                        }
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SubTab 4: Leave Requests */}
      {subTab === 'leaves' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveLeave} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {editingLeaveId ? 'Edit Leave Request' : 'Log Leave Request'}
              </h2>
              {editingLeaveId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLeaveId(null);
                    setLeaveName('');
                    setLeaveReason('');
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as 'STUDENT' | 'TEACHER')} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white">
              <option value="TEACHER">Teacher / Staff</option>
              <option value="STUDENT">Student</option>
            </select>
            <input required value={leaveName} onChange={(e) => setLeaveName(e.target.value)} placeholder="Applicant Name" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="h-9 px-2.5 text-xs font-mono border border-slate-200 rounded-lg" />
              <input type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="h-9 px-2.5 text-xs font-mono border border-slate-200 rounded-lg" />
            </div>
            <textarea rows={2} value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Reason for leave..." className="w-full p-2.5 text-xs border border-slate-200 rounded-lg" />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
              {editingLeaveId ? 'Update Leave Request' : 'Submit Request'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {academicOps.leaveRequests.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No leave requests pending.</div>
            ) : (
              academicOps.leaveRequests.map((lv) => (
                <div key={lv.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{lv.applicantName} ({lv.applicantType})</p>
                    <p className="text-slate-600 mt-0.5">{lv.reason}</p>
                    <p className="font-mono text-slate-500 mt-0.5">{lv.fromDate} to {lv.toDate}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLeaveDecision(lv.id, 'APPROVED')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        lv.status === 'APPROVED'
                          ? 'bg-emerald-700 text-white'
                          : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLeaveDecision(lv.id, 'REJECTED')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        lv.status === 'REJECTED'
                          ? 'bg-red-600 text-white'
                          : 'border border-red-200 text-red-600 hover:bg-red-50'
                      }`}
                    >
                      <XIcon className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      title="Edit Leave Request"
                      onClick={() => {
                        setEditingLeaveId(lv.id);
                        setLeaveType(lv.applicantType);
                        setLeaveName(lv.applicantName);
                        setLeaveFrom(lv.fromDate);
                        setLeaveTo(lv.toDate);
                        setLeaveReason(lv.reason);
                      }}
                      className="p-1.5 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete Leave Request"
                      onClick={() =>
                        updateAcademicOps((prev) => ({
                          ...prev,
                          leaveRequests: prev.leaveRequests.filter((x) => x.id !== lv.id),
                        }))
                      }
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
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
