import {
  AcademicOpsPayload,
  AccessControlPayload,
  ActiveTab,
  CoreDirectoryPayload,
  FinanceDataPayload,
  StudentsDataPayload,
} from '../types/erp';
import { formatCurrencyExact, formatShortInr } from './cashbookExtras';
import { todayIso } from './mediaUtils';

export type RoyalColorTone =
  | 'teal'
  | 'crimson'
  | 'emerald'
  | 'amber'
  | 'blue'
  | 'purple'
  | 'indigo'
  | 'rose'
  | 'slate'
  | 'maroon';

export interface RoyalKpiCard {
  id: string;
  labelHi: string;
  labelEn: string;
  value: string;
  prefixIcon: string;
  tone: 'teal' | 'crimson' | 'emerald' | 'amber' | 'blue' | 'purple';
  targetSubTab?: string;
  targetModule?: ActiveTab;
}

export interface RoyalHubTile {
  id: string;
  titleHi: string;
  titleEn: string;
  subtitle: string;
  tone: RoyalColorTone;
  iconKey:
    | 'users'
    | 'edit'
    | 'link'
    | 'globe'
    | 'message'
    | 'award'
    | 'trending'
    | 'check'
    | 'calendar'
    | 'qr'
    | 'wallet'
    | 'receipt'
    | 'rupee'
    | 'layers'
    | 'book'
    | 'file'
    | 'scale'
    | 'printer'
    | 'bus'
    | 'bell'
    | 'megaphone'
    | 'shield'
    | 'settings'
    | 'palette'
    | 'sparkles'
    | 'share'
    | 'building'
    | 'package'
    | 'clock'
    | 'logout';
  keywords: string;
  targetSubTab?: string;
  targetModule?: ActiveTab;
  isExitToDashboard?: boolean;
}

export interface RoyalHubColumn {
  id: string;
  titleHi: string;
  titleEn: string;
  headerTone: 'emerald' | 'blue' | 'teal';
  tiles: RoyalHubTile[];
}

export interface RoyalQuickGlanceBar {
  label: string;
  primary: number;
  secondary?: number;
  valueLabel?: string;
}

export interface RoyalQuickGlanceRow {
  id: string;
  leftTag: string;
  title: string;
  rightText: string;
  rightTone?: 'emerald' | 'rose' | 'blue' | 'amber' | 'slate';
  badge?: string;
  targetSubTab?: string;
}

export interface RoyalModuleHubConfig {
  moduleId: ActiveTab;
  headerTitleEn: string;
  headerTitleHi: string;
  centerTitleHi: string;
  centerTitleEn: string;
  kpis: RoyalKpiCard[];
  columns: [RoyalHubColumn, RoyalHubColumn, RoyalHubColumn];
  quickGlance: {
    legendPrimaryHi: string;
    legendPrimaryEn: string;
    legendSecondaryHi?: string;
    legendSecondaryEn?: string;
    chartCaptionHi: string;
    chartCaptionEn: string;
    bars: RoyalQuickGlanceBar[];
    recentTitleHi: string;
    recentTitleEn: string;
    viewAllSubTab?: string;
    recentRows: RoyalQuickGlanceRow[];
    bottomLeft: {
      titleHi: string;
      titleEn: string;
      value: string;
      subHi: string;
      subEn: string;
      tone: 'emerald' | 'blue' | 'amber';
    };
    bottomRight: {
      titleHi: string;
      titleEn: string;
      value: string;
      subHi: string;
      subEn: string;
      tone: 'rose' | 'purple' | 'teal';
    };
  };
}

export interface RoyalHubBuildInput {
  moduleId: ActiveTab;
  lang: 'en' | 'hi';
  activeSession: string;
  coreDirectory: CoreDirectoryPayload;
  studentsData: StudentsDataPayload;
  financeData: FinanceDataPayload;
  academicOps: AcademicOpsPayload;
  accessControl: AccessControlPayload;
  schoolsCount?: number;
}

function exitTile(): RoyalHubTile {
  return {
    id: 'exit_dashboard',
    titleHi: 'डैशबोर्ड वापसी',
    titleEn: 'Back to Dashboard',
    subtitle: '(Exit Module)',
    tone: 'maroon',
    iconKey: 'logout',
    keywords: 'dashboard back exit home डैशबोर्ड वापसी',
    isExitToDashboard: true,
  };
}

