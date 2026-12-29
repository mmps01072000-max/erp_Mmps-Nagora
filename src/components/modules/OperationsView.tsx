import React, { useEffect, useMemo, useState } from 'react';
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
  ShieldCheck,
  Package,
  Printer,
  Lock,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import {
  compressImageToDataUri,
  DEFAULT_SCHOOL_CREST,
  formatDateDMY,
  generateId,
  formatCurrency,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { InventoryAssetItem, NoticeCategory, VisitorGatePassItem } from '../../types/erp';
import { getEmbedVideoUrl } from '../../lib/routeUtils';
import { OfficialSchoolNoticeCard } from '../OfficialSchoolNoticeCard';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { resolveLoggedInTeacher } from '../../lib/teacherAssignmentUtils';
import { AdminBusTrackingPanel } from '../transport/AdminBusTrackingPanel';

export const OperationsView: React.FC = () => {
  const {
    lang,
    user,
    member,
    userRole,
    accessControl,
    coreDirectory,
    studentsData,
    academicOps,
    mediaCache,
    updateCoreDirectory,
    updateAcademicOps,
  } = useErp();

  const isTeacherUser = userRole === 'TEACHER';
  const loggedInTeacher = useMemo(
    () => (isTeacherUser ? resolveLoggedInTeacher(coreDirectory.teachers, member) : null),
    [isTeacherUser, coreDirectory.teachers, member]
  );

  // STRICT PRIVACY FOR TEACHER PORTAL:
  // Teachers must NEVER see other staff members' or students' leave applications.
  const visibleLeaveRequests = useMemo(() => {
    if (!isTeacherUser) return academicOps.leaveRequests;
    const myId = (loggedInTeacher?.id || member?.entityId || member?.userId || '').trim();
    const myName = (loggedInTeacher?.name || member?.displayName || '').trim().toLowerCase();
    const myPhone = (loggedInTeacher?.phone || member?.loginId || '').replace(/\D/g, '').slice(-10);
    return academicOps.leaveRequests.filter((lv) => {
      if (lv.applicantType !== 'TEACHER') return false;
      if (myId && lv.applicantId && lv.applicantId.trim() === myId) return true;
      const lvPhone = (lv.applicantPhone || '').replace(/\D/g, '').slice(-10);
      if (myPhone && myPhone.length >= 10 && lvPhone && lvPhone === myPhone) return true;
      if (myName && lv.applicantName.trim().toLowerCase() === myName) return true;
      return false;
    });
  }, [isTeacherUser, academicOps.leaveRequests, loggedInTeacher, member]);

  const allowedOpsSubTabs = useMemo<
    Array<'notices' | 'transport' | 'library' | 'leaves' | 'visitors' | 'inventory'>
  >(() => {
    const all: Array<'notices' | 'transport' | 'library' | 'leaves' | 'visitors' | 'inventory'> = [
      'notices',
      'transport',
      'library',
      'leaves',
      'visitors',
      'inventory',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'operations', id)
    );
  }, [userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<
    'notices' | 'transport' | 'library' | 'leaves' | 'visitors' | 'inventory'
  >(() => allowedOpsSubTabs[0] || 'notices');
  useReportActiveSubTab('operations', subTab);

  useEffect(() => {
    if (allowedOpsSubTabs.length > 0 && !allowedOpsSubTabs.includes(subTab)) {
      setSubTab(allowedOpsSubTabs[0]);
    }
  }, [allowedOpsSubTabs, subTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'operations' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'operations', custom.detail.subTab)
      ) {
        setSubTab(
          custom.detail.subTab as
            | 'notices'
            | 'transport'
            | 'library'
            | 'leaves'
            | 'visitors'
            | 'inventory'
        );
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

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
  const [driverPin, setDriverPin] = useState('');
  const [conductorName, setConductorName] = useState('');
  const [conductorPhone, setConductorPhone] = useState('');
  const [speedLimitKmh, setSpeedLimitKmh] = useState(50);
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

  // Visitor & Student Early-Leave Gate Pass state
  const [editingPassId, setEditingPassId] = useState<string | null>(null);
  const [passType, setPassType] =
    useState<VisitorGatePassItem['passType']>('STUDENT_EARLY_LEAVE');
  const [passStudentId, setPassStudentId] = useState('');
  const [passPersonName, setPassPersonName] = useState('');
  const [passPhone, setPassPhone] = useState('');
  const [passRelation, setPassRelation] = useState('Father / Guardian');
  const [passPurpose, setPassPurpose] = useState('');
  const [passInTime, setPassInTime] = useState('11:30 AM');

  // School Inventory & Asset Register state
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetCode, setAssetCode] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCat, setAssetCat] = useState<InventoryAssetItem['category']>('FURNITURE');
  const [assetQty, setAssetQty] = useState(10);
  const [assetUnit, setAssetUnit] = useState('Nos');
  const [assetRoom, setAssetRoom] = useState('Main Building');
  const [assetCondition, setAssetCondition] = useState<InventoryAssetItem['condition']>('GOOD');
  const [assetPrice, setAssetPrice] = useState(1500);

  const roundDocLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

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
    const existingRoute = coreDirectory.transportRoutes.find((x) => x.id === rId);
    const parsedSpeedLimit = Number(speedLimitKmh);
    const safeSpeedLimit =
      Number.isFinite(parsedSpeedLimit) && parsedSpeedLimit >= 20 && parsedSpeedLimit <= 120
        ? Math.round(parsedSpeedLimit)
        : 50;
    const routeObj = {
      ...existingRoute,
      id: rId,
      routeName: routeName.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      driverPin: driverPin.trim() || undefined,
      conductorName: conductorName.trim() || undefined,
      conductorPhone: conductorPhone.trim() || undefined,
      speedLimitKmh: safeSpeedLimit,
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
    setDriverPin('');
    setConductorName('');
    setConductorPhone('');
    setSpeedLimitKmh(50);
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

  const [lastLoggedLeaveWaUrl, setLastLoggedLeaveWaUrl] = useState<string | null>(null);

  const managementOfficialPhone =
    (coreDirectory.settings.phone || '').trim() ||
    (coreDirectory.websiteConfig?.whatsappInquiryPhone || '').trim() ||
    '';

  const handleSaveLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveType: 'STUDENT' | 'TEACHER' = isTeacherUser ? 'TEACHER' : leaveType;
    const effectiveName = isTeacherUser
      ? (loggedInTeacher?.name || member?.displayName || leaveName).trim()
      : leaveName.trim();
    if (!effectiveName) return;
    const lvId = editingLeaveId || generateId('lv');
    const matchedTeacher = isTeacherUser
      ? loggedInTeacher
      : coreDirectory.teachers.find(
          (tItem) => tItem.name.trim().toLowerCase() === effectiveName.toLowerCase()
        );
    updateAcademicOps((prev) => {
      const existing = prev.leaveRequests.find((x) => x.id === lvId);
      const lvObj = {
        id: lvId,
        applicantType: effectiveType,
        applicantId:
          existing?.applicantId ||
          matchedTeacher?.id ||
          (isTeacherUser
            ? member?.entityId || member?.userId || generateId('app')
            : generateId('app')),
        applicantName: effectiveName,
        applicantPhone:
          matchedTeacher?.phone ||
          (isTeacherUser ? member?.loginId || '' : '') ||
          existing?.applicantPhone ||
          '',
        classOrRole: matchedTeacher?.designation || effectiveType,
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

    const schoolTitle =
      coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';
    const waText =
      `🚨 *स्टाफ अवकाश आवेदन अलर्ट (STAFF LEAVE REQUEST)*\n` +
      `🏫 *${schoolTitle}*\n\n` +
      `👤 *आवेदक:* ${effectiveName} (${matchedTeacher?.designation || effectiveType})\n` +
      (matchedTeacher?.phone ? `📞 *मोबाइल:* ${matchedTeacher.phone}\n` : '') +
      `📅 *अवकाश दिनांक:* ${leaveFrom} से ${leaveTo}\n` +
      `📝 *कारण:* ${leaveReason.trim()}\n` +
      `⏳ *स्थिति:* स्वीकृति हेतु लंबित (Pending Super Admin / Admin Approval)`;
    const waUrl = buildWhatsAppUrl(managementOfficialPhone, waText);
    setLastLoggedLeaveWaUrl(waUrl);

    if (!editingLeaveId && effectiveType === 'TEACHER') {
      try {
        const a = document.createElement('a');
        a.href = waUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch {
        // Button rendered below
      }
    }

    setEditingLeaveId(null);
    if (!isTeacherUser) {
      setLeaveName('');
    }
    setLeaveReason('');
  };

  const handleLeaveDecision = (id: string, status: 'APPROVED' | 'REJECTED' | 'PENDING') => {
    if (isTeacherUser) return;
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
              ['notices', '1. सूचना व आदेश (Notices)', 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'],
              ['transport', '2. बस रूट (Transport)', 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'],
              ['library', '3. पुस्तकालय (Library)', 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'],
              ['leaves', '4. अवकाश (Leaves)', 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'],
              ['visitors', '5. आगंतुक व गेट पास (Gate Pass)', 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100'],
              ['inventory', '6. स्टॉक व फर्नीचर (Inventory)', 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'],
            ] as const
          )
            .filter(([id]) => allowedOpsSubTabs.includes(id))
            .map(([id, label, tone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-2 text-xs font-extrabold rounded-lg cursor-pointer whitespace-nowrap border transition-all ${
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

            <div className="space-y-4">
              {coreDirectory.notices.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No notices published yet.
                </div>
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

                  return (
                    <OfficialSchoolNoticeCard
                      key={n.id}
                      notice={n}
                      settings={coreDirectory.settings}
                      mediaCache={mediaCache}
                      lang={lang}
                      actionsSlot={
                        <>
                          <a
                            href={buildWhatsAppUrl('', fullNoticeWaMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1"
                            title="Share Notice to WhatsApp Group or Contact"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WA ग्रुप शेयर</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWaNoticeId(n.id);
                              setSentNoticeStudentIds({});
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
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
                            className="p-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg cursor-pointer"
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
                            className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      }
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Transport Routes & Live GPS Bus Tracking */}
      {subTab === 'transport' && (
        <div className="space-y-6">
          <AdminBusTrackingPanel />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveRoute} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bus className="w-4 h-4 text-[#0F2744]" />
                  <span>{editingRouteId ? 'बस रूट संशोधित करें (Edit Bus Route)' : 'नया बस रूट जोड़ें (Add Bus Route)'}</span>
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
                      setDriverPin('');
                      setConductorName('');
                      setConductorPhone('');
                      setSpeedLimitKmh(50);
                      setStopsText('');
                    }}
                    className="text-xs text-slate-500 hover:underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <input required value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="रूट का नाम (e.g. Badnawar - Nagora)" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              <div className="grid grid-cols-2 gap-2">
                <input value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="वाहन क्र. (MP-11...)" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
                <input type="number" value={routeFee} onChange={(e) => setRouteFee(Number(e.target.value))} placeholder="मासिक ₹" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder="ड्राइवर का नाम" className="h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="ड्राइवर मोबाइल" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={conductorName} onChange={(e) => setConductorName(e.target.value)} placeholder="कंडक्टर / हेल्पर नाम (वैकल्पिक)" className="h-9 px-3 text-xs border border-indigo-200 bg-indigo-50/30 rounded-lg" />
                <input value={conductorPhone} onChange={(e) => setConductorPhone(e.target.value)} placeholder="कंडक्टर मोबाइल (बैकअप GPS)" className="h-9 px-3 text-xs font-mono border border-indigo-200 bg-indigo-50/30 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={driverPin} onChange={(e) => setDriverPin(e.target.value)} maxLength={8} placeholder="GPS सुरक्षा PIN (उदा. 1234)" className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
                <div className="relative">
                  <input
                    type="number"
                    min={20}
                    max={120}
                    value={speedLimitKmh}
                    onChange={(e) => setSpeedLimitKmh(Number(e.target.value))}
                    title="ओवरस्पीड अलर्ट सीमा (km/h)"
                    placeholder="गति सीमा km/h"
                    className="w-full h-9 px-3 pr-14 text-xs font-mono border border-rose-200 bg-rose-50/30 rounded-lg"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-rose-700 pointer-events-none">
                    km/h सीमा
                  </span>
                </div>
              </div>
              <input value={stopsText} onChange={(e) => setStopsText(e.target.value)} placeholder="स्टॉप के नाम (कॉमा से अलग लिखें — e.g. बड़नगर, चौराहा, नगोरा)" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                {editingRouteId ? 'बस रूट अपडेट करें (Update Route)' : 'बस रूट सेव करें (Save Route)'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {coreDirectory.transportRoutes.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No bus routes configured yet.</div>
              ) : (
                coreDirectory.transportRoutes.map((r) => (
                  <div key={r.id} className="p-4 flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>
                          {r.routeName} · <span className="font-mono text-slate-600">{r.vehicleNo || '—'}</span>
                        </span>
                        {r.driverPin && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-mono text-amber-900">
                            PIN: {r.driverPin}
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-mono font-bold text-rose-800">
                          🚦 सीमा: {r.speedLimitKmh || 50} km/h
                        </span>
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        ड्राइवर: <strong>{r.driverName || '—'}</strong> ({r.driverPhone || '—'})
                        {r.conductorName || r.conductorPhone ? (
                          <>
                            {' · '}कंडक्टर: <strong>{r.conductorName || 'हेल्पर'}</strong> ({r.conductorPhone || '—'})
                          </>
                        ) : null}
                        {' · '}GPS पिन स्टॉप: <strong className="font-mono">{(r.stopCoords || []).length}</strong>
                      </p>
                      <p className="text-slate-500 mt-0.5 truncate">
                        स्टॉप: {(r.stops || []).join(' → ') || '—'}
                      </p>
                    </div>
                    <div className="text-right flex items-center gap-3 shrink-0">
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
                            setDriverPin(r.driverPin || '');
                            setConductorName(r.conductorName || '');
                            setConductorPhone(r.conductorPhone || '');
                            setSpeedLimitKmh(r.speedLimitKmh || 50);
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
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-extrabold text-slate-900">
                📞 {lang === 'hi'
                  ? 'मैनेजमेंट का ऑफिशियल WhatsApp नंबर (जहाँ स्टाफ की छुट्टी का संदेश जाएगा):'
                  : 'Management Official WhatsApp Number (for Staff Leave Alerts):'}
              </p>
              <p className="text-[11px] text-slate-600">
                {lang === 'hi'
                  ? 'जब भी कोई शिक्षक/स्टाफ अवकाश आवेदन डालेगा, सुपर एडमिन व एडमिन को अलर्ट दिखेगा और इस नंबर पर WhatsApp संदेश जाएगा।'
                  : 'Whenever staff submits a leave request, Super Admin & Admin see an alert banner and WhatsApp opens to this official number.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={10}
                value={coreDirectory.settings.phone || ''}
                onChange={(e) => {
                  const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                  updateCoreDirectory((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, phone: clean },
                  }));
                }}
                placeholder="10-Digit Official WhatsApp No."
                className="px-3 py-1.5 rounded-lg border border-amber-400 bg-white font-mono font-extrabold text-slate-900 text-xs w-44"
              />
              <span className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-[11px]">
                {coreDirectory.settings.phone ? `✓ ${coreDirectory.settings.phone}` : 'नंबर दर्ज करें'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveLeave} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  {editingLeaveId
                    ? 'Edit Leave Request'
                    : lang === 'hi'
                    ? 'स्टाफ / छात्र अवकाश आवेदन दर्ज करें'
                    : 'Log Staff / Student Leave Request'}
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
              {lastLoggedLeaveWaUrl && (
                <a
                  href={lastLoggedLeaveWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? '📲 मैनेजमेंट ऑफिशियल WhatsApp पर भेजें'
                      : '📲 Send to Management Official WhatsApp'}
                  </span>
                </a>
              )}
              {isTeacherUser ? (
                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? `आवेदक (लॉक): ${loggedInTeacher?.name || member?.displayName || 'शिक्षक'}`
                        : `Applicant (Locked): ${loggedInTeacher?.name || member?.displayName || 'Teacher'}`}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as 'STUDENT' | 'TEACHER')} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white">
                    <option value="TEACHER">Teacher / Staff</option>
                    <option value="STUDENT">Student</option>
                  </select>
                  <input required value={leaveName} onChange={(e) => setLeaveName(e.target.value)} placeholder="Applicant Name" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="h-9 px-2.5 text-xs font-mono border border-slate-200 rounded-lg" />
                <input type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="h-9 px-2.5 text-xs font-mono border border-slate-200 rounded-lg" />
              </div>
              <textarea rows={2} value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Reason for leave..." className="w-full p-2.5 text-xs border border-slate-200 rounded-lg" />
              <button type="submit" className="w-full py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                {editingLeaveId
                  ? 'Update Leave Request'
                  : lang === 'hi'
                  ? 'अवकाश आवेदन सबमिट करें + WhatsApp अलर्ट'
                  : 'Submit Request + Management WhatsApp Alert'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {isTeacherUser && (
                <div className="px-4 py-3 bg-indigo-50/80 border-b border-indigo-200 flex items-center gap-2.5 text-xs text-indigo-900 font-semibold">
                  <Lock className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>
                    {lang === 'hi'
                      ? 'प्राइवेसी सुरक्षित: यहाँ केवल आपके स्वयं के अवकाश आवेदन दिखाई दे रहे हैं। अन्य स्टाफ सदस्यों के अवकाश आवेदन गोपनीय रखे गए हैं।'
                      : 'Privacy Protected: Showing only your own leave applications. Other staff leave records remain confidential.'}
                  </span>
                </div>
              )}
              {visibleLeaveRequests.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isTeacherUser
                    ? lang === 'hi'
                      ? 'आपका अभी कोई अवकाश आवेदन दर्ज नहीं है।'
                      : 'You have no leave requests submitted yet.'
                    : 'No leave requests pending.'}
                </div>
              ) : (
                visibleLeaveRequests.map((lv) => {
                  const matchedTch = coreDirectory.teachers.find(
                    (tItem) =>
                      tItem.id === lv.applicantId ||
                      tItem.name.trim().toLowerCase() === lv.applicantName.trim().toLowerCase()
                  );
                  const staffPhone = lv.applicantPhone || matchedTch?.phone || '';
                  const mgmtWaMsg =
                    `🚨 *स्टाफ अवकाश आवेदन — ${coreDirectory.settings.schoolName || 'MMPS Nagora'}*\n` +
                    `👤 *आवेदक:* ${lv.applicantName} (${lv.classOrRole || lv.applicantType})\n` +
                    `📅 *दिनांक:* ${lv.fromDate} से ${lv.toDate}\n` +
                    `📝 *कारण:* ${lv.reason}\n` +
                    `📌 *स्थिति:* ${lv.status}`;
                  const staffReplyMsg =
                    `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                    `नमस्ते *${lv.applicantName}* जी,\n` +
                    `आपका दिनांक *${lv.fromDate} से ${lv.toDate}* तक का अवकाश आवेदन (${lv.reason}) प्रबंधन द्वारा *${
                      lv.status === 'APPROVED'
                        ? '✅ स्वीकृत (APPROVED)'
                        : lv.status === 'REJECTED'
                        ? '❌ अस्वीकृत (REJECTED)'
                        : '⏳ विचाराधीन (PENDING)'
                    }* किया गया है।`;
                  const canModifyThisLeave = !isTeacherUser || lv.status === 'PENDING';
                  return (
                    <div key={lv.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-900 text-sm">
                            {lv.applicantName} ({lv.applicantType})
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              lv.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : lv.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {lv.status}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5">{lv.reason}</p>
                        <p className="font-mono text-slate-500 mt-0.5">
                          {lv.fromDate} to {lv.toDate}
                          {!isTeacherUser && staffPhone ? ` • 📞 ${staffPhone}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!isTeacherUser && (
                          <>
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
                          </>
                        )}
                        <a
                          href={buildWhatsAppUrl(managementOfficialPhone, mgmtWaMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          title="Send on Management Official WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'मैनेजमेंट WhatsApp' : 'Mgmt WA'}</span>
                        </a>
                        {!isTeacherUser && staffPhone && (
                          <a
                            href={buildWhatsAppUrl(staffPhone, staffReplyMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                            title="Notify Staff on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'स्टाफ को सूचित करें' : 'Notify Staff'}</span>
                          </a>
                        )}
                        {canModifyThisLeave && (
                          <>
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
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 5: Visitor Register & Student Early-Leave Gate Pass Desk */}
      {subTab === 'visitors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!passPersonName.trim()) return;
              const pId = editingPassId || generateId('gp');
              const matchedStu = studentsData.students.find((s) => s.id === passStudentId);
              const existingCount = (academicOps.visitorGatePasses || []).length;
              const passObj: VisitorGatePassItem = {
                id: pId,
                passNo: `MMPS/GP/${new Date().getFullYear()}/${101 + existingCount}`,
                passType,
                date: todayIso(),
                inTime: passInTime.trim() || '11:30 AM',
                personName: passPersonName.trim(),
                phone: passPhone.trim(),
                studentName: matchedStu
                  ? `${matchedStu.firstName} ${matchedStu.lastName}`
                  : undefined,
                className: matchedStu
                  ? `${matchedStu.className} (${matchedStu.section})`
                  : undefined,
                relationOrDesignation: passRelation.trim() || 'Guardian / Visitor',
                purpose: passPurpose.trim() || 'Official / Guardian Visit',
                approvedBy: coreDirectory.settings.principalName || 'Principal / Office',
                status:
                  passType === 'STUDENT_EARLY_LEAVE' ? 'GATE_PASS_ISSUED' : 'ACTIVE_INSIDE',
              };
              updateAcademicOps((prev) => {
                const list = prev.visitorGatePasses || [];
                const exists = list.some((x) => x.id === pId);
                return {
                  ...prev,
                  visitorGatePasses: exists
                    ? list.map((x) => (x.id === pId ? passObj : x))
                    : [passObj, ...list],
                };
              });
              setEditingPassId(null);
              setPassPersonName('');
              setPassPhone('');
              setPassPurpose('');
            }}
            className="lg:col-span-4 bg-white border-2 border-blue-200 rounded-2xl p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0018A8]" />
                <span>
                  {editingPassId
                    ? 'गेट पास / आगंतुक अपडेट करें'
                    : 'छात्र गेट पास / आगंतुक एंट्री (Visitor & Gate Pass)'}
                </span>
              </h2>
              {editingPassId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassId(null);
                    setPassPersonName('');
                    setPassPhone('');
                    setPassPurpose('');
                  }}
                  className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                एंट्री प्रकार (Pass / Entry Type)
              </label>
              <select
                value={passType}
                onChange={(e) =>
                  setPassType(e.target.value as VisitorGatePassItem['passType'])
                }
                className="w-full h-9 px-2.5 text-xs font-extrabold border border-slate-300 rounded-lg bg-blue-50 text-[#0B1D51]"
              >
                <option value="STUDENT_EARLY_LEAVE">
                  🎫 छात्र अर्ली-लीव गेट पास (Student Early-Leave Gate Pass)
                </option>
                <option value="PARENT_VISITOR">
                  👨‍👩‍👧 अभिभावक भेंट रजिस्टर (Parent / Guardian Visit)
                </option>
                <option value="OFFICIAL_INSPECTION">
                  🏛️ शासकीय निरीक्षण / अधिकारी (Official Inspection)
                </option>
                <option value="VENDOR_GUEST">
                  Briefcase अतिथि / वेंडर (Guest / Vendor Entry)
                </option>
              </select>
            </div>

            {passType === 'STUDENT_EARLY_LEAVE' && (
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  छात्र चुनें (Select Student)
                </label>
                <select
                  value={passStudentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPassStudentId(id);
                    const stu = studentsData.students.find((s) => s.id === id);
                    if (stu) {
                      setPassPersonName(stu.fatherName || '');
                      setPassPhone(stu.guardianPhone || '');
                      setPassRelation('Father / Guardian');
                    }
                  }}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- छात्र चुनें (Select Student) --</option>
                  {studentsData.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.className}) — पिता: {s.fatherName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              required
              value={passPersonName}
              onChange={(e) => setPassPersonName(e.target.value)}
              placeholder="आगंतुक / अभिभावक का नाम (Visitor / Parent Name) *"
              className="w-full h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                value={passPhone}
                onChange={(e) => setPassPhone(e.target.value)}
                placeholder="मोबाइल नंबर (Phone)"
                className="h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <input
                value={passInTime}
                onChange={(e) => setPassInTime(e.target.value)}
                placeholder="समय (e.g. 12:15 PM)"
                className="h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <input
              value={passRelation}
              onChange={(e) => setPassRelation(e.target.value)}
              placeholder="संबंध / पद (e.g. Father, Mother, BRC Officer)"
              className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
            />

            <textarea
              rows={2}
              value={passPurpose}
              onChange={(e) => setPassPurpose(e.target.value)}
              placeholder="कारण / उद्देश्य (Reason for Gate Pass or Visit)..."
              className="w-full p-2.5 text-xs border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              {editingPassId ? '✓ गेट पास अपडेट करें' : '🎫 गेट पास / आगंतुक एंट्री जारी करें'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border-2 border-blue-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white flex items-center justify-between">
              <span className="text-sm font-black">
                जारी गेट पास एवं आगंतुक रजिस्टर ({(academicOps.visitorGatePasses || []).length})
              </span>
            </div>
            {(academicOps.visitorGatePasses || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                अभी कोई गेट पास या आगंतुक एंट्री दर्ज नहीं है। बाईं ओर से छात्र अर्ली-लीव गेट पास या विज़िटर एंट्री जारी करें।
              </div>
            ) : (
              (academicOps.visitorGatePasses || []).map((gp) => (
                <div
                  key={gp.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <span className="font-mono font-black text-[#D90429]">{gp.passNo}</span>
                      <span>·</span>
                      <span className="font-bold text-[#0018A8]">{gp.passType}</span>
                      <span>·</span>
                      <span className="font-mono text-slate-600">
                        {formatDateDMY(gp.date)} ({gp.inTime})
                      </span>
                    </div>
                    <p className="text-sm font-black text-slate-900">
                      {gp.personName} ({gp.relationOrDesignation}) · 📞{' '}
                      <span className="font-mono">{gp.phone || '—'}</span>
                    </p>
                    {gp.studentName && (
                      <p className="text-xs font-extrabold text-[#0B1D51]">
                        👨‍🎓 छात्र: {gp.studentName} — {gp.className}
                      </p>
                    )}
                    <p className="text-xs text-slate-600">उद्देश्य: {gp.purpose}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Gate Pass ${gp.passNo}</title><style>@page{size:A5 landscape;margin:6mm;}body{font-family:Arial,sans-serif;margin:0;padding:8px;color:#0f172a;}.card{border:3px double #0B1D51;border-radius:12px;padding:14px;}</style></head><body><div class="card"><div style="display:flex;align-items:center;justify-content:center;gap:14px;border-bottom:2px solid #0018A8;padding-bottom:10px;margin-bottom:10px;"><img src="${roundDocLogo}" style="width:64px;height:64px;border-radius:50%;object-fit:contain;border:2px solid #f59e0b;"/><img src="${DEFAULT_SCHOOL_CREST}" style="height:76px;width:82%;max-width:520px;object-fit:fill;"/></div><div style="text-align:center;margin-bottom:10px;"><span style="background:#D90429;color:#fff;padding:4px 16px;border-radius:6px;font-weight:900;font-size:14px;">विद्यालय गेट पास / OFFICIAL GATE PASS (${gp.passNo})</span></div><table style="width:100%;border-collapse:collapse;font-size:13px;"><tr><td style="padding:6px;border:1px solid #cbd5e1;"><strong>दिनांक व समय:</strong> ${formatDateDMY(gp.date)} · ${gp.inTime}</td><td style="padding:6px;border:1px solid #cbd5e1;"><strong>प्रकार:</strong> ${gp.passType}</td></tr>${gp.studentName ? `<tr><td style="padding:6px;border:1px solid #cbd5e1;"><strong>विद्यार्थी का नाम:</strong> ${gp.studentName}</td><td style="padding:6px;border:1px solid #cbd5e1;"><strong>कक्षा:</strong> ${gp.className}</td></tr>` : ''}<tr><td style="padding:6px;border:1px solid #cbd5e1;"><strong>अभिभावक / आगंतुक:</strong> ${gp.personName} (${gp.relationOrDesignation})</td><td style="padding:6px;border:1px solid #cbd5e1;"><strong>मोबाइल:</strong> ${gp.phone || '—'}</td></tr><tr><td colspan="2" style="padding:6px;border:1px solid #cbd5e1;"><strong>कारण / विवरण:</strong> ${gp.purpose}</td></tr></table><div style="display:flex;justify-content:space-between;margin-top:28px;font-size:12px;font-weight:bold;"><span>अभिभावक / आगंतुक हस्ताक्षर</span><span>सुरक्षा गार्ड (Gate Keeper)</span><span>प्राचार्य हस्ताक्षर एवं सील</span></div></div><script>window.onload=function(){window.print();}</script></body></html>`;
                        const iframe = document.createElement('iframe');
                        iframe.style.position = 'fixed';
                        iframe.style.width = '0';
                        iframe.style.height = '0';
                        iframe.style.border = '0';
                        document.body.appendChild(iframe);
                        const doc = iframe.contentWindow?.document;
                        if (doc) {
                          doc.open();
                          doc.write(html);
                          doc.close();
                        }
                        setTimeout(() => iframe.remove(), 15000);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>प्रिंट गेट पास</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAcademicOps((prev) => ({
                          ...prev,
                          visitorGatePasses: (prev.visitorGatePasses || []).filter(
                            (x) => x.id !== gp.id
                          ),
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

      {/* SubTab 6: School Inventory, Furniture & Asset Register */}
      {subTab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!assetName.trim()) return;
              const aId = editingAssetId || generateId('ast');
              const existingCount = (academicOps.inventoryAssets || []).length;
              const item: InventoryAssetItem = {
                id: aId,
                itemCode: assetCode.trim() || `AST-${101 + existingCount}`,
                itemName: assetName.trim(),
                category: assetCat,
                quantity: Number(assetQty) || 1,
                unit: assetUnit.trim() || 'Nos',
                roomOrLocation: assetRoom.trim() || 'School Campus',
                condition: assetCondition,
                unitPrice: Number(assetPrice) || 0,
                lastUpdated: todayIso(),
              };
              updateAcademicOps((prev) => {
                const list = prev.inventoryAssets || [];
                const exists = list.some((x) => x.id === aId);
                return {
                  ...prev,
                  inventoryAssets: exists
                    ? list.map((x) => (x.id === aId ? item : x))
                    : [item, ...list],
                };
              });
              setEditingAssetId(null);
              setAssetCode('');
              setAssetName('');
            }}
            className="lg:col-span-4 bg-white border-2 border-purple-200 rounded-2xl p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                <Package className="w-4 h-4 text-purple-700" />
                <span>
                  {editingAssetId
                    ? 'स्टॉक / संपत्ति अपडेट करें'
                    : 'स्टॉक व संपत्ति जोड़ें (Add School Asset)'}
                </span>
              </h2>
              {editingAssetId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssetId(null);
                    setAssetCode('');
                    setAssetName('');
                  }}
                  className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={assetCat}
                onChange={(e) =>
                  setAssetCat(e.target.value as InventoryAssetItem['category'])
                }
                className="h-9 px-2.5 text-xs font-extrabold border border-slate-300 rounded-lg bg-purple-50 text-[#0B1D51]"
              >
                <option value="FURNITURE">🪑 फर्नीचर व डेस्क (Furniture)</option>
                <option value="COMPUTER_IT">💻 कंप्यूटर व IT (Computers)</option>
                <option value="LAB_EQUIPMENT">🔬 लैब उपकरण (Science Lab)</option>
                <option value="SPORTS">🏏 खेल सामग्री (Sports Kit)</option>
                <option value="STATIONERY">📚 स्टेशनरी व रजिस्टर</option>
                <option value="ELECTRICAL">💡 पंखे, कूलर व CCTV</option>
              </select>
              <input
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="Code (Auto AST-101)"
                className="h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <input
              required
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="सामग्री का नाम (e.g. Dual Iron Desk Bench / Smart TV) *"
              className="w-full h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg"
            />

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">संख्या (Qty)</label>
                <input
                  type="number"
                  min={0}
                  value={assetQty}
                  onChange={(e) => setAssetQty(Number(e.target.value))}
                  className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">इकाई (Unit)</label>
                <input
                  value={assetUnit}
                  onChange={(e) => setAssetUnit(e.target.value)}
                  placeholder="Nos / Sets"
                  className="w-full h-9 px-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">दर ₹ (Unit ₹)</label>
                <input
                  type="number"
                  min={0}
                  value={assetPrice}
                  onChange={(e) => setAssetPrice(Number(e.target.value))}
                  className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={assetRoom}
                onChange={(e) => setAssetRoom(e.target.value)}
                placeholder="कक्ष / स्थान (Room No)"
                className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
              />
              <select
                value={assetCondition}
                onChange={(e) =>
                  setAssetCondition(e.target.value as InventoryAssetItem['condition'])
                }
                className="h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
              >
                <option value="GOOD">✅ उत्तम स्थिति (Good)</option>
                <option value="NEEDS_REPAIR">🛠️ मरम्मत आवश्यक (Needs Repair)</option>
                <option value="LOW_STOCK">⚠️ कम स्टॉक (Low Stock)</option>
                <option value="DAMAGED">❌ खराब (Damaged)</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-800 via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              {editingAssetId ? '✓ स्टॉक आइटम अपडेट करें' : '+ स्टॉक रजिस्टर में जोड़ें'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border-2 border-purple-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1D51] to-purple-900 text-white flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-black">
                विद्यालय स्टॉक एवं संपत्ति रजिस्टर ({(academicOps.inventoryAssets || []).length} Items)
              </span>
              <span className="font-mono text-xs font-extrabold text-amber-300">
                कुल अनुमानित मूल्य:{' '}
                {formatCurrency(
                  (academicOps.inventoryAssets || []).reduce(
                    (sum, a) => sum + (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0),
                    0
                  )
                )}
              </span>
            </div>

            {(academicOps.inventoryAssets || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                अभी स्टॉक रजिस्टर खाली है। बाईं ओर से स्कूल के फर्नीचर, डेस्क, कंप्यूटर व अन्य संपत्ति का विवरण दर्ज करें।
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-2.5 px-4">कोड व नाम</th>
                    <th className="py-2.5 px-3">कक्ष / श्रेणी</th>
                    <th className="py-2.5 px-3 text-right">संख्या (Qty)</th>
                    <th className="py-2.5 px-3 text-right">कुल मूल्य</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(academicOps.inventoryAssets || []).map((ast) => (
                    <tr key={ast.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <span className="font-mono text-[11px] text-purple-700 font-bold">
                          {ast.itemCode}
                        </span>{' '}
                        · <strong className="text-slate-900">{ast.itemName}</strong>
                        <div className="text-[11px] text-slate-500">स्थिति: {ast.condition}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div>{ast.roomOrLocation}</div>
                        <div className="text-[11px] text-slate-500">{ast.category}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {ast.quantity} {ast.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                        {formatCurrency((Number(ast.quantity) || 0) * (Number(ast.unitPrice) || 0))}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAssetId(ast.id);
                              setAssetCode(ast.itemCode);
                              setAssetName(ast.itemName);
                              setAssetCat(ast.category);
                              setAssetQty(ast.quantity);
                              setAssetUnit(ast.unit);
                              setAssetRoom(ast.roomOrLocation);
                              setAssetCondition(ast.condition);
                              setAssetPrice(ast.unitPrice || 0);
                            }}
                            className="p-1 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAcademicOps((prev) => ({
                                ...prev,
                                inventoryAssets: (prev.inventoryAssets || []).filter(
                                  (x) => x.id !== ast.id
                                ),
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
            )}
          </div>
        </div>
      )}
    </div>
  );
};
