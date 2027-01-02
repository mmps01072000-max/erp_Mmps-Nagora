import {
  AcademicOpsPayload,
  AccessControlPayload,
  AcademicSession,
  CoreDirectoryPayload,
  FinanceDataPayload,
  HolidayCategory,
  SchoolClass,
  SchoolHoliday,
  SchoolSection,
  StudentsDataPayload,
  SubjectItem,
  UserRole,
} from '../types/erp';
import { DEFAULT_MP_SCHOOL_HOLIDAYS } from './academicAutoGenerators';
import { normalizeTeacherPayoutDetails } from './payoutSecurityUtils';
import { normalizeOnlineResultConfig } from './onlineResultUtils';

export interface CoreDirectoryFormatMeta {
  sessionsAsStrings: boolean;
  classesAsStrings: boolean;
  sectionsAsStrings: boolean;
  subjectsAsStrings: boolean;
}

/**
 * Recursively strips all object keys with `undefined` values so Firestore `setDoc` / `updateDoc`
 * never throws "Unsupported field value: undefined".
 */
export function stripUndefinedDeep<T>(input: T): T {
  if (input === undefined || input === null) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof input === 'object' && Object.prototype.toString.call(input) === '[object Object]') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefinedDeep(val);
      }
    }
    return cleaned as unknown as T;
  }
  return input;
}

function asArray<T = unknown>(val: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') {
    return Object.values(val as Record<string, T>);
  }
  return fallback;
}

function ensureUniqueId(rawId: unknown, prefix: string, idx: number, seen: Set<string>): string {
  const base =
    typeof rawId === 'string' && rawId.trim().length > 0
      ? rawId.trim()
      : typeof rawId === 'number'
      ? String(rawId)
      : `${prefix}_${idx}`;
  let candidate = base;
  let counter = 1;
  while (seen.has(candidate)) {
    candidate = `${base}_${counter}`;
    counter += 1;
  }
  seen.add(candidate);
  return candidate;
}

