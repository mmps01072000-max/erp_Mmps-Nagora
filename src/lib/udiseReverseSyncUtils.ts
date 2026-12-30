import * as XLSX from 'xlsx';
import { Student } from '../types/erp';
import { sanitizeDigits } from './udiseExportUtils';

export interface UdisePulledRecord {
  name: string;
  admissionNo?: string;
  admissionDate?: string;
  rollNo?: string;
  penNumber?: string;
  apaarId?: string;
  aadharNo?: string;
  sssmId?: string;
  dob?: string;
  gender?: string;
  fatherName?: string;
  motherName?: string;
  caste?: string;
  className?: string;
  section?: string;
  guardianPhone?: string;
  religion?: string;
  minorityGroup?: string;
  motherTongue?: string;
  mediumOfInstruction?: string;
  isBpl?: boolean;
  isCwsn?: boolean;
  isRteStudent?: boolean;
  udiseVerified?: boolean;
  source: 'CHROME_EXTENSION' | 'UDISE_EXCEL';
}

export type ReverseMatchReason =
  | 'CLASS_NAME_FATHER_MOTHER'
  | 'CLASS_NAME_FATHER'
  | 'NAME_FATHER_MOTHER'
  | 'CLASS_NAME_MOTHER'
  | 'NAME_FATHER'
  | 'CLASS_NAME_UNIQUE'
  | 'PEN'
  | 'AADHAAR'
  | 'ADMISSION_NO'
  | 'UNMATCHED';

export interface UdiseReverseMatchRow {
  rowKey: string;
  pulled: UdisePulledRecord;
  matchedStudent: Student | null;
  matchReason: ReverseMatchReason;
  patch: Partial<Student>;
  changedFieldLabels: string[];
}

function normText(s?: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .trim();
}

/**
 * Normalize person names for accurate matching across UDISE+ & ERP:
 * Strips honorifics (Mr, Mrs, Smt, Shri, Ku, Km, Late, Mohd->Mohammad), extra spaces & punctuation.
 */
