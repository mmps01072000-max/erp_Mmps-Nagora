import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Bus,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  Image as ImageIcon,
  IndianRupee,
  Landmark,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { UdisePlusAutoHub } from './UdisePlusAutoHub';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import { Student } from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { exportStyledExcelWorkbook } from '../../lib/styledExcelUtils';

export type MpRegisterId =
  | 'scholar_register'
  | 'tc_register'
  | 'samagra_scholarship'
  | 'student_attendance_reg'
  | 'staff_service_reg'
  | 'cashbook_audit_reg'
  | 'udise_auto_hub'
  | 'udise_enrollment_prapatra'
  | 'rte_reimbursement_prapatra'
  | 'result_goswara_prapatra'
  | 'transport_safety_prapatra'
  | 'staff_payroll_prapatra'
  | 'school_inspection_prapatra';

interface RegisterMeta {
  id: MpRegisterId;
  group: 'REGISTER' | 'PRAPATRA';
  code: string;
  titleHi: string;
  titleEn: string;
  deptHi: string;
  orientation: 'LANDSCAPE' | 'PORTRAIT';
  icon: React.ComponentType<{ className?: string }>;
}

const MP_REGISTERS_CATALOG: RegisterMeta[] = [
  // A. 6 Official M.P. Govt Statutory Registers
  {
    id: 'scholar_register',
    group: 'REGISTER',
    code: 'पंजी-01',
    titleHi: 'दाखिल-खारिज पंजी (Scholar Register)',
    titleEn: 'Scholar Admission & Withdrawal Register',
    deptHi: 'म.प्र. शिक्षा संहिता / लोक शिक्षण संचालनालय (DPI)',
    orientation: 'LANDSCAPE',
    icon: BookMarked,
  },
  {
    id: 'tc_register',
    group: 'REGISTER',
    code: 'पंजी-02',
    titleHi: 'TC निर्गमन पंजी (TC Issue Register)',
    titleEn: 'Transfer Certificate (TC) Issue Register',
    deptHi: 'शिक्षा पोर्टल / म.प्र. स्कूल शिक्षा विभाग',
    orientation: 'LANDSCAPE',
    icon: FileCheck2,
  },
  {
    id: 'samagra_scholarship',
    group: 'REGISTER',
    code: 'पंजी-03',
    titleHi: 'समग्र मैपिंग व छात्रवृत्ति पंजी',
    titleEn: 'Shiksha Portal Samagra & Scholarship Register',
    deptHi: 'शिक्षा पोर्टल (shikshaportal.mp.gov.in)',
    orientation: 'LANDSCAPE',
    icon: ShieldCheck,
  },
  {
    id: 'student_attendance_reg',
    group: 'REGISTER',
    code: 'पंजी-04',
    titleHi: 'मासिक छात्र उपस्थिति पंजिका सारांश',
    titleEn: 'Monthly Student Attendance Register',
    deptHi: 'राज्य शिक्षा केंद्र (RSKMP) मासिक उपस्थिति नियम',
    orientation: 'LANDSCAPE',
    icon: UserCheck,
  },
  {
    id: 'staff_service_reg',
    group: 'REGISTER',
    code: 'पंजी-05',
    titleHi: 'शिक्षक एवं कर्मचारी सेवा-पुस्तिका पंजी',
    titleEn: 'Staff Establishment & Service Register',
    deptHi: 'U-DISE+ टीचर मॉड्यूल / BEO कार्यालय',
    orientation: 'LANDSCAPE',
    icon: Users,
  },
  {
    id: 'cashbook_audit_reg',
    group: 'REGISTER',
    code: 'पंजी-06',
    titleHi: 'विद्यालय आय-व्यय कैश बुक पंजी',
    titleEn: 'School Fee, Income & Expense Cash Book',
    deptHi: 'वार्षिक लेखा व ऑडिट पंजिका (Audit Register)',
    orientation: 'LANDSCAPE',
    icon: IndianRupee,
  },
  // B. Official M.P. Govt Inspection, UDISE+ Auto-Fill & Portal Prapatra
  {
    id: 'udise_auto_hub',
    group: 'PRAPATRA',
    code: 'UDISE+ AUTO',
    titleHi: 'UDISE+ ऑटो-फिल, ऑडिट व बल्क Excel हब',
    titleEn: 'UDISE+ Auto-Fill, Audit & Bulk Excel Hub',
    deptHi: 'UDISE+ पोर्टल (sdms.udiseplus.gov.in) — 3-शीट बल्क अपलोड, PEN/APAAR ऑडिट व टीचर प्रोफाइल',
    orientation: 'LANDSCAPE',
    icon: Sparkles,
  },
  {
    id: 'udise_enrollment_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-A',
    titleHi: 'U-DISE+ कक्षावार नामांकन व जाति प्रपत्र',
    titleEn: 'U-DISE+ Class × Category × Gender Matrix',
    deptHi: 'U-DISE+ (udiseplus.gov.in) DCF नामांकन प्रपत्र',
    orientation: 'LANDSCAPE',
    icon: FileSpreadsheet,
  },
  {
    id: 'rte_reimbursement_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-B',
    titleHi: 'RTE 25% निःशुल्क प्रवेश व प्रतिपूर्ति प्रपत्र',
    titleEn: 'RTE 25% Quota & Fee Reimbursement Claim Form',
    deptHi: 'म.प्र. आरटीई पोर्टल (rteportal.mp.gov.in)',
    orientation: 'LANDSCAPE',
    icon: Landmark,
  },
  {
    id: 'result_goswara_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-C',
    titleHi: 'वार्षिक परीक्षाफल RSKMP गोश्वारा पत्रक',
    titleEn: 'Annual CCE Result Gazette / Goswara Patrak',
    deptHi: 'राज्य शिक्षा केंद्र (RSKMP / MPBSE) परीक्षाफल गोश्वारा',
    orientation: 'LANDSCAPE',
    icon: GraduationCap,
  },
  {
    id: 'transport_safety_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-D',
    titleHi: 'शाला परिवहन व बस सुरक्षा जाँच पंजी',
    titleEn: 'School Bus Safety & MP RTO Compliance Register',
    deptHi: 'म.प्र. परिवहन विभाग / माननीय सर्वोच्च न्यायालय गाइडलाइन',
    orientation: 'LANDSCAPE',
    icon: Bus,
  },
  {
    id: 'staff_payroll_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-E',
    titleHi: 'मासिक स्टॉफ उपस्थिति एवं वेतन पत्रक',
    titleEn: 'Monthly Staff Attendance & Payroll Acquittance Roll',
    deptHi: 'वेतन वितरण एवं उपस्थिति प्रमाणन पत्रक',
    orientation: 'LANDSCAPE',
    icon: Wallet,
  },
  {
    id: 'school_inspection_prapatra',
    group: 'PRAPATRA',
    code: 'प्रपत्र-F',
    titleHi: 'शाला निरीक्षण व विद्यालय प्रोफ़ाइल प्रपत्र',
    titleEn: 'BEO / DEO / BRCC School Inspection Proforma',
    deptHi: 'जिला/विकासखंड शिक्षा अधिकारी (DEO / BEO / BRCC) निरीक्षण प्रपत्र',
    orientation: 'PORTRAIT',
    icon: ClipboardCheck,
  },
];