export function normalizeCoreDirectory(
  raw: Partial<CoreDirectoryPayload> & Record<string, unknown>,
  defaults: CoreDirectoryPayload
): { data: CoreDirectoryPayload; meta: CoreDirectoryFormatMeta } {
  const rawSessions = asArray<unknown>(raw.sessions, defaults.sessions);
  const rawClasses = asArray<unknown>(raw.classes, defaults.classes);
  const rawSections = asArray<unknown>(raw.sections, defaults.sections);
  const rawSubjects = asArray<unknown>(raw.subjects, defaults.subjects);

  const meta: CoreDirectoryFormatMeta = {
    sessionsAsStrings: rawSessions.length > 0 && typeof rawSessions[0] === 'string',
    classesAsStrings: rawClasses.length > 0 && typeof rawClasses[0] === 'string',
    sectionsAsStrings: rawSections.length > 0 && typeof rawSections[0] === 'string',
    subjectsAsStrings: rawSubjects.length > 0 && typeof rawSubjects[0] === 'string',
  };

  const fixLegacyPin = (val: unknown): string =>
    String(val ?? '').replace(/454660/g, '454001');

  const rawSettings =
    raw.settings && typeof raw.settings === 'object'
      ? (raw.settings as unknown as Record<string, unknown>)
      : {};
  const settings: CoreDirectoryPayload['settings'] = {
    ...defaults.settings,
    ...rawSettings,
    schoolName: String(rawSettings.schoolName ?? raw.schoolName ?? defaults.settings.schoolName),
    pinCode: fixLegacyPin(rawSettings.pinCode ?? defaults.settings.pinCode),
    address: fixLegacyPin(rawSettings.address ?? defaults.settings.address),
    activeAcademicYear: String(
      rawSettings.activeAcademicYear ??
        rawSettings.academicSession ??
        raw.activeAcademicYear ??
        defaults.settings.activeAcademicYear
    ),
  };

  const seenSess = new Set<string>();
  const sessions: AcademicSession[] = rawSessions.map((item, idx) => {
    if (typeof item === 'string') {
      const name = item.trim() || `Session ${idx + 1}`;
      return {
        id: ensureUniqueId(`sess_${name}`, 'sess', idx, seenSess),
        name,
        isActive: name === settings.activeAcademicYear,
      };
    }
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const name = String(
      obj.name ?? obj.sessionName ?? obj.academicYear ?? obj.title ?? obj.label ?? obj.id ?? `Session ${idx + 1}`
    ).trim();
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.sessionId ?? `sess_${name}`, 'sess', idx, seenSess),
      name,
      isActive: typeof obj.isActive === 'boolean' ? obj.isActive : name === settings.activeAcademicYear,
    };
  });

  const seenCls = new Set<string>();
  const classes: SchoolClass[] = rawClasses.map((item, idx) => {
    if (typeof item === 'string') {
      const name = item.trim() || `Class ${idx + 1}`;
      return {
        id: ensureUniqueId(`cls_${name}`, 'cls', idx, seenCls),
        name,
        order: idx + 1,
        sections: ['A'],
      };
    }
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const name = String(
      obj.name ?? obj.className ?? obj.title ?? obj.label ?? obj.id ?? `Class ${idx + 1}`
    ).trim();
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.classId ?? `cls_${name}`, 'cls', idx, seenCls),
      name,
      order: Number(obj.order ?? idx + 1),
      sections: Array.isArray(obj.sections) ? obj.sections.map(String) : ['A'],
    };
  });

  const seenSec = new Set<string>();
  const sections: SchoolSection[] = rawSections.map((item, idx) => {
    if (typeof item === 'string') {
      const name = item.trim() || String.fromCharCode(65 + idx);
      return {
        id: ensureUniqueId(`sec_${name}`, 'sec', idx, seenSec),
        name,
      };
    }
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const name = String(
      obj.name ?? obj.sectionName ?? obj.title ?? obj.label ?? obj.id ?? String.fromCharCode(65 + idx)
    ).trim();
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.sectionId ?? `sec_${name}`, 'sec', idx, seenSec),
      name,
    };
  });

  const seenSub = new Set<string>();
  const subjects: SubjectItem[] = rawSubjects.map((item, idx) => {
    if (typeof item === 'string') {
      const name = item.trim() || `Subject ${idx + 1}`;
      return {
        id: ensureUniqueId(`sub_${name}`, 'sub', idx, seenSub),
        name,
        code: name.slice(0, 3).toUpperCase(),
        maxMarks: 100,
      };
    }
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const name = String(
      obj.name ?? obj.subjectName ?? obj.title ?? obj.label ?? obj.id ?? `Subject ${idx + 1}`
    ).trim();
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.subjectId ?? `sub_${name}`, 'sub', idx, seenSub),
      name,
      code: String(obj.code ?? obj.subjectCode ?? name.slice(0, 3).toUpperCase()),
      maxMarks: Number(obj.maxMarks ?? 100),
    };
  });

  const seenTch = new Set<string>();
  const teachers = asArray<Record<string, unknown>>(raw.teachers, []).map((obj, idx) => {
    const name = String(
      obj.name ?? obj.teacherName ?? obj.fullName ?? (`${obj.firstName ?? ''} ${obj.lastName ?? ''}`.trim() || `Teacher ${idx + 1}`)
    );
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.teacherId ?? obj.employeeId, 'tch', idx, seenTch),
      name,
      fatherOrHusbandName: String(obj.fatherOrHusbandName ?? obj.fatherName ?? obj.husbandName ?? ''),
      motherName: String(obj.motherName ?? ''),
      samagraId: String(obj.samagraId ?? obj.sssmId ?? ''),
      aadharNo: String(obj.aadharNo ?? obj.aadhaarNo ?? ''),
      dob: String(obj.dob ?? obj.dateOfBirth ?? ''),
      phone: String(obj.phone ?? obj.mobile ?? ''),
      email: String(obj.email ?? ''),
      designation: String(obj.designation ?? obj.role ?? 'Teacher'),
      subjects: Array.isArray(obj.subjects)
        ? obj.subjects.map(String)
        : typeof obj.subjects === 'string' && obj.subjects.trim()
        ? obj.subjects.split(',').map((s) => s.trim())
        : [],
      assignedClasses: Array.isArray(obj.assignedClasses)
        ? obj.assignedClasses.map(String)
        : Array.isArray(obj.classes)
        ? obj.classes.map(String)
        : [],
      showSalaryInPortal: obj.showSalaryInPortal !== false,
      payoutDetails: normalizeTeacherPayoutDetails(obj.payoutDetails),
    };
  });

  const seenNtc = new Set<string>();
  const notices = asArray<Record<string, unknown>>(raw.notices, []).map((obj, idx) => {
    const titleEn = String(obj.titleEn ?? obj.title ?? obj.titleHi ?? 'School Notice');
    const titleHi = String(obj.titleHi ?? obj.title ?? obj.titleEn ?? 'विद्यालय सूचना');
    const contentEn = String(obj.contentEn ?? obj.content ?? obj.message ?? obj.description ?? obj.contentHi ?? '');
    const contentHi = String(obj.contentHi ?? obj.content ?? obj.message ?? obj.description ?? obj.contentEn ?? '');
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.noticeId, 'ntc', idx, seenNtc),
      titleEn,
      titleHi,
      contentEn,
      contentHi,
      targetRole: String(obj.targetRole ?? obj.audience ?? 'ALL'),
      date: String(obj.date ?? obj.createdAt ?? ''),
      isImportant: Boolean(obj.isImportant),
    };
  });

  const seenHw = new Set<string>();
  const homework = asArray<Record<string, unknown>>(raw.homework, []).map((obj, idx) => {
    const rawAttachments = Array.isArray(obj.attachments)
      ? obj.attachments
          .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
          .map((a, aIdx) => {
            const rawFt = String(a.fileType ?? '').toUpperCase();
            const fileType: 'PDF' | 'WORD' | 'IMAGE' =
              rawFt === 'PDF' || rawFt === 'WORD' || rawFt === 'IMAGE'
                ? rawFt
                : String(a.mimeType ?? '').includes('pdf') || String(a.name ?? '').toLowerCase().endsWith('.pdf')
                ? 'PDF'
                : String(a.mimeType ?? '').startsWith('image/')
                ? 'IMAGE'
                : 'WORD';
            return {
              id: String(a.id ?? `att_${idx}_${aIdx}`),
              name: String(a.name ?? `Attachment_${aIdx + 1}`),
              fileType,
              mimeType: String(a.mimeType ?? 'application/octet-stream'),
              sizeBytes: Number(a.sizeBytes ?? 0),
              url: String(a.url ?? ''),
            };
          })
          .filter((a) => Boolean(a.url))
      : [];

    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.homeworkId, 'hw', idx, seenHw),
      className: String(obj.className ?? obj.class ?? 'Class 1'),
      section: String(obj.section ?? 'ALL'),
      subject: String(obj.subject ?? 'General'),
      title: String(obj.title ?? 'Homework'),
      description: String(obj.description ?? obj.content ?? ''),
      textHi: typeof obj.textHi === 'string' && obj.textHi.trim() ? obj.textHi : undefined,
      textEn: typeof obj.textEn === 'string' && obj.textEn.trim() ? obj.textEn : undefined,
      dueDate: String(obj.dueDate ?? ''),
      assignedDate: String(obj.assignedDate ?? obj.date ?? ''),
      attachments: rawAttachments.length > 0 ? rawAttachments : undefined,
    };
  });

  const seenRte = new Set<string>();
  const transportRoutes = asArray<Record<string, unknown>>(raw.transportRoutes, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.routeId, 'rte', idx, seenRte),
    routeName: String(obj.routeName ?? obj.name ?? `Route ${idx + 1}`),
    vehicleNo: String(obj.vehicleNo ?? obj.busNo ?? ''),
    driverName: String(obj.driverName ?? ''),
    driverPhone: String(obj.driverPhone ?? ''),
    stops: Array.isArray(obj.stops)
      ? obj.stops.map(String)
      : typeof obj.stops === 'string' && obj.stops.trim()
      ? obj.stops.split(',').map((s) => s.trim())
      : [],
    monthlyFee: Number(obj.monthlyFee ?? obj.fee ?? 0),
  }));

  const seenRfg = new Set<string>();
  const rawRfg = asArray<Record<string, unknown>>(raw.routeFeeGroups, []);
  const routeFeeGroups = (rawRfg.length > 0 ? rawRfg : (defaults.routeFeeGroups as unknown as Record<string, unknown>[])).map((obj, idx) => {
    const rawClassFees = obj.classFees;
    const classFees: Record<string, number> = {};
    if (Array.isArray(rawClassFees)) {
      rawClassFees.forEach((item) => {
        if (item && typeof item === 'object') {
          const cf = item as Record<string, unknown>;
          const clsName = String(cf.className ?? cf.name ?? '').trim();
          if (clsName) {
            const total =
              cf.totalAnnualFee !== undefined
                ? Number(cf.totalAnnualFee)
                : Number(cf.annualTuitionFee ?? cf.tuitionFee ?? 0) +
                  Number(cf.admissionFee ?? 0) +
                  Number(cf.examFee ?? 0) +
                  Number(cf.activityFee ?? cf.annualFee ?? 0) +
                  Number(cf.computerFee ?? 0) +
                  Number(cf.routeTransportFee ?? cf.transportFee ?? 0);
            if (total > 0) {
              classFees[clsName] = total;
            }
          }
        }
      });
    } else if (rawClassFees && typeof rawClassFees === 'object') {
      for (const [k, v] of Object.entries(rawClassFees as Record<string, unknown>)) {
        if (!/^\d+$/.test(k)) {
          const num = Number(v ?? 0);
          if (!Number.isNaN(num) && num > 0) {
            classFees[k] = num;
          }
        }
      }
    }
    const resolvedName = String(
      obj.name ?? obj.routeKey ?? obj.groupName ?? `Category ${idx + 1}`
    ).trim();
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.groupId ?? resolvedName, 'rfg', idx, seenRfg),
      name: resolvedName,
      monthlyFee: Number(obj.monthlyFee ?? obj.fee ?? 0),
      description: obj.description ? String(obj.description) : undefined,
      classFees,
    };
  });

  return {
    data: stripUndefinedDeep({
      settings,
      sessions: sessions.length > 0 ? sessions : defaults.sessions,
      classes: classes.length > 0 ? classes : defaults.classes,
      sections: sections.length > 0 ? sections : defaults.sections,
      subjects: subjects.length > 0 ? subjects : defaults.subjects,
      teachers,
      notices,
      homework,
      transportRoutes: transportRoutes.length > 0 ? transportRoutes : defaults.transportRoutes,
      routeFeeGroups,
      customTemplateConfigs: (() => {
        if (!raw.customTemplateConfigs || typeof raw.customTemplateConfigs !== 'object') {
          return {};
        }
        const cfg = { ...(raw.customTemplateConfigs as Record<string, unknown>) };
        for (const key of Object.keys(cfg)) {
          const val = cfg[key];
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            const obj = val as Record<string, unknown>;
            if (typeof obj.subHeading === 'string' && obj.subHeading.includes('454660')) {
              cfg[key] = { ...obj, subHeading: fixLegacyPin(obj.subHeading) };
            }
          }
        }
        return cfg;
      })(),
      websiteConfig: (() => {
        if (!raw.websiteConfig || typeof raw.websiteConfig !== 'object') {
          return defaults.websiteConfig;
        }
        const wc = raw.websiteConfig as NonNullable<CoreDirectoryPayload['websiteConfig']>;
        return {
          ...wc,
          ...(typeof wc.headerAddressHi === 'string'
            ? { headerAddressHi: fixLegacyPin(wc.headerAddressHi) }
            : {}),
          ...(typeof wc.headerAddressEn === 'string'
            ? { headerAddressEn: fixLegacyPin(wc.headerAddressEn) }
            : {}),
        };
      })(),
    }),
    meta,
  };
}