export function buildRoyalModuleHubConfig(input: RoyalHubBuildInput): RoyalModuleHubConfig {
  const {
    moduleId,
    lang,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    schoolsCount = 1,
  } = input;

  const today = todayIso();
  const students = studentsData.students || [];
  const activeStudents = students.filter((s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE');
  const boysCount = activeStudents.filter((s) => String(s.gender || '').toUpperCase().startsWith('M')).length;
  const girlsCount = activeStudents.filter((s) => String(s.gender || '').toUpperCase().startsWith('F')).length;
  const penCount = activeStudents.filter((s) => Boolean(s.penNumber && s.penNumber.trim())).length;
  const apaarCount = activeStudents.filter((s) => Boolean(s.apaarId && s.apaarId.trim())).length;
  const pendingAdmissions = (studentsData.admissionRequests || []).filter(
    (r) => r.status === 'NEW' || r.status === 'FOLLOW_UP' || r.status === 'TEST_SCHEDULED'
  ).length;
  const busStudentsCount = Object.values(studentsData.studentRouteMap || {}).filter(Boolean).length;

  const feeRecords = financeData.feeRecords || [];
  const totalFeeCollected = feeRecords.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const todayFeeCollected = feeRecords
    .filter((r) => r.paymentDate === today)
    .reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalExpenses = (financeData.expenses || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalSalaries = (financeData.salaries || []).reduce((s, e) => s + (Number(e.netPaid) || 0), 0);

  const teachers = coreDirectory.teachers || [];
  const classes = coreDirectory.classes || [];
  const subjects = coreDirectory.subjects || [];
  const notices = coreDirectory.notices || [];
  const homework = coreDirectory.homework || [];
  const transportRoutes = coreDirectory.transportRoutes || [];

  const stuAtt = academicOps.studentAttendance || [];
  const todayStuAtt = stuAtt.filter((a) => a.date === today);
  const todayPresent = todayStuAtt.filter((a) => a.status === 'PRESENT').length;
  const todayAbsent = todayStuAtt.filter((a) => a.status === 'ABSENT').length;
  const todayPct =
    todayStuAtt.length > 0 ? Math.round((todayPresent / todayStuAtt.length) * 100) : 0;
  const todayStaffPresent = (academicOps.teacherAttendance || []).filter(
    (a) => a.date === today && a.status === 'PRESENT'
  ).length;

  const exams = academicOps.exams || [];
  const examMarks = academicOps.examMarks || [];
  const examSchedules = academicOps.examSchedules || [];
  const libBooks = academicOps.libraryBooks || [];
  const libIssues = academicOps.libraryIssues || [];
  const activeLibIssues = libIssues.filter((i) => i.status === 'ISSUED').length;
  const pendingLeaves = (academicOps.leaveRequests || []).filter((l) => l.status === 'PENDING').length;

  // Class-wise top 6 student distribution bars (reusable across modules)
  const classCountMap = new Map<string, number>();
  activeStudents.forEach((s) => {
    const cls = s.className || 'Other';
    classCountMap.set(cls, (classCountMap.get(cls) || 0) + 1);
  });
  const topClassBars: RoyalQuickGlanceBar[] = Array.from(classCountMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, cnt]) => ({
      label: label.replace(/^Class\s+/i, 'C-').slice(0, 7),
      primary: cnt,
      valueLabel: String(cnt),
    }));

  // -------------------------------------------------------------------------
  // 1. STUDENTS & ADMISSION HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'students') {
    const tcIssued = students.filter((s) => s.status === 'TC_ISSUED').length;
    return {
      moduleId,
      headerTitleEn: 'STUDENT & ADMISSION HUB',
      headerTitleHi: 'छात्र एवं प्रवेश प्रबंधन',
      centerTitleHi: 'छात्र प्रबंधन केंद्र',
      centerTitleEn: 'Student Management Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल सक्रिय छात्र', labelEn: 'Active Students', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'teal', targetSubTab: 'directory' },
        { id: 'k2', labelHi: 'बालक (Boys)', labelEn: 'Boys Count', value: String(boysCount), prefixIcon: '👦', tone: 'blue', targetSubTab: 'directory' },
        { id: 'k3', labelHi: 'बालिका (Girls)', labelEn: 'Girls Count', value: String(girlsCount), prefixIcon: '👧', tone: 'crimson', targetSubTab: 'directory' },
        { id: 'k4', labelHi: 'ऑनलाइन प्रवेश आवेदन', labelEn: 'Pending Admissions', value: String(pendingAdmissions), prefixIcon: '📝', tone: 'amber', targetSubTab: 'requests' },
        { id: 'k5', labelHi: 'PEN नंबर दर्ज', labelEn: 'PEN Recorded', value: `${penCount}/${activeStudents.length}`, prefixIcon: '🆔', tone: 'emerald', targetSubTab: 'bulk_edit' },
        { id: 'k6', labelHi: 'बस / परिवहन छात्र', labelEn: 'Bus Students', value: String(busStudentsCount), prefixIcon: '🚌', tone: 'purple', targetModule: 'operations', targetSubTab: 'transport' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'प्रवेश व छात्र प्रबंधन',
          titleEn: 'Admission & Directory',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'छात्र सूची व नया प्रवेश', titleEn: 'Student Directory & Add', subtitle: '(Directory & New Admission)', tone: 'emerald', iconKey: 'users', keywords: 'student directory admission add list छात्र सूची', targetSubTab: 'directory' },
            { id: 't2', titleHi: 'बल्क एडिट टेबल (A-Z)', titleEn: 'Bulk Edit All Details', subtitle: '(Excel-style Fast Edit)', tone: 'blue', iconKey: 'edit', keywords: 'bulk edit update roll pen aadhar बल्क एडिट', targetSubTab: 'bulk_edit' },
            { id: 't3', titleHi: 'ऑनलाइन प्रवेश आवेदन', titleEn: 'Online Admission Forms', subtitle: `(${pendingAdmissions} Pending Requests)`, tone: 'amber', iconKey: 'globe', keywords: 'online admission request form ऑनलाइन प्रवेश', targetSubTab: 'requests' },
            { id: 't4', titleHi: 'भाई-बहन लिंकर (Siblings)', titleEn: 'Sibling & Family Linker', subtitle: '(Group Family Students)', tone: 'purple', iconKey: 'link', keywords: 'sibling brother sister family भाई बहन', targetSubTab: 'siblings_linker' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'कक्षोन्नति व प्रमाणपत्र',
          titleEn: 'Promotion & Certificates',
          headerTone: 'blue',
          tiles: [
            { id: 't5', titleHi: 'कक्षोन्नति व रोल नंबर', titleEn: 'Promotion & Roll No.', subtitle: '(Promote Class / Auto Roll)', tone: 'indigo', iconKey: 'trending', keywords: 'promotion roll number next class कक्षोन्नति', targetSubTab: 'promotion' },
            { id: 't6', titleHi: 'TC एवं चरित्र प्रमाणपत्र', titleEn: 'TC & Certificates', subtitle: `(${tcIssued} TC Issued)`, tone: 'crimson', iconKey: 'award', keywords: 'tc transfer certificate bonafide प्रमाणपत्र', targetSubTab: 'certificates' },
            { id: 't7', titleHi: 'दस्तावेज़ चेकलिस्ट', titleEn: 'Document Checklist', subtitle: '(Aadhar / Samagra / TC)', tone: 'teal', iconKey: 'check', keywords: 'documents checklist aadhar samagra दस्तावेज़', targetSubTab: 'documents' },
            { id: 't8', titleHi: 'UDISE+ PEN / APAAR हब', titleEn: 'UDISE+ PEN & APAAR', subtitle: '(Open UDISE+ Auto Hub)', tone: 'blue', iconKey: 'file', keywords: 'udise pen apaar portal यूडाइस', targetModule: 'udise_plus' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'संपर्क व त्वरित टूल',
          titleEn: 'Communication & Tools',
          headerTone: 'teal',
          tiles: [
            { id: 't9', titleHi: 'WhatsApp संदेश केंद्र', titleEn: 'WhatsApp Msg Hub', subtitle: '(Parent Broadcast & SMS)', tone: 'emerald', iconKey: 'message', keywords: 'whatsapp message parent sms संदेश', targetSubTab: 'whatsapp' },
            { id: 't10', titleHi: 'प्रो ID कार्ड स्टूडियो', titleEn: 'Pro ID Card Studio', subtitle: '(Print Student ID Cards)', tone: 'amber', iconKey: 'printer', keywords: 'id card print photo आईडी कार्ड', targetModule: 'documents', targetSubTab: 'pro_id_card' },
            { id: 't11', titleHi: 'छात्र शुल्क काउंटर', titleEn: 'Open Fee Counter', subtitle: '(Collect Student Fees)', tone: 'indigo', iconKey: 'rupee', keywords: 'fee collect payment फीस', targetModule: 'finance', targetSubTab: 'collect' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार छात्र',
        legendPrimaryEn: 'Students / Class',
        chartCaptionHi: 'शीर्ष 6 कक्षाएं',
        chartCaptionEn: 'Top 6 Classes',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'हाल के छात्र रिकॉर्ड',
        recentTitleEn: 'Recent Students',
        viewAllSubTab: 'directory',
        recentRows: activeStudents.slice(0, 6).map((s) => ({
          id: s.id,
          leftTag: s.admissionNo || 'ADM',
          title: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.admissionNo || 'Student',
          rightText: s.className || 'Class',
          rightTone: 'blue',
          badge: s.gender ? String(s.gender).slice(0, 1) : undefined,
          targetSubTab: 'directory',
        })),
        bottomLeft: {
          titleHi: 'कुल कक्षाएं सक्रिय',
          titleEn: 'Active Classes',
          value: String(Math.max(classes.length, classCountMap.size)),
          subHi: `APAAR ID: ${apaarCount} छात्र`,
          subEn: `APAAR ID: ${apaarCount} students`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'TC जारी / लंबित प्रवेश',
          titleEn: 'TC Issued / Pending',
          value: `${tcIssued} / ${pendingAdmissions}`,
          subHi: 'तुरंत समीक्षा करें',
          subEn: 'Review requests',
          tone: 'rose',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 2. FEES & FINANCE HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'finance') {
    const paidReceiptCount = feeRecords.length;
    const feeStructCount = (financeData.feeStructures || []).length;
    const routeGroupCount = (coreDirectory.routeFeeGroups || []).length;
    const recentReceipts = [...feeRecords]
      .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''))
      .slice(0, 6);

    // Build mode breakdown bars
    const modeSums = { CASH: 0, UPI: 0, BANK: 0, CHEQUE: 0 };
    feeRecords.forEach((f) => {
      const m = String(f.paymentMode || 'CASH').toUpperCase();
      if (m.includes('UPI')) modeSums.UPI += Number(f.amount) || 0;
      else if (m.includes('BANK') || m.includes('ONLINE')) modeSums.BANK += Number(f.amount) || 0;
      else if (m.includes('CHQ') || m.includes('CHEQUE')) modeSums.CHEQUE += Number(f.amount) || 0;
      else modeSums.CASH += Number(f.amount) || 0;
    });

    return {
      moduleId,
      headerTitleEn: 'FEES & FINANCE MANAGEMENT',
      headerTitleHi: 'शुल्क एवं वित्त प्रबंधन प्रणाली',
      centerTitleHi: 'शुल्क व वेतन केंद्र',
      centerTitleEn: 'Fees & Finance Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल फीस संग्रह', labelEn: 'Total Fee Collected', value: formatCurrencyExact(totalFeeCollected), prefixIcon: '💰', tone: 'teal', targetSubTab: 'collect' },
        { id: 'k2', labelHi: 'आज का फीस संग्रह', labelEn: "Today's Collection", value: formatCurrencyExact(todayFeeCollected), prefixIcon: '⚡', tone: 'emerald', targetSubTab: 'collect' },
        { id: 'k3', labelHi: 'जारी फीस रसीदें', labelEn: 'Total Receipts', value: String(paidReceiptCount), prefixIcon: '🧾', tone: 'blue', targetSubTab: 'collect' },
        { id: 'k4', labelHi: 'स्टाफ वेतन भुगतान', labelEn: 'Staff Payroll Paid', value: formatCurrencyExact(totalSalaries), prefixIcon: '👨‍🏫', tone: 'amber', targetSubTab: 'salaries' },
        { id: 'k5', labelHi: 'विद्यालय कुल खर्च', labelEn: 'School Expenses', value: formatCurrencyExact(totalExpenses), prefixIcon: '📉', tone: 'crimson', targetSubTab: 'expenses' },
        { id: 'k6', labelHi: 'फीस स्ट्रक्चर सेटअप', labelEn: 'Fee Structures', value: `${feeStructCount} / ${routeGroupCount}`, prefixIcon: '🗂', tone: 'purple', targetSubTab: 'structures' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'फीस वसूली काउंटर',
          titleEn: 'Fee Collection Counter',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'स्मार्ट फीस काउंटर', titleEn: 'Smart Fee Counter', subtitle: '(Collect Fee & Print Receipt)', tone: 'emerald', iconKey: 'rupee', keywords: 'fee collect receipt counter फीस काउंटर', targetSubTab: 'collect' },
            { id: 't_online_pay', titleHi: 'ऑनलाइन UPI पेमेंट (QR / Approval)', titleEn: 'Online UPI Fee Payments', subtitle: '(₹0 Fee QR, UTR Proof & 1-Click Receipt)', tone: 'teal', iconKey: 'qr', keywords: 'online upi qr phonepe gpay paytm utr approval ऑनलाइन पेमेंट', targetSubTab: 'online_pay' },
            { id: 't2', titleHi: 'भाई-बहन संयुक्त रसीद', titleEn: 'Siblings Combined Fee', subtitle: '(1 Receipt for Full Family)', tone: 'blue', iconKey: 'link', keywords: 'sibling family combined receipt भाई बहन', targetSubTab: 'siblings' },
            { id: 't3', titleHi: 'बकाया फीस व ड्यूज सूची', titleEn: 'Village Dues & Defaulters', subtitle: '(Pending Fee & WhatsApp Alert)', tone: 'crimson', iconKey: 'receipt', keywords: 'dues pending defaulter reminder बकाया', targetSubTab: 'dues' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'वेतन, खर्च व खाता बही',
          titleEn: 'Payroll, Expenses & Ledger',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'स्टाफ वेतन (Payroll)', titleEn: 'Staff Payroll & Slips', subtitle: '(Salary Slips, Advance & Due)', tone: 'indigo', iconKey: 'wallet', keywords: 'salary payroll teacher slip वेतन', targetSubTab: 'salaries' },
            { id: 't5', titleHi: 'विद्यालय खर्च (Expenses)', titleEn: 'School Expenses', subtitle: '(Bills, Fuel & Daily Spend)', tone: 'rose', iconKey: 'file', keywords: 'expense bills diesel खर्च', targetSubTab: 'expenses' },
            { id: 't6', titleHi: 'रॉयल कैशबुक केंद्र (A-Z)', titleEn: 'Open Royal Cashbook', subtitle: '(Full Income & Expense Hub)', tone: 'amber', iconKey: 'scale', keywords: 'cashbook income expense ledger कैशबुक', targetModule: 'accounts' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'फीस मास्टर व रिपोर्ट्स',
          titleEn: 'Fee Setup & Reports',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'गाँव × कक्षा फीस मास्टर', titleEn: 'Village × Class Matrix', subtitle: '(Configure Annual & Bus Fees)', tone: 'teal', iconKey: 'layers', keywords: 'fee structure village class matrix मास्टर', targetSubTab: 'structures' },
            { id: 't8', titleHi: 'बकाया व कलेक्शन रिपोर्ट', titleEn: 'Fee Audit Reports', subtitle: '(Excel / PDF Defaulter Sheet)', tone: 'purple', iconKey: 'printer', keywords: 'report excel pdf defaulter रिपोर्ट', targetModule: 'reports', targetSubTab: 'FEE_DUES_COLLECTION' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'माध्यम अनुसार संग्रह',
        legendPrimaryEn: 'Collection by Mode',
        chartCaptionHi: 'भुगतान विभाजन',
        chartCaptionEn: 'Mode Split',
        bars: [
          { label: 'Cash', primary: modeSums.CASH, valueLabel: formatShortInr(modeSums.CASH) },
          { label: 'UPI', primary: modeSums.UPI, valueLabel: formatShortInr(modeSums.UPI) },
          { label: 'Bank', primary: modeSums.BANK, valueLabel: formatShortInr(modeSums.BANK) },
          { label: 'Chq', primary: modeSums.CHEQUE, valueLabel: formatShortInr(modeSums.CHEQUE) },
        ],
        recentTitleHi: 'हाल की फीस रसीदें',
        recentTitleEn: 'Recent Fee Receipts',
        viewAllSubTab: 'collect',
        recentRows: recentReceipts.map((r) => ({
          id: r.id,
          leftTag: (r.paymentDate || '').slice(5),
          title: r.studentName || 'Student',
          rightText: `+${formatCurrencyExact(Number(r.amount) || 0)}`,
          rightTone: 'emerald',
          badge: r.paymentMode || 'CASH',
          targetSubTab: 'collect',
        })),
        bottomLeft: {
          titleHi: 'आज का संग्रह',
          titleEn: "Today's Fees",
          value: formatCurrencyExact(todayFeeCollected),
          subHi: `कुल ${paidReceiptCount} रसीदें`,
          subEn: `${paidReceiptCount} total receipts`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'कुल वेतन + खर्च',
          titleEn: 'Payroll + Bills',
          value: formatCurrencyExact(totalSalaries + totalExpenses),
          subHi: `वेतन: ${formatShortInr(totalSalaries)}`,
          subEn: `Payroll: ${formatShortInr(totalSalaries)}`,
          tone: 'rose',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 3. ATTENDANCE & QR HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'attendance') {
    const holidaysCount = (academicOps.holidays || []).length;
    const uniqueDates = Array.from(new Set(stuAtt.map((a) => a.date).filter(Boolean)))
      .sort()
      .slice(-6);
    const attBars: RoyalQuickGlanceBar[] = uniqueDates.map((d) => {
      const dayRows = stuAtt.filter((a) => a.date === d);
      const p = dayRows.filter((a) => a.status === 'PRESENT').length;
      const ab = dayRows.filter((a) => a.status === 'ABSENT').length;
      return {
        label: d.slice(5),
        primary: p,
        secondary: ab,
        valueLabel: String(p),
      };
    });

    return {
      moduleId,
      headerTitleEn: 'SMART ATTENDANCE & QR HUB',
      headerTitleHi: 'दैनिक उपस्थिति एवं QR प्रबंधन',
      centerTitleHi: 'उपस्थिति केंद्र',
      centerTitleEn: 'Attendance Command Hub',
      kpis: [
        { id: 'k1', labelHi: 'आज उपस्थित छात्र', labelEn: 'Present Today', value: String(todayPresent), prefixIcon: '✅', tone: 'emerald', targetSubTab: 'register' },
        { id: 'k2', labelHi: 'आज अनुपस्थित छात्र', labelEn: 'Absent Today', value: String(todayAbsent), prefixIcon: '❌', tone: 'crimson', targetSubTab: 'register' },
        { id: 'k3', labelHi: 'आज उपस्थिति %', labelEn: "Today's Rate", value: `${todayPct}%`, prefixIcon: '📊', tone: 'teal', targetSubTab: 'monthly' },
        { id: 'k4', labelHi: 'उपस्थित शिक्षक/स्टाफ', labelEn: 'Staff Present', value: `${todayStaffPresent}/${teachers.length}`, prefixIcon: '👨‍🏫', tone: 'blue', targetSubTab: 'teachers' },
        { id: 'k5', labelHi: 'कुल दर्ज दिन', labelEn: 'Total Marked Days', value: String(new Set(stuAtt.map((a) => a.date)).size), prefixIcon: '📅', tone: 'amber', targetSubTab: 'monthly' },
        { id: 'k6', labelHi: 'स्कूल अवकाश दिन', labelEn: 'School Holidays', value: String(holidaysCount), prefixIcon: '🏖', tone: 'purple', targetSubTab: 'holidays' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'दैनिक उपस्थिति दर्ज करें',
          titleEn: 'Mark Daily Attendance',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'दैनिक उपस्थिति रजिस्टर', titleEn: 'Class Attendance Register', subtitle: '(Roll-wise P / A / L Marking)', tone: 'emerald', iconKey: 'check', keywords: 'daily register present absent दैनिक उपस्थिति', targetSubTab: 'register' },
            { id: 't2', titleHi: 'QR कार्ड स्कैनर', titleEn: 'QR ID Card Scanner', subtitle: '(Fast Camera Attendance)', tone: 'blue', iconKey: 'qr', keywords: 'qr scanner camera scan कार्ड स्कैनर', targetSubTab: 'qr' },
            { id: 't3', titleHi: 'शिक्षक / स्टाफ उपस्थिति', titleEn: 'Teacher & Staff Attendance', subtitle: '(Payroll-Synced Staff Log)', tone: 'amber', iconKey: 'users', keywords: 'teacher staff attendance शिक्षक उपस्थिति', targetSubTab: 'teachers' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'शीट व ऑटो उपस्थिति',
          titleEn: 'Monthly & Auto Sheets',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'मासिक उपस्थिति शीट', titleEn: 'Monthly Attendance Sheet', subtitle: '(31-Day Printable Register)', tone: 'indigo', iconKey: 'calendar', keywords: 'monthly sheet print register मासिक', targetSubTab: 'monthly' },
            { id: 't5', titleHi: 'ऑटो उपस्थिति जनरेटर', titleEn: 'Auto Attendance (75%-90%)', subtitle: '(Smart Session Attendance Fill)', tone: 'purple', iconKey: 'sparkles', keywords: 'auto attendance generator 75 90 ऑटो', targetSubTab: 'auto_generator' },
            { id: 't6', titleHi: 'उपस्थिति विश्लेषण रिपोर्ट', titleEn: 'Attendance Analytics', subtitle: '(Class-wise Summary Export)', tone: 'teal', iconKey: 'file', keywords: 'report export analysis रिपोर्ट', targetModule: 'reports', targetSubTab: 'ATTENDANCE_REGISTER' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'अवकाश व सेटअप',
          titleEn: 'Holidays & Settings',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'अवकाश कैलेंडर (Holidays)', titleEn: 'School Holiday Calendar', subtitle: `(${holidaysCount} Holidays Set)`, tone: 'amber', iconKey: 'calendar', keywords: 'holiday festival calendar अवकाश', targetSubTab: 'holidays' },
            { id: 't8', titleHi: 'अवकाश आवेदन (Leaves)', titleEn: 'Leave Applications', subtitle: `(${pendingLeaves} Pending Leaves)`, tone: 'rose', iconKey: 'clock', keywords: 'leave request approve छुट्टी', targetModule: 'operations', targetSubTab: 'leaves' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'उपस्थित',
        legendPrimaryEn: 'Present',
        legendSecondaryHi: 'अनुपस्थित',
        legendSecondaryEn: 'Absent',
        chartCaptionHi: 'हाल के 6 दिन',
        chartCaptionEn: 'Recent 6 Days',
        bars: attBars.length > 0 ? attBars : [{ label: 'Today', primary: todayPresent, secondary: todayAbsent, valueLabel: String(todayPresent) }],
        recentTitleHi: 'आज की उपस्थिति झलक',
        recentTitleEn: "Today's Attendance",
        viewAllSubTab: 'register',
        recentRows: todayStuAtt.slice(0, 6).map((a) => {
          const st = students.find((s) => s.id === a.studentId);
          return {
            id: a.id,
            leftTag: st?.className?.replace(/^Class\s+/i, 'C-') || 'CLS',
            title: st ? `${st.firstName || ''} ${st.lastName || ''}`.trim() || a.studentId : a.studentId,
            rightText: a.status,
            rightTone: a.status === 'PRESENT' ? 'emerald' : 'rose',
            targetSubTab: 'register',
          };
        }),
        bottomLeft: {
          titleHi: 'आज छात्र उपस्थिति',
          titleEn: 'Student Rate',
          value: `${todayPct}%`,
          subHi: `उपस्थित: ${todayPresent} / कुल ${todayStuAtt.length}`,
          subEn: `Present: ${todayPresent} / ${todayStuAtt.length}`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'आज स्टाफ उपस्थिति',
          titleEn: 'Staff Present',
          value: `${todayStaffPresent} / ${teachers.length}`,
          subHi: `अवकाश कैलेंडर: ${holidaysCount} दिन`,
          subEn: `Holidays: ${holidaysCount} days`,
          tone: 'teal',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 4. EXAMS & RESULT HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'exams') {
    const publishedCount = exams.filter((e) => e.status === 'RESULT_PUBLISHED').length;
    return {
      moduleId,
      headerTitleEn: 'EXAMINATION & RESULT SUITE',
      headerTitleHi: 'परीक्षा, प्रवेश पत्र एवं परिणाम केंद्र',
      centerTitleHi: 'परीक्षा प्रबंधन केंद्र',
      centerTitleEn: 'Examination Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल परीक्षाएं', labelEn: 'Total Exams', value: String(exams.length), prefixIcon: '📝', tone: 'teal', targetSubTab: 'exams' },
        { id: 'k2', labelHi: 'टाइम टेबल स्लॉट', labelEn: 'Date Sheet Slots', value: String(examSchedules.length), prefixIcon: '📅', tone: 'blue', targetSubTab: 'datesheet' },
        { id: 'k3', labelHi: 'दर्ज अंक रिकॉर्ड', labelEn: 'Marks Entered', value: String(examMarks.length), prefixIcon: '💯', tone: 'emerald', targetSubTab: 'marks' },
        { id: 'k4', labelHi: 'प्रकाशित परिणाम', labelEn: 'Results Published', value: String(publishedCount), prefixIcon: '🏆', tone: 'amber', targetSubTab: 'results' },
        { id: 'k5', labelHi: 'कुल परीक्षार्थी', labelEn: 'Total Candidates', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'purple', targetSubTab: 'seating' },
        { id: 'k6', labelHi: 'ऑनलाइन रिजल्ट लिंक', labelEn: 'Result Portal', value: academicOps.onlineResultConfig?.isPortalEnabled === false ? 'OFF' : 'LIVE', prefixIcon: '🌐', tone: 'crimson', targetSubTab: 'online_portal' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'परीक्षा तैयारी व संचालन',
          titleEn: 'Exam Setup & Conduct',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'परीक्षा मास्टर', titleEn: 'Exam Master', subtitle: '(Create Quarterly / Annual Exam)', tone: 'emerald', iconKey: 'award', keywords: 'exam master create परीक्षा', targetSubTab: 'exams' },
            { id: 't2', titleHi: 'टाइम टेबल व प्रवेश पत्र', titleEn: 'Date Sheet & Admit Cards', subtitle: '(Schedule + Bulk Admit Card)', tone: 'blue', iconKey: 'calendar', keywords: 'datesheet timetable admit card प्रवेश पत्र', targetSubTab: 'datesheet' },
            { id: 't3', titleHi: 'सीटिंग प्लान व डेस्क स्लिप', titleEn: 'Seating Plan & Slips', subtitle: '(Room-wise Roll Seating)', tone: 'amber', iconKey: 'layers', keywords: 'seating plan desk slip room सीटिंग', targetSubTab: 'seating' },
            { id: 't4', titleHi: 'परीक्षा कक्ष उपस्थिति', titleEn: 'Exam Room Attendance', subtitle: '(Signature Attendance Sheet)', tone: 'teal', iconKey: 'check', keywords: 'exam attendance room कक्ष उपस्थिति', targetSubTab: 'attendance' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'अंक प्रविष्टि व प्रगति पत्रक',
          titleEn: 'Marks & Report Cards',
          headerTone: 'blue',
          tiles: [
            { id: 't5', titleHi: 'अंक प्रविष्टि शीट', titleEn: 'Marks Entry Sheet', subtitle: '(Fast Subject-wise Marks)', tone: 'indigo', iconKey: 'edit', keywords: 'marks entry subject grade अंक प्रविष्टि', targetSubTab: 'marks' },
            { id: 't6', titleHi: 'प्रगति पत्रक व मेरिट', titleEn: 'Report Cards & Merit', subtitle: '(Marksheets, Ranks & Green Sheet)', tone: 'purple', iconKey: 'award', keywords: 'report card marksheet merit rank प्रगति पत्रक', targetSubTab: 'results' },
            { id: 't7', titleHi: 'ऑनलाइन रिजल्ट व फीस गेट', titleEn: 'Online Result Portal', subtitle: '(Publish Link + Fee Due Lock)', tone: 'crimson', iconKey: 'globe', keywords: 'online result link fee gate ऑनलाइन रिजल्ट', targetSubTab: 'online_portal' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'प्रश्न-पत्र व प्रमाणपत्र',
          titleEn: 'Papers & Certificates',
          headerTone: 'teal',
          tiles: [
            { id: 't8', titleHi: 'TC एवं चरित्र प्रमाणपत्र', titleEn: 'TC & Character Cert.', subtitle: '(Generate TC After Result)', tone: 'amber', iconKey: 'file', keywords: 'tc certificate character टीसी', targetSubTab: 'tc' },
            { id: 't9', titleHi: 'स्मार्ट प्रश्न-पत्र निर्माता', titleEn: 'Question Paper Maker', subtitle: '(Bilingual Hindi/English Paper)', tone: 'blue', iconKey: 'printer', keywords: 'question paper maker प्रश्न पत्र', targetModule: 'smart_hub', targetSubTab: 'question_paper' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार छात्र',
        legendPrimaryEn: 'Candidates',
        chartCaptionHi: 'कक्षावार परीक्षार्थी',
        chartCaptionEn: 'Class Candidates',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'पंजीकृत परीक्षाएं',
        recentTitleEn: 'Configured Exams',
        viewAllSubTab: 'exams',
        recentRows: exams.slice(0, 6).map((ex) => ({
          id: ex.id,
          leftTag: ex.className?.replace(/^Class\s+/i, 'C-') || 'ALL',
          title: ex.name,
          rightText: ex.status || 'UPCOMING',
          rightTone: ex.status === 'RESULT_PUBLISHED' ? 'emerald' : 'blue',
          targetSubTab: 'results',
        })),
        bottomLeft: {
          titleHi: 'कुल दर्ज अंक',
          titleEn: 'Marks Entries',
          value: String(examMarks.length),
          subHi: `विषय: ${subjects.length}`,
          subEn: `Subjects: ${subjects.length}`,
          tone: 'blue',
        },
        bottomRight: {
          titleHi: 'प्रकाशित रिजल्ट',
          titleEn: 'Published Exams',
          value: `${publishedCount} / ${exams.length}`,
          subHi: 'ऑनलाइन पोर्टल तैयार',
          subEn: 'Portal ready',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 5. DOCUMENTS & CERTIFICATES HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'documents') {
    return {
      moduleId,
      headerTitleEn: 'DOCUMENTS & PRINT STUDIO',
      headerTitleHi: 'प्रमाणपत्र, ID कार्ड एवं बल्क प्रिंट स्टूडियो',
      centerTitleHi: 'दस्तावेज़ व प्रिंट केंद्र',
      centerTitleEn: 'Document & Print Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल छात्र डेटा तैयार', labelEn: 'Students Ready', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'teal', targetSubTab: 'pro_id_card' },
        { id: 'k2', labelHi: 'प्रो डिज़ाइनर स्टूडियो', labelEn: 'Pro Designers', value: '3 Pro', prefixIcon: '🎨', tone: 'amber', targetSubTab: 'pro_id_card' },
        { id: 'k3', labelHi: 'प्रमाणपत्र प्रकार', labelEn: 'Certificate Types', value: '16 Types', prefixIcon: '📜', tone: 'emerald', targetSubTab: 'studio' },
        { id: 'k4', labelHi: 'बल्क A4 प्रिंट मोड', labelEn: 'Bulk Print Mode', value: '1–4 / Page', prefixIcon: '🖨', tone: 'blue', targetSubTab: 'bulk' },
        { id: 'k5', labelHi: 'WhatsApp बल्क PDF', labelEn: 'Bulk WhatsApp Send', value: 'PDF / JPG', prefixIcon: '📲', tone: 'purple', targetSubTab: 'bulk_send' },
        { id: 'k6', labelHi: 'मास्टर प्रिंट सेटिंग', labelEn: 'Master Print Config', value: 'A4 / A5', prefixIcon: '⚙', tone: 'crimson', targetModule: 'settings', targetSubTab: 'documents_master' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'प्रो डॉक्यूमेंट डिज़ाइनर',
          titleEn: 'Pro Visual Designers',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'प्रो ID Card डिज़ाइनर', titleEn: 'Pro ID Card Designer', subtitle: '(Custom Lanyard / QR ID Card)', tone: 'emerald', iconKey: 'users', keywords: 'id card photo qr आईडी कार्ड', targetSubTab: 'pro_id_card' },
            { id: 't2', titleHi: 'प्रो Report Card डिज़ाइनर', titleEn: 'Pro Report Card Designer', subtitle: '(Royal Border Marksheet)', tone: 'blue', iconKey: 'award', keywords: 'report card marksheet प्रगति पत्रक', targetSubTab: 'pro_report_card' },
            { id: 't3', titleHi: 'प्रो TC डिज़ाइनर', titleEn: 'Pro TC Designer', subtitle: '(Official Transfer Certificate)', tone: 'crimson', iconKey: 'file', keywords: 'tc transfer certificate टीसी', targetSubTab: 'pro_tc' },
          ],
        },
        {
          id: 'c2',
          titleHi: '16 प्रमाणपत्र व बल्क प्रिंट',
          titleEn: 'Certificates & Bulk Print',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'सभी 16 प्रमाणपत्र स्टूडियो', titleEn: 'All 16 Certificates Studio', subtitle: '(Bonafide, CC, Fee, Sports, etc.)', tone: 'amber', iconKey: 'sparkles', keywords: 'bonafide character 16 certificates प्रमाणपत्र', targetSubTab: 'studio' },
            { id: 't5', titleHi: 'कक्षावार बल्क जनरेटर', titleEn: 'Bulk Class Generator', subtitle: '(Full Class Print in 1 Click)', tone: 'indigo', iconKey: 'printer', keywords: 'bulk class print all बल्क प्रिंट', targetSubTab: 'bulk' },
            { id: 't6', titleHi: 'बल्क PDF/JPEG भेजें', titleEn: 'Bulk WhatsApp PDF Hub', subtitle: '(Send Directly to Parents)', tone: 'emerald', iconKey: 'message', keywords: 'bulk send whatsapp pdf jpeg भेजें', targetSubTab: 'bulk_send' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'टेम्पलेट व रजिस्टर',
          titleEn: 'Templates & Register',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'कस्टम टेम्पलेट बिल्डर', titleEn: 'Custom Template Builder', subtitle: '(Create Own School Letters)', tone: 'teal', iconKey: 'edit', keywords: 'custom template letter builder टेम्पलेट', targetSubTab: 'templates' },
            { id: 't8', titleHi: 'जारी प्रमाणपत्र रजिस्टर', titleEn: 'Issued Document Register', subtitle: '(Audit Log & Verification)', tone: 'purple', iconKey: 'book', keywords: 'register issued log audit रजिस्टर', targetSubTab: 'register' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार कार्ड तैयार',
        legendPrimaryEn: 'Cards by Class',
        chartCaptionHi: 'कक्षावार संख्या',
        chartCaptionEn: 'Class Volume',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'त्वरित प्रिंट शॉर्टकट',
        recentTitleEn: 'Quick Print Shortcuts',
        viewAllSubTab: 'studio',
        recentRows: [
          { id: 'r1', leftTag: 'ID', title: lang === 'hi' ? 'छात्र ID कार्ड (QR सहित)' : 'Student QR ID Cards', rightText: `${activeStudents.length} Ready`, rightTone: 'emerald', targetSubTab: 'pro_id_card' },
          { id: 'r2', leftTag: 'RC', title: lang === 'hi' ? 'वार्षिक प्रगति पत्रक' : 'Annual Report Cards', rightText: 'A4 HD', rightTone: 'blue', targetSubTab: 'pro_report_card' },
          { id: 'r3', leftTag: 'TC', title: lang === 'hi' ? 'स्थानांतरण प्रमाणपत्र (TC)' : 'Transfer Certificate (TC)', rightText: 'Official', rightTone: 'rose', targetSubTab: 'pro_tc' },
          { id: 'r4', leftTag: 'WA', title: lang === 'hi' ? 'बल्क WhatsApp PDF भेजें' : 'Bulk WhatsApp Send', rightText: '1-Click', rightTone: 'amber', targetSubTab: 'bulk_send' },
        ],
        bottomLeft: {
          titleHi: 'सभी टेम्पलेट',
          titleEn: 'Templates Ready',
          value: '16+ HD',
          subHi: 'लोगो व वॉटरमार्क सहित',
          subEn: 'With logo & watermark',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'मास्टर प्रिंट सेटिंग',
          titleEn: 'Print Precision',
          value: 'A4 / A5',
          subHi: '1 से 4 कार्ड प्रति पेज',
          subEn: '1–4 cards per sheet',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 6. OPERATIONS (TRANSPORT, LIVE BUS GPS, LIBRARY, NOTICES) HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'operations') {
    const visitorsCount = (academicOps.visitorGatePasses || []).length;
    const invCount = (academicOps.inventoryAssets || []).length;
    return {
      moduleId,
      headerTitleEn: 'SCHOOL OPERATIONS & LIVE BUS HUB',
      headerTitleHi: 'परिवहन (लाइव बस GPS), पुस्तकालय एवं सूचना केंद्र',
      centerTitleHi: 'संचालन व सुविधा केंद्र',
      centerTitleEn: 'Operations & Transport Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल स्कूल बस रूट', labelEn: 'Bus Routes', value: String(transportRoutes.length), prefixIcon: '🚌', tone: 'teal', targetSubTab: 'transport' },
        { id: 'k2', labelHi: 'बस में पंजीकृत छात्र', labelEn: 'Bus Students', value: String(busStudentsCount), prefixIcon: '🎒', tone: 'blue', targetSubTab: 'transport' },
        { id: 'k3', labelHi: 'सक्रिय सूचनाएं', labelEn: 'Active Notices', value: String(notices.length), prefixIcon: '📢', tone: 'amber', targetSubTab: 'notices' },
        { id: 'k4', labelHi: 'पुस्तकालय किताबें', labelEn: 'Library Books', value: `${libBooks.length} (${activeLibIssues} Out)`, prefixIcon: '📚', tone: 'emerald', targetSubTab: 'library' },
        { id: 'k5', labelHi: 'लंबित अवकाश आवेदन', labelEn: 'Pending Leaves', value: String(pendingLeaves), prefixIcon: '🕒', tone: 'crimson', targetSubTab: 'leaves' },
        { id: 'k6', labelHi: 'गेट पास / स्टॉक', labelEn: 'Gate Pass / Stock', value: `${visitorsCount} / ${invCount}`, prefixIcon: '🏛', tone: 'purple', targetSubTab: 'inventory' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'लाइव बस GPS व सूचनाएं',
          titleEn: 'Live Bus & Notices',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'लाइव बस GPS व रूट मैप', titleEn: 'Live Bus GPS & Routes', subtitle: '(Google Map + Driver App)', tone: 'emerald', iconKey: 'bus', keywords: 'bus gps live map driver transport बस', targetSubTab: 'transport' },
            { id: 't2', titleHi: 'द्विभाषी सूचना पटल', titleEn: 'Bilingual Notice Board', subtitle: `(${notices.length} Notices Published)`, tone: 'amber', iconKey: 'megaphone', keywords: 'notice circular announcement सूचना', targetSubTab: 'notices' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'पुस्तकालय व अवकाश',
          titleEn: 'Library & Leaves',
          headerTone: 'blue',
          tiles: [
            { id: 't3', titleHi: 'पुस्तकालय प्रबंधन', titleEn: 'Library Books & Issue', subtitle: `(${libBooks.length} Books · ${activeLibIssues} Issued)`, tone: 'blue', iconKey: 'book', keywords: 'library books issue return पुस्तकालय', targetSubTab: 'library' },
            { id: 't4', titleHi: 'अवकाश आवेदन प्रबंधन', titleEn: 'Leave Applications', subtitle: `(${pendingLeaves} Pending Approval)`, tone: 'crimson', iconKey: 'clock', keywords: 'leave application approve अवकाश', targetSubTab: 'leaves' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'सुरक्षा व स्टॉक रजिस्टर',
          titleEn: 'Security & Inventory',
          headerTone: 'teal',
          tiles: [
            { id: 't5', titleHi: 'आगंतुक व छात्र गेट पास', titleEn: 'Visitor & Gate Pass', subtitle: `(${visitorsCount} Passes Logged)`, tone: 'purple', iconKey: 'shield', keywords: 'visitor gate pass security आगंतुक', targetSubTab: 'visitors' },
            { id: 't6', titleHi: 'स्टॉक व फर्नीचर रजिस्टर', titleEn: 'Inventory & Furniture', subtitle: `(${invCount} Assets Recorded)`, tone: 'teal', iconKey: 'package', keywords: 'inventory stock furniture assets स्टॉक', targetSubTab: 'inventory' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'रूटवार क्षमता',
        legendPrimaryEn: 'Route Capacity',
        chartCaptionHi: 'स्कूल बस रूट्स',
        chartCaptionEn: 'Transport Routes',
        bars:
          transportRoutes.length > 0
            ? transportRoutes.slice(0, 6).map((r) => ({
                label: (r.routeName || 'Bus').slice(0, 7),
                primary: Number(r.monthlyFee || 1) > 0 ? Object.values(studentsData.studentRouteMap || {}).filter((v) => v === r.id).length || 1 : 1,
                valueLabel: r.vehicleNo?.slice(-4) || 'BUS',
              }))
            : [{ label: 'Routes', primary: 1, valueLabel: '0' }],
        recentTitleHi: 'हाल की स्कूल सूचनाएं',
        recentTitleEn: 'Recent Notices',
        viewAllSubTab: 'notices',
        recentRows: notices.slice(0, 6).map((n) => ({
          id: n.id,
          leftTag: (n.date || '').slice(5),
          title: lang === 'hi' ? (n.titleHi || n.titleEn) : (n.titleEn || n.titleHi),
          rightText: n.targetRole || 'ALL',
          rightTone: 'blue',
          targetSubTab: 'notices',
        })),
        bottomLeft: {
          titleHi: 'लाइव बस रूट्स',
          titleEn: 'Active Buses',
          value: String(transportRoutes.length),
          subHi: `${busStudentsCount} छात्र जुड़े हैं`,
          subEn: `${busStudentsCount} students mapped`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'जारी किताबें / छुट्टियाँ',
          titleEn: 'Books Out / Leaves',
          value: `${activeLibIssues} / ${pendingLeaves}`,
          subHi: 'तुरंत अपडेट करें',
          subEn: 'Quick action ready',
          tone: 'rose',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 7. ACADEMICS, HOMEWORK & SCHOOL BELL HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'academics') {
    const ttCount = (academicOps.timetableEntries || []).length;
    const sylCount = (academicOps.syllabusItems || []).length;
    const ptmCount = (academicOps.ptmEvents || []).length;
    return {
      moduleId,
      headerTitleEn: 'ACADEMICS, HOMEWORK & BELL HUB',
      headerTitleHi: 'शैक्षणिक सत्र, गृहकार्य, समय-सारणी व स्कूल घंटी',
      centerTitleHi: 'शैक्षणिक प्रबंधन केंद्र',
      centerTitleEn: 'Academic Operations Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल कक्षाएं', labelEn: 'Total Classes', value: String(classes.length), prefixIcon: '🏫', tone: 'teal', targetSubTab: 'classes' },
        { id: 'k2', labelHi: 'पंजीकृत विषय', labelEn: 'Subjects', value: String(subjects.length), prefixIcon: '📖', tone: 'blue', targetSubTab: 'classes' },
        { id: 'k3', labelHi: 'गृहकार्य अपलोड', labelEn: 'Homework Items', value: String(homework.length), prefixIcon: '📝', tone: 'emerald', targetSubTab: 'homework' },
        { id: 'k4', labelHi: 'समय-सारणी पीरियड', labelEn: 'Timetable Slots', value: String(ttCount), prefixIcon: '🕒', tone: 'amber', targetSubTab: 'timetable' },
        { id: 'k5', labelHi: 'पाठ्यक्रम इकाइयाँ', labelEn: 'Syllabus Units', value: String(sylCount), prefixIcon: '📚', tone: 'purple', targetSubTab: 'syllabus' },
        { id: 'k6', labelHi: 'ऑटो स्कूल घंटी', labelEn: 'Auto School Bell', value: academicOps.bellConfig?.autoEnabled ? 'ACTIVE' : 'READY', prefixIcon: '🔔', tone: 'crimson', targetSubTab: 'bell' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'कक्षा, सत्र व समय-सारणी',
          titleEn: 'Classes & Timetable',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'शैक्षणिक सत्र मास्टर', titleEn: 'Academic Sessions', subtitle: '(Create / Roll-Over Session)', tone: 'emerald', iconKey: 'calendar', keywords: 'session academic year सत्र', targetSubTab: 'sessions' },
            { id: 't2', titleHi: 'कक्षाएं, वर्ग एवं विषय', titleEn: 'Classes & Subjects', subtitle: `(${classes.length} Classes · ${subjects.length} Subjects)`, tone: 'blue', iconKey: 'layers', keywords: 'class section subject कक्षा विषय', targetSubTab: 'classes' },
            { id: 't3', titleHi: 'साप्ताहिक समय-सारणी', titleEn: 'Weekly Timetable', subtitle: `(${ttCount} Period Slots)`, tone: 'amber', iconKey: 'clock', keywords: 'timetable period schedule समय सारणी', targetSubTab: 'timetable' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'गृहकार्य व पाठ्यक्रम',
          titleEn: 'Homework & Syllabus',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'गृहकार्य (PDF / JPG)', titleEn: 'Daily Homework', subtitle: `(${homework.length} Assignments)`, tone: 'indigo', iconKey: 'book', keywords: 'homework assignment pdf गृहकार्य', targetSubTab: 'homework' },
            { id: 't5', titleHi: 'पाठ्यक्रम ट्रैकर', titleEn: 'Syllabus Tracker', subtitle: `(${sylCount} Chapters Tracked)`, tone: 'purple', iconKey: 'check', keywords: 'syllabus chapter lesson पाठ्यक्रम', targetSubTab: 'syllabus' },
            { id: 't6', titleHi: 'PTM एवं शैक्षणिक कैलेंडर', titleEn: 'PTM & Events', subtitle: `(${ptmCount} Scheduled Events)`, tone: 'teal', iconKey: 'calendar', keywords: 'ptm parent meeting event', targetSubTab: 'ptm' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'स्कूल घंटी व टूल',
          titleEn: 'School Bell & Tools',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'ऑटो स्कूल घंटी सिस्टम', titleEn: 'Auto School Bell', subtitle: '(Period & Chutti Voice Bell)', tone: 'crimson', iconKey: 'bell', keywords: 'school bell period chutti alarm घंटी', targetSubTab: 'bell' },
            { id: 't8', titleHi: 'शिक्षक व कक्षा आवंटन', titleEn: 'Faculty Assignments', subtitle: `(${teachers.length} Staff Members)`, tone: 'blue', iconKey: 'users', keywords: 'teacher faculty assign शिक्षक', targetModule: 'faculty' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार छात्र',
        legendPrimaryEn: 'Students / Class',
        chartCaptionHi: 'सक्रिय कक्षाएं',
        chartCaptionEn: 'Active Classes',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'हाल के गृहकार्य',
        recentTitleEn: 'Recent Homework',
        viewAllSubTab: 'homework',
        recentRows: homework.slice(0, 6).map((h) => ({
          id: h.id,
          leftTag: h.className?.replace(/^Class\s+/i, 'C-') || 'CLS',
          title: `${h.subject}: ${h.title}`,
          rightText: (h.assignedDate || '').slice(5),
          rightTone: 'blue',
          targetSubTab: 'homework',
        })),
        bottomLeft: {
          titleHi: 'गृहकार्य व पाठ्यक्रम',
          titleEn: 'HW & Syllabus',
          value: `${homework.length} / ${sylCount}`,
          subHi: 'छात्र पोर्टल से सिंक',
          subEn: 'Synced to Student Portal',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'स्कूल घंटी स्थिति',
          titleEn: 'Bell Status',
          value: academicOps.bellConfig?.autoEnabled ? 'ON 🔔' : 'READY',
          subHi: `${ttCount} पीरियड सेट`,
          subEn: `${ttCount} periods configured`,
          tone: 'rose',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 8. UDISE+ AUTO-FILL & BULK SDMS HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'udise_plus') {
    const missingPen = Math.max(0, activeStudents.length - penCount);
    return {
      moduleId,
      headerTitleEn: 'UDISE+ AUTO-FILL & SDMS HUB',
      headerTitleHi: 'UDISE+ ऑटो-फिल, क्रोम एक्सटेंशन व PEN/APAAR केंद्र',
      centerTitleHi: 'UDISE+ पोर्टल केंद्र',
      centerTitleEn: 'UDISE+ Automation Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल सक्रिय छात्र', labelEn: 'Total Students', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'teal', targetSubTab: 'students' },
        { id: 'k2', labelHi: 'PEN नंबर उपलब्ध', labelEn: 'PEN Available', value: String(penCount), prefixIcon: '✅', tone: 'emerald', targetSubTab: 'students' },
        { id: 'k3', labelHi: 'PEN नंबर लंबित', labelEn: 'PEN Missing', value: String(missingPen), prefixIcon: '⚠', tone: 'crimson', targetSubTab: 'pull_to_erp' },
        { id: 'k4', labelHi: 'APAAR ID उपलब्ध', labelEn: 'APAAR Available', value: String(apaarCount), prefixIcon: '🆔', tone: 'blue', targetSubTab: 'students' },
        { id: 'k5', labelHi: 'पंजीकृत शिक्षक', labelEn: 'UDISE Staff', value: String(teachers.length), prefixIcon: '👨‍🏫', tone: 'amber', targetSubTab: 'staff' },
        { id: 'k6', labelHi: 'क्रोम एक्सटेंशन', labelEn: 'Chrome Extension', value: 'v3 Ready', prefixIcon: '🧩', tone: 'purple', targetSubTab: 'extension' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'ऑटो-फिल व डेटा सिंक',
          titleEn: 'Auto-Fill & Sync',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'UDISE+ डैशबोर्ड व ऑडिट', titleEn: 'UDISE+ Readiness Audit', subtitle: '(Check Missing GP / EP / FP)', tone: 'emerald', iconKey: 'check', keywords: 'dashboard audit readiness डैशबोर्ड', targetSubTab: 'dashboard' },
            { id: 't2', titleHi: 'ERP → UDISE+ ऑटो-फिल', titleEn: 'Fill Data on UDISE+', subtitle: '(Auto-Fill Student Forms)', tone: 'blue', iconKey: 'sparkles', keywords: 'fill data auto udise ऑटो फिल', targetSubTab: 'fill_data' },
            { id: 't3', titleHi: 'UDISE+ → ERP (PEN लाएँ)', titleEn: 'Import PEN / APAAR to ERP', subtitle: '(Excel / Extension 1-Click Sync)', tone: 'amber', iconKey: 'trending', keywords: 'pull import pen apaar excel पेन नंबर', targetSubTab: 'pull_to_erp' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'छात्र, स्टाफ व DCF रिपोर्ट',
          titleEn: 'Students, Staff & DCF',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'छात्र UDISE+ मास्टर सूची', titleEn: 'Student UDISE+ Grid', subtitle: '(View / Edit PEN, APAAR, Aadhar)', tone: 'indigo', iconKey: 'users', keywords: 'students pen apaar aadhar छात्र', targetSubTab: 'students' },
            { id: 't5', titleHi: 'डुप्लिकेट व त्रुटि जाँच', titleEn: 'Duplicate & Error Check', subtitle: '(Find Aadhar / Name Clashes)', tone: 'crimson', iconKey: 'shield', keywords: 'duplicate error check डुप्लिकेट', targetSubTab: 'duplicates' },
            { id: 't6', titleHi: 'DCF व सरकारी प्रपत्र', titleEn: 'DCF & Enrollment Reports', subtitle: '(Category / Gender Matrix)', tone: 'purple', iconKey: 'file', keywords: 'dcf report matrix enrollment प्रपत्र', targetSubTab: 'dcf_reports' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'एक्सटेंशन, स्टाफ व लॉग',
          titleEn: 'Extension & Staff',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'क्रोम एक्सटेंशन डाउनलोड', titleEn: 'Chrome Extension Tool', subtitle: '(Download & Setup Guide)', tone: 'teal', iconKey: 'globe', keywords: 'chrome extension download क्रोम', targetSubTab: 'extension' },
            { id: 't8', titleHi: 'शिक्षक UDISE+ प्रोफ़ाइल', titleEn: 'Teacher Profile Sheet', subtitle: `(${teachers.length} Staff Profiles)`, tone: 'blue', iconKey: 'users', keywords: 'staff teacher udise शिक्षक', targetSubTab: 'staff' },
            { id: 't9', titleHi: 'सिंक इतिहास व लॉग्स', titleEn: 'Sync Activity Logs', subtitle: '(Recent Import History)', tone: 'slate', iconKey: 'clock', keywords: 'logs history sync लॉग', targetSubTab: 'logs' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'UDISE+ पूर्णता',
        legendPrimaryEn: 'UDISE+ Coverage',
        chartCaptionHi: 'डेटा स्थिति',
        chartCaptionEn: 'Data Coverage',
        bars: [
          { label: 'Total', primary: activeStudents.length, valueLabel: String(activeStudents.length) },
          { label: 'PEN', primary: penCount, valueLabel: String(penCount) },
          { label: 'APAAR', primary: apaarCount, valueLabel: String(apaarCount) },
          { label: 'Missing', primary: missingPen, valueLabel: String(missingPen) },
        ],
        recentTitleHi: 'बिना PEN वाले छात्र (शीर्ष 6)',
        recentTitleEn: 'Students Missing PEN',
        viewAllSubTab: 'pull_to_erp',
        recentRows: activeStudents
          .filter((s) => !s.penNumber || !s.penNumber.trim())
          .slice(0, 6)
          .map((s) => ({
            id: s.id,
            leftTag: s.className?.replace(/^Class\s+/i, 'C-') || 'CLS',
            title: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.admissionNo || 'Student',
            rightText: 'No PEN',
            rightTone: 'rose',
            targetSubTab: 'pull_to_erp',
          })),
        bottomLeft: {
          titleHi: 'PEN उपलब्धता',
          titleEn: 'PEN Ready',
          value: `${activeStudents.length > 0 ? Math.round((penCount / activeStudents.length) * 100) : 0}%`,
          subHi: `${penCount} / ${activeStudents.length} छात्र`,
          subEn: `${penCount} / ${activeStudents.length} students`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'बाकी PEN नंबर',
          titleEn: 'Pending PEN',
          value: String(missingPen),
          subHi: 'Excel / Extension से लाएँ',
          subEn: 'Sync via Excel / Ext',
          tone: 'rose',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 9. MP GOVT REGISTERS HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'mp_registers') {
    const rteCount = activeStudents.filter((s) => Boolean(s.isRteStudent)).length;
    const samagraCount = activeStudents.filter((s) => Boolean(s.sssmId && s.sssmId.trim())).length;
    return {
      moduleId,
      headerTitleEn: 'MP GOVT OFFICIAL REGISTERS',
      headerTitleHi: 'मध्यप्रदेश शासकीय पंजियाँ एवं निरीक्षण प्रपत्र',
      centerTitleHi: 'शासकीय पंजी केंद्र',
      centerTitleEn: 'Govt Registers Hub',
      kpis: [
        { id: 'k1', labelHi: 'दाखिल-खारिज छात्र', labelEn: 'Scholar Entries', value: String(students.length), prefixIcon: '📒', tone: 'teal', targetSubTab: 'scholar_register' },
        { id: 'k2', labelHi: 'समग्र ID दर्ज', labelEn: 'Samagra Linked', value: String(samagraCount), prefixIcon: '🆔', tone: 'blue', targetSubTab: 'samagra_scholarship' },
        { id: 'k3', labelHi: 'RTE 25% छात्र', labelEn: 'RTE 25% Students', value: String(rteCount), prefixIcon: '🎓', tone: 'emerald', targetSubTab: 'rte_reimbursement_prapatra' },
        { id: 'k4', labelHi: 'UDISE+ PEN दर्ज', labelEn: 'PEN Recorded', value: String(penCount), prefixIcon: '✅', tone: 'amber', targetSubTab: 'udise_enrollment_prapatra' },
        { id: 'k5', labelHi: 'पंजीकृत परीक्षाएं', labelEn: 'RSKMP Exams', value: String(exams.length), prefixIcon: '📊', tone: 'purple', targetSubTab: 'result_goswara_prapatra' },
        { id: 'k6', labelHi: 'शासकीय पंजियाँ', labelEn: 'Govt Formats', value: '8 Official', prefixIcon: '🏛', tone: 'crimson', targetSubTab: 'school_inspection_prapatra' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'प्रमुख शासकीय पंजियाँ',
          titleEn: 'Primary Registers',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'दाखिल-खारिज पंजी (01)', titleEn: 'Scholar Register', subtitle: '(Panjika-01 · Official Format)', tone: 'emerald', iconKey: 'book', keywords: 'scholar register dakhil kharij दाखिल खारिज', targetSubTab: 'scholar_register' },
            { id: 't2', titleHi: 'TC निर्गमन पंजी (02)', titleEn: 'TC Issue Register', subtitle: '(Panjika-02 · Issued TCs)', tone: 'crimson', iconKey: 'file', keywords: 'tc issue register टीसी पंजी', targetSubTab: 'tc_register' },
            { id: 't3', titleHi: 'समग्र व छात्रवृत्ति पंजी', titleEn: 'Samagra & Scholarship', subtitle: '(Shiksha Portal Ready)', tone: 'blue', iconKey: 'award', keywords: 'samagra scholarship shiksha portal समग्र', targetSubTab: 'samagra_scholarship' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'UDISE+, RTE व गोश्वारा',
          titleEn: 'UDISE+, RTE & RSKMP',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'U-DISE+ नामांकन प्रपत्र', titleEn: 'UDISE+ Enrollment Matrix', subtitle: '(Caste & Gender Summary)', tone: 'indigo', iconKey: 'layers', keywords: 'udise enrollment caste gender नामांकन', targetSubTab: 'udise_enrollment_prapatra' },
            { id: 't5', titleHi: 'RTE 25% प्रतिपूर्ति प्रपत्र', titleEn: 'RTE 25% Reimbursement', subtitle: `(${rteCount} RTE Beneficiaries)`, tone: 'amber', iconKey: 'rupee', keywords: 'rte reimbursement 25 percent प्रतिपूर्ति', targetSubTab: 'rte_reimbursement_prapatra' },
            { id: 't6', titleHi: 'वार्षिक RSKMP गोश्वारा', titleEn: 'RSKMP Result Goswara', subtitle: '(Annual Result Summary)', tone: 'purple', iconKey: 'trending', keywords: 'rskmp goswara result गोश्वारा', targetSubTab: 'result_goswara_prapatra' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'निरीक्षण व ऑटो-फिल',
          titleEn: 'Inspection & Tools',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'BEO / DEO शाला निरीक्षण', titleEn: 'BEO / DEO Inspection', subtitle: '(Ready-to-Print Proforma)', tone: 'teal', iconKey: 'shield', keywords: 'beo deo inspection proforma निरीक्षण', targetSubTab: 'school_inspection_prapatra' },
            { id: 't8', titleHi: 'UDISE+ ऑटो-फिल हब', titleEn: 'UDISE+ Auto-Fill Hub', subtitle: '(Bulk SDMS & Chrome Ext)', tone: 'blue', iconKey: 'sparkles', keywords: 'udise auto hub extension', targetSubTab: 'udise_auto_hub' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार नामांकन',
        legendPrimaryEn: 'Enrollment',
        chartCaptionHi: 'कक्षावार संख्या',
        chartCaptionEn: 'Class Matrix',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'त्वरित पंजी प्रिंट',
        recentTitleEn: 'Quick Register Print',
        viewAllSubTab: 'scholar_register',
        recentRows: [
          { id: 'g1', leftTag: 'P-01', title: lang === 'hi' ? 'दाखिल-खारिज पंजी' : 'Scholar Register', rightText: `${students.length} Rows`, rightTone: 'emerald', targetSubTab: 'scholar_register' },
          { id: 'g2', leftTag: 'P-02', title: lang === 'hi' ? 'TC निर्गमन पंजी' : 'TC Issue Register', rightText: 'Official', rightTone: 'rose', targetSubTab: 'tc_register' },
          { id: 'g3', leftTag: 'RTE', title: lang === 'hi' ? 'RTE 25% प्रतिपूर्ति' : 'RTE Reimbursement', rightText: `${rteCount} Students`, rightTone: 'amber', targetSubTab: 'rte_reimbursement_prapatra' },
          { id: 'g4', leftTag: 'BEO', title: lang === 'hi' ? 'शाला निरीक्षण प्रपत्र' : 'Inspection Proforma', rightText: 'A4 Print', rightTone: 'blue', targetSubTab: 'school_inspection_prapatra' },
        ],
        bottomLeft: {
          titleHi: 'समग्र ID कवरेज',
          titleEn: 'Samagra Ready',
          value: `${samagraCount} / ${activeStudents.length}`,
          subHi: 'शिक्षा पोर्टल तैयार',
          subEn: 'Shiksha Portal ready',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'RTE 25% छात्र',
          titleEn: 'RTE Students',
          value: String(rteCount),
          subHi: 'प्रतिपूर्ति क्लेम तैयार',
          subEn: 'Claim sheet ready',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 10. REPORTS & ANALYTICS HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'reports') {
    return {
      moduleId,
      headerTitleEn: 'REPORTS & EXCEL ANALYTICS HUB',
      headerTitleHi: 'संपूर्ण स्कूल रिपोर्ट्स एवं रंगीन एक्सेल केंद्र',
      centerTitleHi: 'रिपोर्ट्स व ऑडिट केंद्र',
      centerTitleEn: 'Reports & Export Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल सक्रिय छात्र', labelEn: 'Active Students', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'teal', targetSubTab: 'ENROLLMENT_CATEGORY' },
        { id: 'k2', labelHi: 'कुल शुल्क संग्रह', labelEn: 'Fee Collected', value: formatShortInr(totalFeeCollected), prefixIcon: '💰', tone: 'emerald', targetSubTab: 'FEE_DUES_COLLECTION' },
        { id: 'k3', labelHi: 'गाँव / बस रूट्स', labelEn: 'Villages / Routes', value: String(transportRoutes.length), prefixIcon: '🚌', tone: 'blue', targetSubTab: 'VILLAGE_TRANSPORT' },
        { id: 'k4', labelHi: 'उपस्थिति रिकॉर्ड', labelEn: 'Attendance Logs', value: String(stuAtt.length), prefixIcon: '✅', tone: 'amber', targetSubTab: 'ATTENDANCE_REGISTER' },
        { id: 'k5', labelHi: 'परीक्षा परिणाम', labelEn: 'Exam Marks', value: String(examMarks.length), prefixIcon: '🏆', tone: 'purple', targetSubTab: 'EXAM_MERIT_SUMMARY' },
        { id: 'k6', labelHi: 'रिपोर्ट टेम्पलेट्स', labelEn: 'Report Suites', value: '8 Master', prefixIcon: '📊', tone: 'crimson', targetSubTab: 'CUSTOM_MASTER_SHEET' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'छात्र, जाति व गाँव रिपोर्ट्स',
          titleEn: 'Student & Village Reports',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'नामांकन व जाति वर्ग', titleEn: 'Class & Category Matrix', subtitle: '(SC / ST / OBC / General)', tone: 'emerald', iconKey: 'users', keywords: 'enrollment caste category sc st obc नामांकन', targetSubTab: 'ENROLLMENT_CATEGORY' },
            { id: 't2', titleHi: 'गाँव-वार छात्र व शुल्क', titleEn: 'Village & Transport Report', subtitle: '(Village-wise Strength & Bus)', tone: 'blue', iconKey: 'bus', keywords: 'village transport bus गाँव', targetSubTab: 'VILLAGE_TRANSPORT' },
            { id: 't3', titleHi: 'भाई-बहन (Siblings) रिपोर्ट', titleEn: 'Sibling & Family Report', subtitle: '(Grouped Family Directory)', tone: 'purple', iconKey: 'link', keywords: 'sibling family भाई बहन', targetSubTab: 'SIBLING_FAMILY' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'फीस, उपस्थिति व परीक्षा रिपोर्ट',
          titleEn: 'Fees, Attendance & Exam',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'बकाया शुल्क (Fee Dues)', titleEn: 'Fee Dues & Defaulters', subtitle: '(Class & Village Dues List)', tone: 'crimson', iconKey: 'rupee', keywords: 'fee dues pending defaulter बकाया', targetSubTab: 'FEE_DUES_COLLECTION' },
            { id: 't5', titleHi: 'उपस्थिति विश्लेषण', titleEn: 'Attendance Analysis', subtitle: '(Monthly & Low-Attendance List)', tone: 'teal', iconKey: 'check', keywords: 'attendance report उपस्थिति', targetSubTab: 'ATTENDANCE_REGISTER' },
            { id: 't6', titleHi: 'परीक्षा परिणाम व टॉपर्स', titleEn: 'Exam Result & Merit', subtitle: '(Toppers & Subject Pass %)', tone: 'amber', iconKey: 'award', keywords: 'exam merit topper परिणाम', targetSubTab: 'EXAM_MERIT_SUMMARY' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'सरकारी ऑडिट व कस्टम शीट',
          titleEn: 'Audit & Custom Excel',
          headerTone: 'teal',
          tiles: [
            { id: 't7', titleHi: 'समग्र / आधार / छात्रवृत्ति', titleEn: 'Samagra & Aadhar Audit', subtitle: '(Missing Govt IDs Finder)', tone: 'indigo', iconKey: 'shield', keywords: 'samagra aadhar scholarship audit समग्र', targetSubTab: 'SCHOLARSHIP_GOVT_AUDIT' },
            { id: 't8', titleHi: 'कस्टम मास्टर रजिस्टर', titleEn: 'Custom Master Sheet', subtitle: '(Pick Your Own Excel Columns)', tone: 'emerald', iconKey: 'file', keywords: 'custom master excel sheet कस्टम', targetSubTab: 'CUSTOM_MASTER_SHEET' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार छात्र',
        legendPrimaryEn: 'Students / Class',
        chartCaptionHi: 'शीर्ष 6 कक्षाएं',
        chartCaptionEn: 'Top 6 Classes',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: 'वन-क्लिक रिपोर्ट्स',
        recentTitleEn: 'One-Click Reports',
        viewAllSubTab: 'CUSTOM_MASTER_SHEET',
        recentRows: [
          { id: 'rp1', leftTag: 'FEE', title: lang === 'hi' ? 'बकाया फीस डिफॉल्टर सूची' : 'Fee Defaulters Sheet', rightText: 'Excel / PDF', rightTone: 'rose', targetSubTab: 'FEE_DUES_COLLECTION' },
          { id: 'rp2', leftTag: 'CAT', title: lang === 'hi' ? 'जाति वर्ग व नामांकन मैट्रिक्स' : 'Category Matrix', rightText: 'Print Ready', rightTone: 'emerald', targetSubTab: 'ENROLLMENT_CATEGORY' },
          { id: 'rp3', leftTag: 'AUD', title: lang === 'hi' ? 'आधार / समग्र ऑडिट' : 'Govt ID Audit', rightText: `${penCount} PEN`, rightTone: 'blue', targetSubTab: 'SCHOLARSHIP_GOVT_AUDIT' },
          { id: 'rp4', leftTag: 'CST', title: lang === 'hi' ? 'कस्टम कॉलम मास्टर शीट' : 'Custom Columns Excel', rightText: 'Flexible', rightTone: 'amber', targetSubTab: 'CUSTOM_MASTER_SHEET' },
        ],
        bottomLeft: {
          titleHi: 'एक्सपोर्ट फॉर्मेट',
          titleEn: 'Export Modes',
          value: 'Excel + PDF',
          subHi: 'रंगीन प्रिंट-रेडी शीट',
          subEn: 'Styled print sheets',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'डेटा रिकॉर्ड्स',
          titleEn: 'Total Records',
          value: String(activeStudents.length + feeRecords.length),
          subHi: 'लाइव ERP सिंक',
          subEn: 'Live ERP synced',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 11. SMART ADVANCED HUB (5-IN-1)
  // -------------------------------------------------------------------------
  if (moduleId === 'smart_hub') {
    return {
      moduleId,
      headerTitleEn: '5-IN-1 SMART ADVANCED HUB',
      headerTitleHi: '5-in-1 स्मार्ट एडवांस टूल्स एवं ऑटोमेशन केंद्र',
      centerTitleHi: 'स्मार्ट टूल्स केंद्र',
      centerTitleEn: 'Smart Automation Hub',
      kpis: [
        { id: 'k1', labelHi: 'परिवार संयुक्त फीस', labelEn: 'Family Fee Tool', value: '1-Click', prefixIcon: '👨‍👩‍👧‍👦', tone: 'emerald', targetSubTab: 'family_fee' },
        { id: 'k2', labelHi: 'इंस्टेंट सर्टिफिकेट', labelEn: 'Cert. Studio', value: '6 Types', prefixIcon: '📜', tone: 'amber', targetSubTab: 'certificates' },
        { id: 'k3', labelHi: 'प्रश्न-पत्र निर्माता', labelEn: 'Paper Maker', value: 'HI / EN', prefixIcon: '📝', tone: 'blue', targetSubTab: 'question_paper' },
        { id: 'k4', labelHi: 'QR डिजिटल गेट-पास', labelEn: 'QR Gate Pass', value: 'Verified', prefixIcon: '🪪', tone: 'purple', targetSubTab: 'qr_gatepass' },
        { id: 'k5', labelHi: 'WhatsApp स्मार्ट केंद्र', labelEn: 'WhatsApp Hub', value: 'Instant', prefixIcon: '💬', tone: 'teal', targetSubTab: 'whatsapp_hub' },
        { id: 'k6', labelHi: 'सक्रिय छात्र डेटा', labelEn: 'Linked Students', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'crimson', targetSubTab: 'family_fee' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'फीस व सर्टिफिकेट टूल्स',
          titleEn: 'Fees & Certificates',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'परिवार व भाई-बहन फीस', titleEn: 'Family Combined Fee', subtitle: '(Single Receipt for Siblings)', tone: 'emerald', iconKey: 'rupee', keywords: 'family sibling fee परिवार फीस', targetSubTab: 'family_fee' },
            { id: 't2', titleHi: '1-Click सर्टिफिकेट स्टूडियो', titleEn: '1-Click Certificate Studio', subtitle: '(6 Instant School Certificates)', tone: 'amber', iconKey: 'award', keywords: 'certificate studio bonafide सर्टिफिकेट', targetSubTab: 'certificates' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'पेपर मेकर व QR सुरक्षा',
          titleEn: 'Exam Paper & QR Pass',
          headerTone: 'blue',
          tiles: [
            { id: 't3', titleHi: 'द्विभाषी प्रश्न-पत्र निर्माता', titleEn: 'Smart Question Paper', subtitle: '(Hindi + English Exam Paper)', tone: 'blue', iconKey: 'file', keywords: 'question paper maker exam प्रश्न पत्र', targetSubTab: 'question_paper' },
            { id: 't4', titleHi: 'QR सत्यापन व गेट-पास', titleEn: 'QR Verify & Gate Pass', subtitle: '(Secure Early-Leave Pass)', tone: 'purple', iconKey: 'qr', keywords: 'qr verify gate pass गेट पास', targetSubTab: 'qr_gatepass' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'WhatsApp ऑटोमेशन',
          titleEn: 'WhatsApp Smart Center',
          headerTone: 'teal',
          tiles: [
            { id: 't5', titleHi: '1-Click WhatsApp केंद्र', titleEn: 'WhatsApp Smart Center', subtitle: '(Fees, Attendance & Notice Msg)', tone: 'teal', iconKey: 'message', keywords: 'whatsapp message broadcast alert', targetSubTab: 'whatsapp_hub' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कक्षावार छात्र',
        legendPrimaryEn: 'Students Ready',
        chartCaptionHi: 'शीर्ष 6 कक्षाएं',
        chartCaptionEn: 'Top 6 Classes',
        bars: topClassBars.length > 0 ? topClassBars : [{ label: 'All', primary: activeStudents.length, valueLabel: String(activeStudents.length) }],
        recentTitleHi: '5 स्मार्ट शॉर्टकट',
        recentTitleEn: '5 Smart Shortcuts',
        viewAllSubTab: 'family_fee',
        recentRows: [
          { id: 's1', leftTag: '01', title: lang === 'hi' ? 'परिवार संयुक्त फीस काउंटर' : 'Family Combined Fee', rightText: 'Open', rightTone: 'emerald', targetSubTab: 'family_fee' },
          { id: 's2', leftTag: '02', title: lang === 'hi' ? '1-Click सर्टिफिकेट स्टूडियो' : 'Certificate Studio', rightText: '6 Types', rightTone: 'amber', targetSubTab: 'certificates' },
          { id: 's3', leftTag: '03', title: lang === 'hi' ? 'द्विभाषी प्रश्न-पत्र निर्माता' : 'Question Paper Maker', rightText: 'A4 Print', rightTone: 'blue', targetSubTab: 'question_paper' },
          { id: 's4', leftTag: '04', title: lang === 'hi' ? 'QR डिजिटल गेट-पास' : 'QR Digital Gate Pass', rightText: 'Secure', rightTone: 'blue', targetSubTab: 'qr_gatepass' },
          { id: 's5', leftTag: '05', title: lang === 'hi' ? 'WhatsApp स्मार्ट संदेश' : 'WhatsApp Smart Hub', rightText: 'Direct', rightTone: 'emerald', targetSubTab: 'whatsapp_hub' },
        ],
        bottomLeft: {
          titleHi: 'छात्र जुड़े हैं',
          titleEn: 'Students Linked',
          value: String(activeStudents.length),
          subHi: 'तुरंत उपयोग के लिए तैयार',
          subEn: 'Ready for 1-click use',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'रसीदें व नोटिस',
          titleEn: 'Receipts / Notices',
          value: `${feeRecords.length} / ${notices.length}`,
          subHi: 'WhatsApp शेयरिंग तैयार',
          subEn: 'WhatsApp ready',
          tone: 'teal',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 12. WEBSITE SETTINGS & THEMES HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'website') {
    const webCfg = coreDirectory.websiteConfig;
    return {
      moduleId,
      headerTitleEn: 'WEBSITE CMS, THEMES & SOUND STUDIO',
      headerTitleHi: 'ऑफिशियल वेबसाइट CMS, थीम्स, साउंड व लाइव घड़ी',
      centerTitleHi: 'वेबसाइट नियंत्रण केंद्र',
      centerTitleEn: 'Website Studio Hub',
      kpis: [
        { id: 'k1', labelHi: 'वेबसाइट थीम', labelEn: 'Website Theme', value: String(webCfg?.websiteTheme || 'ROYAL').slice(0, 12), prefixIcon: '🎨', tone: 'teal', targetSubTab: 'themes' },
        { id: 'k2', labelHi: 'ERP थीम स्टाइल', labelEn: 'ERP Theme', value: String(webCfg?.erpSystemTheme || 'ROYAL').slice(0, 12), prefixIcon: '💻', tone: 'blue', targetSubTab: 'themes' },
        { id: 'k3', labelHi: 'साउंड व रिंगटोन', labelEn: 'Sound & Music', value: webCfg?.enableSoundControls === false ? 'MUTED' : 'ON 🎵', prefixIcon: '🎵', tone: 'amber', targetSubTab: 'showcase_buttons' },
        { id: 'k4', labelHi: 'लाइव कैलेंडर वॉच', labelEn: 'Live Watch Style', value: String(webCfg?.websiteClockStyle || 'ANALOG').replace('_', ' ').slice(0, 12), prefixIcon: '⌚', tone: 'emerald', targetSubTab: 'showcase_buttons' },
        { id: 'k5', labelHi: 'बटन व स्लाइडर', labelEn: 'Buttons & Slides', value: `${webCfg?.royalActionButtons?.length || 5} / ${webCfg?.showcaseCards?.length || 6}`, prefixIcon: '✨', tone: 'purple', targetSubTab: 'showcase_buttons' },
        { id: 'k6', labelHi: 'एडमिशन बैनर', labelEn: 'Admission Banner', value: webCfg?.admissionOpenEnabled === false ? 'PAUSED' : 'OPEN', prefixIcon: '📢', tone: 'crimson', targetSubTab: 'hero_admission' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'हीरो, बटन, साउंड व वॉच',
          titleEn: 'Hero, Sound & Watch',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'एडमिशन, हेडर व हीरो बैनर', titleEn: 'Admission & Hero Banner', subtitle: '(Edit All Titles, Subtitles & Photos)', tone: 'emerald', iconKey: 'globe', keywords: 'hero header admission title banner हीरो', targetSubTab: 'hero_admission' },
            { id: 't2', titleHi: 'रॉयल बटन, साउंड व लाइव घड़ी', titleEn: 'Buttons, Ringtone & Watch', subtitle: '(Custom MP3 + 6 Watch Styles)', tone: 'amber', iconKey: 'sparkles', keywords: 'button carousel sound ringtone mp3 watch clock साउंड घड़ी', targetSubTab: 'showcase_buttons' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'थीम्स, नोटिस व स्कूल परिचय',
          titleEn: 'Themes & Content',
          headerTone: 'blue',
          tiles: [
            { id: 't3', titleHi: 'वेबसाइट व ERP थीम्स', titleEn: 'Themes & Section Toggles', subtitle: '(Show/Hide Any Website Block)', tone: 'blue', iconKey: 'palette', keywords: 'theme color section toggle थीम', targetSubTab: 'themes' },
            { id: 't4', titleHi: 'सूचना पटल, परिचय व सेवाएं', titleEn: 'Notices, About & Services', subtitle: '(Principal Msg, Ticker & Cards)', tone: 'indigo', iconKey: 'megaphone', keywords: 'about principal notice services परिचय', targetSubTab: 'about_principal' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'कक्षाएं, बस व लाइव प्रीव्यू',
          titleEn: 'Academics & Live Preview',
          headerTone: 'teal',
          tiles: [
            { id: 't5', titleHi: 'कक्षाएं, बस व उपलब्धियां', titleEn: 'Academics, Bus & Awards', subtitle: '(Edit Programs, Transport & Stats)', tone: 'teal', iconKey: 'award', keywords: 'academics bus achievements facilities उपलब्धियां', targetSubTab: 'academics_achievements' },
            { id: 't6', titleHi: 'संपर्क, फॉर्म व लाइव प्रीव्यू', titleEn: 'Contact, Form & Preview', subtitle: '(See Live Website Changes)', tone: 'purple', iconKey: 'check', keywords: 'contact preview form footer संपर्क प्रीव्यू', targetSubTab: 'contact_preview' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'कंटेंट ब्लॉक',
        legendPrimaryEn: 'CMS Blocks',
        chartCaptionHi: 'वेबसाइट सेक्शंस',
        chartCaptionEn: 'Website Sections',
        bars: [
          { label: 'Btns', primary: webCfg?.royalActionButtons?.length || 5, valueLabel: String(webCfg?.royalActionButtons?.length || 5) },
          { label: 'Slides', primary: webCfg?.showcaseCards?.length || 6, valueLabel: String(webCfg?.showcaseCards?.length || 6) },
          { label: 'Notices', primary: notices.length || 3, valueLabel: String(notices.length || 3) },
          { label: 'Routes', primary: transportRoutes.length || 2, valueLabel: String(transportRoutes.length || 2) },
        ],
        recentTitleHi: 'वेबसाइट एडिट शॉर्टकट्स',
        recentTitleEn: 'Quick Edit Tabs',
        viewAllSubTab: 'hero_admission',
        recentRows: [
          { id: 'w1', leftTag: '🎵', title: lang === 'hi' ? 'अपनी पसंद की रिंगटोन लगाएँ' : 'Custom MP3 Ringtone', rightText: 'Sound Studio', rightTone: 'amber', targetSubTab: 'showcase_buttons' },
          { id: 'w2', leftTag: '⌚', title: lang === 'hi' ? '6-स्टाइल लाइव घड़ी व कैलेंडर' : '6-Style Live Calendar Watch', rightText: 'Web + ERP', rightTone: 'emerald', targetSubTab: 'showcase_buttons' },
          { id: 'w3', leftTag: '🎨', title: lang === 'hi' ? 'वेबसाइट व ERP थीम बदलें' : 'Switch Color Themes', rightText: '1-Click', rightTone: 'blue', targetSubTab: 'themes' },
          { id: 'w4', leftTag: '👁', title: lang === 'hi' ? 'लाइव वेबसाइट प्रीव्यू देखें' : 'Live Website Preview', rightText: 'Preview', rightTone: 'blue', targetSubTab: 'contact_preview' },
        ],
        bottomLeft: {
          titleHi: 'ऑफिशियल डोमेन',
          titleEn: 'Official Site',
          value: 'mmpsnagora.in',
          subHi: '100% एडिटेबल कंटेंट',
          subEn: '100% editable CMS',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'साउंड व वॉच',
          titleEn: 'Audio & Clock',
          value: 'Active',
          subHi: 'कस्टम MP3 + 6 वॉच',
          subEn: 'Custom MP3 + 6 Clocks',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 13. SOCIAL PROMOTION (FB / INSTA ADS) HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'promotion') {
    const leadsCount = (studentsData.admissionRequests || []).length;
    const campaignsCount = (coreDirectory.websiteConfig?.socialPromotion?.campaigns || []).length;
    return {
      moduleId,
      headerTitleEn: 'FB & INSTA PROMOTION STUDIO',
      headerTitleHi: 'फेसबुक, इंस्टाग्राम व व्हाट्सएप विज्ञापन स्टूडियो',
      centerTitleHi: 'प्रमोशन व विज्ञापन केंद्र',
      centerTitleEn: 'Marketing & Ads Hub',
      kpis: [
        { id: 'k1', labelHi: 'HD पोस्टर स्टूडियो', labelEn: 'HD Poster Studio', value: 'Ready', prefixIcon: '🖼', tone: 'teal', targetSubTab: 'poster_studio' },
        { id: 'k2', labelHi: 'एडमिशन लीड्स', labelEn: 'Captured Leads', value: String(leadsCount), prefixIcon: '📞', tone: 'emerald', targetSubTab: 'meta_leads' },
        { id: 'k3', labelHi: 'विज्ञापन कैंपेन', labelEn: 'Ad Campaigns', value: String(campaignsCount), prefixIcon: '🚀', tone: 'blue', targetSubTab: 'meta_leads' },
        { id: 'k4', labelHi: 'ऑनलाइन प्रवेश आवेदन', labelEn: 'Online Enquiries', value: String(pendingAdmissions), prefixIcon: '📝', tone: 'amber', targetModule: 'students', targetSubTab: 'requests' },
        { id: 'k5', labelHi: 'रेडीमेड हैशटैग व टेक्स्ट', labelEn: 'Ad Copy & Links', value: 'HI + EN', prefixIcon: '✍️', tone: 'purple', targetSubTab: 'ad_copy_links' },
        { id: 'k6', labelHi: 'Meta Ads गाइड', labelEn: 'Step-by-Step Guide', value: 'Full Guide', prefixIcon: '📘', tone: 'crimson', targetSubTab: 'meta_guide' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'पोस्टर व विज्ञापन निर्माण',
          titleEn: 'Create Posters & Copy',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'HD विज्ञापन पोस्टर स्टूडियो', titleEn: 'HD Ad Poster Studio', subtitle: '(Download Square / Story Poster)', tone: 'emerald', iconKey: 'palette', keywords: 'poster design hd download पोस्टर', targetSubTab: 'poster_studio' },
            { id: 't2', titleHi: 'विज्ञापन टेक्स्ट व लिंक', titleEn: 'Ad Copy & Hashtags', subtitle: '(1-Click Copy Hindi/English)', tone: 'blue', iconKey: 'share', keywords: 'ad copy hashtags links टेक्स्ट', targetSubTab: 'ad_copy_links' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'Meta Pixel व लीड्स',
          titleEn: 'Meta Pixel & Leads',
          headerTone: 'blue',
          tiles: [
            { id: 't3', titleHi: 'Meta Pixel व लीड्स ट्रैकर', titleEn: 'Pixel, Campaigns & Leads', subtitle: `(${leadsCount} Leads · ${campaignsCount} Campaigns)`, tone: 'purple', iconKey: 'trending', keywords: 'meta pixel leads campaign लीड्स', targetSubTab: 'meta_leads' },
            { id: 't4', titleHi: 'ऑनलाइन एडमिशन फॉर्म', titleEn: 'Online Admission Requests', subtitle: `(${pendingAdmissions} Pending)`, tone: 'amber', iconKey: 'users', keywords: 'admission form request प्रवेश', targetModule: 'students', targetSubTab: 'requests' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'गाइड व वेबसाइट लिंक',
          titleEn: 'Guide & Website',
          headerTone: 'teal',
          tiles: [
            { id: 't5', titleHi: 'FB / Insta Ad चलाने की गाइड', titleEn: 'Meta Ads Setup Guide', subtitle: '(Hindi Step-by-Step Guide)', tone: 'teal', iconKey: 'book', keywords: 'guide facebook instagram ads गाइड', targetSubTab: 'meta_guide' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'प्रमोशन गतिविधि',
        legendPrimaryEn: 'Promo Activity',
        chartCaptionHi: 'लीड्स व आवेदन',
        chartCaptionEn: 'Leads & Enquiries',
        bars: [
          { label: 'Leads', primary: leadsCount || 1, valueLabel: String(leadsCount) },
          { label: 'Adms', primary: pendingAdmissions || 1, valueLabel: String(pendingAdmissions) },
          { label: 'Camps', primary: campaignsCount || 1, valueLabel: String(campaignsCount) },
        ],
        recentTitleHi: 'त्वरित प्रमोशन टूल्स',
        recentTitleEn: 'Quick Promo Tools',
        viewAllSubTab: 'poster_studio',
        recentRows: [
          { id: 'p1', leftTag: 'HD', title: lang === 'hi' ? 'एडमिशन पोस्टर बनाएं' : 'Design Admission Poster', rightText: 'PNG', rightTone: 'emerald', targetSubTab: 'poster_studio' },
          { id: 'p2', leftTag: 'TX', title: lang === 'hi' ? 'विज्ञापन टेक्स्ट कॉपी करें' : 'Copy Ad Captions', rightText: '1-Click', rightTone: 'blue', targetSubTab: 'ad_copy_links' },
          { id: 'p3', leftTag: 'FB', title: lang === 'hi' ? 'लीड्स व कैंपेन प्रबंधन' : 'Manage Ad Leads', rightText: `${leadsCount} Leads`, rightTone: 'amber', targetSubTab: 'meta_leads' },
        ],
        bottomLeft: {
          titleHi: 'कुल लीड्स',
          titleEn: 'Total Leads',
          value: String(leadsCount),
          subHi: 'Meta / WhatsApp से',
          subEn: 'From Meta / WhatsApp',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'सक्रिय कैंपेन',
          titleEn: 'Campaigns',
          value: String(campaignsCount),
          subHi: 'गाइड उपलब्ध है',
          subEn: 'Guide included',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 14. MASTER SETTINGS HUB
  // -------------------------------------------------------------------------
  if (moduleId === 'settings') {
    return {
      moduleId,
      headerTitleEn: 'ERP MASTER SETTINGS STUDIO',
      headerTitleHi: 'संपूर्ण ERP मास्टर सेटिंग्स एवं प्रिंट नियंत्रण',
      centerTitleHi: 'मास्टर सेटिंग्स केंद्र',
      centerTitleEn: 'Master Settings Hub',
      kpis: [
        { id: 'k1', labelHi: 'डॉक्यूमेंट्स व प्रिंट', labelEn: 'Print Studio', value: 'Pro Ready', prefixIcon: '🖨', tone: 'teal', targetSubTab: 'documents_master' },
        { id: 'k2', labelHi: 'विद्यालय प्रोफ़ाइल', labelEn: 'School Profile', value: coreDirectory.settings.uDiseCode || 'Set', prefixIcon: '🏫', tone: 'blue', targetSubTab: 'school_identity' },
        { id: 'k3', labelHi: 'सक्रिय सत्र', labelEn: 'Active Session', value: input.activeSession, prefixIcon: '📅', tone: 'emerald', targetSubTab: 'school_identity' },
        { id: 'k4', labelHi: 'फीस व रसीद नियम', labelEn: 'Fee Rules', value: 'Configured', prefixIcon: '💰', tone: 'amber', targetSubTab: 'finance_fees' },
        { id: 'k5', labelHi: 'रोल व सुरक्षा', labelEn: 'Roles & Security', value: `${(accessControl.roles || []).length} Roles`, prefixIcon: '🔐', tone: 'purple', targetSubTab: 'portals_security' },
        { id: 'k6', labelHi: 'क्लाउड व WhatsApp', labelEn: 'Cloud & Sync', value: '24×7 Live', prefixIcon: '☁', tone: 'crimson', targetSubTab: 'website_cloud' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'प्रिंट, प्रोफ़ाइल व थीम',
          titleEn: 'Print, Identity & UI',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'डॉक्यूमेंट्स व प्रिंट स्टूडियो', titleEn: 'Documents & Print Studio', subtitle: '(A4/A5, Watermark, Borders)', tone: 'emerald', iconKey: 'printer', keywords: 'documents print studio watermark margin प्रिंट', targetSubTab: 'documents_master' },
            { id: 't2', titleHi: 'विद्यालय प्रोफ़ाइल व सत्र', titleEn: 'School Identity & Session', subtitle: '(Name, Logo, UDISE, Principal)', tone: 'blue', iconKey: 'building', keywords: 'school name logo address udise प्रोफ़ाइल', targetSubTab: 'school_identity' },
            { id: 't3', titleHi: 'ERP थीम, टैब व बटन', titleEn: 'ERP Interface & Theme', subtitle: '(Colors, Sidebar & Layout)', tone: 'purple', iconKey: 'palette', keywords: 'erp theme interface tabs buttons थीम', targetSubTab: 'erp_interface' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'छात्र, फीस, उपस्थिति व परीक्षा',
          titleEn: 'Core Module Rules',
          headerTone: 'blue',
          tiles: [
            { id: 't4', titleHi: 'छात्र, प्रवेश व UDISE+', titleEn: 'Students & UDISE+ Rules', subtitle: '(Admission Prefix & Fields)', tone: 'teal', iconKey: 'users', keywords: 'students admission udise छात्र', targetSubTab: 'students_udise' },
            { id: 't5', titleHi: 'फीस, रसीद व खाता बही', titleEn: 'Fees & Receipt Settings', subtitle: '(Receipt No, Late Fee, UPI)', tone: 'amber', iconKey: 'rupee', keywords: 'fees receipt late upi फीस', targetSubTab: 'finance_fees' },
            { id: 't6', titleHi: 'उपस्थिति, QR व स्कूल घंटी', titleEn: 'Attendance & Bell Setup', subtitle: '(Timing & Period Rules)', tone: 'emerald', iconKey: 'bell', keywords: 'attendance qr bell timing घंटी', targetSubTab: 'attendance_bell' },
            { id: 't7', titleHi: 'परीक्षा, ग्रेड व ऑनलाइन रिजल्ट', titleEn: 'Exams & Grading Rules', subtitle: '(Pass %, Grades & Fee Gate)', tone: 'indigo', iconKey: 'award', keywords: 'exams grade result pass परीक्षा', targetSubTab: 'exams_results' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'पोर्टल्स, सुरक्षा व क्लाउड',
          titleEn: 'Security & Cloud Sync',
          headerTone: 'teal',
          tiles: [
            { id: 't8', titleHi: 'पोर्टल्स, रोल व सुरक्षा', titleEn: 'Portals, Roles & Security', subtitle: '(Student/Teacher Access Rules)', tone: 'crimson', iconKey: 'shield', keywords: 'portal role security password सुरक्षा', targetSubTab: 'portals_security' },
            { id: 't9', titleHi: 'वेबसाइट, WhatsApp व क्लाउड', titleEn: 'Website, WhatsApp & Cloud', subtitle: '(Templates & Cloud Sync)', tone: 'blue', iconKey: 'globe', keywords: 'website whatsapp cloud sync क्लाउड', targetSubTab: 'website_cloud' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'सेटिंग सेक्शन',
        legendPrimaryEn: 'Config Groups',
        chartCaptionHi: '9 मास्टर मॉड्यूल',
        chartCaptionEn: '9 Config Groups',
        bars: [
          { label: 'Print', primary: 100, valueLabel: 'Pro' },
          { label: 'ID', primary: 95, valueLabel: 'Set' },
          { label: 'Fees', primary: 90, valueLabel: 'On' },
          { label: 'Sync', primary: 100, valueLabel: 'Live' },
        ],
        recentTitleHi: 'अक्सर बदली जाने वाली सेटिंग्स',
        recentTitleEn: 'Popular Settings',
        viewAllSubTab: 'documents_master',
        recentRows: [
          { id: 'st1', leftTag: '01', title: lang === 'hi' ? 'डॉक्यूमेंट्स व प्रिंट सेटिंग' : 'Documents & Print Studio', rightText: 'Advanced', rightTone: 'emerald', targetSubTab: 'documents_master' },
          { id: 'st2', leftTag: '02', title: lang === 'hi' ? 'स्कूल नाम, लोगो व सत्र' : 'School Name & Logo', rightText: 'Identity', rightTone: 'blue', targetSubTab: 'school_identity' },
          { id: 'st3', leftTag: '05', title: lang === 'hi' ? 'फीस रसीद व भुगतान नियम' : 'Fee Receipt Settings', rightText: 'Finance', rightTone: 'amber', targetSubTab: 'finance_fees' },
          { id: 'st4', leftTag: '08', title: lang === 'hi' ? 'पोर्टल सुरक्षा व अनुमतियाँ' : 'Portal Permissions', rightText: 'Security', rightTone: 'rose', targetSubTab: 'portals_security' },
        ],
        bottomLeft: {
          titleHi: 'कुल सेटिंग्स टैब',
          titleEn: 'Settings Tabs',
          value: '9 Suites',
          subHi: 'तुरंत क्लाउड सेव',
          subEn: 'Instant cloud save',
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'प्रिंट इंजन',
          titleEn: 'Print Engine',
          value: 'Pro A4/A5',
          subHi: 'वॉटरमार्क व लोगो सहित',
          subEn: 'With logo & stamp',
          tone: 'purple',
        },
      },
    };
  }

  // -------------------------------------------------------------------------
  // 15. FACULTY / STAFF, ADMIN CENTER, MULTI-SCHOOLS (Single-Page Modules with Royal Hub)
  // -------------------------------------------------------------------------
  if (moduleId === 'faculty') {
    const activeTeachers = teachers.filter((t) => t.isActive !== false).length;
    return {
      moduleId,
      headerTitleEn: 'FACULTY & STAFF MANAGEMENT',
      headerTitleHi: 'शिक्षक एवं स्टाफ प्रबंधन प्रणाली',
      centerTitleHi: 'शिक्षक व स्टाफ केंद्र',
      centerTitleEn: 'Faculty Command Hub',
      kpis: [
        { id: 'k1', labelHi: 'कुल शिक्षक व स्टाफ', labelEn: 'Total Staff', value: String(teachers.length), prefixIcon: '👨‍🏫', tone: 'teal', targetSubTab: 'main' },
        { id: 'k2', labelHi: 'सक्रिय स्टाफ', labelEn: 'Active Staff', value: String(activeTeachers), prefixIcon: '✅', tone: 'emerald', targetSubTab: 'main' },
        { id: 'k3', labelHi: 'आज उपस्थित स्टाफ', labelEn: 'Present Today', value: String(todayStaffPresent), prefixIcon: '📅', tone: 'blue', targetModule: 'attendance', targetSubTab: 'teachers' },
        { id: 'k4', labelHi: 'कुल वेतन भुगतान', labelEn: 'Total Payroll Paid', value: formatShortInr(totalSalaries), prefixIcon: '💰', tone: 'amber', targetModule: 'finance', targetSubTab: 'salaries' },
        { id: 'k5', labelHi: 'वेतन स्लिप्स', labelEn: 'Salary Slips', value: String((financeData.salaries || []).length), prefixIcon: '🧾', tone: 'purple', targetModule: 'finance', targetSubTab: 'salaries' },
        { id: 'k6', labelHi: 'लंबित अवकाश', labelEn: 'Pending Leaves', value: String(pendingLeaves), prefixIcon: '🕒', tone: 'crimson', targetModule: 'operations', targetSubTab: 'leaves' },
      ],
      columns: [
        {
          id: 'c1',
          titleHi: 'स्टाफ डायरेक्टरी व आवंटन',
          titleEn: 'Directory & Assignments',
          headerTone: 'emerald',
          tiles: [
            { id: 't1', titleHi: 'शिक्षक सूची व नया स्टाफ', titleEn: 'Staff Directory & Add', subtitle: `(${teachers.length} Members · Photo & Bank)`, tone: 'emerald', iconKey: 'users', keywords: 'teacher staff directory add शिक्षक सूची', targetSubTab: 'main' },
            { id: 't2', titleHi: 'कक्षा व विषय आवंटन', titleEn: 'Class & Subject Assign', subtitle: '(Assign Classes & Periods)', tone: 'blue', iconKey: 'layers', keywords: 'assign class subject period आवंटन', targetSubTab: 'main' },
          ],
        },
        {
          id: 'c2',
          titleHi: 'उपस्थिति व वेतन (Payroll)',
          titleEn: 'Attendance & Payroll',
          headerTone: 'blue',
          tiles: [
            { id: 't3', titleHi: 'स्टाफ दैनिक उपस्थिति', titleEn: 'Daily Staff Attendance', subtitle: `(${todayStaffPresent} Present Today)`, tone: 'teal', iconKey: 'check', keywords: 'staff attendance उपस्थिति', targetModule: 'attendance', targetSubTab: 'teachers' },
            { id: 't4', titleHi: 'स्टाफ वेतन व स्लिप', titleEn: 'Staff Payroll & Slips', subtitle: '(Generate Salary & Part-Pay)', tone: 'amber', iconKey: 'wallet', keywords: 'salary payroll slip वेतन', targetModule: 'finance', targetSubTab: 'salaries' },
          ],
        },
        {
          id: 'c3',
          titleHi: 'छुट्टियाँ, UDISE+ व वापसी',
          titleEn: 'Leaves & UDISE+ Staff',
          headerTone: 'teal',
          tiles: [
            { id: 't5', titleHi: 'अवकाश आवेदन प्रबंधन', titleEn: 'Staff Leave Requests', subtitle: `(${pendingLeaves} Pending)`, tone: 'crimson', iconKey: 'clock', keywords: 'leave request छुट्टी', targetModule: 'operations', targetSubTab: 'leaves' },
            { id: 't6', titleHi: 'शिक्षक UDISE+ प्रोफ़ाइल', titleEn: 'Teacher UDISE+ Sheet', subtitle: '(Export Govt Staff Profile)', tone: 'purple', iconKey: 'file', keywords: 'udise staff teacher यूडाइस', targetModule: 'udise_plus', targetSubTab: 'staff' },
            exitTile(),
          ],
        },
      ],
      quickGlance: {
        legendPrimaryHi: 'स्टाफ स्थिति',
        legendPrimaryEn: 'Staff Overview',
        chartCaptionHi: 'स्टाफ झलक',
        chartCaptionEn: 'Staff Metrics',
        bars: [
          { label: 'Total', primary: teachers.length || 1, valueLabel: String(teachers.length) },
          { label: 'Active', primary: activeTeachers || 1, valueLabel: String(activeTeachers) },
          { label: 'Present', primary: todayStaffPresent || 1, valueLabel: String(todayStaffPresent) },
          { label: 'Slips', primary: (financeData.salaries || []).length || 1, valueLabel: String((financeData.salaries || []).length) },
        ],
        recentTitleHi: 'पंजीकृत शिक्षक व स्टाफ',
        recentTitleEn: 'Registered Faculty',
        viewAllSubTab: 'main',
        recentRows: teachers.slice(0, 6).map((t) => ({
          id: t.id,
          leftTag: (t.designation || 'STAFF').slice(0, 5),
          title: t.name,
          rightText: (t.subjects && t.subjects[0]) || t.designation || 'Teacher',
          rightTone: 'blue',
          targetSubTab: 'main',
        })),
        bottomLeft: {
          titleHi: 'कुल वेतन भुगतान',
          titleEn: 'Payroll Paid',
          value: formatShortInr(totalSalaries),
          subHi: `${(financeData.salaries || []).length} स्लिप्स दर्ज`,
          subEn: `${(financeData.salaries || []).length} slips saved`,
          tone: 'emerald',
        },
        bottomRight: {
          titleHi: 'आज उपस्थित स्टाफ',
          titleEn: 'Present Today',
          value: `${todayStaffPresent} / ${teachers.length}`,
          subHi: `लंबित छुट्टी: ${pendingLeaves}`,
          subEn: `Pending leaves: ${pendingLeaves}`,
          tone: 'teal',
        },
      },
    };
  }

  // Admin Center or Multi-School SaaS Registry
  const isSchools = moduleId === 'schools';
  const credsCount = (accessControl.credentials || []).length;
  const rolesCount = (accessControl.roles || []).length;

  return {
    moduleId,
    headerTitleEn: isSchools ? 'MULTI-SCHOOL SAAS REGISTRY' : 'ADMIN CENTER & SECURITY HUB',
    headerTitleHi: isSchools ? 'मल्टी-स्कूल ब्रांच एवं SaaS प्रबंधन' : 'एडमिन सेंटर, यूज़र रोल, सुरक्षा एवं बैकअप',
    centerTitleHi: isSchools ? 'ब्रांच प्रबंधन केंद्र' : 'सुरक्षा व एडमिन केंद्र',
    centerTitleEn: isSchools ? 'Multi-School Hub' : 'Admin & Security Hub',
    kpis: [
      { id: 'k1', labelHi: 'पंजीकृत स्कूल / ब्रांच', labelEn: 'Registered Schools', value: String(schoolsCount), prefixIcon: '🏫', tone: 'teal', targetSubTab: 'main' },
      { id: 'k2', labelHi: 'कुल यूज़र रोल', labelEn: 'User Roles', value: String(rolesCount), prefixIcon: '🛡', tone: 'blue', targetSubTab: 'main' },
      { id: 'k3', labelHi: 'लॉगिन क्रेडेंशियल', labelEn: 'Login IDs', value: String(credsCount), prefixIcon: '🔑', tone: 'emerald', targetSubTab: 'main' },
      { id: 'k4', labelHi: 'कुल छात्र पोर्टल ID', labelEn: 'Student Accounts', value: String(activeStudents.length), prefixIcon: '🎓', tone: 'amber', targetSubTab: 'main' },
      { id: 'k5', labelHi: 'कुल स्टाफ पोर्टल ID', labelEn: 'Staff Accounts', value: String(teachers.length), prefixIcon: '👨‍🏫', tone: 'purple', targetSubTab: 'main' },
      { id: 'k6', labelHi: 'क्लाउड बैकअप स्थिति', labelEn: 'Cloud Sync', value: '24×7 Safe', prefixIcon: '☁', tone: 'crimson', targetSubTab: 'main' },
    ],
    columns: [
      {
        id: 'c1',
        titleHi: isSchools ? 'स्कूल ब्रांच नियंत्रण' : 'यूज़र, रोल व लॉगिन',
        titleEn: isSchools ? 'School Branches' : 'Users, Roles & Access',
        headerTone: 'emerald',
        tiles: [
          {
            id: 't1',
            titleHi: isSchools ? 'सभी स्कूल ब्रांच प्रबंधन' : 'रोल व मॉड्यूल अनुमतियाँ',
            titleEn: isSchools ? 'Manage All Schools' : 'Role & Module Permissions',
            subtitle: isSchools ? '(Add / Switch / Edit Schools)' : '(Super Admin / Admin / Staff Access)',
            tone: 'emerald',
            iconKey: isSchools ? 'building' : 'shield',
            keywords: 'school branch role permission admin एडमिन स्कूल',
            targetSubTab: 'main',
          },
          {
            id: 't2',
            titleHi: 'छात्र व शिक्षक लॉगिन ID',
            titleEn: 'Student & Staff Credentials',
            subtitle: `(${credsCount} Login IDs Managed)`,
            tone: 'blue',
            iconKey: 'users',
            keywords: 'login password credentials student teacher लॉगिन',
            targetSubTab: 'main',
          },
        ],
      },
      {
        id: 'c2',
        titleHi: 'बैकअप व डेटा सुरक्षा',
        titleEn: 'Backup & Cloud Vault',
        headerTone: 'blue',
        tiles: [
          { id: 't3', titleHi: 'क्लाउड बैकअप व रिस्टोर', titleEn: 'Cloud Backup & Restore', subtitle: '(Daily Snapshots & Safe Restore)', tone: 'amber', iconKey: 'file', keywords: 'backup restore cloud vault बैकअप', targetSubTab: 'main' },
          { id: 't4', titleHi: 'मास्टर ERP सेटिंग्स', titleEn: 'ERP Master Settings', subtitle: '(Open All 9 Settings Suites)', tone: 'purple', iconKey: 'settings', keywords: 'settings master config सेटिंग्स', targetModule: 'settings' },
        ],
      },
      {
        id: 'c3',
        titleHi: 'वेबसाइट व डैशबोर्ड',
        titleEn: 'Website & Exit',
        headerTone: 'teal',
        tiles: [
          { id: 't5', titleHi: 'वेबसाइट सेटिंग्स व थीम्स', titleEn: 'Website & Themes CMS', subtitle: '(Domain, Music & Watch Studio)', tone: 'teal', iconKey: 'globe', keywords: 'website cms domain theme वेबसाइट', targetModule: 'website' },
          exitTile(),
        ],
      },
    ],
    quickGlance: {
      legendPrimaryHi: 'एक्सेस रिकॉर्ड्स',
      legendPrimaryEn: 'System Accounts',
      chartCaptionHi: 'सिस्टम ओवरव्यू',
      chartCaptionEn: 'System Overview',
      bars: [
        { label: 'Students', primary: activeStudents.length || 1, valueLabel: String(activeStudents.length) },
        { label: 'Staff', primary: teachers.length || 1, valueLabel: String(teachers.length) },
        { label: 'Logins', primary: credsCount || 1, valueLabel: String(credsCount) },
        { label: 'Roles', primary: rolesCount || 1, valueLabel: String(rolesCount) },
      ],
      recentTitleHi: 'त्वरित एडमिन कार्य',
      recentTitleEn: 'Quick Admin Actions',
      viewAllSubTab: 'main',
      recentRows: [
        { id: 'ad1', leftTag: 'SEC', title: lang === 'hi' ? 'यूज़र रोल व मॉड्यूल लॉक' : 'Role Permission Matrix', rightText: `${rolesCount} Roles`, rightTone: 'emerald', targetSubTab: 'main' },
        { id: 'ad2', leftTag: 'ID', title: lang === 'hi' ? 'लॉगिन ID व पासवर्ड' : 'Portal Login IDs', rightText: `${credsCount} Active`, rightTone: 'blue', targetSubTab: 'main' },
        { id: 'ad3', leftTag: 'BKP', title: lang === 'hi' ? 'क्लाउड बैकअप व रिस्टोर' : 'Cloud Backup Vault', rightText: '24×7 Live', rightTone: 'amber', targetSubTab: 'main' },
      ],
      bottomLeft: {
        titleHi: 'पंजीकृत ब्रांच',
        titleEn: 'Schools Active',
        value: String(schoolsCount),
        subHi: 'आइसोलेटेड डेटाबेस',
        subEn: 'Isolated databases',
        tone: 'emerald',
      },
      bottomRight: {
        titleHi: 'सुरक्षा स्थिति',
        titleEn: 'Security Status',
        value: 'Protected',
        subHi: `${credsCount} सत्यापित खाते`,
        subEn: `${credsCount} verified IDs`,
        tone: 'purple',
      },
    },
  };
}
