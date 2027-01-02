import React, { useState } from 'react';
import { ShieldCheck, RefreshCw, Plus, Trash2, Camera, KeyRound, Download, Upload, AlertTriangle, CheckCircle2, Edit2, Save, RotateCcw, Globe, Copy, ExternalLink, Check, Layers, Eye, EyeOff, IndianRupee, Database, Zap, Building2, BookOpen } from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { SetupMigrationGuidePanel } from './SetupMigrationGuidePanel';
import { UserManualPdfModal } from '../manual/UserManualPdfModal';
import {
  ActiveTab,
  DEFAULT_PORTAL_PASSWORD,
  DEFAULT_PORTAL_PERMISSIONS,
  PortalSelfServicePermissions,
  UserRole,
} from '../../types/erp';
import { sanitizeMobile10 } from '../../lib/validationUtils';
import { getLinkedSiblingsForStudent, getPrimarySiblingMobile } from '../../lib/siblingUtils';
import { formatStudentOptionLabel } from '../../lib/studentDisplayUtils';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { SHARED_APP_URL, SUPER_ADMIN_EMAIL } from '../../lib/firebase';
import { ROW_TABLES_GRANT_SQL, ROW_TABLES_SETUP_SQL } from '../../lib/supabaseRowTables';
import { MODULE_SUB_MENUS } from '../Layout';
import { STUDENT_SUB_MENUS } from '../portals/StudentPortalView';

const ALL_MODULES = [
  'dashboard',
  'smart_hub',
  'website',
  'promotion',
  'students',
  'attendance',
  'finance',
  'accounts',
  'exams',
  'faculty',
  'academics',
  'operations',
  'documents',
  'udise_plus',
  'mp_registers',
  'reports',
  'settings',
  'admin',
];

const ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'ACCOUNTANT', 'CLERK'];

const STUDENT_PANEL_PERMISSIONS = [
  { id: 'student_overview', labelHi: '1. प्रोफ़ाइल व डिजिटल ID कार्ड', labelEn: '1. Profile & ID Card' },
  { id: 'student_attendance', labelHi: '2. उपस्थिति व प्रतिशत (%)', labelEn: '2. Attendance & %' },
  { id: 'student_fees', labelHi: '3. फीस रिकॉर्ड व रसीदें', labelEn: '3. Fee Record & Receipts' },
  { id: 'student_admit_card', labelHi: '4. परीक्षा प्रवेश पत्र (Admit Card)', labelEn: '4. Exam Admit Card' },
  { id: 'student_report_card', labelHi: '5. प्रगति पत्रक (Report Card)', labelEn: '5. Report Card / Result' },
  { id: 'student_homework', labelHi: '6. गृहकार्य, समय-सारणी व अवकाश', labelEn: '6. Homework, Timetable & Leave' },
  { id: 'student_bus_tracking', labelHi: '7. लाइव बस ट्रैकिंग (Live Bus GPS)', labelEn: '7. Live Bus GPS Tracking' },
];