export function serializeCoreDirectoryForFirestore(
  payload: CoreDirectoryPayload,
  meta: CoreDirectoryFormatMeta
): Record<string, unknown> {
  return stripUndefinedDeep({
    ...payload,
    sessions: meta.sessionsAsStrings ? payload.sessions.map((s) => s.name) : payload.sessions,
    classes: meta.classesAsStrings
      ? payload.classes.map((c) => c.name)
      : payload.classes.map((c) => ({ ...c, name: c.name, className: c.name })),
    sections: meta.sectionsAsStrings
      ? payload.sections.map((s) => s.name)
      : payload.sections.map((s) => ({ ...s, name: s.name, sectionName: s.name })),
    subjects: meta.subjectsAsStrings
      ? payload.subjects.map((sub) => sub.name)
      : payload.subjects.map((sub) => ({ ...sub, name: sub.name, subjectName: sub.name })),
  });
}

export function normalizeStudentsData(
  raw: Partial<StudentsDataPayload> & Record<string, unknown>,
  defaults: StudentsDataPayload
): StudentsDataPayload {
  const resolveValidVillage = (val: unknown): string => {
    const s = String(val ?? '').trim();
    if (!s || s === '-1' || /^category\s*\d+$/i.test(s)) return 'Nagora';
    const lower = s.toLowerCase();
    if (lower.includes('palwada') || lower.includes('पलवाड़ा')) return 'Palwada';
    if (lower.includes('badagara') || lower.includes('badgara') || lower.includes('बड़ागरा'))
      return 'Badagara';
    if (lower.includes('nogawa') || lower.includes('नौगांवा') || lower.includes('नौगावा'))
      return 'Nogawa';
    if (lower.includes('babarda') || lower.includes('बबरदा')) return 'Babarda';
    if (lower.includes('nagora') || lower.includes('नागोरा')) return 'Nagora';
    return s;
  };

  const seen = new Set<string>();
  const students = asArray<Record<string, unknown>>(raw.students, []).map((obj, idx) => {
    const fullName = typeof obj.name === 'string' ? obj.name.trim() : '';
    const firstName = String(obj.firstName ?? (fullName ? fullName.split(' ')[0] : `Student`)).trim();
    const lastName = String(
      obj.lastName ?? (fullName ? fullName.split(' ').slice(1).join(' ') : '')
    ).trim();
    const validVillage = resolveValidVillage(obj.villageCategory ?? obj.busRouteId);
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.studentId ?? obj.admissionNo, 'stu', idx, seen),
      admissionNo: String(obj.admissionNo ?? `ADM-${idx + 1}`),
      rollNo: String(obj.rollNo ?? idx + 1),
      firstName,
      lastName,
      className: String(obj.className ?? obj.class ?? 'Class 1'),
      section: String(obj.section ?? 'A'),
      fatherName: String(obj.fatherName ?? ''),
      motherName: String(obj.motherName ?? ''),
      guardianPhone: String(obj.guardianPhone ?? obj.phone ?? obj.mobile ?? ''),
      address: String(obj.address ?? ''),
      dob: String(obj.dob ?? ''),
      gender: String(obj.gender ?? 'Male'),
      bloodGroup: String(obj.bloodGroup ?? ''),
      qrCodeToken: String(obj.qrCodeToken ?? `MMPS_${idx + 1}`),
      isFeeConcession: Boolean(obj.isFeeConcession),
      concessionPercent: Number(obj.concessionPercent ?? 0),
      photoUrl: String(obj.photoUrl ?? ''),
      sssmId: String(obj.sssmId ?? ''),
      familyId: String(obj.familyId ?? ''),
      aadharNo: String(obj.aadharNo ?? ''),
      caste: String(obj.caste ?? ''),
      busRouteId: validVillage,
      villageCategory: validVillage,
      bankAccountNo: String(obj.bankAccountNo ?? ''),
      ifscCode: String(obj.ifscCode ?? ''),
      status: (obj.status as 'ACTIVE' | 'TC_ISSUED' | 'INACTIVE') || 'ACTIVE',
      previousSchool: obj.previousSchool ? String(obj.previousSchool) : '',
      documentsSubmitted:
        obj.documentsSubmitted && typeof obj.documentsSubmitted === 'object'
          ? (obj.documentsSubmitted as Record<string, boolean>)
          : {},
      tcNo: obj.tcNo ? String(obj.tcNo) : undefined,
      tcIssueDate: obj.tcIssueDate ? String(obj.tcIssueDate) : undefined,
      tcReason: obj.tcReason ? String(obj.tcReason) : undefined,
    };
  });

  const seenReq = new Set<string>();
  const admissionRequests = asArray<Record<string, unknown>>(raw.admissionRequests, []).map((obj, idx) => ({
    id: ensureUniqueId(obj.id ?? obj.requestNo, 'req', idx, seenReq),
    requestNo: String(obj.requestNo ?? `REQ-${String(idx + 1).padStart(3, '0')}`),
    studentName: String(obj.studentName ?? 'Applicant'),
    fatherName: String(obj.fatherName ?? ''),
    motherName: String(obj.motherName ?? ''),
    guardianPhone: String(obj.guardianPhone ?? ''),
    whatsappPhone: String(obj.whatsappPhone ?? obj.guardianPhone ?? ''),
    dob: String(obj.dob ?? ''),
    gender: String(obj.gender ?? 'Male'),
    applyingClass: String(obj.applyingClass ?? 'Class 1'),
    villageCategory: String(obj.villageCategory ?? 'Nagora'),
    address: String(obj.address ?? ''),
    previousSchool: String(obj.previousSchool ?? ''),
    previousPercentage: String(obj.previousPercentage ?? ''),
    aadharNo: String(obj.aadharNo ?? ''),
    sssmId: String(obj.sssmId ?? ''),
    caste: String(obj.caste ?? ''),
    source:
      (obj.source as 'ONLINE_PORTAL' | 'WALK_IN' | 'WHATSAPP' | 'PHONE_CALL') || 'ONLINE_PORTAL',
    status:
      (obj.status as 'NEW' | 'FOLLOW_UP' | 'TEST_SCHEDULED' | 'APPROVED' | 'ADMITTED' | 'REJECTED') ||
      'NEW',
    followUpDate: String(obj.followUpDate ?? ''),
    notes: String(obj.notes ?? ''),
    submittedAt: String(obj.submittedAt ?? ''),
    admittedStudentId: obj.admittedStudentId ? String(obj.admittedStudentId) : undefined,
  }));

  return stripUndefinedDeep({
    students,
    studentRouteMap:
      raw.studentRouteMap && typeof raw.studentRouteMap === 'object'
        ? (raw.studentRouteMap as Record<string, string>)
        : defaults.studentRouteMap,
    studentCustomFees:
      raw.studentCustomFees && typeof raw.studentCustomFees === 'object'
        ? (raw.studentCustomFees as Record<string, number>)
        : defaults.studentCustomFees,
    studentPreviousDues:
      raw.studentPreviousDues && typeof raw.studentPreviousDues === 'object'
        ? (raw.studentPreviousDues as Record<string, number>)
        : defaults.studentPreviousDues || {},
    studentDiscounts:
      raw.studentDiscounts && typeof raw.studentDiscounts === 'object'
        ? (raw.studentDiscounts as Record<string, number>)
        : defaults.studentDiscounts || {},
    admissionRequests,
  });
}