export function normPersonName(s?: string): string {
  const cleaned = normText(s)
    .replace(/\b(mr|mrs|ms|smt|shri|shree|ku|km|kumari|master|late|dr|mohd|md|muhammad)\b/g, (m) =>
      m === 'mohd' || m === 'md' || m === 'muhammad' ? 'mohammad' : ''
    )
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

/**
 * Normalize class names across UDISE+ (I, II, Class - 1, 1st, Grade 6, Balvatika, PP1, Nursery, LKG, UKG)
 * and MMPS ERP (Nursery, LKG, UKG, Class 1 .. Class 12).
 */
export function normalizeClassKey(raw?: string): string {
  const s = normText(raw);
  if (!s) return '';

  if (s.includes('nursery') || s.includes('nurs') || s === 'pp1' || s.includes('balvatika 1') || s.includes('balvatika i')) {
    return 'NURSERY';
  }
  if (s.includes('lkg') || s.includes('kg 1') || s.includes('kg1') || s === 'pp2' || s.includes('balvatika 2') || s.includes('balvatika ii')) {
    return 'LKG';
  }
  if (s.includes('ukg') || s.includes('kg 2') || s.includes('kg2') || s === 'pp3' || s.includes('balvatika 3') || s.includes('balvatika iii')) {
    return 'UKG';
  }

  // Strip prefix words like "class", "grade", "std", "standard"
  const stripped = s.replace(/\b(class|grade|std|standard|kaksha)\b/g, '').trim();

  // Check arabic numbers 1-12 (including 1st, 2nd, 3rd, 4th...)
  const numMatch = stripped.match(/\b(1[0-2]|[1-9])(st|nd|rd|th)?\b/);
  if (numMatch) {
    return `CLASS_${numMatch[1]}`;
  }

  // Check Roman numerals I-XII
  const romanMap: Record<string, string> = {
    i: 'CLASS_1',
    ii: 'CLASS_2',
    iii: 'CLASS_3',
    iv: 'CLASS_4',
    v: 'CLASS_5',
    vi: 'CLASS_6',
    vii: 'CLASS_7',
    viii: 'CLASS_8',
    ix: 'CLASS_9',
    x: 'CLASS_10',
    xi: 'CLASS_11',
    xii: 'CLASS_12',
  };
  const tokens = stripped.split(' ').filter(Boolean);
  for (const tok of tokens) {
    if (romanMap[tok]) return romanMap[tok];
  }

  return stripped.toUpperCase();
}

function normalizeIsoDate(raw?: unknown): string {
  if (raw === undefined || raw === null) return '';
  // Handle Excel numeric date serials (e.g., 42150)
  if (typeof raw === 'number' && raw > 20000 && raw < 60000) {
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const v = String(raw).trim();
  if (!v) return '';
  const iso = v.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const dmy = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return v;
}

function normalizeGender(raw?: string): string {
  const g = normText(raw);
  if (!g) return '';
  if (g.includes('female') || g === 'f' || g === '2' || g.includes('girl') || g.includes('बालिका')) return 'Female';
  if (g.includes('male') || g === 'm' || g === '1' || g.includes('boy') || g.includes('बालक')) return 'Male';
  if (g.includes('trans') || g === '3' || g.includes('other')) return 'Other';
  return '';
}

function normalizeCaste(raw?: string): string {
  const c = normText(raw);
  if (!c) return '';
  if (c.includes('st') || c.includes('tribe')) return 'ST';
  if (c.includes('sc') || c.includes('sched')) return 'SC';
  if (c.includes('obc')) return 'OBC';
  if (c.includes('gen')) return 'General';
  return '';
}

function parseBoolYesNo(raw?: unknown): boolean | undefined {
  const v = normText(String(raw ?? ''));
  if (!v) return undefined;
  if (v === 'yes' || v === 'y' || v === '1' || v === 'true') return true;
  if (v === 'no' || v === 'n' || v === '2' || v === 'false') return false;
  return undefined;
}

function pickColumn(
  row: Record<string, unknown>,
  candidates: string[],
  excludeSubstrings: string[] = []
): string {
  const entries = Object.entries(row);
  // First pass: exact header match
  for (const cand of candidates) {
    const cNorm = normText(cand);
    for (const [k, val] of entries) {
      const kNorm = normText(k);
      if (kNorm === cNorm) {
        const s = String(val ?? '').trim();
        if (s && s !== '-' && s.toLowerCase() !== 'na' && s.toLowerCase() !== 'null') {
          return s;
        }
      }
    }
  }
  // Second pass: substring match with exclusions
  for (const cand of candidates) {
    const cNorm = normText(cand);
    for (const [k, val] of entries) {
      const kNorm = normText(k);
      if (excludeSubstrings.some((ex) => kNorm.includes(ex))) continue;
      if (kNorm.includes(cNorm)) {
        const s = String(val ?? '').trim();
        if (s && s !== '-' && s.toLowerCase() !== 'na' && s.toLowerCase() !== 'null') {
          return s;
        }
      }
    }
  }
  return '';
}

function pickRawColumn(
  row: Record<string, unknown>,
  candidates: string[],
  excludeSubstrings: string[] = []
): unknown {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const cNorm = normText(cand);
    for (const [k, val] of entries) {
      const kNorm = normText(k);
      if (excludeSubstrings.some((ex) => kNorm.includes(ex))) continue;
      if (kNorm === cNorm || kNorm.includes(cNorm)) {
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return val;
        }
      }
    }
  }
  return '';
}

/**
 * Auto-detect the real header row in official UDISE+ SDMS Excel files
 * (which often have 1–5 banner/title rows before the real table header!).
 */