function getFullName(s: Student): string {
  return `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student';
}

function normalizeCategory(caste?: string): 'GEN' | 'OBC' | 'SC' | 'ST' | 'MINORITY' {
  const c = (caste || '').trim().toUpperCase();
  if (c.includes('ST') || c.includes('TRIBE') || c.includes('जनजाति')) return 'ST';
  if (c.includes('SC') || c.includes('SCHEDULED') || c.includes('अनुसूचित')) return 'SC';
  if (c.includes('OBC') || c.includes('पिछड़ा')) return 'OBC';
  if (c.includes('MIN') || c.includes('MUSLIM') || c.includes('अल्पसंख्यक')) return 'MINORITY';
  return 'GEN';
}

function isGirl(gender?: string): boolean {
  const g = (gender || '').trim().toUpperCase();
  return g === 'FEMALE' || g === 'F' || g === 'GIRL' || g.includes('बालिका') || g.includes('महिला');
}

function computeMpGrade(pct: number): 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' {
  if (pct >= 91) return 'A+';
  if (pct >= 81) return 'A';
  if (pct >= 71) return 'B+';
  if (pct >= 61) return 'B';
  if (pct >= 51) return 'C+';
  if (pct >= 33) return 'C';
  return 'D';
}

function exportTableToStyledExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  meta?: {
    sheetName?: string;
    reportTitle?: string;
    reportSubtitle?: string;
    schoolName?: string;
    schoolAddress?: string;
    sessionLabel?: string;
    orientation?: 'landscape' | 'portrait';
  }
) {
  exportStyledExcelWorkbook(filename, [
    {
      sheetName: (meta?.sheetName || 'MP_Govt_Register').slice(0, 31),
      reportTitle: meta?.reportTitle || filename.replace(/_/g, ' '),
      reportSubtitle: meta?.reportSubtitle,
      schoolName: meta?.schoolName,
      schoolAddress: meta?.schoolAddress,
      sessionLabel: meta?.sessionLabel,
      theme: 'MP_GOVT_OFFICIAL',
      orientation: meta?.orientation || 'landscape',
      headers,
      rows,
    },
  ]);
}

export const MpGovtRegistersView: React.FC = () => {
  const {
    lang,
    userRole,
    accessControl,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    mediaCache,
  } = useErp();

  const allowedMpRegisterIds = useMemo<MpRegisterId[]>(() => {
    return MP_REGISTERS_CATALOG.map((m) => m.id).filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'mp_registers', id)
    );
  }, [userRole, accessControl.permissions]);

  const [selectedId, setSelectedId] = useState<MpRegisterId>(
    () => allowedMpRegisterIds[0] || 'scholar_register'
  );

  useEffect(() => {
    if (allowedMpRegisterIds.length > 0 && !allowedMpRegisterIds.includes(selectedId)) {
      setSelectedId(allowedMpRegisterIds[0]);
    }
  }, [allowedMpRegisterIds, selectedId]);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => todayIso().slice(0, 7));
  const [selectedExamName, setSelectedExamName] = useState<string>('ALL');
  const [exporting, setExporting] = useState<boolean>(false);

  // Statutory Header Meta (inline cleanly below school name, editable on the fly)
  const settings = coreDirectory.settings;
  const [udiseCode, setUdiseCode] = useState<string>(settings.uDiseCode || '23240100101');
  const [recognitionNo, setRecognitionNo] = useState<string>(
    settings.affiliationNo || 'MP Govt Recognized'
  );
  const [districtBlock, setDistrictBlock] = useState<string>(
    `${settings.district || 'धार (Dhar)'} / बदनावर (Badnawar)`
  );
  const [mediumLabel, setMediumLabel] = useState<string>('हिन्दी / English');

  // Center Rounded Watermark Logo Controls (full transparent, never hidden behind columns/rows)
  const [showWatermark, setShowWatermark] = useState<boolean>(true);
  const [watermarkSize, setWatermarkSize] = useState<number>(280);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.09);

  // Editable Infrastructure Checklist for BEO/DEO Inspection Proforma (Prapatra-F)
  const [infraChecklist, setInfraChecklist] = useState<
    Array<{ id: string; labelHi: string; labelEn: string; value: string; status: 'उपलब्ध / Available' | 'आंशिक / Partial' | 'आवश्यक / Needed' }>
  >([
    { id: 'rooms', labelHi: 'कुल अध्यापन कक्ष (Classrooms)', labelEn: 'Total Classrooms', value: '14 पक्के एवं हवादार कक्ष', status: 'उपलब्ध / Available' },
    { id: 'water', labelHi: 'स्वच्छ पेयजल व्यवस्था (RO / Handpump)', labelEn: 'Safe Drinking Water', value: 'RO पेयजल व टंकी उपलब्ध', status: 'उपलब्ध / Available' },
    { id: 'toilets', labelHi: 'बालक व बालिका पृथक शौचालय', labelEn: 'Separate Boys & Girls Toilets', value: 'बालक (3) + बालिका (3) क्रियाशील', status: 'उपलब्ध / Available' },
    { id: 'boundary', labelHi: 'पक्की बाउंड्री वॉल व मुख्य द्वार', labelEn: 'Boundary Wall & Security Gate', value: 'पूर्ण सुरक्षित परिसर', status: 'उपलब्ध / Available' },
    { id: 'electricity', labelHi: 'विद्युत, पंखे व इन्वर्टर बैकअप', labelEn: 'Electricity, Fans & Backup', value: 'सभी कक्षों में संचालित', status: 'उपलब्ध / Available' },
    { id: 'fire', labelHi: 'अग्निशमन यंत्र व प्राथमिक उपचार (First Aid)', labelEn: 'Fire Safety & First Aid Kit', value: 'रिफिल्ड यंत्र व मेडिकल बॉक्स', status: 'उपलब्ध / Available' },
    { id: 'cctv', labelHi: 'CCTV कैमरे एवं डिजिटल उपस्थिति', labelEn: 'CCTV Surveillance & ERP', value: 'प्रमुख स्थानों व कार्यालय में सक्रिय', status: 'उपलब्ध / Available' },
    { id: 'playground', labelHi: 'खेल मैदान व खेलकूद सामग्री', labelEn: 'Playground & Sports Kit', value: 'उपलब्ध एवं नियमित अभ्यास', status: 'उपलब्ध / Available' },
  ]);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  useReportActiveSubTab('mp_registers', selectedId);

  // Listen for sidebar sub-tab selection
  useEffect(() => {
    const consumePending = () => {
      try {
        const raw = sessionStorage.getItem('mmps_pending_subtab');
        if (!raw) return;
        const parsed = JSON.parse(raw) as { tab?: string; subTab?: string };
        if (parsed.tab === 'mp_registers' && parsed.subTab) {
          if (
            MP_REGISTERS_CATALOG.some((r) => r.id === parsed.subTab) &&
            isSubTabAllowedForRole(userRole, accessControl.permissions, 'mp_registers', parsed.subTab)
          ) {
            setSelectedId(parsed.subTab as MpRegisterId);
          }
          sessionStorage.removeItem('mmps_pending_subtab');
        }
      } catch {
        // ignore
      }
    };
    consumePending();
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string; subTab?: string }>).detail;
      if (detail?.tab === 'mp_registers' && detail.subTab) {
        if (
          MP_REGISTERS_CATALOG.some((r) => r.id === detail.subTab) &&
          isSubTabAllowedForRole(userRole, accessControl.permissions, 'mp_registers', detail.subTab)
        ) {
          setSelectedId(detail.subTab as MpRegisterId);
        }
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const activeMeta = useMemo(
    () => MP_REGISTERS_CATALOG.find((m) => m.id === selectedId) || MP_REGISTERS_CATALOG[0],
    [selectedId]
  );

  const roundedCrestLogo = resolveDocumentLogo(settings, mediaCache);
  const principalSigUrl = resolveMediaUri(settings.principalSignaturePath, mediaCache);
  const principalSealUrl = resolveMediaUri(settings.principalSealPath, mediaCache);

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    coreDirectory.classes.forEach((c) => c.name && set.add(c.name));
    studentsData.students.forEach((s) => s.className && set.add(s.className));
    return Array.from(set);
  }, [coreDirectory.classes, studentsData.students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentsData.students.filter((s) => {
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (!q) return true;
      const hay = `${getFullName(s)} ${s.admissionNo} ${s.fatherName} ${s.motherName} ${s.sssmId} ${s.aadharNo} ${s.guardianPhone} ${s.villageCategory || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [studentsData.students, classFilter, searchQuery]);

  const activeStudents = useMemo(
    () => filteredStudents.filter((s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'),
    [filteredStudents]
  );

  const tcStudents = useMemo(() => {
    const explicit = filteredStudents.filter(
      (s) => s.status === 'TC_ISSUED' || Boolean(s.tcNo) || Boolean(s.tcIssueDate)
    );
    return explicit.length > 0 ? explicit : filteredStudents.slice(0, 10);
  }, [filteredStudents]);

  // 1. U-DISE+ Class × Category × Gender Matrix
  const udiseMatrix = useMemo(() => {
    const classesToShow = classFilter === 'ALL' ? allClasses : [classFilter];
    const rows = classesToShow.map((cls) => {
      const list = studentsData.students.filter(
        (s) => s.className === cls && s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
      );
      const count = (cat: 'GEN' | 'OBC' | 'SC' | 'ST' | 'MINORITY', girl: boolean) =>
        list.filter((s) => normalizeCategory(s.caste) === cat && isGirl(s.gender) === girl).length;

      const genB = count('GEN', false), genG = count('GEN', true);
      const obcB = count('OBC', false), obcG = count('OBC', true);
      const scB = count('SC', false), scG = count('SC', true);
      const stB = count('ST', false), stG = count('ST', true);
      const minB = count('MINORITY', false), minG = count('MINORITY', true);
      const totalB = genB + obcB + scB + stB + minB;
      const totalG = genG + obcG + scG + stG + minG;
      return {
        className: cls,
        genB, genG, obcB, obcG, scB, scG, stB, stG, minB, minG,
        totalB, totalG, total: totalB + totalG,
      };
    });
    const grand = rows.reduce(
      (acc, r) => ({
        genB: acc.genB + r.genB,
        genG: acc.genG + r.genG,
        obcB: acc.obcB + r.obcB,
        obcG: acc.obcG + r.obcG,
        scB: acc.scB + r.scB,
        scG: acc.scG + r.scG,
        stB: acc.stB + r.stB,
        stG: acc.stG + r.stG,
        minB: acc.minB + r.minB,
        minG: acc.minG + r.minG,
        totalB: acc.totalB + r.totalB,
        totalG: acc.totalG + r.totalG,
        total: acc.total + r.total,
      }),
      { genB: 0, genG: 0, obcB: 0, obcG: 0, scB: 0, scG: 0, stB: 0, stG: 0, minB: 0, minG: 0, totalB: 0, totalG: 0, total: 0 }
    );
    return { rows, grand };
  }, [allClasses, classFilter, studentsData.students]);

  // 2. RTE Eligible / Fee Concession Students
  const rteStudents = useMemo(() => {
    const concessionList = activeStudents.filter(
      (s) =>
        s.isFeeConcession ||
        (s.concessionPercent || 0) > 0 ||
        (studentsData.studentDiscounts?.[s.id] || 0) > 0
    );
    return concessionList;
  }, [activeStudents, studentsData.studentDiscounts]);

  const getAnnualFeeForClass = (cls: string, studentId: string): number => {
    if (studentsData.studentCustomFees?.[studentId]) {
      return Number(studentsData.studentCustomFees[studentId]);
    }
    const fs = financeData.feeStructures.find((f) => f.className === cls);
    return fs ? Number(fs.totalAnnualFee || fs.tuitionFee || 0) : 6000;
  };

  // 3. Monthly Student Attendance Summary
  const monthlyStudentAttendance = useMemo(() => {
    const monthPrefix = selectedMonth;
    const recs = academicOps.studentAttendance.filter((a) => (a.date || '').startsWith(monthPrefix));
    const uniqueDates = new Set(recs.map((r) => r.date));
    const totalWorkingDays = uniqueDates.size;

    return activeStudents.map((s) => {
      const sRecs = recs.filter((r) => r.studentId === s.id);
      const present = sRecs.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const absent = sRecs.filter((r) => r.status === 'ABSENT').length;
      const leave = sRecs.filter((r) => r.status === 'LEAVE').length;
      const denom = sRecs.length || totalWorkingDays;
      const pct = denom > 0 ? Math.round((present / denom) * 100) : 0;
      return { student: s, workingDays: denom, present, absent, leave, pct };
    });
  }, [academicOps.studentAttendance, activeStudents, selectedMonth]);

  // 4. Combined Cash Book (Fee Receipts + School Income + Expenses + Salaries)
  const cashBookEntries = useMemo(() => {
    type CashRow = {
      id: string;
      date: string;
      voucher: string;
      particulars: string;
      category: string;
      mode: string;
      income: number;
      expense: number;
    };
    const items: CashRow[] = [];

    financeData.feeRecords.forEach((f) => {
      items.push({
        id: `fee_${f.id}`,
        date: f.paymentDate || todayIso(),
        voucher: f.receiptNo || 'FEE',
        particulars: `छात्र शुल्क: ${f.studentName} (${f.className}) - ${f.feeType}`,
        category: 'Student Fee',
        mode: f.paymentMode || 'CASH',
        income: Number(f.amount || 0),
        expense: 0,
      });
    });

    (financeData.incomeRecords || []).forEach((inc) => {
      items.push({
        id: `inc_${inc.id}`,
        date: inc.date || todayIso(),
        voucher: inc.voucherNo || 'INC',
        particulars: `${inc.title} (${inc.payerName || 'Other'})`,
        category: inc.category || 'School Income',
        mode: inc.paymentMode || 'CASH',
        income: Number(inc.amount || 0),
        expense: 0,
      });
    });

    financeData.expenses.forEach((ex) => {
      items.push({
        id: `exp_${ex.id}`,
        date: ex.date || todayIso(),
        voucher: `EXP-${ex.id.slice(-4).toUpperCase()}`,
        particulars: `${ex.title} (भुगतान: ${ex.paidTo || 'Vendor'})`,
        category: ex.category || 'Expense',
        mode: ex.paymentMode || 'CASH',
        income: 0,
        expense: Number(ex.amount || 0),
      });
    });

    financeData.salaries.forEach((sal) => {
      items.push({
        id: `sal_${sal.id}`,
        date: sal.paymentDate || todayIso(),
        voucher: sal.voucherNo || 'SAL',
        particulars: `स्टॉफ वेतन: ${sal.teacherName} (${sal.month} ${sal.year})`,
        category: 'Staff Salary',
        mode: sal.paymentMode || 'BANK',
        income: 0,
        expense: Number(sal.netPaid || 0),
      });
    });

    const q = searchQuery.trim().toLowerCase();
    const sorted = items
      .filter((it) => !q || `${it.voucher} ${it.particulars} ${it.category}`.toLowerCase().includes(q))
      .sort((a, b) => a.date.localeCompare(b.date));

    let running = 0;
    return sorted.map((it) => {
      running += it.income - it.expense;
      return { ...it, balance: running };
    });
  }, [financeData, searchQuery]);

  // 5. Annual Result Goswara (RSKMP CCE Grade-wise Summary)
  const examNames = useMemo(() => {
    const set = new Set<string>();
    academicOps.exams.forEach((e) => e.name && set.add(e.name));
    return Array.from(set);
  }, [academicOps.exams]);

  const resultGoswaraRows = useMemo(() => {
    const classesToShow = classFilter === 'ALL' ? allClasses : [classFilter];
    return classesToShow.map((cls) => {
      const enrolled = studentsData.students.filter(
        (s) => s.className === cls && s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
      );
      const classExams = academicOps.exams.filter(
        (e) => e.className === cls && (selectedExamName === 'ALL' || e.name === selectedExamName)
      );
      const examIds = new Set(classExams.map((e) => e.id));
      const classMarks = academicOps.examMarks.filter(
        (m) => m.className === cls && (examIds.size === 0 || examIds.has(m.examId))
      );

      const grades = { 'A+': 0, A: 0, 'B+': 0, B: 0, 'C+': 0, C: 0, D: 0 };
      let appeared = 0;
      let passed = 0;

      enrolled.forEach((st) => {
        const stMarks = classMarks.filter((m) => m.studentId === st.id);
        if (stMarks.length === 0) return;
        appeared += 1;
        const maxSum = stMarks.reduce((s, m) => s + Number(m.maxMarks || 100), 0);
        const obtSum = stMarks.reduce((s, m) => s + (m.isAbsent ? 0 : Number(m.obtainedMarks || 0)), 0);
        const pct = maxSum > 0 ? (obtSum / maxSum) * 100 : 0;
        const g = computeMpGrade(pct);
        grades[g] += 1;
        if (pct >= 33) passed += 1;
      });

      const passPct = appeared > 0 ? Math.round((passed / appeared) * 100) : 0;
      return {
        className: cls,
        enrolled: enrolled.length,
        appeared,
        passed,
        ...grades,
        passPct,
      };
    });
  }, [academicOps.exams, academicOps.examMarks, allClasses, classFilter, selectedExamName, studentsData.students]);

  // 6. Staff Attendance & Payroll Acquittance Roll
  const staffPayrollRows = useMemo(() => {
    const recs = academicOps.teacherAttendance.filter((a) => (a.date || '').startsWith(selectedMonth));
    const q = searchQuery.trim().toLowerCase();
    return coreDirectory.teachers
      .filter((t) => !q || `${t.name} ${t.employeeId || ''} ${t.phone} ${t.designation || ''}`.toLowerCase().includes(q))
      .map((teacher) => {
        const tRecs = recs.filter((r) => r.teacherId === teacher.id);
        const present =
          tRecs.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length +
          tRecs.filter((r) => r.status === 'HALF_DAY').length * 0.5;
        const halfDay = tRecs.filter((r) => r.status === 'HALF_DAY').length;
        const absent = tRecs.filter((r) => r.status === 'ABSENT').length;
        const leave = tRecs.filter((r) => r.status === 'LEAVE').length;
        const monthlySalary = Number(teacher.salary || 0);
        const perDay = monthlySalary / 30;
        const deduction = Math.round((absent + halfDay * 0.5) * perDay);
        const netPayable = Math.max(0, monthlySalary - deduction);
        return { teacher, present, halfDay, absent, leave, monthlySalary, deduction, netPayable };
      });
  }, [academicOps.teacherAttendance, coreDirectory.teachers, searchQuery, selectedMonth]);

  // 7. Transport Routes with assigned student counts
  const transportRows = useMemo(() => {
    return coreDirectory.transportRoutes.map((route) => {
      const assignedCount = Object.values(studentsData.studentRouteMap || {}).filter(
        (rid) => rid === route.id
      ).length;
      return { route, assignedCount };
    });
  }, [coreDirectory.transportRoutes, studentsData.studentRouteMap]);

  // Quick badge counts for each of the 12 cards
  const registerCounts: Record<MpRegisterId, number> = {
    scholar_register: filteredStudents.length,
    tc_register: tcStudents.length,
    samagra_scholarship: activeStudents.length,
    student_attendance_reg: monthlyStudentAttendance.length,
    staff_service_reg: coreDirectory.teachers.length,
    cashbook_audit_reg: cashBookEntries.length,
    udise_auto_hub: activeStudents.length,
    udise_enrollment_prapatra: udiseMatrix.grand.total,
    rte_reimbursement_prapatra: rteStudents.length,
    result_goswara_prapatra: resultGoswaraRows.length,
    transport_safety_prapatra: transportRows.length,
    staff_payroll_prapatra: staffPayrollRows.length,
    school_inspection_prapatra: infraChecklist.length,
  };

  // Print / PDF / Excel Export Handlers
  const getExportTitle = () =>
    `MP_Govt_${activeMeta.code}_${activeMeta.id}_${activeSession}`.replace(/\s+/g, '_');

  const handlePrint = () => {
    if (!sheetRef.current) return;
    printElementWithStyles(sheetRef.current, getExportTitle(), {
      orientation: activeMeta.orientation,
      marginPreset: 'TIGHT',
    });
  };

  const handlePdf = async () => {
    if (!sheetRef.current) return;
    setExporting(true);
    try {
      await saveElementToPdf(sheetRef.current, getExportTitle(), {
        orientation: activeMeta.orientation,
        marginPreset: 'TIGHT',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleJpeg = async () => {
    if (!sheetRef.current) return;
    setExporting(true);
    try {
      await saveElementToJpeg(sheetRef.current, getExportTitle(), {
        orientation: activeMeta.orientation,
        marginPreset: 'TIGHT',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = () => {
    const file = getExportTitle();
    const exportTableToCsv = (
      fname: string,
      headers: string[],
      rows: Array<Array<string | number>>
    ) => {
      exportTableToStyledExcel(fname, headers, rows, {
        sheetName: `${activeMeta.code}_${activeMeta.id}`.slice(0, 31),
        reportTitle: `${activeMeta.titleEn} (${activeMeta.titleHi})`,
        reportSubtitle: `${activeMeta.deptHi} | U-DISE: ${udiseCode} | ${districtBlock}`,
        schoolName: settings.schoolName,
        schoolAddress: settings.address,
        sessionLabel: activeSession,
        orientation: activeMeta.orientation === 'PORTRAIT' ? 'portrait' : 'landscape',
      });
    };
    switch (selectedId) {
      case 'scholar_register':
        exportTableToCsv(
          file,
          ['S.No', 'Scholar/Admission No', 'Admission Date', 'Student Name', 'Father Name', 'Mother Name', 'DOB', 'Gender', 'Category', 'Samagra ID', 'Aadhaar No', 'Class', 'Village/Address', 'Mobile', 'Status/TC No'],
          filteredStudents.map((s, i) => [
            i + 1, s.admissionNo, s.admissionDate || '', getFullName(s), s.fatherName, s.motherName,
            s.dob || '', s.gender || '', s.caste || 'General', s.sssmId || '', s.aadharNo || '',
            `${s.className}${s.section ? `-${s.section}` : ''}`, s.villageCategory || s.address || '',
            s.guardianPhone || '', s.tcNo ? `TC: ${s.tcNo}` : s.status || 'ACTIVE',
          ])
        );
        break;
      case 'tc_register':
        exportTableToCsv(
          file,
          ['S.No', 'TC No', 'Scholar No', 'Student Name', 'Father Name', 'DOB', 'Samagra ID', 'Class', 'TC Issue Date', 'Reason'],
          tcStudents.map((s, i) => [
            i + 1, s.tcNo || `TC/${activeSession}/${String(i + 1).padStart(3, '0')}`, s.admissionNo,
            getFullName(s), s.fatherName, s.dob || '', s.sssmId || '', s.className,
            s.tcIssueDate || todayIso(), s.tcReason || 'Higher Studies',
          ])
        );
        break;
      case 'samagra_scholarship':
        exportTableToCsv(
          file,
          ['S.No', 'Samagra ID (9-Digit)', 'Family ID (8-Digit)', 'Student Name', 'Father Name', 'Class', 'Category', 'Gender', 'Aadhaar', 'Bank Account', 'IFSC Code', 'Concession %'],
          activeStudents.map((s, i) => [
            i + 1, s.sssmId || 'PENDING', s.familyId || 'PENDING', getFullName(s), s.fatherName,
            s.className, s.caste || 'General', s.gender || '', s.aadharNo || '',
            s.bankAccountNo || 'PENDING', s.ifscCode || '', s.concessionPercent || 0,
          ])
        );
        break;
      case 'student_attendance_reg':
        exportTableToCsv(
          file,
          ['S.No', 'Roll No', 'Scholar No', 'Student Name', 'Father Name', 'Class', 'Working Days', 'Present', 'Absent', 'Leave', 'Attendance %'],
          monthlyStudentAttendance.map((r, i) => [
            i + 1, r.student.rollNo || i + 1, r.student.admissionNo, getFullName(r.student),
            r.student.fatherName, r.student.className, r.workingDays, r.present, r.absent, r.leave, `${r.pct}%`,
          ])
        );
        break;
      case 'staff_service_reg':
        exportTableToCsv(
          file,
          ['S.No', 'Emp ID', 'Name', 'Designation', 'Father/Husband Name', 'DOB', 'Mobile', 'Qualification', 'Joining Date', 'Samagra ID', 'Aadhaar', 'Monthly Salary'],
          coreDirectory.teachers.map((t, i) => [
            i + 1, t.employeeId || `EMP-${i + 1}`, t.name, t.designation || 'Teacher',
            t.fatherOrHusbandName || '', t.dob || '', t.phone, t.qualification || '',
            t.joiningDate || '', t.samagraId || '', t.aadharNo || '', t.salary || 0,
          ])
        );
        break;
      case 'cashbook_audit_reg':
        exportTableToCsv(
          file,
          ['S.No', 'Date', 'Voucher/Receipt No', 'Particulars', 'Category', 'Mode', 'Income (INR)', 'Expense (INR)', 'Running Balance (INR)'],
          cashBookEntries.map((e, i) => [
            i + 1, e.date, e.voucher, e.particulars, e.category, e.mode, e.income, e.expense, e.balance,
          ])
        );
        break;
      case 'udise_enrollment_prapatra':
        exportTableToCsv(
          file,
          ['Class', 'Gen Boys', 'Gen Girls', 'OBC Boys', 'OBC Girls', 'SC Boys', 'SC Girls', 'ST Boys', 'ST Girls', 'Minority Boys', 'Minority Girls', 'Total Boys', 'Total Girls', 'Grand Total'],
          [
            ...udiseMatrix.rows.map((r) => [
              r.className, r.genB, r.genG, r.obcB, r.obcG, r.scB, r.scG, r.stB, r.stG, r.minB, r.minG, r.totalB, r.totalG, r.total,
            ]),
            ['GRAND TOTAL', udiseMatrix.grand.genB, udiseMatrix.grand.genG, udiseMatrix.grand.obcB, udiseMatrix.grand.obcG, udiseMatrix.grand.scB, udiseMatrix.grand.scG, udiseMatrix.grand.stB, udiseMatrix.grand.stG, udiseMatrix.grand.minB, udiseMatrix.grand.minG, udiseMatrix.grand.totalB, udiseMatrix.grand.totalG, udiseMatrix.grand.total],
          ]
        );
        break;
      case 'rte_reimbursement_prapatra':
        exportTableToCsv(
          file,
          ['S.No', 'Scholar No', 'Samagra ID', 'Student Name', 'Father Name', 'Class', 'Category', 'Aadhaar', 'Annual Fee', 'Concession %', 'Claim/Waiver Amount'],
          rteStudents.map((s, i) => {
            const fee = getAnnualFeeForClass(s.className, s.id);
            const claim = s.concessionPercent
              ? Math.round((fee * s.concessionPercent) / 100)
              : Number(studentsData.studentDiscounts?.[s.id] || fee);
            return [
              i + 1, s.admissionNo, s.sssmId || '', getFullName(s), s.fatherName, s.className,
              s.caste || 'General', s.aadharNo || '', fee, `${s.concessionPercent || 100}%`, claim,
            ];
          })
        );
        break;
      case 'result_goswara_prapatra':
        exportTableToCsv(
          file,
          ['Class', 'Enrolled', 'Appeared', 'Passed', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'Pass %'],
          resultGoswaraRows.map((r) => [
            r.className, r.enrolled, r.appeared, r.passed, r['A+'], r.A, r['B+'], r.B, r['C+'], r.C, r.D, `${r.passPct}%`,
          ])
        );
        break;
      case 'transport_safety_prapatra':
        exportTableToCsv(
          file,
          ['S.No', 'Route Name', 'Vehicle No', 'Driver Name', 'Driver Phone', 'Assigned Students', 'Monthly Fee'],
          transportRows.map((r, i) => [
            i + 1, r.route.routeName, r.route.vehicleNo || '', r.route.driverName || '',
            r.route.driverPhone || '', r.assignedCount, r.route.monthlyFee || 0,
          ])
        );
        break;
      case 'staff_payroll_prapatra':
        exportTableToCsv(
          file,
          ['S.No', 'Emp ID', 'Staff Name', 'Designation', 'Present', 'Absent', 'Leave', 'Monthly Salary', 'Deduction', 'Net Payable'],
          staffPayrollRows.map((r, i) => [
            i + 1, r.teacher.employeeId || `EMP-${i + 1}`, r.teacher.name, r.teacher.designation || 'Teacher',
            r.present, r.absent, r.leave, r.monthlySalary, r.deduction, r.netPayable,
          ])
        );
        break;
      case 'school_inspection_prapatra':
        exportTableToCsv(
          file,
          ['S.No', 'Inspection Parameter (Hindi)', 'Parameter (English)', 'Details', 'Status'],
          infraChecklist.map((item, i) => [i + 1, item.labelHi, item.labelEn, item.value, item.status])
        );
        break;
    }
  };

  // Summary metrics for Cashbook & Inspection
  const totalCashIncome = cashBookEntries.reduce((s, r) => s + r.income, 0);
  const totalCashExpense = cashBookEntries.reduce((s, r) => s + r.expense, 0);
  const ptrRatio =
    coreDirectory.teachers.length > 0
      ? `${Math.round(udiseMatrix.grand.total / coreDirectory.teachers.length)} : 1`
      : '—';

  return (
    <div className="space-y-4">
      {/* Top Executive Header Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Landmark className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              {lang === 'hi'
                ? 'म.प्र. शासन आधिकारिक स्कूल रजिस्टर, प्रपत्र व UDISE+ ऑटो-फिल केंद्र (13-in-1)'
                : 'M.P. Govt. Official School Registers, Prapatra & UDISE+ Auto-Fill Hub (13-in-1)'}
            </span>
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {lang === 'hi'
              ? 'लोक शिक्षण संचालनालय (DPI), राज्य शिक्षा केंद्र (RSKMP), शिक्षा पोर्टल, RTE एवं UDISE+ ऑटो-फिल बल्क Excel — 1 क्लिक में लाइव डेटा से तैयार, प्रिंट, PDF व Excel निर्यात करें।'
              : 'All mandatory MP School Education Dept., RSKMP, Shiksha Portal, RTE & UDISE+ Auto-Fill Bulk Excel — auto-populated from live ERP data in 1 click.'}
          </p>
        </div>
        {selectedId !== 'udise_auto_hub' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{lang === 'hi' ? '1-क्लिक प्रिंट करें' : '1-Click Print'}</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handlePdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? '...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleJpeg}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              <span>{lang === 'hi' ? 'HD JPEG डाउनलोड' : 'HD JPEG'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{lang === 'hi' ? 'Excel / CSV डाउनलोड' : 'Export Excel/CSV'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 12-Item Selector Catalog (Split cleanly into 6 Statutory Registers + 6 Govt Prapatra) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {(['REGISTER', 'PRAPATRA'] as const).map((group) => {
          const items = MP_REGISTERS_CATALOG.filter(
            (m) => m.group === group && allowedMpRegisterIds.includes(m.id)
          );
          if (items.length === 0) return null;
          return (
            <div key={group} className="bg-white border border-slate-200 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  {group === 'REGISTER'
                    ? lang === 'hi'
                      ? 'A. म.प्र. शासन के 6 अनिवार्य स्कूल रजिस्टर (Statutory Registers)'
                      : 'A. 6 Mandatory School Registers (MP Education Code)'
                    : lang === 'hi'
                    ? 'B. म.प्र. शासन के 6 अनिवार्य प्रपत्र व पोर्टल रिपोर्ट (Inspection Prapatra)'
                    : 'B. 6 Mandatory Inspection & Portal Prapatra (U-DISE+ / RTE / BEO)'}
                </h2>
                <span className="text-[10px] font-bold text-slate-500">1-Click Ready</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = selectedId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playRoyalTabSound();
                        setSelectedId(item.id);
                      }}
                      className={`text-left p-3 rounded-2xl transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${getRoyalGlossyTabClass(idx, active)}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-2xs">
                          <Icon className="w-3 h-3" />
                          <span>{item.code}</span>
                        </span>
                        <span className="text-[10px] font-mono font-black tabular-nums opacity-95">
                          {registerCounts[item.id]} rec
                        </span>
                      </div>
                      <div>
                        <div className="text-xs font-extrabold leading-snug line-clamp-2">
                          {lang === 'hi' ? item.titleHi : item.titleEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Dedicated UDISE+ Auto-Fill, Audit & Bulk Excel Hub OR Classic Printable Statutory Registers */}
      {selectedId === 'udise_auto_hub' ? (
        <UdisePlusAutoHub />
      ) : (
        <>
      {/* Filters, Inline Statutory Meta & Full-Transparent Center Watermark Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'नाम, दाखिल-खारिज क्र., समग्र आईडी या मोबाइल से खोजें...'
                  : 'Search by name, scholar no., Samagra ID, phone...'
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="ALL">{lang === 'hi' ? 'सभी कक्षाएँ (All Classes)' : 'All Classes'}</option>
            {allClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          {(selectedId === 'student_attendance_reg' || selectedId === 'staff_payroll_prapatra') && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            />
          )}

          {selectedId === 'result_goswara_prapatra' && (
            <select
              value={selectedExamName}
              onChange={(e) => setSelectedExamName(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी परीक्षाएँ (Combined)' : 'All Exams Combined'}</option>
              {examNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}

          {/* Quick Center Logo Watermark Controls */}
          <div className="flex flex-wrap items-center gap-3 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 ml-auto">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#0B1D51]"
              />
              <span>{lang === 'hi' ? 'सेंटर लोगो' : 'Center Logo'}</span>
            </label>
            {showWatermark && (
              <>
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-600">
                  <span>{lang === 'hi' ? 'साइज:' : 'Size:'}</span>
                  <input
                    type="range"
                    min={50}
                    max={560}
                    value={watermarkSize}
                    onChange={(e) => setWatermarkSize(Number(e.target.value))}
                    className="w-20 accent-[#0B1D51]"
                  />
                  <span className="font-mono tabular-nums w-9">{watermarkSize}px</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-600">
                  <span>{lang === 'hi' ? 'पारदर्शिता:' : 'Opacity:'}</span>
                  <input
                    type="range"
                    min={2}
                    max={45}
                    value={Math.round(watermarkOpacity * 100)}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value) / 100)}
                    className="w-16 accent-[#0B1D51]"
                  />
                  <span className="font-mono tabular-nums w-7">{Math.round(watermarkOpacity * 100)}%</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Inline Editable U-DISE / Recognition / District Info (shown cleanly below school name) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={udiseCode}
            onChange={(e) => setUdiseCode(e.target.value)}
            placeholder="U-DISE Code"
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono"
          />
          <input
            type="text"
            value={recognitionNo}
            onChange={(e) => setRecognitionNo(e.target.value)}
            placeholder="मान्यता क्र. / Recognition No."
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs"
          />
          <input
            type="text"
            value={districtBlock}
            onChange={(e) => setDistrictBlock(e.target.value)}
            placeholder="जिला / विकासखंड"
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs"
          />
          <input
            type="text"
            value={mediumLabel}
            onChange={(e) => setMediumLabel(e.target.value)}
            placeholder="माध्यम (हिन्दी / English)"
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs"
          />
        </div>
      </div>

      {/* PRINT-READY OFFICIAL M.P. GOVT REGISTER / PRAPATRA SHEET */}
      <div className="bg-slate-200/70 border border-slate-300 rounded-xl p-3 sm:p-5 overflow-x-auto">
        <div
          ref={sheetRef}
          style={{
            width: activeMeta.orientation === 'LANDSCAPE' ? '1060px' : '794px',
            minHeight: activeMeta.orientation === 'LANDSCAPE' ? '735px' : '1080px',
            margin: '0 auto',
            backgroundColor: '#FFFFFF',
            border: '2.5px solid #0F2744',
            outline: '1.5px solid #B45309',
            outlineOffset: '-6px',
            padding: '20px 22px',
            boxSizing: 'border-box',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: '"Noto Sans Devanagari", "Plus Jakarta Sans", system-ui, sans-serif',
            color: '#0F172A',
          }}
        >
          {/* FULL-TRANSPARENT ROUNDED SCHOOL CREST WATERMARK (zIndex 30 — NEVER HIDDEN BEHIND ANY COLUMN OR ROW) */}
          {showWatermark && roundedCrestLogo && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                zIndex: 30,
                mixBlendMode: 'multiply',
                overflow: 'hidden',
              }}
            >
              <img
                src={roundedCrestLogo}
                alt=""
                style={{
                  width: `${watermarkSize}px`,
                  height: `${watermarkSize}px`,
                  maxWidth: '94%',
                  maxHeight: '94%',
                  objectFit: 'contain',
                  borderRadius: '9999px',
                  backgroundColor: 'transparent',
                  opacity: watermarkOpacity,
                  mixBlendMode: 'multiply',
                  userSelect: 'none',
                }}
              />
            </div>
          )}

          {/* OFFICIAL 2-COLOR LOGO + SCHOOL NAME HEADER (NO CIRCULAR LOGO IN HEADER, NO TOP BOXES) */}
          <div
            style={{
              textAlign: 'center',
              borderBottom: '2.5px solid #B45309',
              paddingBottom: '8px',
              marginBottom: '10px',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <img
              src={DEFAULT_SCHOOL_CREST}
              alt={settings.schoolName || 'School Banner'}
              style={{
                height: '66px',
                maxWidth: '100%',
                objectFit: 'contain',
                margin: '0 auto',
                display: 'block',
                mixBlendMode: 'multiply',
              }}
            />
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', marginTop: '3px' }}>
              {settings.address || 'नगोरा, तहसील बदनावर, जिला धार (मध्य प्रदेश) - 454001'}
              {settings.phone ? ` · मो.: ${settings.phone}` : ''}
            </div>
            <div style={{ fontSize: '10px', fontWeight: 800, color: '#0F2744', marginTop: '2px' }}>
              {activeMeta.deptHi}
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px 10px',
                fontSize: '10px',
                color: '#1E293B',
                marginTop: '3px',
              }}
            >
              <span>
                <strong style={{ color: '#0F2744' }}>U-DISE:</strong>{' '}
                <span style={{ fontFamily: 'monospace', fontWeight: 800 }}>{udiseCode}</span>
              </span>
              <span style={{ color: '#B45309', fontWeight: 900 }}>·</span>
              <span>
                <strong style={{ color: '#0F2744' }}>मान्यता क्र.:</strong> <strong>{recognitionNo}</strong>
              </span>
              <span style={{ color: '#B45309', fontWeight: 900 }}>·</span>
              <span>
                <strong style={{ color: '#0F2744' }}>जिला/ब्लॉक:</strong> <strong>{districtBlock}</strong>
              </span>
              <span style={{ color: '#B45309', fontWeight: 900 }}>·</span>
              <span>
                <strong style={{ color: '#0F2744' }}>माध्यम:</strong> <strong>{mediumLabel}</strong>
              </span>
              <span style={{ color: '#B45309', fontWeight: 900 }}>·</span>
              <span>
                <strong style={{ color: '#0F2744' }}>शैक्षणिक सत्र:</strong> <strong>{activeSession}</strong>
              </span>
            </div>
          </div>

          {/* REGISTER / PRAPATRA TITLE RIBBON */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginBottom: '10px',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0F2744' }}>
              प्रपत्र / पंजी क्र.: <span style={{ color: '#B45309' }}>{activeMeta.code}</span>
              {classFilter !== 'ALL' ? ` · कक्षा: ${classFilter}` : ' · समस्त कक्षाएँ'}
            </div>
            <div
              style={{
                backgroundColor: '#0F2744',
                color: '#FFFFFF',
                padding: '4px 16px',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 900,
                textAlign: 'center',
                letterSpacing: '0.03em',
              }}
            >
              {activeMeta.titleHi}
            </div>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', textAlign: 'right' }}>
              दिनांक: <strong>{formatDateDMY(todayIso())}</strong>
              {(selectedId === 'student_attendance_reg' || selectedId === 'staff_payroll_prapatra') && (
                <span> · माह: <strong>{selectedMonth}</strong></span>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* DYNAMIC BODY FOR EACH OF THE 12 M.P. GOVT REGISTERS & PRAPATRA */}
          {/* ============================================================== */}
          <div style={{ flex: 1, position: 'relative', zIndex: 2 }}>
            {/* 1. SCHOLAR REGISTER (दाखिल-खारिज पंजी) */}
            {selectedId === 'scholar_register' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'दाखिल-खारिज क्र.', 'प्रवेश दिनांक', 'छात्र/छात्रा का नाम', 'पिता का नाम', 'माता का नाम', 'जन्मतिथि', 'लिंग', 'वर्ग/जाति', 'समग्र आईडी', 'आधार क्र.', 'कक्षा', 'ग्राम/पता', 'मोबाइल नं.', 'स्थिति / TC'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '4px 4px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={15} style={{ border: '1px solid #94A3B8', padding: '18px', textAlign: 'center', color: '#64748B' }}>
                        चयनित फ़िल्टर में कोई छात्र रिकॉर्ड नहीं मिला।
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s, idx) => (
                      <tr key={s.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{idx + 1}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace', fontWeight: 800 }}>{s.admissionNo}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', whiteSpace: 'nowrap' }}>{s.admissionDate ? formatDateDMY(s.admissionDate) : '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 800 }}>{getFullName(s)}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px' }}>{s.fatherName || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px' }}>{s.motherName || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', whiteSpace: 'nowrap' }}>{s.dob ? formatDateDMY(s.dob) : '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center' }}>{isGirl(s.gender) ? 'बालिका' : 'बालक'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center' }}>{s.caste || 'GEN'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.sssmId || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.aadharNo || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 700 }}>{s.className}{s.section ? `-${s.section}` : ''}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px' }}>{s.villageCategory || s.address || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.guardianPhone || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 700 }}>
                          {s.tcNo ? `TC: ${s.tcNo}` : s.status === 'TC_ISSUED' ? 'TC जारी' : 'अध्ययनरत'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* 2. TC ISSUE REGISTER (TC निर्गमन पंजी) */}
            {selectedId === 'tc_register' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'पुस्तक क्र.', 'TC क्रमांक', 'दाखिल-खारिज क्र.', 'छात्र का नाम', 'पिता / माता का नाम', 'जन्मतिथि', 'समग्र आईडी', 'अंतिम कक्षा', 'जारी दिनांक', 'शाला छोड़ने का कारण', 'प्राप्तकर्ता हस्ताक्षर'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px 5px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tcStudents.map((s, idx) => (
                    <tr key={s.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', textAlign: 'center' }}>01</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', fontFamily: 'monospace', fontWeight: 800 }}>
                        {s.tcNo || `TC/${activeSession}/${String(idx + 1).padStart(3, '0')}`}
                      </td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', fontFamily: 'monospace' }}>{s.admissionNo}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', fontWeight: 800 }}>{getFullName(s)}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px' }}>{s.fatherName} / {s.motherName || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px' }}>{s.dob ? formatDateDMY(s.dob) : '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', fontFamily: 'monospace' }}>{s.sssmId || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', fontWeight: 700 }}>{s.className}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px' }}>{s.tcIssueDate ? formatDateDMY(s.tcIssueDate) : '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px' }}>{s.tcReason || 'उच्च अध्ययन / स्थानांतरण'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 5px', width: '95px' }} />
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 3. SHIKSHA PORTAL SAMAGRA & SCHOLARSHIP REGISTER */}
            {selectedId === 'samagra_scholarship' && (
              <div className="space-y-2">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '10.5px', marginBottom: '6px' }}>
                  <div style={{ border: '1px solid #94A3B8', padding: '4px 8px', borderRadius: '4px' }}>
                    कुल छात्र: <strong>{activeStudents.length}</strong>
                  </div>
                  <div style={{ border: '1px solid #94A3B8', padding: '4px 8px', borderRadius: '4px' }}>
                    समग्र आईडी पूर्ण: <strong style={{ color: '#15803D' }}>{activeStudents.filter((s) => Boolean(s.sssmId)).length}</strong>
                  </div>
                  <div style={{ border: '1px solid #94A3B8', padding: '4px 8px', borderRadius: '4px' }}>
                    आधार नंबर पूर्ण: <strong style={{ color: '#0F2744' }}>{activeStudents.filter((s) => Boolean(s.aadharNo)).length}</strong>
                  </div>
                  <div style={{ border: '1px solid #94A3B8', padding: '4px 8px', borderRadius: '4px' }}>
                    बैंक खाता पूर्ण: <strong style={{ color: '#B45309' }}>{activeStudents.filter((s) => Boolean(s.bankAccountNo)).length}</strong>
                  </div>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', backgroundColor: 'transparent' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                      {['क्र.', 'समग्र आईडी (9 अंक)', 'परिवार आईडी (8 अंक)', 'छात्र का नाम', 'पिता का नाम', 'कक्षा', 'वर्ग', 'लिंग', 'आधार क्र.', 'बैंक खाता क्र.', 'IFSC कोड', 'ई-केवाईसी / स्थिति'].map((h) => (
                        <th key={h} style={{ border: '1px solid #334155', padding: '4.5px 4px', textAlign: 'left', fontWeight: 800 }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeStudents.map((s, idx) => {
                      const ready = Boolean(s.sssmId && s.aadharNo && s.bankAccountNo);
                      return (
                        <tr key={s.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace', fontWeight: 800, color: s.sssmId ? '#0F172A' : '#DC2626' }}>
                            {s.sssmId || 'अपूर्ण'}
                          </td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.familyId || '—'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 800 }}>{getFullName(s)}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px' }}>{s.fatherName}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 700 }}>{s.className}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center' }}>{s.caste || 'GEN'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', textAlign: 'center' }}>{isGirl(s.gender) ? 'F' : 'M'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.aadharNo || 'अपूर्ण'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.bankAccountNo || 'अपूर्ण'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontFamily: 'monospace' }}>{s.ifscCode || '—'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 4px', fontWeight: 800, color: ready ? '#15803D' : '#B45309' }}>
                            {ready ? 'पूर्ण / Verified' : 'अपडेट आवश्यक'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* 4. MONTHLY STUDENT ATTENDANCE REGISTER */}
            {selectedId === 'student_attendance_reg' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'रोल नं.', 'दाखिल-खारिज क्र.', 'छात्र/छात्रा का नाम', 'पिता का नाम', 'कक्षा', 'कार्यदिवस', 'उपस्थिति (P)', 'अनुपस्थिति (A)', 'अवकाश (L)', 'उपस्थिति %', 'RSKMP स्थिति'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthlyStudentAttendance.map((row, idx) => (
                    <tr key={row.student.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontFamily: 'monospace' }}>{row.student.rollNo || idx + 1}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', fontFamily: 'monospace' }}>{row.student.admissionNo}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', fontWeight: 800 }}>{getFullName(row.student)}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px' }}>{row.student.fatherName}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', fontWeight: 700 }}>{row.student.className}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{row.workingDays}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontWeight: 800, color: '#15803D', fontVariantNumeric: 'tabular-nums' }}>{row.present}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontWeight: 800, color: '#DC2626', fontVariantNumeric: 'tabular-nums' }}>{row.absent}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{row.leave}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', textAlign: 'center', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{row.pct}%</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px 5px', fontWeight: 700, color: row.workingDays === 0 ? '#64748B' : row.pct >= 75 ? '#15803D' : '#DC2626' }}>
                        {row.workingDays === 0 ? 'डेटा प्रतीक्षित' : row.pct >= 75 ? 'नियमित (≥75%)' : 'कम उपस्थिति (<75%)'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 5. STAFF ESTABLISHMENT & SERVICE REGISTER */}
            {selectedId === 'staff_service_reg' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'कर्मचारी आईडी', 'शिक्षक / कर्मचारी का नाम', 'पद (Designation)', 'पिता / पति का नाम', 'जन्मतिथि', 'शैक्षणिक योग्यता', 'नियुक्ति दिनांक', 'समग्र आईडी', 'आधार क्र.', 'मोबाइल नं.', 'मासिक वेतन'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '4.5px 4px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coreDirectory.teachers.map((t, idx) => (
                    <tr key={t.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace', fontWeight: 700 }}>{t.employeeId || `EMP-${String(idx + 1).padStart(2, '0')}`}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', fontWeight: 800 }}>{t.name}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px' }}>{t.designation || 'शिक्षक (Teacher)'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px' }}>{t.fatherOrHusbandName || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', whiteSpace: 'nowrap' }}>{t.dob ? formatDateDMY(t.dob) : '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px' }}>{t.qualification || 'Graduate / B.Ed'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', whiteSpace: 'nowrap' }}>{t.joiningDate ? formatDateDMY(t.joiningDate) : '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace' }}>{t.samagraId || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace' }}>{t.aadharNo || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace' }}>{t.phone || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'right', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(t.salary || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 6. SCHOOL INCOME-EXPENSE CASH BOOK AUDIT REGISTER */}
            {selectedId === 'cashbook_audit_reg' && (
              <div className="space-y-2">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '11px', marginBottom: '6px' }}>
                  <div style={{ border: '1px solid #94A3B8', padding: '5px 10px', borderRadius: '4px' }}>
                    कुल आय (Total Income): <strong style={{ color: '#15803D' }}>{formatCurrency(totalCashIncome)}</strong>
                  </div>
                  <div style={{ border: '1px solid #94A3B8', padding: '5px 10px', borderRadius: '4px' }}>
                    कुल व्यय (Total Expense): <strong style={{ color: '#DC2626' }}>{formatCurrency(totalCashExpense)}</strong>
                  </div>
                  <div style={{ border: '1px solid #94A3B8', padding: '5px 10px', borderRadius: '4px' }}>
                    अंतिम शेष (Closing Balance): <strong style={{ color: '#0F2744' }}>{formatCurrency(totalCashIncome - totalCashExpense)}</strong>
                  </div>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', backgroundColor: 'transparent' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                      {['क्र.', 'दिनांक', 'रसीद / वाउचर क्र.', 'विवरण (Particulars)', 'मद (Category)', 'माध्यम', 'आय (₹)', 'व्यय (₹)', 'शेष (Balance ₹)'].map((h) => (
                        <th key={h} style={{ border: '1px solid #334155', padding: '4.5px 5px', textAlign: 'left', fontWeight: 800 }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cashBookEntries.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ border: '1px solid #94A3B8', padding: '18px', textAlign: 'center', color: '#64748B' }}>
                          अभी कोई आय-व्यय प्रविष्टि दर्ज नहीं है।
                        </td>
                      </tr>
                    ) : (
                      cashBookEntries.map((entry, idx) => (
                        <tr key={entry.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', whiteSpace: 'nowrap' }}>{formatDateDMY(entry.date)}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', fontFamily: 'monospace', fontWeight: 700 }}>{entry.voucher}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', fontWeight: 600 }}>{entry.particulars}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px' }}>{entry.category}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', textAlign: 'center' }}>{entry.mode}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', textAlign: 'right', fontWeight: 800, color: '#15803D', fontVariantNumeric: 'tabular-nums' }}>
                            {entry.income > 0 ? formatCurrency(entry.income) : '—'}
                          </td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', textAlign: 'right', fontWeight: 800, color: '#DC2626', fontVariantNumeric: 'tabular-nums' }}>
                            {entry.expense > 0 ? formatCurrency(entry.expense) : '—'}
                          </td>
                          <td style={{ border: '1px solid #94A3B8', padding: '3.5px 5px', textAlign: 'right', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(entry.balance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 7. U-DISE+ CLASS × CATEGORY × GENDER MATRIX (प्रपत्र-A) */}
            {selectedId === 'udise_enrollment_prapatra' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent', textAlign: 'center' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    <th rowSpan={2} style={{ border: '1px solid #334155', padding: '5px', textAlign: 'left' }}>कक्षा (Class)</th>
                    <th colSpan={2} style={{ border: '1px solid #334155', padding: '4px' }}>सामान्य (General)</th>
                    <th colSpan={2} style={{ border: '1px solid #334155', padding: '4px' }}>अन्य पिछड़ा वर्ग (OBC)</th>
                    <th colSpan={2} style={{ border: '1px solid #334155', padding: '4px' }}>अनु. जाति (SC)</th>
                    <th colSpan={2} style={{ border: '1px solid #334155', padding: '4px' }}>अनु. जनजाति (ST)</th>
                    <th colSpan={2} style={{ border: '1px solid #334155', padding: '4px' }}>अल्पसंख्यक (Min.)</th>
                    <th colSpan={3} style={{ border: '1px solid #334155', padding: '4px', backgroundColor: '#B45309' }}>कुल योग (Total)</th>
                  </tr>
                  <tr style={{ backgroundColor: '#1E293B', color: '#FFFFFF', fontSize: '9px' }}>
                    {['बालक', 'बालिका', 'बालक', 'बालिका', 'बालक', 'बालिका', 'बालक', 'बालिका', 'बालक', 'बालिका', 'बालक', 'बालिका', 'महायोग'].map((sub, i) => (
                      <th key={i} style={{ border: '1px solid #334155', padding: '3.5px' }}>{sub}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {udiseMatrix.rows.map((r, idx) => (
                    <tr key={r.className} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 6px', textAlign: 'left', fontWeight: 800, color: '#0F2744' }}>{r.className}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.genB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.genG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.obcB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.obcG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.scB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.scG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.stB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.stG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.minB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.minG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontWeight: 800 }}>{r.totalB}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontWeight: 800 }}>{r.totalG}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontWeight: 900, color: '#0F2744' }}>{r.total}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: 'rgba(15,39,68,0.1)', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px 6px', textAlign: 'left', color: '#0F2744' }}>कुल महायोग (GRAND TOTAL)</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.genB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.genG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.obcB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.obcG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.scB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.scG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.stB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.stG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.minB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.minG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.totalB}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }}>{udiseMatrix.grand.totalG}</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px', color: '#B45309', fontSize: '11px' }}>{udiseMatrix.grand.total}</td>
                  </tr>
                </tbody>
              </table>
            )}

            {/* 8. RTE 25% QUOTA & FEE REIMBURSEMENT PRAPATRA */}
            {selectedId === 'rte_reimbursement_prapatra' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'दाखिल-खारिज क्र.', 'समग्र आईडी', 'छात्र का नाम', 'पिता का नाम', 'कक्षा', 'वर्ग / श्रेणी', 'आधार क्र.', 'वार्षिक शुल्क (₹)', 'छूट %', 'प्रतिपूर्ति दावा (₹)', 'अभिभावक सत्यापन'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rteStudents.length === 0 ? (
                    <tr>
                      <td colSpan={12} style={{ border: '1px solid #94A3B8', padding: '20px', textAlign: 'center', color: '#475569' }}>
                        वर्तमान में कोई RTE / शुल्क छूट (Fee Concession) चिन्हित छात्र नहीं है। छात्र प्रोफ़ाइल में "Fee Concession / RTE" सक्रिय करते ही यहाँ सूची स्वतः तैयार हो जाएगी।
                      </td>
                    </tr>
                  ) : (
                    rteStudents.map((s, idx) => {
                      const fee = getAnnualFeeForClass(s.className, s.id);
                      const claim = s.concessionPercent
                        ? Math.round((fee * s.concessionPercent) / 100)
                        : Number(studentsData.studentDiscounts?.[s.id] || fee);
                      return (
                        <tr key={s.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace' }}>{s.admissionNo}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace', fontWeight: 700 }}>{s.sssmId || '—'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', fontWeight: 800 }}>{getFullName(s)}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px' }}>{s.fatherName}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', fontWeight: 700 }}>{s.className}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'center' }}>{s.caste || 'BPL/RTE'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', fontFamily: 'monospace' }}>{s.aadharNo || '—'}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(fee)}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'center', fontWeight: 700 }}>{s.concessionPercent || 100}%</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'right', fontWeight: 900, color: '#0F2744', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(claim)}</td>
                          <td style={{ border: '1px solid #94A3B8', padding: '4px', width: '85px' }} />
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* 9. ANNUAL RESULT RSKMP GOSWARA PATRAK (प्रपत्र-C) */}
            {selectedId === 'result_goswara_prapatra' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', backgroundColor: 'transparent', textAlign: 'center' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['कक्षा (Class)', 'दर्ज छात्र', 'सम्मिलित', 'उत्तीर्ण', 'ग्रेड A+ (91-100%)', 'ग्रेड A (81-90%)', 'ग्रेड B+ (71-80%)', 'ग्रेड B (61-70%)', 'ग्रेड C+ (51-60%)', 'ग्रेड C (33-50%)', 'ग्रेड D (<33%)', 'उत्तीर्ण %'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px 4px', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {resultGoswaraRows.map((r, idx) => (
                    <tr key={r.className} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px 6px', textAlign: 'left', fontWeight: 800, color: '#0F2744' }}>{r.className}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r.enrolled}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r.appeared}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px', fontWeight: 800, color: '#15803D' }}>{r.passed}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r['A+']}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r.A}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r['B+']}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r.B}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r['C+']}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px' }}>{r.C}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px', color: r.D > 0 ? '#DC2626' : 'inherit' }}>{r.D}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '5px', fontWeight: 900, color: '#0F2744' }}>{r.passPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 10. MP TRANSPORT & SCHOOL BUS SAFETY REGISTER (प्रपत्र-D) */}
            {selectedId === 'transport_safety_prapatra' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'रूट का नाम / ग्राम', 'वाहन क्रमांक', 'चालक का नाम', 'चालक मोबाइल नं.', 'छात्र संख्या', 'फर्स्ट-एड व अग्निशमन', 'स्पीड गवर्नर / GPS', 'फिटनेस / बीमा स्थिति', 'जाँच हस्ताक्षर'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transportRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ border: '1px solid #94A3B8', padding: '20px', textAlign: 'center', color: '#64748B' }}>
                        अभी कोई बस / वाहन रूट दर्ज नहीं है। Operations &rarr; Bus Routes में वाहन जोड़ते ही यहाँ स्वतः दिखाई देंगे।
                      </td>
                    </tr>
                  ) : (
                    transportRows.map((tr, idx) => (
                      <tr key={tr.route.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontWeight: 800 }}>{tr.route.routeName}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontFamily: 'monospace', fontWeight: 700 }}>{tr.route.vehicleNo || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{tr.route.driverName || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontFamily: 'monospace' }}>{tr.route.driverPhone || '—'}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center', fontWeight: 800 }}>{tr.assignedCount}</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', color: '#15803D', fontWeight: 700 }}>उपलब्ध / OK</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', color: '#15803D', fontWeight: 700 }}>सक्रिय / OK</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>वैध (Valid)</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4.5px', width: '80px' }} />
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* 11. MONTHLY STAFF ATTENDANCE & PAYROLL ACQUITTANCE ROLL (प्रपत्र-E) */}
            {selectedId === 'staff_payroll_prapatra' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', backgroundColor: 'transparent' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                    {['क्र.', 'कर्मचारी आईडी', 'शिक्षक / कर्मचारी का नाम', 'पद', 'उपस्थिति (P)', 'अनुपस्थिति (A)', 'अवकाश (L)', 'मासिक वेतन (₹)', 'कटौती (₹)', 'शुद्ध देय वेतन (₹)', 'रेवेन्यू टिकट व प्राप्तकर्ता हस्ताक्षर'].map((h) => (
                      <th key={h} style={{ border: '1px solid #334155', padding: '5px 4px', textAlign: 'left', fontWeight: 800 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {staffPayrollRows.map((r, idx) => (
                    <tr key={r.teacher.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontFamily: 'monospace' }}>{r.teacher.employeeId || `EMP-${idx + 1}`}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', fontWeight: 800 }}>{r.teacher.name}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px' }}>{r.teacher.designation || 'Teacher'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center', fontWeight: 800, color: '#15803D' }}>{r.present}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center', fontWeight: 800, color: '#DC2626' }}>{r.absent}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'center' }}>{r.leave}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'right' }}>{formatCurrency(r.monthlySalary)}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'right', color: '#DC2626' }}>{formatCurrency(r.deduction)}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', textAlign: 'right', fontWeight: 900, color: '#0F2744' }}>{formatCurrency(r.netPayable)}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px', width: '125px' }} />
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: 'rgba(15,39,68,0.1)', fontWeight: 900 }}>
                    <td colSpan={7} style={{ border: '1.5px solid #0F2744', padding: '5px 8px', textAlign: 'right' }}>कुल वेतन योग (TOTAL PAYROLL):</td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px', textAlign: 'right' }}>
                      {formatCurrency(staffPayrollRows.reduce((s, r) => s + r.monthlySalary, 0))}
                    </td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px', textAlign: 'right', color: '#DC2626' }}>
                      {formatCurrency(staffPayrollRows.reduce((s, r) => s + r.deduction, 0))}
                    </td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px', textAlign: 'right', color: '#0F2744' }}>
                      {formatCurrency(staffPayrollRows.reduce((s, r) => s + r.netPayable, 0))}
                    </td>
                    <td style={{ border: '1.5px solid #0F2744', padding: '5px' }} />
                  </tr>
                </tbody>
              </table>
            )}

            {/* 12. BEO / DEO / BRCC SCHOOL INSPECTION PROFORMA (प्रपत्र-F) */}
            {selectedId === 'school_inspection_prapatra' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '10.5px' }}>
                {/* Part 1: Live School & Enrollment Snapshot */}
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'transparent' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                      <th colSpan={4} style={{ border: '1px solid #334155', padding: '5px 8px', textAlign: 'left', fontWeight: 800 }}>
                        भाग-1: विद्यालय सामान्य परिचय एवं लाइव नामांकन विवरण (School Basic Profile & Live Enrollment)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700, width: '26%' }}>विद्यालय का नाम</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 800 }}>{settings.schoolName}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700, width: '24%' }}>U-DISE कोड</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontFamily: 'monospace', fontWeight: 800 }}>{udiseCode}</td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(15,23,42,0.035)' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>प्रधानाचार्य का नाम व मोबाइल</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px' }}>{settings.principalName || 'Principal'} · {settings.phone || '—'}</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>मान्यता / बोर्ड</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px' }}>{recognitionNo}</td>
                    </tr>
                    <tr>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>कुल दर्ज छात्र (बालक / बालिका)</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 800 }}>
                        कुल {udiseMatrix.grand.total} (बालक: {udiseMatrix.grand.totalB} · बालिका: {udiseMatrix.grand.totalG})
                      </td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>वर्गवार संख्या</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px' }}>
                        GEN: {udiseMatrix.grand.genB + udiseMatrix.grand.genG} · OBC: {udiseMatrix.grand.obcB + udiseMatrix.grand.obcG} · SC: {udiseMatrix.grand.scB + udiseMatrix.grand.scG} · ST: {udiseMatrix.grand.stB + udiseMatrix.grand.stG}
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(15,23,42,0.035)' }}>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>कुल शिक्षक / स्टॉफ संख्या</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 800 }}>{coreDirectory.teachers.length} कार्यरत (PTR अनुपात: {ptrRatio})</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px', fontWeight: 700 }}>पुस्तकालय / वाहन / स्टॉक</td>
                      <td style={{ border: '1px solid #94A3B8', padding: '4.5px 7px' }}>
                        पुस्तकें: {academicOps.libraryBooks.length} · बस रूट: {coreDirectory.transportRoutes.length} · स्टॉक: {(academicOps.inventoryAssets || []).length}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Part 2: Infrastructure & RTE Norms Checklist (Editable Inline!) */}
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'transparent' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0F2744', color: '#FFFFFF' }}>
                      <th style={{ border: '1px solid #334155', padding: '5px', width: '36px' }}>क्र.</th>
                      <th style={{ border: '1px solid #334155', padding: '5px', textAlign: 'left' }}>भौतिक संसाधन व RTE मानक (Infrastructure & Compliance)</th>
                      <th style={{ border: '1px solid #334155', padding: '5px', textAlign: 'left' }}>विवरण (संपादित करें)</th>
                      <th style={{ border: '1px solid #334155', padding: '5px', width: '135px' }}>स्थिति (Status)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {infraChecklist.map((item, idx) => (
                      <tr key={item.id} style={{ backgroundColor: idx % 2 === 1 ? 'rgba(15,23,42,0.035)' : 'transparent' }}>
                        <td style={{ border: '1px solid #94A3B8', padding: '4px', textAlign: 'center', fontWeight: 700 }}>{idx + 1}.</td>
                        <td style={{ border: '1px solid #94A3B8', padding: '4px 7px', fontWeight: 700 }}>
                          {item.labelHi} <span style={{ color: '#475569', fontWeight: 500 }}>({item.labelEn})</span>
                        </td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3px 6px' }}>
                          <input
                            type="text"
                            value={item.value}
                            onChange={(e) =>
                              setInfraChecklist((prev) =>
                                prev.map((x) => (x.id === item.id ? { ...x, value: e.target.value } : x))
                              )
                            }
                            style={{ width: '100%', border: 'none', backgroundColor: 'transparent', fontSize: '10.5px', fontWeight: 600, outline: 'none' }}
                          />
                        </td>
                        <td style={{ border: '1px solid #94A3B8', padding: '3px 5px', textAlign: 'center' }}>
                          <select
                            value={item.status}
                            onChange={(e) =>
                              setInfraChecklist((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, status: e.target.value as typeof item.status }
                                    : x
                                )
                              )
                            }
                            style={{ border: 'none', backgroundColor: 'transparent', fontSize: '10px', fontWeight: 800, color: item.status.startsWith('उपलब्ध') ? '#15803D' : '#B45309' }}
                          >
                            <option value="उपलब्ध / Available">उपलब्ध / Available</option>
                            <option value="आंशिक / Partial">आंशिक / Partial</option>
                            <option value="आवश्यक / Needed">आवश्यक / Needed</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Inspecting Officer Remarks Box */}
                <div style={{ border: '1px dashed #64748B', borderRadius: '4px', padding: '8px 10px' }}>
                  <div style={{ fontWeight: 800, color: '#0F2744', marginBottom: '26px' }}>
                    निरीक्षण अधिकारी (BEO / DEO / BRCC / जनशिक्षक) की टीप एवं सुझाव:
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#475569' }}>
                    <span>निरीक्षण दिनांक: ___________________</span>
                    <span>अधिकारी का नाम, पद व हस्ताक्षर एवं सील: _____________________________</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* OFFICIAL 3-COLUMN SIGNATURE & VERIFICATION FOOTER */}
          <div
            style={{
              marginTop: 'auto',
              paddingTop: '18px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: '16px',
              alignItems: 'end',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ borderTop: '1.5px solid #0F2744', paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: '#0F2744' }}>
                प्रभारी शिक्षक / कार्यालय लिपिक
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ borderTop: '1.5px solid #0F2744', paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: '#0F2744' }}>
                सत्यापनकर्ता / BEO / BRCC (यदि लागू हो)
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '2px' }}>
                {principalSealUrl && (
                  <img src={principalSealUrl} alt="Seal" style={{ height: '36px', objectFit: 'contain', mixBlendMode: 'multiply' }} />
                )}
                {principalSigUrl && (
                  <img src={principalSigUrl} alt="Signature" style={{ height: '30px', objectFit: 'contain', mixBlendMode: 'multiply' }} />
                )}
              </div>
              <div style={{ borderTop: '1.5px solid #0F2744', paddingTop: '4px', fontSize: '10.5px', fontWeight: 800, color: '#0F2744' }}>
                प्रधानाचार्य हस्ताक्षर एवं विद्यालय सील (Principal)
              </div>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