export function normalizeFinanceData(
  raw: Partial<FinanceDataPayload> & Record<string, unknown>
): FinanceDataPayload {
  const seenFee = new Set<string>();
  const feeRecords = asArray<Record<string, unknown>>(raw.feeRecords, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.receiptId ?? obj.receiptNo, 'fee', idx, seenFee),
    studentId: String(obj.studentId ?? ''),
    studentName: String(obj.studentName ?? 'Student'),
    admissionNo: String(obj.admissionNo ?? ''),
    className: String(obj.className ?? ''),
    receiptNo: String(obj.receiptNo ?? `RCPT-${idx + 1}`),
    amount: Number(obj.amount ?? 0),
    feeType: String(obj.feeType ?? 'Tuition Fee'),
    paymentMode: (obj.paymentMode as 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE') || 'CASH',
    paymentDate: String(obj.paymentDate ?? obj.date ?? ''),
    academicYear: String(obj.academicYear ?? '2026-27'),
    status: (obj.status as 'PAID' | 'PARTIAL' | 'PENDING') || 'PAID',
    remarks: String(obj.remarks ?? ''),
    collectedBy: String(obj.collectedBy ?? 'Admin'),
    tuitionAmount: obj.tuitionAmount !== undefined ? Number(obj.tuitionAmount) : undefined,
    transportAmount: obj.transportAmount !== undefined ? Number(obj.transportAmount) : undefined,
    previousDuesAmount: obj.previousDuesAmount !== undefined ? Number(obj.previousDuesAmount) : undefined,
    otherAmount: obj.otherAmount !== undefined ? Number(obj.otherAmount) : undefined,
    otherLabel: obj.otherLabel !== undefined ? String(obj.otherLabel) : undefined,
    discountAmount: obj.discountAmount !== undefined ? Number(obj.discountAmount) : undefined,
    grossAmount: obj.grossAmount !== undefined ? Number(obj.grossAmount) : undefined,
    balanceAfterPayment: obj.balanceAfterPayment !== undefined ? Number(obj.balanceAfterPayment) : undefined,
    routeName: obj.routeName !== undefined ? String(obj.routeName) : undefined,
    installmentLabel: obj.installmentLabel !== undefined ? String(obj.installmentLabel) : undefined,
    isSiblingCombined: Boolean(obj.isSiblingCombined),
    siblingGroupId: obj.siblingGroupId !== undefined ? String(obj.siblingGroupId) : undefined,
    siblingItems: Array.isArray(obj.siblingItems)
      ? obj.siblingItems.map((item: Record<string, unknown>) => ({
          studentId: String(item.studentId ?? ''),
          studentName: String(item.studentName ?? ''),
          admissionNo: String(item.admissionNo ?? ''),
          className: String(item.className ?? ''),
          routeName: item.routeName ? String(item.routeName) : undefined,
          tuitionAmount: Number(item.tuitionAmount ?? 0),
          transportAmount: Number(item.transportAmount ?? 0),
          previousDuesAmount: Number(item.previousDuesAmount ?? 0),
          otherAmount: Number(item.otherAmount ?? 0),
          discountAmount: Number(item.discountAmount ?? 0),
          netAmount: Number(item.netAmount ?? 0),
          balanceAfterPayment:
            item.balanceAfterPayment !== undefined ? Number(item.balanceAfterPayment) : undefined,
        }))
      : undefined,
  }));

  const seenStr = new Set<string>();
  const feeStructures = asArray<Record<string, unknown>>(raw.feeStructures, []).map((obj, idx) => {
    const tuitionFee = Number(obj.tuitionFee || obj.annualTuition || obj.annualTuitionFee || 0);
    const admissionFee = Number(obj.admissionFee ?? 0);
    const examFee = Number(obj.examFee ?? 0);
    const annualFee = Number(obj.annualFee || obj.activityFee || 0);
    const computerFee = Number(obj.computerFee ?? 0);
    const sportsFee = Number(obj.sportsFee || obj.transportFee || 0);
    const computedSum =
      tuitionFee + admissionFee + examFee + annualFee + computerFee + sportsFee;
    const rawTotal = Number(obj.totalAnnualFee ?? 0);
    return {
      ...obj,
      id: ensureUniqueId(obj.id ?? obj.className, 'fstr', idx, seenStr),
      className: String(obj.className ?? `Class ${idx + 1}`),
      academicYear: String(obj.academicYear ?? '2026-27'),
      tuitionFee,
      admissionFee,
      examFee,
      annualFee,
      computerFee,
      sportsFee,
      totalAnnualFee: Math.max(rawTotal, computedSum),
    };
  });

  const seenExp = new Set<string>();
  const expenses = asArray<Record<string, unknown>>(raw.expenses, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.expenseId, 'exp', idx, seenExp),
    title: String(obj.title ?? obj.description ?? 'Expense'),
    category: String(obj.category ?? 'General'),
    amount: Number(obj.amount ?? 0),
    date: String(obj.date ?? ''),
    paymentMode: String(obj.paymentMode ?? 'CASH'),
    paidTo: String(obj.paidTo ?? ''),
  }));

  const seenSal = new Set<string>();
  const salaries = asArray<Record<string, unknown>>(raw.salaries, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.salaryId ?? obj.voucherNo, 'sal', idx, seenSal),
    teacherId: String(obj.teacherId ?? ''),
    teacherName: String(obj.teacherName ?? 'Staff'),
    month: String(obj.month ?? ''),
    year: String(obj.year ?? ''),
    basicSalary: Number(obj.basicSalary ?? 0),
    deductions: Number(obj.deductions ?? 0),
    bonus: Number(obj.bonus ?? 0),
    netPaid: Number(obj.netPaid ?? obj.amount ?? 0),
    paymentDate: String(obj.paymentDate ?? obj.date ?? ''),
    paymentMode: String(obj.paymentMode ?? 'BANK_TRANSFER'),
    voucherNo: String(obj.voucherNo ?? `SAL-${idx + 1}`),
    status: (obj.status as 'PAID' | 'PENDING') || 'PAID',
    daysInMonth: obj.daysInMonth !== undefined ? Number(obj.daysInMonth) : undefined,
    perDaySalary: obj.perDaySalary !== undefined ? Number(obj.perDaySalary) : undefined,
    presentDays: obj.presentDays !== undefined ? Number(obj.presentDays) : undefined,
    absentDays: obj.absentDays !== undefined ? Number(obj.absentDays) : undefined,
    halfDays: obj.halfDays !== undefined ? Number(obj.halfDays) : undefined,
    leaveDays: obj.leaveDays !== undefined ? Number(obj.leaveDays) : undefined,
    effectiveAbsentDays:
      obj.effectiveAbsentDays !== undefined ? Number(obj.effectiveAbsentDays) : undefined,
    absentDeduction:
      obj.absentDeduction !== undefined ? Number(obj.absentDeduction) : undefined,
    extraDeduction:
      obj.extraDeduction !== undefined ? Number(obj.extraDeduction) : undefined,
    bonusReason: obj.bonusReason ? String(obj.bonusReason) : undefined,
    deductionReason: obj.deductionReason ? String(obj.deductionReason) : undefined,
    payableAmount:
      obj.payableAmount !== undefined ? Number(obj.payableAmount) : undefined,
    previousBalanceAdjusted:
      obj.previousBalanceAdjusted !== undefined
        ? Number(obj.previousBalanceAdjusted)
        : undefined,
    dueBalance: obj.dueBalance !== undefined ? Number(obj.dueBalance) : undefined,
    advanceBalance:
      obj.advanceBalance !== undefined ? Number(obj.advanceBalance) : undefined,
    paymentDescription: obj.paymentDescription
      ? String(obj.paymentDescription)
      : undefined,
    installments: Array.isArray(obj.installments)
      ? obj.installments
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, instIdx) => ({
            id: String(item.id || `inst_${idx}_${instIdx + 1}`),
            amount: Math.max(0, Math.round(Number(item.amount ?? 0))),
            paymentDate: String(item.paymentDate ?? obj.paymentDate ?? ''),
            paymentMode: String(item.paymentMode ?? obj.paymentMode ?? 'CASH'),
            utrNumber: item.utrNumber ? String(item.utrNumber) : undefined,
            description: item.description ? String(item.description) : undefined,
          }))
      : undefined,
  }));

  const seenInc = new Set<string>();
  const incomeRecords = asArray<Record<string, unknown>>(raw.incomeRecords, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.voucherNo, 'inc', idx, seenInc),
    voucherNo: String(obj.voucherNo ?? `INC-${idx + 1}`),
    date: String(obj.date ?? ''),
    category: String(obj.category ?? 'Other Income'),
    title: String(obj.title ?? obj.description ?? 'School Income'),
    payerName: String(obj.payerName ?? ''),
    amount: Number(obj.amount ?? 0),
    paymentMode: (['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'].includes(String(obj.paymentMode))
      ? String(obj.paymentMode)
      : 'CASH') as 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE',
    remarks: obj.remarks ? String(obj.remarks) : '',
    academicYear: obj.academicYear ? String(obj.academicYear) : undefined,
    recordedBy: obj.recordedBy ? String(obj.recordedBy) : undefined,
  }));

  const rawExtras =
    raw.cashbookExtras && typeof raw.cashbookExtras === 'object'
      ? raw.cashbookExtras
      : undefined;

  const seenOnl = new Set<string>();
  const onlinePaymentRequests = asArray<Record<string, unknown>>(
    raw.onlinePaymentRequests,
    []
  ).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.requestNo, 'onlpay', idx, seenOnl),
    requestNo: String(obj.requestNo ?? `ONL-${idx + 1}`),
    studentId: String(obj.studentId ?? ''),
    admissionNo: String(obj.admissionNo ?? ''),
    studentName: String(obj.studentName ?? ''),
    fatherName: obj.fatherName ? String(obj.fatherName) : undefined,
    className: String(obj.className ?? ''),
    academicYear: String(obj.academicYear ?? ''),
    amount: Number(obj.amount ?? 0),
    paymentApp: (
      ['PhonePe', 'Google Pay', 'Paytm', 'BHIM / Bank UPI', 'Bank Transfer (NEFT/IMPS)'].includes(
        String(obj.paymentApp)
      )
        ? String(obj.paymentApp)
        : 'PhonePe'
    ) as 'PhonePe' | 'Google Pay' | 'Paytm' | 'BHIM / Bank UPI' | 'Bank Transfer (NEFT/IMPS)',
    utrNumber: String(obj.utrNumber ?? ''),
    paidDate: String(obj.paidDate ?? ''),
    submittedAt: String(obj.submittedAt ?? ''),
    payerPhone: obj.payerPhone ? String(obj.payerPhone) : undefined,
    feeMonthsNote: obj.feeMonthsNote ? String(obj.feeMonthsNote) : undefined,
    screenshotDataUri: obj.screenshotDataUri ? String(obj.screenshotDataUri) : undefined,
    status: (['PENDING', 'APPROVED', 'REJECTED'].includes(String(obj.status))
      ? String(obj.status)
      : 'PENDING') as 'PENDING' | 'APPROVED' | 'REJECTED',
    reviewedBy: obj.reviewedBy ? String(obj.reviewedBy) : undefined,
    reviewedAt: obj.reviewedAt ? String(obj.reviewedAt) : undefined,
    rejectionReason: obj.rejectionReason ? String(obj.rejectionReason) : undefined,
    generatedReceiptNo: obj.generatedReceiptNo ? String(obj.generatedReceiptNo) : undefined,
    generatedFeeRecordId: obj.generatedFeeRecordId ? String(obj.generatedFeeRecordId) : undefined,
    isSiblingCombined: Boolean(obj.isSiblingCombined),
    familyId: obj.familyId ? String(obj.familyId) : undefined,
    siblingAllocations: Array.isArray(obj.siblingAllocations)
      ? obj.siblingAllocations
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .map((s) => ({
            studentId: String(s.studentId ?? ''),
            admissionNo: String(s.admissionNo ?? ''),
            studentName: String(s.studentName ?? ''),
            className: String(s.className ?? ''),
            amount: Number(s.amount ?? 0),
            balanceBefore: s.balanceBefore !== undefined ? Number(s.balanceBefore) : undefined,
          }))
      : undefined,
    generatedFeeRecordIds: Array.isArray(obj.generatedFeeRecordIds)
      ? obj.generatedFeeRecordIds.map((id) => String(id))
      : undefined,
  }));

  return stripUndefinedDeep({
    feeRecords,
    feeStructures,
    expenses,
    salaries,
    incomeRecords,
    ...(rawExtras ? { cashbookExtras: rawExtras } : {}),
    onlinePaymentRequests,
  });
}