function sheetToRowsSmart(ws: XLSX.WorkSheet): Array<Record<string, unknown>> {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  if (matrix.length === 0) return [];

  let headerRowIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(matrix.length, 15);
  const headerKeywords = [
    'student name',
    'name of student',
    'father',
    'mother',
    'pen',
    'apaar',
    'admission',
    'dob',
    'date of birth',
    'gender',
    'aadhaar',
    'aadhar',
    'class',
    'category',
  ];

  for (let r = 0; r < maxScan; r += 1) {
    const rowArr = Array.isArray(matrix[r]) ? matrix[r] : [];
    const rowNormCells = rowArr.map((c) => normText(String(c ?? '')));
    let score = 0;
    for (const cell of rowNormCells) {
      if (!cell) continue;
      if (headerKeywords.some((kw) => cell.includes(kw))) score += 1;
    }
    if (score > bestScore && score >= 2) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const rawHeaders = (Array.isArray(matrix[headerRowIdx]) ? matrix[headerRowIdx] : []).map((h, i) => {
    const txt = String(h ?? '').trim();
    return txt || `col_${i}`;
  });

  const out: Array<Record<string, unknown>> = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const rowArr = Array.isArray(matrix[r]) ? matrix[r] : [];
    const obj: Record<string, unknown> = {};
    let hasAny = false;
    for (let c = 0; c < rawHeaders.length; c += 1) {
      const val = rowArr[c];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        hasAny = true;
      }
      obj[rawHeaders[c]] = val ?? '';
    }
    if (hasAny) out.push(obj);
  }
  return out;
}

/**
 * Parse an Excel (.xlsx / .xls) or CSV file downloaded from sdms.udiseplus.gov.in
 * into normalized UdisePulledRecord items (merging GP/EP/FP sheets automatically if multi-sheet!).
 */