export const AdminCenterView: React.FC = () => {
  const {
    userRole,
    activeSchoolId,
    schoolsRegistry,
    switchActiveSchool,
    isMasterOwner,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    authorizedEmails,
    mediaCache,
    lastSyncedAt,
    cloudBackups,
    cloudBackupLoading,
    atomicLedgerStats,
    createCloudDailyBackupNow,
    restoreCloudDailyBackup,
    refreshCloudBackupsList,
    rowTablesStatus,
    rowTablesMigrating,
    refreshRowTablesStatus,
    restoreFullPcBackup,
    updateCoreDirectory,
    updateStudentsData,
    updateFinanceData,
    updateAcademicOps,
    updateAccessControl,
    uploadMediaPhoto,
    addAuthorizedEmail,
    toggleAuthorizedEmail,
    updateAuthorizedEmailRole,
    removeAuthorizedEmail,
    resetSuperAdminPin,
    forceFullSync,
  } = useErp();

  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('TEACHER');
  const [syncingNow, setSyncingNow] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingDocLogo, setUploadingDocLogo] = useState(false);
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editEmailAddress, setEditEmailAddress] = useState('');
  const [editEmailName, setEditEmailName] = useState('');
  const [editEmailRole, setEditEmailRole] = useState<UserRole>('TEACHER');
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [confirmRestoreDate, setConfirmRestoreDate] = useState<string | null>(null);
  const [cloudVaultNotice, setCloudVaultNotice] = useState<string | null>(null);
  const [copiedRowSql, setCopiedRowSql] = useState(false);
  const [showRowSqlBox, setShowRowSqlBox] = useState(false);
  const [rowUpgradeNotice, setRowUpgradeNotice] = useState<string | null>(null);
  const [checkingRowTables, setCheckingRowTables] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState(coreDirectory.settings);
  const [permissionsDraft, setPermissionsDraft] = useState<Record<UserRole, string[]>>(
    accessControl.permissions
  );
  const [permissionsDirty, setPermissionsDirty] = useState(false);
  const [permissionsSavedMsg, setPermissionsSavedMsg] = useState<string | null>(null);
  const [selectedStaffSubMenuRole, setSelectedStaffSubMenuRole] = useState<UserRole>('TEACHER');

  React.useEffect(() => {
    if (!permissionsDirty) {
      setPermissionsDraft(accessControl.permissions);
    }
  }, [accessControl.permissions, permissionsDirty]);

  // Super Admin PIN Reset state
  const [newAdminPin, setNewAdminPin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState<string | null>(null);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [portalPermNotice, setPortalPermNotice] = useState<string | null>(null);
  const [salaryVisNotice, setSalaryVisNotice] = useState<string | null>(null);
  const [salaryVisSearch, setSalaryVisSearch] = useState('');
  const [showSyncConfirm, setShowSyncConfirm] = useState(false);
  const [credSyncNotice, setCredSyncNotice] = useState<string | null>(null);
  const [guideOpenTrigger, setGuideOpenTrigger] = useState(0);
  const [userManualModalOpen, setUserManualModalOpen] = useState(false);

  const isSuperAdmin = userRole === 'SUPER_ADMIN';
  const portalPerms: PortalSelfServicePermissions = {
    ...DEFAULT_PORTAL_PERMISSIONS,
    ...(accessControl.portalPermissions || {}),
  };

  const handleTogglePortalPermission = (key: keyof PortalSelfServicePermissions) => {
    if (!isSuperAdmin) return;
    const nextVal = !portalPerms[key];
    updateAccessControl((prev) => ({
      ...prev,
      portalPermissions: {
        ...DEFAULT_PORTAL_PERMISSIONS,
        ...(prev.portalPermissions || {}),
        [key]: nextVal,
      },
      updatedAt: new Date().toISOString(),
    }));
    setPortalPermNotice(
      nextVal
        ? '✅ अनुमति चालू (Allowed) कर दी गई है और क्लाउड पर सेव हो गई है।'
        : '🔒 अनुमति बंद (Disallowed) कर दी गई है और क्लाउड पर सेव हो गई है।'
    );
    setTimeout(() => setPortalPermNotice(null), 4000);
  };

  const handleToggleTeacherSalaryVisibility = (teacherId: string) => {
    const target = coreDirectory.teachers.find((t) => t.id === teacherId);
    if (!target) return;
    const nextShow = target.showSalaryInPortal === false;
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacherId ? { ...t, showSalaryInPortal: nextShow } : t
      ),
    }));
    setSalaryVisNotice(
      nextShow
        ? `👁️ ${target.name} का वेतन अब Teacher Portal पर दिखेगा (Show)।`
        : `🙈 ${target.name} का वेतन Teacher Portal से छिपा दिया गया है (Hidden)।`
    );
    setTimeout(() => setSalaryVisNotice(null), 4000);
  };

  const handleBulkTeacherSalaryVisibility = (show: boolean) => {
    if (coreDirectory.teachers.length === 0) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => ({ ...t, showSalaryInPortal: show })),
    }));
    setSalaryVisNotice(
      show
        ? `👁️ सभी ${coreDirectory.teachers.length} स्टाफ का वेतन Teacher Portal पर दिखाने के लिए चालू कर दिया गया है।`
        : `🙈 सभी ${coreDirectory.teachers.length} स्टाफ का वेतन Teacher Portal से छिपा दिया गया है।`
    );
    setTimeout(() => setSalaryVisNotice(null), 4000);
  };
  const [customDomainInput, setCustomDomainInput] = useState('https://www.mmpsnagora.in');

  // Credential Edit / Create state
  const [credSearch, setCredSearch] = useState('');
  const [editingCredId, setEditingCredId] = useState<string | null>(null);
  const [editCredName, setEditCredName] = useState('');
  const [editCredUsername, setEditCredUsername] = useState('');
  const [editCredPassword, setEditCredPassword] = useState('');
  const [editCredRoleOrClass, setEditCredRoleOrClass] = useState('');
  const [showAddCred, setShowAddCred] = useState(false);
  const [newCredEntityType, setNewCredEntityType] = useState<'TEACHER' | 'STUDENT'>('STUDENT');
  const [newCredEntityId, setNewCredEntityId] = useState('');
  const [newCredName, setNewCredName] = useState('');
  const [newCredUsername, setNewCredUsername] = useState('');
  const [newCredPassword, setNewCredPassword] = useState('');
  const [newCredRoleOrClass, setNewCredRoleOrClass] = useState('Student');

  if (userRole !== 'SUPER_ADMIN') {
    return (
      <div className="max-w-lg mx-auto bg-white border border-red-200 rounded-xl p-8 text-center">
        <h2 className="text-base font-bold text-slate-900">Super Admin Access Required</h2>
        <p className="text-xs text-slate-600 mt-2">
          Only the school owner ({SUPER_ADMIN_EMAIL}) can access the Super Admin Control Center.
        </p>
      </div>
    );
  }

  const handleAddAuthorizedEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    await addAuthorizedEmail(newEmail, newRole, newDisplayName);
    setNewEmail('');
    setNewDisplayName('');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'mmps_logo', file);
      setSettingsDraft((prev) => ({ ...prev, logoPath: uri }));
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, logoPath: uri },
      }));
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDocumentLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDocLogo(true);
    try {
      const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_document_logo', file);
      setSettingsDraft((prev) => ({ ...prev, documentLogoPath: uri }));
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, documentLogoPath: uri },
      }));
    } finally {
      setUploadingDocLogo(false);
    }
  };

  const handlePrincipalSealUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_principal_seal', file);
    setSettingsDraft((prev) => ({ ...prev, principalSealPath: uri }));
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, principalSealPath: uri },
    }));
  };

  const handlePrincipalSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uri = await uploadMediaPhoto('SCHOOL_LOGO', 'school_principal_signature', file);
    setSettingsDraft((prev) => ({ ...prev, principalSignaturePath: uri }));
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: { ...prev.settings, principalSignaturePath: uri },
    }));
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: settingsDraft,
    }));
  };

  const togglePermission = (role: UserRole, modId: string) => {
    if (role === 'SUPER_ADMIN') return;
    setPermissionsSavedMsg(null);
    setPermissionsDirty(true);
    setPermissionsDraft((prev) => {
      const fallbackDefault =
        role === 'STUDENT'
          ? STUDENT_PANEL_PERMISSIONS.map((p) => p.id)
          : [];
      const current =
        Array.isArray(prev[role]) && prev[role].length > 0
          ? prev[role]
          : fallbackDefault;
      const exists = current.includes(modId);
      const nextList = exists ? current.filter((x) => x !== modId) : [...current, modId];
      return {
        ...prev,
        [role]: nextList,
      };
    });
  };

  // Toggle an individual sub-menu inside a Main Menu (using !sub:<menuId>:<subId> exclusion token)
  const toggleSubMenuPermission = (role: UserRole, parentMenuId: string, subMenuId: string) => {
    if (role === 'SUPER_ADMIN') return;
    const exclusionToken = `!sub:${parentMenuId}:${subMenuId}`;
    setPermissionsSavedMsg(null);
    setPermissionsDirty(true);
    setPermissionsDraft((prev) => {
      const fallbackDefault =
        role === 'STUDENT'
          ? STUDENT_PANEL_PERMISSIONS.map((p) => p.id)
          : ['dashboard', 'attendance', 'exams', 'academics', 'operations'];
      const current =
        Array.isArray(prev[role]) && prev[role].length > 0
          ? prev[role]
          : fallbackDefault;
      const isExcluded = current.includes(exclusionToken);
      let nextList = isExcluded
        ? current.filter((x) => x !== exclusionToken)
        : [...current, exclusionToken];
      // If enabling a sub-menu, ensure the parent menu itself is also enabled
      if (isExcluded && !nextList.includes(parentMenuId)) {
        nextList = [...nextList, parentMenuId];
      }
      return {
        ...prev,
        [role]: nextList,
      };
    });
  };

  const applyRolePreset = (role: UserRole, presetList: string[]) => {
    if (role === 'SUPER_ADMIN') return;
    setPermissionsSavedMsg(null);
    setPermissionsDirty(true);
    setPermissionsDraft((prev) => ({
      ...prev,
      [role]: presetList,
    }));
  };

  const handleSavePermissions = () => {
    updateAccessControl((prev) => ({
      ...prev,
      permissions: permissionsDraft,
    }));
    setPermissionsDirty(false);
    setPermissionsSavedMsg('✓ रोल, मेनू और सब-मेनू अनुमतियाँ सफलतापूर्वक सहेज ली गई हैं! (Menu & Sub-Menu Permissions Saved)');
  };

  const handleResetPermissionsDraft = () => {
    setPermissionsDraft(accessControl.permissions);
    setPermissionsDirty(false);
    setPermissionsSavedMsg(null);
  };

  const handleGenerateStudentCredentials = () => {
    updateAccessControl((prev) => {
      const existingIds = new Set(prev.credentials.map((c) => c.entityId));
      const newCreds = studentsData.students
        .filter((s) => !existingIds.has(s.id))
        .map((s) => {
          const mob10 = sanitizeMobile10(s.guardianPhone);
          return {
            id: generateId('cred'),
            entityType: 'STUDENT' as const,
            entityId: s.id,
            name: `${s.firstName} ${s.lastName}`.trim(),
            username: mob10.length === 10 ? mob10 : s.admissionNo || `STU${s.id.slice(-4)}`,
            password: DEFAULT_PORTAL_PASSWORD,
            roleOrClass: `${s.className}-${s.section}`,
            isActive: true,
            updatedAt: new Date().toISOString(),
          };
        });
      return {
        ...prev,
        credentials: [...prev.credentials, ...newCreds],
      };
    });
    setCredSyncNotice(
      `✅ नए विद्यार्थियों के लॉगिन (Mobile No. + ${DEFAULT_PORTAL_PASSWORD}) जनरेट हो गए हैं।`
    );
    setTimeout(() => setCredSyncNotice(null), 5000);
  };

  const handleGenerateTeacherCredentials = () => {
    updateAccessControl((prev) => {
      const existingIds = new Set(prev.credentials.map((c) => c.entityId));
      const newCreds = coreDirectory.teachers
        .filter((tItem) => !existingIds.has(tItem.id))
        .map((tItem, idx) => {
          const mob10 = sanitizeMobile10(tItem.phone);
          return {
            id: generateId('cred'),
            entityType: 'TEACHER' as const,
            entityId: tItem.id,
            name: tItem.name,
            username:
              mob10.length === 10
                ? mob10
                : tItem.loginUsername || tItem.employeeId || `TCH${101 + idx}`,
            password: tItem.loginPassword || DEFAULT_PORTAL_PASSWORD,
            roleOrClass: tItem.designation || 'TEACHER',
            isActive: true,
            updatedAt: new Date().toISOString(),
          };
        });
      return {
        ...prev,
        credentials: [...prev.credentials, ...newCreds],
      };
    });
    setCredSyncNotice(
      `✅ नए शिक्षकों के लॉगिन (Mobile No. + ${DEFAULT_PORTAL_PASSWORD}) जनरेट हो गए हैं।`
    );
    setTimeout(() => setCredSyncNotice(null), 5000);
  };

  const handleSyncAllLoginsToMobileDefault = (resetCustomPasswords: boolean) => {
    if (!isSuperAdmin && userRole !== 'ADMIN') return;
    const isLegacyOrDefault = (pwd?: string) => {
      if (!pwd || !pwd.trim()) return true;
      const t = pwd.trim();
      return t === DEFAULT_PORTAL_PASSWORD || /^MMPS@\d{4}$/i.test(t);
    };

    const nowIso = new Date().toISOString();
    let updatedCount = 0;

    updateAccessControl((prev) => {
      const byEntity = new Map(prev.credentials.map((c) => [c.entityId, c]));
      const nextList = [...prev.credentials];

      const upsertCred = (
        entityType: 'STUDENT' | 'TEACHER',
        entityId: string,
        name: string,
        mobileRaw: string | undefined,
        fallbackUser: string,
        roleOrClass: string
      ) => {
        const mob10 = sanitizeMobile10(mobileRaw || '');
        const targetUsername = mob10.length === 10 ? mob10 : fallbackUser;
        const existing = byEntity.get(entityId);
        const keepExistingPwd =
          !resetCustomPasswords && existing?.password && !isLegacyOrDefault(existing.password);
        const targetPassword = keepExistingPwd ? existing.password : DEFAULT_PORTAL_PASSWORD;

        if (existing) {
          const idx = nextList.findIndex((c) => c.id === existing.id);
          if (idx >= 0) {
            nextList[idx] = {
              ...existing,
              name,
              username: targetUsername,
              password: targetPassword,
              roleOrClass,
              isActive: true,
              updatedAt: nowIso,
            };
          }
        } else {
          nextList.push({
            id: generateId('cred'),
            entityType,
            entityId,
            name,
            username: targetUsername,
            password: targetPassword,
            roleOrClass,
            isActive: true,
            updatedAt: nowIso,
          });
        }
        updatedCount += 1;
      };

      studentsData.students.forEach((s) => {
        if (s.status === 'INACTIVE') return;
        const sibs = getLinkedSiblingsForStudent(s, studentsData.students);
        const primaryMob = getPrimarySiblingMobile(s, sibs) || s.guardianPhone;
        upsertCred(
          'STUDENT',
          s.id,
          `${s.firstName} ${s.lastName}`.trim(),
          primaryMob,
          s.admissionNo || `STU${s.id.slice(-4)}`,
          `${s.className}-${s.section}`
        );
      });

      coreDirectory.teachers.forEach((tItem, idx) => {
        if (tItem.isActive === false) return;
        upsertCred(
          'TEACHER',
          tItem.id,
          tItem.name,
          tItem.phone,
          tItem.employeeId || `TCH${101 + idx}`,
          tItem.designation || 'TEACHER'
        );
      });

      return { ...prev, credentials: nextList, updatedAt: nowIso };
    });

    // Keep teacher directory loginUsername & loginPassword in sync
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((tItem, idx) => {
        const mob10 = sanitizeMobile10(tItem.phone);
        const keepPwd =
          !resetCustomPasswords &&
          tItem.loginPassword &&
          !isLegacyOrDefault(tItem.loginPassword);
        return {
          ...tItem,
          loginUsername: mob10.length === 10 ? mob10 : tItem.employeeId || `TCH${101 + idx}`,
          loginPassword: keepPwd ? tItem.loginPassword : DEFAULT_PORTAL_PASSWORD,
        };
      }),
    }));

    setShowSyncConfirm(false);
    setCredSyncNotice(
      `✅ कुल ${updatedCount} छात्र व शिक्षक लॉगिन को रजिस्टर्ड मोबाइल नंबर + डिफ़ॉल्ट पासवर्ड (${DEFAULT_PORTAL_PASSWORD}) पर अपडेट कर दिया गया है!`
    );
    setTimeout(() => setCredSyncNotice(null), 6000);
  };

  const handleForceSync = async () => {
    setSyncingNow(true);
    try {
      await forceFullSync();
    } finally {
      setSyncingNow(false);
    }
  };

  const handleDownloadFullBackup = () => {
    const backupPayload = {
      schoolId: 'mmps_nagora',
      exportedAt: new Date().toISOString(),
      coreDirectory,
      studentsData,
      financeData,
      academicOps,
      accessControl,
    };
    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MMPS_Nagora_ERP_Full_Backup_${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Full school backup (.json) downloaded to your computer successfully.');
  };

  const handleRestoreFromBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ok = await restoreFullPcBackup(file);
      if (ok) {
        setBackupMessage('Backup file restored and saved permanently to Cloud & all Universal Ledgers.');
      } else {
        setBackupMessage('Invalid backup JSON file.');
      }
    } catch {
      setBackupMessage('Invalid backup JSON file.');
    }
    e.target.value = '';
  };

  const handleClearDummyData = () => {
    if (resetConfirmText.trim().toUpperCase() !== 'CLEAR') return;
    // Clear students, fee receipts, expenses, salaries, exams, attendance, teachers, notices, homework
    // while keeping School Settings, Sessions, Classes, Sections, Subjects, and Permissions intact
    updateStudentsData(() => ({
      students: [],
      studentRouteMap: {},
      studentCustomFees: {},
    }));
    updateFinanceData((prev) => ({
      ...prev,
      feeRecords: [],
      expenses: [],
      salaries: [],
    }));
    updateAcademicOps(() => ({
      exams: [],
      examSchedules: [],
      examAttendance: [],
      examMarks: [],
      studentAttendance: [],
      teacherAttendance: [],
      timetableEntries: [],
      leaveRequests: [],
      libraryBooks: [],
      libraryIssues: [],
    }));
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: [],
      notices: [],
      homework: [],
      transportRoutes: [],
    }));
    updateAccessControl((prev) => ({
      ...prev,
      credentials: [],
    }));
    setResetConfirmText('');
    setBackupMessage('All dummy records cleared! School profile, classes, sections & subjects are ready for original data import.');
  };

  const schoolLogo = resolveMediaUri(
    settingsDraft.logoPath || coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );
  const documentLogo = resolveDocumentLogo(
    {
      ...coreDirectory.settings,
      documentLogoPath:
        settingsDraft.documentLogoPath ?? coreDirectory.settings.documentLogoPath,
    },
    mediaCache
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#1E1B4B] to-[#D90429] text-white rounded-2xl p-5 shadow-md border border-indigo-950/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-1">
            Royal Super Admin Security · Two-Way Mobile &amp; Web Cloud Sync
          </span>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-300" />
            <span>Super Admin Control Center</span>
          </h1>
          <p className="text-xs text-indigo-100 mt-0.5">
            Authorized Google Emails for Mobile &amp; Desktop, Role Permissions Matrix, Credentials &amp; School Profile
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Active School Selector (Moved from ERP Top Bar into Super Admin Module) */}
          {(isMasterOwner || schoolsRegistry.length >= 1) && (
            <div className="inline-flex items-center gap-2 bg-white/15 border border-amber-300/60 rounded-xl px-3 py-1.5 backdrop-blur-xs">
              <Building2 className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="flex flex-col leading-tight">
                <span className="text-[9.5px] font-bold text-amber-200 uppercase tracking-wider">
                  सक्रिय विद्यालय (Select School)
                </span>
                <select
                  value={activeSchoolId}
                  onChange={(e) => void switchActiveSchool(e.target.value)}
                  aria-label="Switch Active School"
                  className="text-xs font-extrabold text-white bg-transparent focus:outline-none cursor-pointer max-w-[230px] truncate [&>option]:text-slate-900"
                >
                  {schoolsRegistry.map((sch, idx) => (
                    <option key={sch.id} value={sch.id}>
                      #{idx + 1} {sch.schoolName} ({sch.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setGuideOpenTrigger((n) => n + 1);
              setTimeout(() => {
                document
                  .getElementById('mmps-setup-migration-guide')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 40);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Setup &amp; Migration Guide</span>
          </button>

          <button
            type="button"
            onClick={handleForceSync}
            disabled={syncingNow}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
            <span>{syncingNow ? 'Pushing All Modules...' : 'Force Full Sync'}</span>
          </button>
        </div>
      </div>

      {/* 0. LIVE HTTPS DOMAIN & AUTO-UPDATE CONNECTOR */}
      <div className="bg-gradient-to-br from-emerald-50 via-white to-blue-50 border-2 border-emerald-400 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider mb-1">
              LIVE HTTPS CLOUD DEPLOYMENT · REAL-TIME AUTO-UPDATE
            </span>
            <h2 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-600" />
              <span>
                🌐 लाइव HTTPS डोमेन एवं ऑटो-अपडेट सेंटर (Live https:// Domain &amp; Instant Sync)
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              यहाँ से आप जो भी डेटा (छात्र, फीस, अटेंडेंस, रिजल्ट, नोटिस) या नया सॉफ्टवेयर अपडेट करेंगे, वह सीधा आपके लाइव <strong>https://</strong> लिंक और कस्टम डोमेन पर अपने-आप अपडेट हो जाएगा!
            </p>
          </div>
          <a
            href={SHARED_APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md"
          >
            <ExternalLink className="w-4 h-4" />
            <span>लाइव https:// सॉफ्टवेयर खोलें (Open Live ERP)</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Box A: Ready Live HTTPS Google Cloud URL */}
          <div className="lg:col-span-6 bg-white border border-emerald-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-800">
                1. आपका चालू ऑफिशियल Live HTTPS लिंक (₹0 में आजीवन चालू):
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                SSL HTTPS ACTIVE 🔒
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={SHARED_APP_URL}
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs font-bold text-[#0018A8]"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(SHARED_APP_URL);
                  setCopiedLiveUrl(true);
                  setTimeout(() => setCopiedLiveUrl(false), 2500);
                }}
                className="h-9 px-3 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedLiveUrl ? <Check className="w-3.5 h-3.5 text-amber-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLiveUrl ? 'Copied ✓' : 'Copy Link'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • <strong>डेटा ऑटो-अपडेट:</strong> आप यहाँ जो भी फीस रसीद, छात्र, अटेंडेंस या रिजल्ट सेव करते हैं, वह Google Cloud Firestore के ज़रिए <strong>1 सेकंड में</strong> इस लिंक पर अपने-आप अपडेट हो जाता है।<br />
              • <strong>नया फ़ीचर ऑटो-अपडेट:</strong> जब भी आप यहाँ सॉफ्टवेयर में कोई नया मॉड्यूल या डिज़ाइन बनवाएँ, बस ऊपर दाईं ओर <strong>&ldquo;Share / Deploy App&rdquo;</strong> बटन दबाएँ — नया अपडेट तुरंत इस लाइव लिंक पर चला जाएगा!
            </p>
          </div>

          {/* Box B: Custom Domain (https://www.mmpsnagora.in) 1-File Auto-Sync Bridge */}
          <div className="lg:col-span-6 bg-white border border-blue-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#0B1D51]">
                2. अपने खुद के डोमेन (जैसे https://mmpsnagora.in) से जोड़ें — ऑटो-अपडेट के साथ:
              </span>
              <span className="px-2 py-0.5 rounded bg-blue-100 text-[#0018A8] text-[10px] font-black">
                1-TIME UPLOAD ONLY
              </span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={customDomainInput}
                onChange={(e) => setCustomDomainInput(e.target.value)}
                placeholder="https://www.mmpsnagora.in"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = '/api/download-standalone-html';
                  a.download = 'index.html';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
                className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>फुल वेबसाइट index.html डाउनलोड करें</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • <strong>तुरंत अपडेट (Netlify):</strong> नई <strong>index.html</strong> डाउनलोड कर Netlify पर अपलोड करते ही नया Atomic Sync व Auto-Backup फ़िक्स <strong>{customDomainInput || 'https://mmpsnagora.in'}</strong> पर तुरंत लाइव हो जाएगा।<br />
              • <strong>ऑटो-डिप्लॉय (GitHub + Vercel / Render / Netlify):</strong> इस प्रोजेक्ट में अब <code>render.yaml</code>, <code>vercel.json</code>, <code>netlify.toml</code> और <code>Dockerfile</code> पहले से तैयार हैं — GitHub से जोड़ते ही हर अपडेट अपने-आप 24×7 लाइव हो जाएगा (बार-बार फ़ाइल अपलोड करने की ज़रूरत नहीं!)।
            </p>
          </div>
        </div>
      </div>

      {/* 0.35 Permanent ERP Setup & Migration Handbook (GitHub, ZIP, Hostinger, Domain, Firebase, Android Play Store) */}
      <SetupMigrationGuidePanel
        schoolName={coreDirectory.settings.schoolName || 'Madani Memorial Public School'}
        adminEmail={SUPER_ADMIN_EMAIL}
        openTrigger={guideOpenTrigger}
        onOpenUserManual={() => setUserManualModalOpen(true)}
      />

      {/* 0.4 ⚡ Instant 0.2s Row-Level PostgreSQL Engine (7 Tables · Zero-Conflict Multi-Staff Sync) */}
      {(() => {
        const rowTableItems = [
          {
            key: 'mmps_students',
            label: 'Students (छात्र)',
            localCount: (studentsData.students || []).length,
          },
          {
            key: 'mmps_fee_records',
            label: 'Fee Receipts (फीस)',
            localCount: (financeData.feeRecords || []).length,
          },
          {
            key: 'mmps_expenses',
            label: 'Expenses (खर्च)',
            localCount: (financeData.expenses || []).length,
          },
          {
            key: 'mmps_income_records',
            label: 'Other Income (आय)',
            localCount: (financeData.incomeRecords || []).length,
          },
          {
            key: 'mmps_student_attendance',
            label: 'Student Attendance',
            localCount: academicOps.studentAttendance.length,
          },
          {
            key: 'mmps_exam_marks',
            label: 'Exam Marks',
            localCount: (academicOps.examMarks || []).length,
          },
          {
            key: 'mmps_salary_records',
            label: 'Salary Slips',
            localCount: (financeData.salaries || []).length,
          },
        ] as const;

        const liveCount = rowTableItems.filter(
          (item) => Boolean(rowTablesStatus?.tables[item.key]?.exists)
        ).length;
        const totalCount = rowTableItems.length;

        return (
          <div
            className={`rounded-2xl p-5 space-y-4 shadow-sm border-2 ${
              rowTablesStatus?.allReady
                ? 'bg-gradient-to-br from-emerald-50 via-white to-teal-50 border-emerald-500'
                : 'bg-gradient-to-br from-amber-50 via-white to-indigo-50 border-indigo-400'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                      rowTablesStatus?.allReady
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-700 text-white'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>
                      {rowTablesStatus?.allReady
                        ? `ACTIVE · ${totalCount}/${totalCount} TABLES · 0.2s INSTANT DB`
                        : liveCount > 0
                        ? `${liveCount}/${totalCount} LIVE · ${totalCount - liveCount} NEW TABLES READY`
                        : `1-TIME SQL SETUP READY (${totalCount} TABLES)`}
                    </span>
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-700 shrink-0" />
                  <span>
                    ⚡ प्रोफेशनल 7-टेबल Row-Level डेटाबेस इंजन — 0.2 सेकंड में तुरंत सेव (Zero-Flicker Sync)
                  </span>
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  अब <strong>Students (छात्र), Expenses (खर्च), Other Income (आय), Attendance, Exam Marks, Fee Receipts और Salary Slips</strong> — सभी 7 मॉड्यूल अलग-अलग Row-Level PostgreSQL टेबल्स में 0.2 सेकंड में सेव होते हैं, बिना स्क्रीन झपके (Local Echo Suppression) और बिना किसी डेटा टकराव के।
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        rowTablesStatus?.needsGrant ? ROW_TABLES_GRANT_SQL : ROW_TABLES_SETUP_SQL
                      );
                      setCopiedRowSql(true);
                      setTimeout(() => setCopiedRowSql(false), 3000);
                    } catch {
                      setShowRowSqlBox(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  {copiedRowSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedRowSql
                      ? 'SQL कॉपी हो गया ✓'
                      : rowTablesStatus?.needsGrant
                      ? 'Permission Grant SQL कॉपी करें'
                      : '1-Time SQL कॉपी करें'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRowSqlBox((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <span>{showRowSqlBox ? 'SQL छिपाएँ' : 'SQL देखें'}</span>
                </button>
                <button
                  type="button"
                  disabled={checkingRowTables || rowTablesMigrating}
                  onClick={async () => {
                    setCheckingRowTables(true);
                    setRowUpgradeNotice(null);
                    try {
                      const st = await refreshRowTablesStatus(true);
                      const readyNow = rowTableItems.filter(
                        (item) => Boolean(st.tables[item.key]?.exists)
                      ).length;
                      if (st.allReady) {
                        setRowUpgradeNotice(
                          `✅ सभी 7 प्रोफेशनल Row-Level टेबल्स चालू हैं! Students (${st.tables.mmps_students.rowCount}), Fees (${st.tables.mmps_fee_records.rowCount}), Expenses (${st.tables.mmps_expenses.rowCount}), Income (${st.tables.mmps_income_records.rowCount}), Attendance (${st.tables.mmps_student_attendance.rowCount}), Exam Marks (${st.tables.mmps_exam_marks.rowCount}), Salaries (${st.tables.mmps_salary_records.rowCount}) सुरक्षित माइग्रेट हो गए हैं।`
                        );
                      } else if (st.needsGrant) {
                        setRowUpgradeNotice(
                          '✅ सभी टेबल्स Supabase में बन चुकी हैं! बस 1 बार "Permission Grant SQL कॉपी करें" दबाएँ, Supabase SQL Editor में Run करें, और फिर "Verify & Auto-Migrate Now" दबाएँ।'
                        );
                      } else if (readyNow > 0) {
                        setRowUpgradeNotice(
                          `✅ अभी ${readyNow}/${totalCount} टेबल्स चालू हैं! नई टेबल्स (Students / Expenses / Other Income) चालू करने के लिए ऊपर से "1-Time SQL कॉपी करें" दबाएँ, Supabase → SQL Editor में Run करें, और फिर "Verify & Auto-Migrate Now" दबाएँ (पुराना कोई डेटा डिलीट नहीं होगा)।`
                        );
                      } else {
                        setRowUpgradeNotice(
                          '⚠️ अभी Supabase SQL Editor में 1-Time SQL Run नहीं हुआ है। ऊपर से "1-Time SQL कॉपी करें" दबाएँ, Supabase → SQL Editor में पेस्ट करके Run दबाएँ, और फिर यह बटन दबाएँ।'
                        );
                      }
                    } finally {
                      setCheckingRowTables(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${checkingRowTables || rowTablesMigrating ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {rowTablesMigrating
                      ? 'पुराना डेटा माइग्रेट हो रहा है...'
                      : checkingRowTables
                      ? 'जाँच हो रही है...'
                      : 'Verify & Auto-Migrate Now'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {rowTableItems.map((item) => {
                const info = rowTablesStatus?.tables[item.key];
                const isReady = Boolean(info?.exists);
                return (
                  <div
                    key={item.key}
                    className={`rounded-xl p-3 border bg-white ${
                      isReady ? 'border-emerald-300' : 'border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[11px] font-bold text-slate-600 truncate">{item.label}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                          isReady
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isReady ? 'LIVE ✓' : 'PENDING SQL'}
                      </span>
                    </div>
                    <p className="text-lg font-black text-[#0B1D51] mt-1">
                      {isReady ? info?.rowCount ?? 0 : item.localCount}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {isReady
                        ? `Cloud Row-DB Active (Local: ${item.localCount})`
                        : `Local/Shard Ready: ${item.localCount} rows`}
                    </p>
                  </div>
                );
              })}
            </div>

            {rowUpgradeNotice && (
              <div className="p-3 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-slate-800">
                {rowUpgradeNotice}
              </div>
            )}

            {showRowSqlBox && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-slate-700">
                  Supabase Dashboard → SQL Editor → New Query में नीचे का पूरा SQL पेस्ट करके <strong>Run</strong> दबाएँ (100% सुरक्षित — पहले से बनी टेबल्स और डेटा को कुछ नहीं होगा):
                </p>
                <textarea
                  readOnly
                  value={rowTablesStatus?.needsGrant ? ROW_TABLES_GRANT_SQL : ROW_TABLES_SETUP_SQL}
                  rows={rowTablesStatus?.needsGrant ? 7 : 12}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full p-3 text-[11px] font-mono bg-slate-900 text-emerald-300 rounded-xl border border-slate-700"
                />
              </div>
            )}
          </div>
        );
      })()}

      {/* 0.5 🛡️ Atomic Per-Record Protection & 14-Day Cloud Auto-Backup Vault */}
      <div className="bg-gradient-to-br from-blue-50 via-white to-emerald-50 border-2 border-emerald-400 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>
                🛡️ 100% डेटा सुरक्षा वॉल्ट — Atomic Record Ledger व 14-दिन का ऑटो Cloud बैकअप
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              अब हर छात्र का बदलाव (मोबाइल नंबर/डिलीट) और हर फीस रसीद अलग-अलग टाइमस्टैम्प के साथ सुरक्षित होती है — पुराना डेटा कभी नए डेटा को ओवरराइट नहीं कर सकता, और रोज़ाना 1 ऑटो Cloud बैकअप भी सेव होता है।
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={cloudBackupLoading}
              onClick={async () => {
                const ok = await createCloudDailyBackupNow('Super Admin Manual Snapshot');
                setCloudVaultNotice(
                  ok
                    ? '✅ आज का पूरा Cloud Restore-Point बैकअप सफलतापूर्वक Google Cloud पर सेव हो गया है!'
                    : '⚠️ Cloud बैकअप सेव नहीं हो पाया — कृपया इंटरनेट कनेक्शन जांचें या PC बैकअप लें।'
                );
                setTimeout(() => setCloudVaultNotice(null), 6000);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{cloudBackupLoading ? 'सेव हो रहा है...' : 'अभी नया Cloud Backup सेव करें'}</span>
            </button>
            <button
              type="button"
              disabled={cloudBackupLoading}
              onClick={() => void refreshCloudBackupsList()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-[#0B1D51] text-xs font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudBackupLoading ? 'animate-spin' : ''}`} />
              <span>लिस्ट रिफ्रेश करें</span>
            </button>
          </div>
        </div>

        {/* Live Protection Status Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-emerald-200 rounded-xl p-3">
            <p className="text-[11px] font-bold text-slate-500">सुरक्षित छात्र (Live)</p>
            <p className="text-lg font-black text-emerald-700">{studentsData.students.length}</p>
            <p className="text-[10px] text-slate-500">
              Ledger ट्रैक: {atomicLedgerStats.studentEntries} अपडेट · {atomicLedgerStats.deletedStudents} डिलीट लॉक
            </p>
          </div>
          <div className="bg-white border border-blue-200 rounded-xl p-3">
            <p className="text-[11px] font-bold text-slate-500">सुरक्षित फीस रसीदें</p>
            <p className="text-lg font-black text-[#0018A8]">{financeData.feeRecords.length}</p>
            <p className="text-[10px] text-slate-500">
              Ledger ट्रैक: {atomicLedgerStats.feeEntries} रसीद · {atomicLedgerStats.deletedFees} डिलीट लॉक
            </p>
          </div>
          <div className="bg-white border border-amber-200 rounded-xl p-3">
            <p className="text-[11px] font-bold text-slate-500">Cloud Restore Points</p>
            <p className="text-lg font-black text-amber-700">{cloudBackups.length} / 14 दिन</p>
            <p className="text-[10px] text-slate-500">रोज़ाना ऑटो Cloud स्नैपशॉट</p>
          </div>
          <div className="bg-white border border-indigo-200 rounded-xl p-3">
            <p className="text-[11px] font-bold text-slate-500">प्रोफेशनल होस्टिंग फ़ाइलें</p>
            <p className="text-sm font-black text-indigo-800 mt-0.5">GitHub + Render / Vercel</p>
            <p className="text-[10px] text-slate-500">render.yaml · vercel.json · Dockerfile ✓</p>
          </div>
        </div>

        {cloudVaultNotice && (
          <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-xs font-bold text-emerald-950">
            {cloudVaultNotice}
          </div>
        )}

        {/* Saved Cloud Daily Backups Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-2 px-3">तारीख (Backup Date)</th>
                <th className="py-2 px-3">छात्र</th>
                <th className="py-2 px-3">फीस रसीदें</th>
                <th className="py-2 px-3">कुल फीस जमा</th>
                <th className="py-2 px-3">समय (Saved At)</th>
                <th className="py-2 px-3 text-right">1-Click Restore</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cloudBackups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 px-3 text-center text-slate-500">
                    अभी पहला ऑटो Cloud बैकअप तैयार हो रहा है — आप ऊपर &ldquo;अभी नया Cloud Backup सेव करें&rdquo; बटन दबाकर तुरंत आज का बैकअप सेव कर सकते हैं।
                  </td>
                </tr>
              ) : (
                cloudBackups.map((bk) => (
                  <tr key={bk.dateKey} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono font-extrabold text-[#0B1D51]">{bk.dateKey}</td>
                    <td className="py-2 px-3 font-bold text-emerald-700">{bk.studentCount}</td>
                    <td className="py-2 px-3 font-bold text-[#0018A8]">{bk.feeReceiptCount}</td>
                    <td className="py-2 px-3 font-mono font-bold text-slate-800">
                      ₹{(bk.totalFeeCollected || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3 text-slate-500">
                      {new Date(bk.createdAtMs).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {confirmRestoreDate === bk.dateKey ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={cloudBackupLoading}
                            onClick={async () => {
                              setConfirmRestoreDate(null);
                              const ok = await restoreCloudDailyBackup(bk.dateKey);
                              setCloudVaultNotice(
                                ok
                                  ? `✅ तारीख ${bk.dateKey} का पूरा स्कूल डेटा सफलतापूर्वक रीस्टोर हो गया!`
                                  : `⚠️ तारीख ${bk.dateKey} का बैकअप रीस्टोर नहीं हो पाया।`
                              );
                              setTimeout(() => setCloudVaultNotice(null), 6000);
                            }}
                            className="px-2.5 py-1 rounded bg-[#D90429] text-white font-extrabold text-[11px] cursor-pointer"
                          >
                            पक्का रीस्टोर करें ✓
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRestoreDate(null)}
                            className="px-2 py-1 rounded bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                          >
                            रद्द करें
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreDate(bk.dateKey)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>रीस्टोर करें</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1. Authorized Google Emails */}
      <div className="bg-white/95 border-2 border-indigo-200/80 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Authorized Google Emails (/schools/mmps_nagora/authorized_emails)
            </h2>
            <p className="text-xs text-slate-500">
              Grant Mobile Android &amp; Desktop Web ERP access to staff Google accounts.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">Owner: {SUPER_ADMIN_EMAIL}</span>
        </div>

        <form onSubmit={handleAddAuthorizedEmail} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="staff@gmail.com"
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg"
          />
          <input
            value={newDisplayName}
            onChange={(e) => setNewDisplayName(e.target.value)}
            placeholder="Staff Display Name"
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as UserRole)}
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="ADMIN">Admin / Principal</option>
            <option value="TEACHER">Teacher</option>
            <option value="ACCOUNTANT">Accountant</option>
            <option value="CLERK">Clerk</option>
          </select>
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Authorize Google Account</span>
          </button>
        </form>

        <div className="overflow-x-auto border-t border-slate-200 pt-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-500 border-b border-slate-200">
                <th className="py-2 px-3">Google Email</th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3">Assigned Role</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions (Edit / Delete)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {authorizedEmails.map((item) => {
                const isEditing = editingEmailId === item.id;
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                      {isEditing ? (
                        <input
                          type="email"
                          value={editEmailAddress}
                          onChange={(e) => setEditEmailAddress(e.target.value)}
                          className="h-7 px-2 border border-blue-300 rounded text-xs w-full"
                        />
                      ) : (
                        item.email
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editEmailName}
                          onChange={(e) => setEditEmailName(e.target.value)}
                          className="h-7 px-2 border border-blue-300 rounded text-xs w-full"
                        />
                      ) : (
                        item.displayName || '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={isEditing ? editEmailRole : item.role}
                        onChange={(e) => {
                          const roleVal = e.target.value as UserRole;
                          if (isEditing) {
                            setEditEmailRole(roleVal);
                          } else {
                            void updateAuthorizedEmailRole(item.id, roleVal);
                          }
                        }}
                        className="h-7 px-2 border border-slate-200 rounded bg-white text-xs"
                      >
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="TEACHER">TEACHER</option>
                        <option value="ACCOUNTANT">ACCOUNTANT</option>
                        <option value="CLERK">CLERK</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => toggleAuthorizedEmail(item.id, !item.isActive)}
                        className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                          item.isActive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-slate-100 border-slate-200 text-slate-500'
                        }`}
                      >
                        {item.isActive ? 'ACTIVE' : 'DISABLED'}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {isEditing ? (
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                editEmailAddress.trim() &&
                                editEmailAddress.trim().toLowerCase() !== item.email.toLowerCase()
                              ) {
                                await removeAuthorizedEmail(item.id);
                                await addAuthorizedEmail(
                                  editEmailAddress.trim(),
                                  editEmailRole,
                                  editEmailName.trim()
                                );
                              } else {
                                await addAuthorizedEmail(
                                  item.email,
                                  editEmailRole,
                                  editEmailName.trim()
                                );
                              }
                              setEditingEmailId(null);
                            }}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(item.id);
                              setEditEmailAddress(item.email);
                              setEditEmailName(item.displayName || '');
                              setEditEmailRole(item.role);
                            }}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                            title="Edit Account"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAuthorizedEmail(item.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          title="Delete Account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {authorizedEmails.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">
                    No secondary staff emails authorized yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Roles & Permissions Matrix (Staff Modules + Student Portal Panels) */}
      <div className="bg-white border-2 border-blue-200 rounded-xl p-5 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#0B1D51]">
              1. Staff &amp; Teacher ERP Modules Permission Matrix (स्टाफ एवं शिक्षक मॉड्यूल अनुमतियाँ)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              यहाँ से चुनें कि किस रोल (ADMIN, TEACHER, ACCOUNTANT, CLERK) को लॉगिन करने पर कौन-कौन से मॉड्यूल्स दिखाई देंगे, फिर &quot;अनुमतियाँ सहेजें (Save Changes)&quot; दबाएं:
            </p>
          </div>
          <div className="flex items-center gap-2">
            {permissionsDirty && (
              <button
                type="button"
                onClick={handleResetPermissionsDraft}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>रद्द करें (Reset)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSavePermissions}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer shadow-sm transition-all ${
                permissionsDirty
                  ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                  : 'bg-[#0018A8] hover:bg-[#0B1D51]'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>अनुमतियाँ सहेजें (Save Permissions Changes)</span>
            </button>
          </div>
        </div>

        {permissionsSavedMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-extrabold text-emerald-900">
            {permissionsSavedMsg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                <th className="py-2.5 px-3">Role (रोल)</th>
                {ALL_MODULES.map((m) => (
                  <th key={m} className="py-2.5 px-2 text-center capitalize">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROLES.map((role) => {
                const perms = permissionsDraft[role] || [];
                return (
                  <tr key={role}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0B1D51]">{role}</td>
                    {ALL_MODULES.map((mod) => (
                      <td key={mod} className="py-2.5 px-2 text-center">
                        <input
                          type="checkbox"
                          disabled={role === 'SUPER_ADMIN'}
                          checked={role === 'SUPER_ADMIN' || perms.includes(mod)}
                          onChange={() => togglePermission(role, mod)}
                          className="cursor-pointer w-4 h-4 accent-[#0018A8]"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 1B. Granular Sub-Menu Permissions for Staff & Teacher Roles */}
        <div className="pt-4 border-t-2 border-dashed border-blue-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#0018A8] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#D90429]" />
                <span>
                  1B. Staff / Teacher Sub-Menu Level Permissions (शिक्षक व स्टाफ के लिए सब-मेनू नियंत्रण)
                </span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                यहाँ से आप किसी भी रोल (जैसे TEACHER, ACCOUNTANT, CLERK, ADMIN) के अंदर दिखने वाले <strong>प्रत्येक सब-मेनू (Sub-Menu)</strong> को अलग-अलग चालू (Allow) या बंद (Hide) कर सकते हैं:
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['TEACHER', 'ADMIN', 'ACCOUNTANT', 'CLERK'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedStaffSubMenuRole(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                    selectedStaffSubMenuRole === r
                      ? 'bg-[#0B1D51] text-amber-300 shadow-xs ring-2 ring-amber-400/60'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r} Sub-Menus
                </button>
              ))}
            </div>
          </div>

          {/* 1-Click Quick Role Presets */}
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs">
            <span className="font-extrabold text-[#0B1D51]">
              ⚡ 1-Click Quick Presets ({selectedStaffSubMenuRole}):
            </span>
            <button
              type="button"
              onClick={() =>
                applyRolePreset(selectedStaffSubMenuRole, [
                  'dashboard',
                  'attendance',
                  'exams',
                  'academics',
                  'operations',
                  '!sub:attendance:teachers',
                  '!sub:exams:tc',
                  '!sub:operations:transport',
                ])
              }
              className="px-2.5 py-1 rounded-lg bg-white border border-blue-300 text-[#0018A8] font-bold hover:bg-blue-50 cursor-pointer"
            >
              Class Teacher Preset (उपस्थिति + अंक + होमवर्क)
            </button>
            <button
              type="button"
              onClick={() =>
                applyRolePreset(selectedStaffSubMenuRole, [
                  'dashboard',
                  'students',
                  'finance',
                  'reports',
                  'documents',
                ])
              }
              className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold hover:bg-emerald-50 cursor-pointer"
            >
              Accountant / Fee Counter Preset
            </button>
            <button
              type="button"
              onClick={() => applyRolePreset(selectedStaffSubMenuRole, ['dashboard'])}
              className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold hover:bg-rose-50 cursor-pointer"
            >
              केवल Teacher Portal (Dashboard Only)
            </button>
            <button
              type="button"
              onClick={() =>
                applyRolePreset(
                  selectedStaffSubMenuRole,
                  ALL_MODULES.filter((m) => m !== 'admin')
                )
              }
              className="px-2.5 py-1 rounded-lg bg-white border border-purple-300 text-purple-800 font-bold hover:bg-purple-50 cursor-pointer"
            >
              Allow All Menus &amp; Sub-Menus
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(Object.keys(MODULE_SUB_MENUS) as ActiveTab[]).map((modId) => {
              const subList = MODULE_SUB_MENUS[modId] || [];
              if (subList.length === 0) return null;
              const rolePerms = permissionsDraft[selectedStaffSubMenuRole] || [];
              const isParentEnabled = rolePerms.includes(modId);

              return (
                <div
                  key={modId}
                  className={`rounded-xl border p-3 space-y-2 transition-all ${
                    isParentEnabled
                      ? 'bg-blue-50/40 border-blue-300'
                      : 'bg-slate-50 border-slate-200 opacity-75'
                  }`}
                >
                  <label className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 cursor-pointer">
                    <span className="text-xs font-black uppercase text-[#0B1D51] flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isParentEnabled}
                        onChange={() => togglePermission(selectedStaffSubMenuRole, modId)}
                        className="w-4 h-4 accent-[#0018A8] cursor-pointer"
                      />
                      <span>{modId} (Main Menu)</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                        isParentEnabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isParentEnabled ? 'ACTIVE' : 'HIDDEN'}
                    </span>
                  </label>

                  <div className="space-y-1.5 pl-1">
                    {subList.map((sub) => {
                      const exclusionToken = `!sub:${modId}:${sub.id}`;
                      const isSubAllowed = isParentEnabled && !rolePerms.includes(exclusionToken);
                      return (
                        <label
                          key={sub.id}
                          className="flex items-start gap-2 text-[11px] font-semibold text-slate-800 cursor-pointer hover:text-[#0018A8]"
                        >
                          <input
                            type="checkbox"
                            checked={isSubAllowed}
                            onChange={() =>
                              toggleSubMenuPermission(selectedStaffSubMenuRole, modId, sub.id)
                            }
                            className="mt-0.5 w-3.5 h-3.5 accent-[#D90429] cursor-pointer shrink-0"
                          />
                          <span className="leading-snug">
                            <span className="font-bold block">{sub.labelHi}</span>
                            <span className="text-[10px] text-slate-500">{sub.labelEn}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Student Portal Main Menus & Sub-Menus Permission Matrix */}
        <div className="pt-4 border-t-2 border-dashed border-blue-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#D90429]">
                2. Student Portal Menus &amp; Sub-Menus Permissions (🎓 छात्र पोर्टल मेनू एवं सब-मेनू नियंत्रण)
              </h3>
              <p className="text-xs text-slate-600">
                छात्र (STUDENT) लॉगिन करने पर कौन-से <strong>मुख्य मेनू (Main Panels)</strong> और उनके अंदर कौन-से <strong>सब-मेनू (Sub-Menus)</strong> दिखाई देंगे, यहाँ से चुनें:
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  applyRolePreset(
                    'STUDENT',
                    STUDENT_PANEL_PERMISSIONS.map((p) => p.id)
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-300 text-[#0018A8] text-xs font-extrabold cursor-pointer hover:bg-blue-100"
              >
                Allow All Student Menus &amp; Sub-Menus
              </button>
              <span className="px-2.5 py-0.5 rounded bg-blue-100 text-[#0018A8] font-mono text-xs font-extrabold">
                Role: STUDENT
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {STUDENT_PANEL_PERMISSIONS.map((panel) => {
              const stuPerms =
                Array.isArray(permissionsDraft.STUDENT) &&
                permissionsDraft.STUDENT.length > 0
                  ? permissionsDraft.STUDENT
                  : STUDENT_PANEL_PERMISSIONS.map((p) => p.id);
              const isChecked = stuPerms.includes(panel.id);
              const subList = STUDENT_SUB_MENUS[panel.id] || [];

              return (
                <div
                  key={panel.id}
                  className={`p-3 rounded-xl border space-y-2 transition-all ${
                    isChecked
                      ? 'bg-blue-50/70 border-[#0018A8] text-[#0B1D51]'
                      : 'bg-slate-50 border-slate-200 text-slate-500 opacity-80'
                  }`}
                >
                  <label className="flex items-center justify-between gap-2 pb-1.5 border-b border-blue-200/70 cursor-pointer">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePermission('STUDENT', panel.id)}
                        className="w-4 h-4 accent-[#0018A8] cursor-pointer shrink-0"
                      />
                      <div>
                        <div className="text-xs font-extrabold">{panel.labelHi}</div>
                        <div className="text-[10px] text-slate-500 font-normal">{panel.labelEn}</div>
                      </div>
                    </div>
                  </label>

                  {/* Student Sub-Menus Checkboxes */}
                  {subList.length > 0 && (
                    <div className="space-y-1.5 pl-1 pt-0.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#D90429]">
                        सब-मेनू (Sub-Menus):
                      </div>
                      {subList.map((sub) => {
                        const exclusionToken = `!sub:${panel.id}:${sub.id}`;
                        const isSubAllowed = isChecked && !stuPerms.includes(exclusionToken);
                        return (
                          <label
                            key={sub.id}
                            className="flex items-start gap-2 text-[11px] font-semibold text-slate-800 cursor-pointer hover:text-[#0018A8]"
                          >
                            <input
                              type="checkbox"
                              checked={isSubAllowed}
                              onChange={() => toggleSubMenuPermission('STUDENT', panel.id, sub.id)}
                              className="mt-0.5 w-3.5 h-3.5 accent-[#D90429] cursor-pointer shrink-0"
                            />
                            <span className="leading-snug">
                              <span className="font-bold block">{sub.labelHi}</span>
                              <span className="text-[10px] text-slate-500">{sub.labelEn}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            {permissionsDirty && (
              <button
                type="button"
                onClick={handleResetPermissionsDraft}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                रद्द करें (Reset)
              </button>
            )}
            <button
              type="button"
              onClick={handleSavePermissions}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>अनुमतियाँ सहेजें (Save Menu &amp; Sub-Menu Permissions)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. School Settings & Credentials */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">School Profile &amp; Official Brand Logo</h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-red-50 text-[#D90429] border border-red-200">
              MMPS Red &amp; Blue Theme
            </span>
          </div>
          {/* 1. Website, Login Page & Dashboard M-Banner Logo */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#0B1D51]">
                1. वेबसाइट, लॉगिन पेज व डैशबोर्ड लोगो (Website, Login &amp; Dashboard M-Banner Logo)
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-[#0018A8]">
                Header &amp; Website
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <img
                src={schoolLogo}
                alt="Madani Memorial Public School Banner Logo"
                className="h-14 w-auto max-w-[240px] rounded-lg border border-slate-200 object-contain bg-white px-2.5 py-1 shadow-2xs"
                referrerPolicy="no-referrer"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer hover:bg-slate-100">
                  <Camera className="w-3.5 h-3.5 text-[#0018A8]" />
                  <span>{uploadingLogo ? 'Uploading...' : 'Change Website/Dashboard Logo'}</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsDraft((prev) => ({ ...prev, logoPath: DEFAULT_SCHOOL_CREST }));
                    updateCoreDirectory((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, logoPath: DEFAULT_SCHOOL_CREST },
                    }));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Default M-Banner</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. Compulsory School Document, Receipt, ID Card & Certificate Circular Crest Logo */}
          <div className="p-3 rounded-xl bg-amber-50/70 border-2 border-amber-300 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#0B1D51]">
                2. सभी स्कूल डॉक्यूमेंट, फीस रसीद व आईडी कार्ड लोगो (Compulsory Document &amp; Receipt Crest Logo)
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                COMPULSORY ON ALL DOCS
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <img
                src={documentLogo}
                alt="Madani Memorial Public School Document Crest"
                className="h-16 w-16 rounded-full border-2 border-amber-400 object-contain bg-white p-0.5 shadow-2xs"
                referrerPolicy="no-referrer"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white text-xs font-bold cursor-pointer shadow-xs">
                  <Camera className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {uploadingDocLogo ? 'Uploading...' : '🏛️ डॉक्यूमेंट व रसीद लोगो बदलें (Upload Logo)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDocumentLogoUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsDraft((prev) => ({
                      ...prev,
                      documentLogoPath: DEFAULT_DOCUMENT_CREST_LOGO,
                    }));
                    updateCoreDirectory((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        documentLogoPath: DEFAULT_DOCUMENT_CREST_LOGO,
                      },
                    }));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-200 hover:bg-amber-300 text-amber-950 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>डिफ़ॉल्ट गोल क्रेस्ट लोगो (Default Crest)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Manual Official Seal & Principal Signature Upload (Or leave blank for manual hand-stamp/sign) */}
          <div className="p-3 rounded-xl bg-blue-50/70 border-2 border-blue-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#0B1D51]">
                3. प्राचार्य सील एवं हस्ताक्षर (Manual Principal Seal &amp; Signature — अपलोड करें या हाथ से लगाने हेतु खाली रखें)
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-blue-600 text-white">
                MANUAL SEAL &amp; SIGN
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {coreDirectory.settings.principalSealPath ? (
                    <img
                      src={coreDirectory.settings.principalSealPath}
                      alt="Principal Seal"
                      className="h-12 w-auto max-w-[90px] object-contain border border-slate-200 rounded p-0.5"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-500 font-semibold">
                      कोई सील अपलोड नहीं (हाथ से सील लगाने हेतु खाली)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="px-2.5 py-1.5 rounded-lg bg-[#0B1D51] text-white text-[11px] font-bold cursor-pointer hover:bg-[#0018A8]">
                    {coreDirectory.settings.principalSealPath ? 'सील बदलें' : '+ सील अपलोड करें'}
                    <input type="file" accept="image/*" onChange={handlePrincipalSealUpload} className="hidden" />
                  </label>
                  {coreDirectory.settings.principalSealPath && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDraft((prev) => ({ ...prev, principalSealPath: '' }));
                        updateCoreDirectory((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, principalSealPath: '' },
                        }));
                      }}
                      className="px-2 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                    >
                      हटाएँ
                    </button>
                  )}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {coreDirectory.settings.principalSignaturePath ? (
                    <img
                      src={coreDirectory.settings.principalSignaturePath}
                      alt="Principal Signature"
                      className="h-12 w-auto max-w-[100px] object-contain border border-slate-200 rounded p-0.5"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-500 font-semibold">
                      कोई हस्ताक्षर अपलोड नहीं (हाथ से साइन हेतु खाली)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="px-2.5 py-1.5 rounded-lg bg-[#D90429] text-white text-[11px] font-bold cursor-pointer hover:bg-rose-700">
                    {coreDirectory.settings.principalSignaturePath ? 'साइन बदलें' : '+ साइन अपलोड करें'}
                    <input type="file" accept="image/*" onChange={handlePrincipalSignatureUpload} className="hidden" />
                  </label>
                  {coreDirectory.settings.principalSignaturePath && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDraft((prev) => ({ ...prev, principalSignaturePath: '' }));
                        updateCoreDirectory((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, principalSignaturePath: '' },
                        }));
                      }}
                      className="px-2 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                    >
                      हटाएँ
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block text-slate-600 mb-1">School Name</label>
              <input value={settingsDraft.schoolName} onChange={(e) => setSettingsDraft({ ...settingsDraft, schoolName: e.target.value })} className="w-full h-9 px-3 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Address / Village</label>
              <input value={settingsDraft.address} onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })} className="w-full h-9 px-3 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">District</label>
              <input value={settingsDraft.district} onChange={(e) => setSettingsDraft({ ...settingsDraft, district: e.target.value })} className="w-full h-9 px-3 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">UDISE Code</label>
              <input value={settingsDraft.uDiseCode} onChange={(e) => setSettingsDraft({ ...settingsDraft, uDiseCode: e.target.value })} className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Affiliation No.</label>
              <input value={settingsDraft.affiliationNo} onChange={(e) => setSettingsDraft({ ...settingsDraft, affiliationNo: e.target.value })} className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Phone</label>
              <input value={settingsDraft.phone} onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })} className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Principal Name</label>
              <input value={settingsDraft.principalName} onChange={(e) => setSettingsDraft({ ...settingsDraft, principalName: e.target.value })} className="w-full h-9 px-3 border border-slate-200 rounded-lg" />
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#0B1D51] to-[#0018A8] hover:from-[#D90429] hover:to-[#0018A8] text-white text-xs font-bold cursor-pointer transition-all shadow-sm">
            Save School Settings
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          {/* Super Admin Direct PIN Reset Box */}
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-rose-300" />
                <span className="text-xs font-bold">Super Admin Access PIN Reset (सुपर एडमिन पिन रीसेट / बदलें)</span>
              </div>
              <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded">{SUPER_ADMIN_EMAIL}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newAdminPin}
                onChange={(e) => setNewAdminPin(e.target.value)}
                placeholder="Enter new 4+ digit Super Admin PIN..."
                className="flex-1 h-8 px-3 text-xs font-mono text-slate-900 bg-white rounded-lg border-0"
              />
              <button
                type="button"
                onClick={() => {
                  if (newAdminPin.trim().length < 4) {
                    setPinSavedMsg('PIN must be at least 4 characters.');
                    return;
                  }
                  resetSuperAdminPin(newAdminPin.trim());
                  setNewAdminPin('');
                  setPinSavedMsg('Super Admin Login PIN updated successfully!');
                }}
                className="h-8 px-3 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Update Admin PIN
              </button>
            </div>
            {pinSavedMsg && (
              <p className="text-[11px] text-emerald-200 font-semibold">{pinSavedMsg}</p>
            )}
          </div>

          {/* SUPER ADMIN: Student & Teacher Portal Self-Service Permissions Control */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/70 border-2 border-[#0018A8]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-black text-[#0B1D51] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D90429]" />
                  <span>
                    विद्यार्थी व शिक्षक पोर्टल अनुमति नियंत्रण (Password &amp; Profile Edit Control)
                  </span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  सुपर एडमिन तय कर सकते हैं कि छात्र और शिक्षक अपने पोर्टल से पासवर्ड या प्रोफाइल डिटेल बदल सकते हैं या नहीं।
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                  isSuperAdmin
                    ? 'bg-[#0B1D51] text-amber-300'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isSuperAdmin ? '👑 Super Admin Control Active' : '🔒 Super Admin Only (Read-Only)'}
              </span>
            </div>

            {portalPermNotice && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                {portalPermNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    key: 'allowStudentPasswordChange' as const,
                    title: '🎓 विद्यार्थी पासवर्ड बदलना',
                    subtitle: 'Student Portal: Change Password',
                  },
                  {
                    key: 'allowStudentProfileEdit' as const,
                    title: '🎓 विद्यार्थी प्रोफाइल डिटेल एडिट',
                    subtitle: 'Student Portal: Edit Profile & Photo',
                  },
                  {
                    key: 'allowTeacherPasswordChange' as const,
                    title: '👨‍🏫 शिक्षक पासवर्ड बदलना',
                    subtitle: 'Teacher Portal: Change Password',
                  },
                  {
                    key: 'allowTeacherProfileEdit' as const,
                    title: '👨‍🏫 शिक्षक प्रोफाइल डिटेल एडिट',
                    subtitle: 'Teacher Portal: Edit Profile & Photo',
                  },
                ] as const
              ).map((item) => {
                const isAllowed = portalPerms[item.key];
                return (
                  <div
                    key={item.key}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                      isAllowed
                        ? 'bg-emerald-50/80 border-emerald-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900">{item.title}</div>
                      <div className="text-[10px] text-slate-500 font-medium">{item.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => handleTogglePortalPermission(item.key)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap transition-all ${
                        !isSuperAdmin
                          ? 'opacity-60 cursor-not-allowed bg-slate-200 text-slate-700'
                          : isAllowed
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs'
                          : 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-xs'
                      }`}
                    >
                      {isAllowed ? '✅ Allow (चालू)' : '🔒 Disallow (बंद)'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ADMIN CONTROL: Per-Staff Salary Show / Hide on Teacher Portal */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/70 via-white to-emerald-50/60 border-2 border-amber-300/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-black text-[#0B1D51] flex items-center gap-1.5">
                  <IndianRupee className="w-4 h-4 text-amber-700" />
                  <span>
                    Teacher Portal पर स्टाफ वेतन (Salary) Show / Hide नियंत्रण
                  </span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  यहाँ से हर एक शिक्षक / स्टाफ के लिए अलग-अलग तय करें कि उनके Teacher Portal पर उनका वेतन (Salary &amp; Payroll Slip) दिखे या छिपा रहे।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(() => {
                  const totalStaff = coreDirectory.teachers.length;
                  const visibleStaff = coreDirectory.teachers.filter(
                    (t) => t.showSalaryInPortal !== false
                  ).length;
                  return (
                    <span className="px-2.5 py-1 rounded-lg bg-[#0B1D51] text-amber-300 text-[10px] font-extrabold">
                      👁️ दिख रहा है: {visibleStaff} / {totalStaff} स्टाफ
                    </span>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => handleBulkTeacherSalaryVisibility(true)}
                  disabled={coreDirectory.teachers.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>सभी को दिखाएं (Show All)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkTeacherSalaryVisibility(false)}
                  disabled={coreDirectory.teachers.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>सभी से छिपाएं (Hide All)</span>
                </button>
              </div>
            </div>

            {salaryVisNotice && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                {salaryVisNotice}
              </div>
            )}

            {coreDirectory.teachers.length === 0 ? (
              <div className="p-4 rounded-lg bg-white border border-slate-200 text-center text-xs text-slate-500">
                अभी कोई शिक्षक / स्टाफ दर्ज नहीं है।
              </div>
            ) : (
              <>
                {coreDirectory.teachers.length > 4 && (
                  <input
                    type="text"
                    value={salaryVisSearch}
                    onChange={(e) => setSalaryVisSearch(e.target.value)}
                    placeholder="स्टाफ का नाम, पद या मोबाइल से खोजें (Search staff)..."
                    className="w-full sm:max-w-xs h-8 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                  {coreDirectory.teachers
                    .filter((tch) => {
                      const q = salaryVisSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        tch.name.toLowerCase().includes(q) ||
                        (tch.designation || '').toLowerCase().includes(q) ||
                        (tch.employeeId || '').toLowerCase().includes(q) ||
                        (tch.phone || '').toLowerCase().includes(q)
                      );
                    })
                    .map((tch) => {
                      const isShown = tch.showSalaryInPortal !== false;
                      return (
                        <div
                          key={tch.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                            isShown
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : 'bg-rose-50/50 border-rose-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 truncate">
                              {tch.name}
                            </div>
                            <div className="text-[10px] text-slate-600 font-medium truncate">
                              {tch.designation || 'Staff'} ·{' '}
                              <span className="font-mono font-bold text-slate-800">
                                {formatCurrency(tch.salary || 0)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleTeacherSalaryVisibility(tch.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap cursor-pointer shadow-xs transition-all ${
                              isShown
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-rose-600 hover:bg-rose-700 text-white'
                            }`}
                          >
                            {isShown ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Show (दिख रहा है)</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Hide (छिपा हुआ)</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-700" />
                <span>Staff &amp; Student Login Credentials ({accessControl.credentials.length})</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Standard Login: <strong className="text-[#0B1D51]">10-Digit Registered Mobile Number</strong> · Default Password: <strong className="font-mono text-[#D90429]">{DEFAULT_PORTAL_PASSWORD}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSyncConfirm((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                📱 Sync All → Mobile + {DEFAULT_PORTAL_PASSWORD}
              </button>
              <button
                type="button"
                onClick={() => setShowAddCred((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Login</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateTeacherCredentials}
                className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0018A8] text-xs font-bold cursor-pointer"
              >
                Auto-Generate Teacher Logins
              </button>
              <button
                type="button"
                onClick={handleGenerateStudentCredentials}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
              >
                Auto-Generate Student Logins
              </button>
            </div>
          </div>

          {credSyncNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              {credSyncNotice}
            </div>
          )}

          {showSyncConfirm && (
            <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-2.5 text-xs">
              <div className="font-black text-amber-950">
                📱 सभी विद्यार्थी और शिक्षक लॉगिन को रजिस्टर्ड मोबाइल नंबर + {DEFAULT_PORTAL_PASSWORD} पर सिंक करें?
              </div>
              <p className="text-amber-900 leading-relaxed">
                इससे हर छात्र की Login ID उनके रजिस्टर्ड 10 अंकों के अभिभावक मोबाइल नंबर और हर शिक्षक की Login ID उनके 10 अंकों के मोबाइल नंबर पर सेट हो जाएगी।
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSyncAllLoginsToMobileDefault(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#0018A8] hover:bg-blue-900 text-white font-bold cursor-pointer"
                >
                  ✅ Mobile ID + {DEFAULT_PORTAL_PASSWORD} (बदले गए पासवर्ड सुरक्षित रखें)
                </button>
                <button
                  type="button"
                  onClick={() => handleSyncAllLoginsToMobileDefault(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white font-bold cursor-pointer"
                >
                  🔄 सभी के पासवर्ड {DEFAULT_PORTAL_PASSWORD} पर रीसेट करें
                </button>
                <button
                  type="button"
                  onClick={() => setShowSyncConfirm(false)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  रद्द करें (Cancel)
                </button>
              </div>
            </div>
          )}

          {showAddCred && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCredName.trim() || !newCredUsername.trim() || !newCredPassword.trim()) return;
                const cred = {
                  id: generateId('cred'),
                  entityType: newCredEntityType,
                  entityId: newCredEntityId || generateId('ent'),
                  name: newCredName.trim(),
                  username: newCredUsername.trim(),
                  password: newCredPassword.trim(),
                  roleOrClass: newCredRoleOrClass.trim() || newCredEntityType,
                  isActive: true,
                  updatedAt: new Date().toISOString(),
                };
                updateAccessControl((prev) => ({
                  ...prev,
                  credentials: [cred, ...prev.credentials],
                }));
                setNewCredEntityId('');
                setNewCredName('');
                setNewCredUsername('');
                setNewCredPassword('');
                setShowAddCred(false);
              }}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs"
            >
              <div className="font-bold text-slate-800">
                Create New Student / Teacher Login ID &amp; Password
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={newCredEntityType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'TEACHER' | 'STUDENT';
                    setNewCredEntityType(nextType);
                    setNewCredEntityId('');
                    setNewCredRoleOrClass(nextType === 'STUDENT' ? 'Class 1-A' : 'TEACHER');
                  }}
                  className="h-8 px-2 border border-slate-200 rounded bg-white font-bold"
                >
                  <option value="STUDENT">🎓 STUDENT PORTAL LOGIN</option>
                  <option value="TEACHER">👨‍🏫 TEACHER / STAFF PORTAL LOGIN</option>
                </select>

                {newCredEntityType === 'STUDENT' ? (
                  <select
                    value={newCredEntityId}
                    onChange={(e) => {
                      const stuId = e.target.value;
                      setNewCredEntityId(stuId);
                      const stu = studentsData.students.find((s) => s.id === stuId);
                      if (stu) {
                        const mob10 = sanitizeMobile10(stu.guardianPhone);
                        setNewCredName(`${stu.firstName} ${stu.lastName}`.trim());
                        setNewCredRoleOrClass(`${stu.className}-${stu.section}`);
                        setNewCredUsername(
                          mob10.length === 10 ? mob10 : stu.admissionNo || `STU${stu.id.slice(-4)}`
                        );
                        setNewCredPassword(DEFAULT_PORTAL_PASSWORD);
                      }
                    }}
                    className="h-8 px-2 border border-blue-300 rounded bg-white"
                  >
                    <option value="">-- छात्र चुनें (Select Student to Auto-Link) --</option>
                    {studentsData.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatStudentOptionLabel(s, { includePhone: true })}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={newCredEntityId}
                    onChange={(e) => {
                      const tId = e.target.value;
                      setNewCredEntityId(tId);
                      const tch = coreDirectory.teachers.find((tItem) => tItem.id === tId);
                      if (tch) {
                        const mob10 = sanitizeMobile10(tch.phone);
                        setNewCredName(tch.name);
                        setNewCredRoleOrClass(tch.designation || 'TEACHER');
                        setNewCredUsername(
                          mob10.length === 10
                            ? mob10
                            : tch.loginUsername || tch.employeeId || `TCH_${tch.id.slice(-4)}`
                        );
                        setNewCredPassword(tch.loginPassword || DEFAULT_PORTAL_PASSWORD);
                      }
                    }}
                    className="h-8 px-2 border border-blue-300 rounded bg-white"
                  >
                    <option value="">-- शिक्षक चुनें (Select Teacher to Auto-Link) --</option>
                    {coreDirectory.teachers.map((tItem) => (
                      <option key={tItem.id} value={tItem.id}>
                        {tItem.name} ({tItem.phone || tItem.designation || 'Teacher'})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  value={newCredName}
                  onChange={(e) => setNewCredName(e.target.value)}
                  placeholder="Full Name *"
                  className="h-8 px-2.5 border border-slate-200 rounded bg-white"
                />
                <input
                  value={newCredRoleOrClass}
                  onChange={(e) => setNewCredRoleOrClass(e.target.value)}
                  placeholder="Class (e.g. Class 10-A) or Role (TEACHER/ADMIN)"
                  className="h-8 px-2.5 border border-slate-200 rounded bg-white"
                />
                <input
                  required
                  value={newCredUsername}
                  onChange={(e) => setNewCredUsername(e.target.value)}
                  placeholder="Login ID / Admission No *"
                  className="h-8 px-2.5 font-mono border border-slate-200 rounded bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  required
                  value={newCredPassword}
                  onChange={(e) => setNewCredPassword(e.target.value)}
                  placeholder="Password / PIN *"
                  className="flex-1 h-8 px-2.5 font-mono border border-slate-200 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() => setNewCredPassword(DEFAULT_PORTAL_PASSWORD)}
                  className="h-8 px-2.5 rounded border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer"
                >
                  Default ({DEFAULT_PORTAL_PASSWORD})
                </button>
                <button
                  type="submit"
                  className="h-8 px-3 rounded bg-[#0018A8] text-white font-bold cursor-pointer"
                >
                  Save Credential
                </button>
              </div>
            </form>
          )}

          <input
            type="text"
            value={credSearch}
            onChange={(e) => setCredSearch(e.target.value)}
            placeholder="Search credentials by name, username, class or role..."
            className="w-full h-8 px-3 text-xs border border-slate-200 rounded-lg"
          />

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {accessControl.credentials.length === 0 ? (
              <p className="text-slate-500 py-6 text-center">No credentials generated yet.</p>
            ) : (
              accessControl.credentials
                .filter((c) => {
                  const q = credSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    c.name.toLowerCase().includes(q) ||
                    c.username.toLowerCase().includes(q) ||
                    c.roleOrClass.toLowerCase().includes(q)
                  );
                })
                .map((c) => {
                  const isEditing = editingCredId === c.id;
                  return (
                    <div key={c.id} className="py-2.5 flex flex-col gap-2">
                      {isEditing ? (
                        <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-200 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <input
                              value={editCredName}
                              onChange={(e) => setEditCredName(e.target.value)}
                              placeholder="Name"
                              className="h-8 px-2 border border-slate-300 rounded bg-white text-xs"
                            />
                            <input
                              value={editCredRoleOrClass}
                              onChange={(e) => setEditCredRoleOrClass(e.target.value)}
                              placeholder="Role / Class"
                              className="h-8 px-2 border border-slate-300 rounded bg-white text-xs"
                            />
                            <input
                              value={editCredUsername}
                              onChange={(e) => setEditCredUsername(e.target.value)}
                              placeholder="Username"
                              className="h-8 px-2 font-mono border border-slate-300 rounded bg-white text-xs"
                            />
                            <input
                              value={editCredPassword}
                              onChange={(e) => setEditCredPassword(e.target.value)}
                              placeholder="New Password"
                              className="h-8 px-2 font-mono border border-slate-300 rounded bg-white text-xs"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditCredPassword(DEFAULT_PORTAL_PASSWORD)}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset ({DEFAULT_PORTAL_PASSWORD})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCredId(null)}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextUser = editCredUsername.trim() || c.username;
                                const nextPass = editCredPassword.trim() || c.password;
                                const nextName = editCredName.trim() || c.name;
                                const nextRole = editCredRoleOrClass.trim() || c.roleOrClass;
                                updateAccessControl((prev) => ({
                                  ...prev,
                                  credentials: prev.credentials.map((item) =>
                                    item.id === c.id
                                      ? {
                                          ...item,
                                          name: nextName,
                                          roleOrClass: nextRole,
                                          username: nextUser,
                                          password: nextPass,
                                          updatedAt: new Date().toISOString(),
                                        }
                                      : item
                                  ),
                                }));
                                // Also sync teacher directory if linked to a teacher
                                if (c.entityType === 'TEACHER') {
                                  updateCoreDirectory((prev) => ({
                                    ...prev,
                                    teachers: prev.teachers.map((tItem) =>
                                      tItem.id === c.entityId
                                        ? {
                                            ...tItem,
                                            name: nextName,
                                            loginUsername: nextUser,
                                            loginPassword: nextPass,
                                          }
                                        : tItem
                                    ),
                                  }));
                                }
                                setEditingCredId(null);
                              }}
                              className="px-3 py-1 rounded bg-[#0018A8] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Save className="w-3 h-3" />
                              <span>Save &amp; Update Password</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">{c.name}</p>
                            <p className="text-slate-500">
                              {c.entityType} · {c.roleOrClass}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right font-mono">
                              <div className="text-slate-800 font-semibold">ID: {c.username}</div>
                              <div className="text-[#0018A8]">Pass: {c.password}</div>
                            </div>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Edit ID / Reset Password"
                                onClick={() => {
                                  setEditingCredId(c.id);
                                  setEditCredName(c.name);
                                  setEditCredRoleOrClass(c.roleOrClass);
                                  setEditCredUsername(c.username);
                                  setEditCredPassword(c.password);
                                }}
                                className="p-1.5 rounded border border-slate-200 hover:bg-blue-50 text-[#0018A8] cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete Credential"
                                onClick={() =>
                                  updateAccessControl((prev) => ({
                                    ...prev,
                                    credentials: prev.credentials.filter((item) => item.id !== c.id),
                                  }))
                                }
                                className="p-1.5 rounded border border-slate-200 hover:bg-red-50 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 font-mono flex justify-between">
            <span>Synced Media Objects: {Object.keys(mediaCache).length}</span>
            <span>Last Sync: {lastSyncedAt || 'Ready'}</span>
          </div>
        </div>
      </div>

      {/* 4. Data Safety, Offline JSON Backup & Clear Dummy Data */}
      <div className="bg-white border-2 border-[#0B1D51]/15 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-[#0018A8]" />
              <span>Data Backup &amp; Fresh Start (डेटा बैकअप और डमी डेटा क्लीनअप)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Download a 100% complete local backup of all school records to your computer anytime, or clear dummy test records before importing original Excel/CSV student data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadFullBackup}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-bold cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Full Backup (.JSON)</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#0018A8]" />
              <span>Restore Backup (.JSON)</span>
              <input type="file" accept=".json,application/json" onChange={handleRestoreFromBackup} className="hidden" />
            </label>
          </div>
        </div>

        {backupMessage && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{backupMessage}</span>
          </div>
        )}

        <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-red-50/50 p-3.5 rounded-lg border border-red-100">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#D90429] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Clear All Dummy Test Data (डमी रिकॉर्ड्स हटाएं)</span>
            </p>
            <p className="text-[11px] text-slate-600">
              Removes sample students, fee receipts, attendance, exams, teachers &amp; notices while keeping School Profile, Logo, Classes, Sections, Subjects &amp; Authorized Emails safe.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder='Type "CLEAR" to confirm'
              className="h-9 w-40 px-3 text-xs font-mono border border-red-300 rounded-lg bg-white"
            />
            <button
              type="button"
              disabled={resetConfirmText.trim().toUpperCase() !== 'CLEAR'}
              onClick={handleClearDummyData}
              className="h-9 px-4 rounded-lg bg-[#D90429] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Clear Dummy Data
            </button>
          </div>
        </div>
      </div>

      <UserManualPdfModal
        isOpen={userManualModalOpen}
        onClose={() => setUserManualModalOpen(false)}
        initialRole="ADMIN"
      />
    </div>
  );
};