export function normalizeAcademicOps(
  raw: Partial<AcademicOpsPayload> & Record<string, unknown>
): AcademicOpsPayload {
  const seenExm = new Set<string>();
  const exams = asArray<Record<string, unknown>>(raw.exams, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.examId, 'exm', idx, seenExm),
    name: String(obj.name ?? obj.examName ?? `Exam ${idx + 1}`),
    academicYear: String(obj.academicYear ?? '2026-27'),
    className: String(obj.className ?? 'Class 1'),
    startDate: String(obj.startDate ?? ''),
    endDate: String(obj.endDate ?? ''),
    examType: (obj.examType as 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL' | 'UNIT_TEST' | 'PRE_BOARD') || 'ANNUAL',
    shiftTime: String(obj.shiftTime ?? '09:00 AM - 12:00 PM'),
    roomNo: String(obj.roomNo ?? 'Hall-1'),
    passingPercent: Number(obj.passingPercent ?? 33),
    status: (obj.status as 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'RESULT_PUBLISHED') || 'UPCOMING',
  }));

  const seenSch = new Set<string>();
  const examSchedules = asArray<Record<string, unknown>>(raw.examSchedules, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? `${obj.examId}_${obj.subject}`, 'esch', idx, seenSch),
    examId: String(obj.examId ?? ''),
    className: String(obj.className ?? 'Class 1'),
    subject: String(obj.subject ?? ''),
    SubjectCode: String(obj.SubjectCode ?? ''),
    examDate: String(obj.examDate ?? ''),
    dayName: String(obj.dayName ?? ''),
    shift: (obj.shift as 'MORNING' | 'AFTERNOON') || 'MORNING',
    startTime: String(obj.startTime ?? '09:00 AM'),
    endTime: String(obj.endTime ?? '12:00 PM'),
    roomNo: String(obj.roomNo ?? 'Hall-1'),
    invigilatorName: String(obj.invigilatorName ?? ''),
    maxTheoryMarks: Number(obj.maxTheoryMarks ?? 80),
    maxPracticalMarks: Number(obj.maxPracticalMarks ?? 20),
    passingMarks: Number(obj.passingMarks ?? 33),
    syllabusNotes: String(obj.syllabusNotes ?? ''),
  }));

  const seenEAtt = new Set<string>();
  const examAttendance = asArray<Record<string, unknown>>(raw.examAttendance, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? `${obj.examId}_${obj.subject}_${obj.studentId}`, 'eatt', idx, seenEAtt),
    examId: String(obj.examId ?? ''),
    scheduleId: String(obj.scheduleId ?? ''),
    className: String(obj.className ?? ''),
    section: String(obj.section ?? 'A'),
    subject: String(obj.subject ?? ''),
    examDate: String(obj.examDate ?? ''),
    studentId: String(obj.studentId ?? ''),
    status: (obj.status as 'PRESENT' | 'ABSENT' | 'LEAVE' | 'UFM') || 'PRESENT',
    answerSheetNo: String(obj.answerSheetNo ?? ''),
    seatNo: String(obj.seatNo ?? ''),
    remarks: String(obj.remarks ?? ''),
    invigilatorName: String(obj.invigilatorName ?? ''),
  }));

  const seenMrk = new Set<string>();
  const examMarks = asArray<Record<string, unknown>>(raw.examMarks, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? `${obj.examId}_${obj.studentId}_${obj.subject}`, 'mrk', idx, seenMrk),
    examId: String(obj.examId ?? ''),
    studentId: String(obj.studentId ?? ''),
    className: String(obj.className ?? ''),
    subject: String(obj.subject ?? ''),
    maxMarks: Number(obj.maxMarks ?? 100),
    obtainedMarks: Number(obj.obtainedMarks ?? 0),
    theoryMarks: obj.theoryMarks !== undefined ? Number(obj.theoryMarks) : undefined,
    practicalMarks: obj.practicalMarks !== undefined ? Number(obj.practicalMarks) : undefined,
    maxTheoryMarks: obj.maxTheoryMarks !== undefined ? Number(obj.maxTheoryMarks) : undefined,
    maxPracticalMarks: obj.maxPracticalMarks !== undefined ? Number(obj.maxPracticalMarks) : undefined,
    isAbsent: Boolean(obj.isAbsent),
    grade: String(obj.grade ?? ''),
    remarks: String(obj.remarks ?? ''),
  }));

  const seenSAtt = new Set<string>();
  const studentAttendance = asArray<Record<string, unknown>>(raw.studentAttendance, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? `${obj.studentId}_${obj.date}`, 'satt', idx, seenSAtt),
    studentId: String(obj.studentId ?? ''),
    className: String(obj.className ?? ''),
    section: String(obj.section ?? 'A'),
    date: String(obj.date ?? ''),
    status: (obj.status as 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE' | 'LEAVE') || 'PRESENT',
  }));

  const seenTAtt = new Set<string>();
  const teacherAttendance = asArray<Record<string, unknown>>(raw.teacherAttendance, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? `${obj.teacherId}_${obj.date}`, 'tatt', idx, seenTAtt),
    teacherId: String(obj.teacherId ?? ''),
    teacherName: String(obj.teacherName ?? ''),
    date: String(obj.date ?? ''),
    status: (obj.status as 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE' | 'LEAVE') || 'PRESENT',
    reason: obj.reason ? String(obj.reason) : undefined,
  }));

  const seenTt = new Set<string>();
  const timetableEntries = asArray<Record<string, unknown>>(raw.timetableEntries, []).map((obj, idx) => {
    const rawCombinedClasses = Array.isArray(obj.combinedClasses)
      ? obj.combinedClasses.map((c) => String(c ?? '').trim()).filter(Boolean)
      : undefined;
    return {
      ...obj,
      id: ensureUniqueId(obj.id, 'tt', idx, seenTt),
      className: String(obj.className ?? 'Class 1'),
      section: String(obj.section ?? 'A'),
      day: (obj.day as 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday') || 'Monday',
      periodNo: Number(obj.periodNo ?? idx + 1),
      startTime: String(obj.startTime ?? '09:00'),
      endTime: String(obj.endTime ?? '09:40'),
      subject: String(obj.subject ?? ''),
      teacherName: String(obj.teacherName ?? ''),
      combinedGroupId: obj.combinedGroupId ? String(obj.combinedGroupId) : undefined,
      combinedGroupLabel: obj.combinedGroupLabel ? String(obj.combinedGroupLabel) : undefined,
      combinedClasses: rawCombinedClasses && rawCombinedClasses.length > 0 ? Array.from(new Set(rawCombinedClasses)) : undefined,
      combinedBatchId: obj.combinedBatchId ? String(obj.combinedBatchId) : undefined,
    };
  });

  const seenCg = new Set<string>();
  const combinedClassGroups = asArray<Record<string, unknown>>(raw.combinedClassGroups, [])
    .map((obj, idx) => {
      const classes = Array.isArray(obj.classes)
        ? Array.from(new Set(obj.classes.map((c) => String(c ?? '').trim()).filter(Boolean)))
        : [];
      const fallbackLabel = classes.join(' + ');
      return {
        id: ensureUniqueId(obj.id, 'cg', idx, seenCg),
        label: String(obj.label ?? fallbackLabel).trim() || fallbackLabel,
        classes,
        section: obj.section ? String(obj.section).trim() : undefined,
        roomNo: obj.roomNo ? String(obj.roomNo).trim() : undefined,
      };
    })
    .filter((grp) => grp.classes.length >= 2);

  const seenLv = new Set<string>();
  const leaveRequests = asArray<Record<string, unknown>>(raw.leaveRequests, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.leaveId, 'lv', idx, seenLv),
    applicantType: (obj.applicantType as 'STUDENT' | 'TEACHER') || 'TEACHER',
    applicantId: String(obj.applicantId ?? ''),
    applicantName: String(obj.applicantName ?? obj.name ?? 'Applicant'),
    applicantPhone: obj.applicantPhone ? String(obj.applicantPhone) : undefined,
    classOrRole: String(obj.classOrRole ?? ''),
    fromDate: String(obj.fromDate ?? ''),
    toDate: String(obj.toDate ?? ''),
    reason: String(obj.reason ?? ''),
    status: (obj.status as 'PENDING' | 'APPROVED' | 'REJECTED') || 'PENDING',
    createdAt: String(obj.createdAt ?? obj.date ?? ''),
  }));

  const seenBk = new Set<string>();
  const libraryBooks = asArray<Record<string, unknown>>(raw.libraryBooks, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.bookId ?? obj.accessionNo, 'bk', idx, seenBk),
    accessionNo: String(obj.accessionNo ?? `LIB-${idx + 101}`),
    title: String(obj.title ?? 'Book'),
    author: String(obj.author ?? ''),
    category: String(obj.category ?? 'General'),
    totalCopies: Number(obj.totalCopies ?? 1),
    availableCopies: Number(obj.availableCopies ?? obj.totalCopies ?? 1),
  }));

  const seenIss = new Set<string>();
  const libraryIssues = asArray<Record<string, unknown>>(raw.libraryIssues, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.issueId, 'iss', idx, seenIss),
    bookId: String(obj.bookId ?? ''),
    bookTitle: String(obj.bookTitle ?? ''),
    borrowerType: (obj.borrowerType as 'STUDENT' | 'TEACHER') || 'STUDENT',
    borrowerId: String(obj.borrowerId ?? ''),
    borrowerName: String(obj.borrowerName ?? ''),
    issueDate: String(obj.issueDate ?? ''),
    dueDate: String(obj.dueDate ?? ''),
    status: (obj.status as 'ISSUED' | 'RETURNED') || 'ISSUED',
  }));

  const seenHol = new Set<string>();
  const hasExplicitHolidays = Array.isArray(raw.holidays);
  const rawHolidays = hasExplicitHolidays ? asArray<Record<string, unknown>>(raw.holidays, []) : [];
  const holidays: SchoolHoliday[] = hasExplicitHolidays
    ? rawHolidays.map((obj, idx) => {
        const fromDate = String(obj.fromDate ?? obj.date ?? '');
        const toDate = String(obj.toDate ?? obj.fromDate ?? obj.date ?? fromDate);
        return {
          ...obj,
          id: ensureUniqueId(obj.id ?? obj.holidayId ?? `hol_${fromDate}`, 'hol', idx, seenHol),
          title: String(obj.title ?? obj.name ?? 'School Holiday'),
          titleHi: String(obj.titleHi ?? obj.title ?? 'विद्यालय अवकाश'),
          fromDate,
          toDate,
          category: (obj.category as HolidayCategory) || 'FESTIVAL',
          description: String(obj.description ?? ''),
          academicYear: String(obj.academicYear ?? '2026-27'),
        };
      })
    : DEFAULT_MP_SCHOOL_HOLIDAYS;

  return stripUndefinedDeep({
    exams,
    examSchedules,
    examAttendance,
    examMarks,
    studentAttendance,
    teacherAttendance,
    timetableEntries,
    combinedClassGroups,
    leaveRequests,
    libraryBooks,
    libraryIssues,
    holidays,
    syllabusItems: Array.isArray(raw.syllabusItems)
      ? (raw.syllabusItems as AcademicOpsPayload['syllabusItems'])
      : [],
    ptmEvents: Array.isArray(raw.ptmEvents)
      ? (raw.ptmEvents as AcademicOpsPayload['ptmEvents'])
      : [],
    visitorGatePasses: Array.isArray(raw.visitorGatePasses)
      ? (raw.visitorGatePasses as AcademicOpsPayload['visitorGatePasses'])
      : [],
    inventoryAssets: Array.isArray(raw.inventoryAssets)
      ? (raw.inventoryAssets as AcademicOpsPayload['inventoryAssets'])
      : [],
    bellConfig: raw.bellConfig,
    onlineResultConfig: normalizeOnlineResultConfig(raw.onlineResultConfig),
  });
}