export async function parseUdisePortalSpreadsheet(file: File): Promise<UdisePulledRecord[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const mergedMap = new Map<string, UdisePulledRecord>();

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rows = sheetToRowsSmart(ws);

    for (const row of rows) {
      const name = pickColumn(
        row,
        ['student name', 'name of student', 'student_name', 'name as per aadhaar', 'name'],
        ['father', 'mother', 'guardian', 'school', 'block', 'district', 'state']
      );
      const penRaw = pickColumn(row, [
        'student pen',
        'pen number',
        'pen no',
        'permanent education number',
        'national code',
        'student national code',
        'pen',
      ]);
      const apaarRaw = pickColumn(row, ['apaar id', 'apaar no', 'apaar', 'abc id']);
      const admNo = pickColumn(
        row,
        [
          'admission number',
          'admission no',
          'adm no',
          'school admission no',
          'student admission no',
          'scholar no',
          'admission number in school',
        ],
        ['date', 'year', 'class', 'status']
      );
      const admDateRaw = pickRawColumn(row, ['admission date', 'date of admission', 'adm date']);
      const rollNo = pickColumn(row, ['roll no', 'roll number', 'class roll no']);
      const aadharRaw = pickColumn(row, ['aadhaar number', 'aadhar number', 'aadhaar no', 'aadhar no', 'aadhaar', 'aadhar', 'uid'], ['name']);
      const sssmRaw = pickColumn(row, ['samagra id', 'samagra', 'sssm id', 'sssm', 'state student id']);

      const penDigits = sanitizeDigits(penRaw, 11);
      const apaarDigits = sanitizeDigits(apaarRaw, 12);
      const aadharDigits = sanitizeDigits(aadharRaw, 12);
      const sssmDigits = sanitizeDigits(sssmRaw, 9);

      if (!name && penDigits.length !== 11 && !admNo) continue;

      const dob = normalizeIsoDate(pickRawColumn(row, ['date of birth', 'dob', 'birth date']));
      const admissionDate = normalizeIsoDate(admDateRaw);
      const gender = normalizeGender(pickColumn(row, ['gender', 'sex']));
      const fatherName = pickColumn(row, ['father name', "father's name", 'father']);
      const motherName = pickColumn(row, ['mother name', "mother's name", 'mother']);
      const caste = normalizeCaste(pickColumn(row, ['social category', 'category', 'caste']));
      const className = pickColumn(row, ['present class', 'current class', 'class', 'grade'], ['previous', 'roll', 'room']);
      const section = pickColumn(row, ['section', 'sec']);
      const mobileRaw = pickColumn(row, ['mobile number', 'mobile no', 'guardian mobile', 'phone', 'contact', 'mobile']);
      const guardianPhone = sanitizeDigits(mobileRaw, 10);
      const religion = pickColumn(row, ['religion']);
      const minorityGroup = pickColumn(row, ['minority group', 'minority']);
      const motherTongue = pickColumn(row, ['mother tongue']);
      const mediumOfInstruction = pickColumn(row, ['medium of instruction', 'medium']);
      const isBpl = parseBoolYesNo(pickColumn(row, ['bpl', 'below poverty']));
      const isCwsn = parseBoolYesNo(pickColumn(row, ['cwsn', 'special need']));
      const isRteStudent = parseBoolYesNo(pickColumn(row, ['rte']));
      const statusStr = normText(pickColumn(row, ['entry status', 'profile status', 'status']));

      const key =
        penDigits.length === 11
          ? `PEN:${penDigits}`
          : `${normalizeClassKey(className)}|${normPersonName(name)}|${normPersonName(fatherName)}|${normPersonName(motherName)}`;

      const existing = mergedMap.get(key);
      const nextRec: UdisePulledRecord = {
        name: existing?.name || name,
        admissionNo: existing?.admissionNo || admNo || undefined,
        admissionDate: existing?.admissionDate || admissionDate || undefined,
        rollNo: existing?.rollNo || rollNo || undefined,
        penNumber: existing?.penNumber || (penDigits.length === 11 ? penDigits : undefined),
        apaarId: existing?.apaarId || (apaarDigits.length === 12 ? apaarDigits : undefined),
        aadharNo: existing?.aadharNo || (aadharDigits.length === 12 ? aadharDigits : undefined),
        sssmId: existing?.sssmId || (sssmDigits.length === 9 ? sssmDigits : undefined),
        dob: existing?.dob || dob || undefined,
        gender: existing?.gender || gender || undefined,
        fatherName: existing?.fatherName || fatherName || undefined,
        motherName: existing?.motherName || motherName || undefined,
        caste: existing?.caste || caste || undefined,
        className: existing?.className || className || undefined,
        section: existing?.section || section || undefined,
        guardianPhone: existing?.guardianPhone || (guardianPhone.length === 10 ? guardianPhone : undefined),
        religion: existing?.religion || religion || undefined,
        minorityGroup: existing?.minorityGroup || minorityGroup || undefined,
        motherTongue: existing?.motherTongue || motherTongue || undefined,
        mediumOfInstruction: existing?.mediumOfInstruction || mediumOfInstruction || undefined,
        isBpl: existing?.isBpl ?? isBpl,
        isCwsn: existing?.isCwsn ?? isCwsn,
        isRteStudent: existing?.isRteStudent ?? isRteStudent,
        udiseVerified:
          existing?.udiseVerified ||
          penDigits.length === 11 ||
          statusStr.includes('complete') ||
          statusStr.includes('verified'),
        source: 'UDISE_EXCEL',
      };

      mergedMap.set(key, nextRec);
    }
  }

  return Array.from(mergedMap.values());
}

/**
 * Match pulled UDISE+ records against existing ERP students.
 * Supports Class + Name + Father + Mother priority matching (ideal when ERP has dummy serial Admission Numbers!)
 * AND replacing dummy Admission Numbers safely from UDISE+.
 */