export function normalizeAccessControl(
  raw: Partial<AccessControlPayload> & Record<string, unknown>,
  defaults: AccessControlPayload
): AccessControlPayload {
  const rawRoles = asArray(raw.roles, defaults.roles);
  const seenRole = new Set<string>();
  const roles = rawRoles.map((item, idx) => {
    if (typeof item === 'string') {
      const r = ensureUniqueId(item, 'ROLE', idx, seenRole) as UserRole;
      return { role: r, label: r, description: '' };
    }
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const r = ensureUniqueId(obj.role ?? obj.id ?? obj.name, 'ROLE', idx, seenRole) as UserRole;
    return {
      ...obj,
      role: r,
      label: String(obj.label ?? obj.name ?? r),
      description: String(obj.description ?? ''),
    };
  });

  const seenCred = new Set<string>();
  const credentials = asArray<Record<string, unknown>>(raw.credentials, []).map((obj, idx) => ({
    ...obj,
    id: ensureUniqueId(obj.id ?? obj.entityId ?? obj.username, 'cred', idx, seenCred),
    entityType: (obj.entityType as 'TEACHER' | 'STUDENT') || 'TEACHER',
    entityId: String(obj.entityId ?? ''),
    name: String(obj.name ?? obj.username ?? 'User'),
    username: String(obj.username ?? ''),
    password: String(obj.password ?? ''),
    roleOrClass: String(obj.roleOrClass ?? obj.role ?? ''),
    isActive: obj.isActive !== false,
    updatedAt: String(obj.updatedAt ?? ''),
  }));

  const rawPerms =
    raw.permissions && typeof raw.permissions === 'object' && !Array.isArray(raw.permissions)
      ? (raw.permissions as Record<string, unknown>)
      : {};
  const permissions: Record<string, string[]> = { ...defaults.permissions };
  for (const [k, v] of Object.entries(rawPerms)) {
    if (Array.isArray(v)) {
      permissions[k] = v.map(String);
    }
  }

  const rawPortalPerms =
    raw.portalPermissions && typeof raw.portalPermissions === 'object'
      ? (raw.portalPermissions as unknown as Record<string, unknown>)
      : {};
  const defaultPortalPerms = defaults.portalPermissions || {
    allowStudentPasswordChange: false,
    allowStudentProfileEdit: false,
    allowTeacherPasswordChange: false,
    allowTeacherProfileEdit: false,
  };
  const portalPermissions = {
    allowStudentPasswordChange:
      typeof rawPortalPerms.allowStudentPasswordChange === 'boolean'
        ? rawPortalPerms.allowStudentPasswordChange
        : defaultPortalPerms.allowStudentPasswordChange,
    allowStudentProfileEdit:
      typeof rawPortalPerms.allowStudentProfileEdit === 'boolean'
        ? rawPortalPerms.allowStudentProfileEdit
        : defaultPortalPerms.allowStudentProfileEdit,
    allowTeacherPasswordChange:
      typeof rawPortalPerms.allowTeacherPasswordChange === 'boolean'
        ? rawPortalPerms.allowTeacherPasswordChange
        : defaultPortalPerms.allowTeacherPasswordChange,
    allowTeacherProfileEdit:
      typeof rawPortalPerms.allowTeacherProfileEdit === 'boolean'
        ? rawPortalPerms.allowTeacherProfileEdit
        : defaultPortalPerms.allowTeacherProfileEdit,
  };

  return stripUndefinedDeep({
    roles: roles.length > 0 ? roles : defaults.roles,
    permissions,
    credentials,
    portalPermissions,
    superAdminConfigured: raw.superAdminConfigured !== false,
    updatedAt: String(raw.updatedAt ?? defaults.updatedAt),
  });
}