export function matchPulledRecordsToErp(
  pulledRecords: UdisePulledRecord[],
  students: Student[],
  options: {
    overwriteExisting: boolean;
    markVerifiedOnMatch: boolean;
    matchByNameParentFirst: boolean;
    updateAdmissionNo: boolean;
    protectedClassesForAdmNo?: string[];
  }
): UdiseReverseMatchRow[] {
  const byClsNameFatherMother = new Map<string, Student>();
  const byClsNameFather = new Map<string, Student>();
  const byNameFatherMother = new Map<string, Student>();
  const byClsNameMother = new Map<string, Student>();
  const byNameFatherUnique = new Map<string, Student[]>();
  const byClsNameUnique = new Map<string, Student[]>();
  const byPen = new Map<string, Student>();
  const byAadhar = new Map<string, Student>();
  const byAdm = new Map<string, Student>();

  students.forEach((s) => {
    const cls = normalizeClassKey(s.className);
    const fullName = normPersonName(`${s.firstName || ''} ${s.lastName || ''}`);
    const father = normPersonName(s.fatherName);
    const mother = normPersonName(s.motherName);

    if (cls && fullName && father && mother) {
      byClsNameFatherMother.set(`${cls}|${fullName}|${father}|${mother}`, s);
    }
    if (cls && fullName && father) {
      byClsNameFather.set(`${cls}|${fullName}|${father}`, s);
    }
    if (fullName && father && mother) {
      byNameFatherMother.set(`${fullName}|${father}|${mother}`, s);
    }
    if (cls && fullName && mother) {
      byClsNameMother.set(`${cls}|${fullName}|${mother}`, s);
    }
    if (fullName && father) {
      const k = `${fullName}|${father}`;
      const arr = byNameFatherUnique.get(k) || [];
      arr.push(s);
      byNameFatherUnique.set(k, arr);
    }
    if (cls && fullName) {
      const k = `${cls}|${fullName}`;
      const arr = byClsNameUnique.get(k) || [];
      arr.push(s);
      byClsNameUnique.set(k, arr);
    }

    const pen = sanitizeDigits(s.penNumber, 11);
    if (pen.length === 11) byPen.set(pen, s);

    const uid = sanitizeDigits(s.aadharNo, 12);
    if (uid.length === 12) byAadhar.set(uid, s);

    const adm = (s.admissionNo || '').trim().toUpperCase();
    if (adm) byAdm.set(adm, s);
  });

  const protectedSet = new Set(
    (options.protectedClassesForAdmNo || []).map((c) => normalizeClassKey(c))
  );

  return pulledRecords.map((pulled, idx) => {
    let matchedStudent: Student | null = null;
    let matchReason: ReverseMatchReason = 'UNMATCHED';

    const pCls = normalizeClassKey(pulled.className);
    const pName = normPersonName(pulled.name);
    const pFather = normPersonName(pulled.fatherName);
    const pMother = normPersonName(pulled.motherName);
    const pPen = sanitizeDigits(pulled.penNumber, 11);
    const pUid = sanitizeDigits(pulled.aadharNo, 12);
    const pAdm = (pulled.admissionNo || '').trim().toUpperCase();

    const tryNameParentMatch = () => {
      if (pCls && pName && pFather && pMother && byClsNameFatherMother.has(`${pCls}|${pName}|${pFather}|${pMother}`)) {
        matchedStudent = byClsNameFatherMother.get(`${pCls}|${pName}|${pFather}|${pMother}`)!;
        matchReason = 'CLASS_NAME_FATHER_MOTHER';
      } else if (pCls && pName && pFather && byClsNameFather.has(`${pCls}|${pName}|${pFather}`)) {
        matchedStudent = byClsNameFather.get(`${pCls}|${pName}|${pFather}`)!;
        matchReason = 'CLASS_NAME_FATHER';
      } else if (pName && pFather && pMother && byNameFatherMother.has(`${pName}|${pFather}|${pMother}`)) {
        matchedStudent = byNameFatherMother.get(`${pName}|${pFather}|${pMother}`)!;
        matchReason = 'NAME_FATHER_MOTHER';
      } else if (pCls && pName && pMother && byClsNameMother.has(`${pCls}|${pName}|${pMother}`)) {
        matchedStudent = byClsNameMother.get(`${pCls}|${pName}|${pMother}`)!;
        matchReason = 'CLASS_NAME_MOTHER';
      } else if (pName && pFather && byNameFatherUnique.get(`${pName}|${pFather}`)?.length === 1) {
        matchedStudent = byNameFatherUnique.get(`${pName}|${pFather}`)![0];
        matchReason = 'NAME_FATHER';
      } else if (pCls && pName && byClsNameUnique.get(`${pCls}|${pName}`)?.length === 1) {
        matchedStudent = byClsNameUnique.get(`${pCls}|${pName}`)![0];
        matchReason = 'CLASS_NAME_UNIQUE';
      }
    };

    const tryIdMatch = (allowAdm: boolean) => {
      if (matchedStudent) return;
      if (pPen.length === 11 && byPen.has(pPen)) {
        matchedStudent = byPen.get(pPen)!;
        matchReason = 'PEN';
      } else if (pUid.length === 12 && byAadhar.has(pUid)) {
        matchedStudent = byAadhar.get(pUid)!;
        matchReason = 'AADHAAR';
      } else if (allowAdm && pAdm && byAdm.has(pAdm)) {
        matchedStudent = byAdm.get(pAdm)!;
        matchReason = 'ADMISSION_NO';
      }
    };

    if (options.matchByNameParentFirst) {
      tryNameParentMatch();
      tryIdMatch(false); // Never falsely match by dummy serial admission no!
    } else {
      tryIdMatch(true);
      if (!matchedStudent) tryNameParentMatch();
    }

    const patch: Partial<Student> = {};
    const changedFieldLabels: string[] = [];

    if (matchedStudent) {
      const st = matchedStudent as Student;
      const shouldSet = (currentVal: string | undefined, incomingVal: string | undefined, minLen = 1) => {
        const inc = String(incomingVal || '').trim();
        if (inc.length < minLen) return false;
        const cur = String(currentVal || '').trim();
        if (cur === inc) return false;
        return options.overwriteExisting || cur.length < minLen;
      };

      // Update Dummy Admission Number from UDISE+ (while respecting protected classes like 6/7/8 if enabled!)
      const incomingAdm = String(pulled.admissionNo || '').trim();
      const studentClsKey = normalizeClassKey(st.className);
      const isAdmProtected = protectedSet.has(studentClsKey);
      if (
        incomingAdm &&
        incomingAdm !== (st.admissionNo || '').trim() &&
        ((options.updateAdmissionNo && !isAdmProtected) || !(st.admissionNo || '').trim())
      ) {
        patch.admissionNo = incomingAdm;
        changedFieldLabels.push(`Adm No: ${st.admissionNo || '—'} → ${incomingAdm}`);
      }

      if (shouldSet(st.admissionDate, normalizeIsoDate(pulled.admissionDate), 8)) {
        patch.admissionDate = normalizeIsoDate(pulled.admissionDate);
        changedFieldLabels.push(`Adm Date: ${patch.admissionDate}`);
      }

      if (shouldSet(st.rollNo, pulled.rollNo, 1)) {
        patch.rollNo = String(pulled.rollNo).trim();
        changedFieldLabels.push(`Roll: ${patch.rollNo}`);
      }

      if (shouldSet(sanitizeDigits(st.penNumber, 11), pPen, 11)) {
        patch.penNumber = pPen;
        changedFieldLabels.push(`PEN: ${pPen}`);
      }

      const pApaar = sanitizeDigits(pulled.apaarId, 12);
      if (shouldSet(sanitizeDigits(st.apaarId, 12), pApaar, 12)) {
        patch.apaarId = pApaar;
        changedFieldLabels.push(`APAAR: ${pApaar}`);
      }

      if (shouldSet(sanitizeDigits(st.aadharNo, 12), pUid, 12)) {
        patch.aadharNo = pUid;
        changedFieldLabels.push('Aadhaar');
      }

      const pSssm = sanitizeDigits(pulled.sssmId, 9);
      if (shouldSet(sanitizeDigits(st.sssmId, 9), pSssm, 9)) {
        patch.sssmId = pSssm;
        changedFieldLabels.push('Samagra ID');
      }

      const pDob = normalizeIsoDate(pulled.dob);
      if (shouldSet(st.dob, pDob, 8)) {
        patch.dob = pDob;
        changedFieldLabels.push('DOB');
      }

      const pGender = normalizeGender(pulled.gender);
      if (shouldSet(st.gender, pGender, 4)) {
        patch.gender = pGender;
        changedFieldLabels.push('Gender');
      }

      if (shouldSet(st.fatherName, pulled.fatherName, 2)) {
        patch.fatherName = pulled.fatherName!.trim();
        changedFieldLabels.push("Father's Name");
      }

      if (shouldSet(st.motherName, pulled.motherName, 2)) {
        patch.motherName = pulled.motherName!.trim();
        changedFieldLabels.push("Mother's Name");
      }

      const pCaste = normalizeCaste(pulled.caste);
      if (shouldSet(st.caste, pCaste, 2)) {
        patch.caste = pCaste;
        changedFieldLabels.push(`Category (${pCaste})`);
      }

      const pPhone = sanitizeDigits(pulled.guardianPhone, 10);
      if (shouldSet(sanitizeDigits(st.guardianPhone, 10), pPhone, 10)) {
        patch.guardianPhone = pPhone;
        changedFieldLabels.push('Mobile');
      }

      if (shouldSet(st.religion, pulled.religion, 3)) {
        patch.religion = pulled.religion!.trim();
        changedFieldLabels.push('Religion');
      }

      if (shouldSet(st.minorityGroup, pulled.minorityGroup, 3)) {
        patch.minorityGroup = pulled.minorityGroup!.trim();
        changedFieldLabels.push('Minority');
      }

      if (shouldSet(st.motherTongue, pulled.motherTongue, 3)) {
        patch.motherTongue = pulled.motherTongue!.trim();
        changedFieldLabels.push('Mother Tongue');
      }

      if (shouldSet(st.mediumOfInstruction, pulled.mediumOfInstruction, 3)) {
        patch.mediumOfInstruction = pulled.mediumOfInstruction!.trim();
        changedFieldLabels.push('Medium');
      }

      if (typeof pulled.isBpl === 'boolean' && (options.overwriteExisting || st.isBpl === undefined)) {
        if (st.isBpl !== pulled.isBpl) {
          patch.isBpl = pulled.isBpl;
          changedFieldLabels.push('BPL');
        }
      }

      if (typeof pulled.isCwsn === 'boolean' && (options.overwriteExisting || st.isCwsn === undefined)) {
        if (st.isCwsn !== pulled.isCwsn) {
          patch.isCwsn = pulled.isCwsn;
          changedFieldLabels.push('CWSN');
        }
      }

      if (
        typeof pulled.isRteStudent === 'boolean' &&
        (options.overwriteExisting || st.isRteStudent === undefined)
      ) {
        if (st.isRteStudent !== pulled.isRteStudent) {
          patch.isRteStudent = pulled.isRteStudent;
          changedFieldLabels.push('RTE');
        }
      }

      if (options.markVerifiedOnMatch && !st.udiseVerified) {
        patch.udiseVerified = true;
        changedFieldLabels.push('UDISE+ Verified ✓');
      }
    }

    return {
      rowKey: `${idx}_${pPen || pAdm || pName}`,
      pulled,
      matchedStudent,
      matchReason,
      patch,
      changedFieldLabels,
    };
  });
}
