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
  | 'NAME_MOTHER'
  | 'CLASS_NAME_UNIQUE'
  | 'FUZZY_NAME_PARENT'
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

function isRecognizedClassKey(clsKey: string): boolean {
  if (!clsKey) return false;
  return (
    clsKey === 'NURSERY' ||
    clsKey === 'LKG' ||
    clsKey === 'UKG' ||
    /^CLASS_(1[0-2]|[1-9])$/.test(clsKey)
  );
}

/**
 * Strip leading field labels (e.g. "Name - ", "Father's Name : ") and trailing spillover labels
 * (e.g. "SHAHARUKH Mother" from concatenated UDISE+ SDMS cells).
 */
function cleanLabeledPersonField(raw: string | undefined, kind: 'name' | 'father' | 'mother'): string {
  let s = String(raw || '').replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';

  // Strip leading field labels
  if (kind === 'name') {
    s = s.replace(/^(?:student(?:'s)?\s*)?name\s*(?:as\s+per\s+aadhaar\s*)?[-:–]\s*/i, '');
  } else if (kind === 'father') {
    s = s.replace(/^(?:father(?:'s)?(?:\s*name)?|f\.?\s*name|s\/o|d\/o)\s*[-:–]\s*/i, '');
  } else {
    s = s.replace(/^(?:mother(?:'s)?(?:\s*name)?|m\.?\s*name)\s*[-:–]\s*/i, '');
  }

  // Strip trailing spillover labels (e.g. "SHAHARUKH Mother", "AAIRA PATEL PEN - 235...")
  if (kind === 'father') {
    s = s.replace(
      /\s+(?:mother(?:'s)?(?:\s+name)?|m\.?\s*name|dob|date\s+of\s+birth|gender|sex|class|grade|section|pen|apaar|aadhaar|aadhar|admission|adm\.?\s*no|guardian|mobile|phone|category)\b.*$/i,
      ''
    );
  } else if (kind === 'mother') {
    s = s.replace(
      /\s+(?:father(?:'s)?(?:\s+name)?|f\.?\s*name|dob|date\s+of\s+birth|gender|sex|class|grade|section|pen|apaar|aadhaar|aadhar|admission|adm\.?\s*no|guardian|mobile|phone|category)\b.*$/i,
      ''
    );
  } else {
    s = s.replace(
      /\s+(?:pen|permanent\s+education|national\s+code|student\s+code|father(?:'s)?|mother(?:'s)?|dob|date\s+of\s+birth|gender|sex|class|grade|section|apaar|aadhaar|aadhar|admission|adm\.?\s*no)\b.*$/i,
      ''
    );
  }

  // Remove any leftover 11-12 digit codes or trailing punctuation
  s = s.replace(/\b\d{10,12}\b/g, '').replace(/^[-:–•,.\s]+|[-:–•,.\s]+$/g, '').replace(/\s+/g, ' ').trim();
  return s;
}

interface ExtractedInlineLabels {
  name?: string;
  penNumber?: string;
  apaarId?: string;
  fatherName?: string;
  motherName?: string;
  admissionNo?: string;
  className?: string;
  section?: string;
  dob?: string;
  gender?: string;
  aadharNo?: string;
}

/**
 * Extract explicit UDISE+ SDMS "Label - Value" or "Label : Value" pairs from stacked/merged cells,
 * e.g. "Name - AAIRA PATEL", "PEN - 23524255095", "Father's Name - SHAHARUKH Mother's Name - NAZMIN BEE".
 */
function extractInlineUdiseLabels(
  chunks: Array<string | undefined>,
  excludeCodes: Set<string> = new Set()
): ExtractedInlineLabels {
  const out: ExtractedInlineLabels = {};
  const labelSplitRe =
    /(?=\b(?:student(?:'s)?\s*name|name\s*as\s*per\s*aadhaar|name|student\s*pen|permanent\s*education\s*(?:no\.?|number)|national\s*code|pen|apaar(?:\s*id|\s*no\.?)?|father(?:'s)?\s*name|father|mother(?:'s)?\s*name|mother|admission\s*(?:no\.?|number)|adm\.?\s*no\.?|class|grade|section|dob|date\s*of\s*birth|gender|sex|aadhaar(?:\s*no\.?|\s*number)?|aadhar(?:\s*no\.?|\s*number)?)\s*[-:–])/gi;

  const segments: string[] = [];
  for (const rawChunk of chunks) {
    if (!rawChunk) continue;
    const lines = String(rawChunk)
      .split(/[\r\n|]+/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    for (const line of lines) {
      const parts = line
        .split(labelSplitRe)
        .map((p) => p.trim())
        .filter(Boolean);
      segments.push(...parts);
    }
  }

  for (const seg of segments) {
    const m = seg.match(/^([a-zA-Z' .\/]{2,36}?)\s*[-:–]\s*(.+)$/);
    if (!m) continue;
    const key = normText(m[1]);
    const val = m[2].trim();
    if (!val || val === '-' || val.toLowerCase() === 'na') continue;

    if (
      !out.name &&
      (key === 'name' || key === 'student name' || key === 'name as per aadhaar' || key === 'name of student')
    ) {
      const cleaned = cleanLabeledPersonField(val, 'name');
      if (cleaned && /[a-zA-Z\u0900-\u097f]/.test(cleaned)) out.name = cleaned;
    } else if (
      !out.penNumber &&
      (key === 'pen' ||
        key === 'student pen' ||
        key === 'pen no' ||
        key === 'pen number' ||
        key === 'national code' ||
        key === 'permanent education no' ||
        key === 'permanent education number')
    ) {
      const code = extractExactDigitCode(val, 11, excludeCodes);
      if (code) out.penNumber = code;
    } else if (!out.apaarId && (key === 'apaar' || key === 'apaar id' || key === 'apaar no' || key === 'abc id')) {
      const code = extractExactDigitCode(val, 12);
      if (code) out.apaarId = code;
    } else if (!out.fatherName && (key === 'father' || key === 'father name' || key === 'father s name')) {
      const cleaned = cleanLabeledPersonField(val, 'father');
      if (cleaned && /[a-zA-Z\u0900-\u097f]/.test(cleaned)) out.fatherName = cleaned;
    } else if (!out.motherName && (key === 'mother' || key === 'mother name' || key === 'mother s name')) {
      const cleaned = cleanLabeledPersonField(val, 'mother');
      if (cleaned && /[a-zA-Z\u0900-\u097f]/.test(cleaned)) out.motherName = cleaned;
    } else if (
      !out.admissionNo &&
      (key === 'admission no' || key === 'admission number' || key === 'adm no' || key === 'scholar no')
    ) {
      if (!/^(?:name|pen|father|mother|dob|gender|class)\b/i.test(val)) {
        out.admissionNo = val;
      }
    } else if (!out.className && (key === 'class' || key === 'grade' || key === 'present class')) {
      const clsKey = normalizeClassKey(val);
      if (isRecognizedClassKey(clsKey)) out.className = val;
    } else if (!out.section && (key === 'section' || key === 'sec')) {
      out.section = val.slice(0, 6);
    } else if (!out.dob && (key === 'dob' || key === 'date of birth')) {
      const iso = normalizeIsoDate(val);
      if (iso) out.dob = iso;
    } else if (!out.gender && (key === 'gender' || key === 'sex')) {
      const g = normalizeGender(val);
      if (g) out.gender = g;
    } else if (!out.aadharNo && (key === 'aadhaar' || key === 'aadhar' || key === 'aadhaar no' || key === 'aadhar no')) {
      const code = extractExactDigitCode(val, 12);
      if (code) out.aadharNo = code;
    }
  }

  return out;
}

/**
 * Self-healing sanitizer for records pulled via Chrome Extension (including older versions!)
 * or stacked UDISE+ Excel sheets where fields like "Name - AAIRA PATEL" ended up in admissionNo
 * or "PEN - 23524255095" ended up in className or "SHAHARUKH Mother" ended up in fatherName.
 */
export function sanitizePulledRecord(
  rec: UdisePulledRecord,
  excludeCodes: Set<string> = new Set()
): UdisePulledRecord {
  const labeled = extractInlineUdiseLabels(
    [
      rec.name,
      rec.admissionNo,
      rec.className,
      rec.fatherName,
      rec.motherName,
      rec.rollNo,
      rec.section,
      rec.gender,
      rec.caste,
    ],
    excludeCodes
  );

  // Clean primary name (rescue from labeled fields like admissionNo="Name - AAIRA PATEL" if rec.name is empty/garbage!)
  let name = cleanLabeledPersonField(rec.name, 'name');
  if (!name || /^\d+$/.test(name) || /^(?:pen|class|section|gender|dob|father|mother)\b/i.test(name)) {
    name = labeled.name || '';
  }

  // Clean Father & Mother names (fixes "SHAHARUKH Mother" -> "SHAHARUKH")
  let fatherName = cleanLabeledPersonField(rec.fatherName, 'father');
  if (!fatherName || /^(?:mother|pen|class|dob|gender)\b/i.test(fatherName)) {
    fatherName = labeled.fatherName || '';
  }
  let motherName = cleanLabeledPersonField(rec.motherName, 'mother');
  if (!motherName || /^(?:father|pen|class|dob|gender)\b/i.test(motherName)) {
    motherName = labeled.motherName || '';
  }

  // Clean PEN (rescue from className="PEN - 23524255095" if needed)
  let penNumber = extractExactDigitCode(rec.penNumber, 11, excludeCodes);
  if (!penNumber) penNumber = labeled.penNumber || '';
  if (!penNumber && rec.className && /\bpen\b/i.test(rec.className)) {
    penNumber = extractExactDigitCode(rec.className, 11, excludeCodes);
  }

  // Clean APAAR & Aadhaar
  const apaarId = extractExactDigitCode(rec.apaarId, 12) || labeled.apaarId || '';
  const aadharNo = extractExactDigitCode(rec.aadharNo, 12) || labeled.aadharNo || '';

  // Clean Admission No: reject shifted labels like "Name - AAIRA PATEL", "PEN - ...", or pure student name
  let admissionNo = String(rec.admissionNo || '').trim();
  if (
    /^(?:student\s*)?(?:name|pen|apaar|father|mother|dob|date\s*of\s*birth|gender|sex|class|grade|section|status|entry)\s*[-:–]/i.test(
      admissionNo
    ) ||
    (admissionNo && !/\d/.test(admissionNo) && normPersonName(admissionNo) === normPersonName(name))
  ) {
    admissionNo = labeled.admissionNo || '';
  } else {
    admissionNo = admissionNo.replace(/^(?:admission\s*(?:no\.?|number)|adm\.?\s*no\.?)\s*[-:–]\s*/i, '').trim();
  }

  // Clean Class Name: reject garbage like "PEN - 23524255095" or status strings
  let className = String(rec.className || '').trim();
  if (
    !className ||
    /\bpen\b/i.test(className) ||
    /\d{6,}/.test(className) ||
    !isRecognizedClassKey(normalizeClassKey(className))
  ) {
    className = labeled.className || '';
  } else {
    className = className.replace(/^(?:present\s*|current\s*)?(?:class|grade)\s*[-:–]\s*/i, '').trim();
  }

  return {
    ...rec,
    name,
    admissionNo: admissionNo || undefined,
    penNumber: penNumber.length === 11 ? penNumber : undefined,
    apaarId: apaarId.length === 12 ? apaarId : undefined,
    aadharNo: aadharNo.length === 12 ? aadharNo : undefined,
    fatherName: fatherName || undefined,
    motherName: motherName || undefined,
    className: className || undefined,
    section: rec.section || labeled.section || undefined,
    dob: rec.dob || labeled.dob || undefined,
    gender: rec.gender || labeled.gender || undefined,
    udiseVerified: rec.udiseVerified || penNumber.length === 11,
  };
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

function cellToCleanString(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    // Preserve exact integer representation for 9-12 digit IDs (PEN, APAAR, Aadhaar, Mobile)
    return Number.isInteger(val) ? Math.trunc(val).toString() : String(val);
  }
  const s = String(val).trim();
  if (!s) return '';
  // Handle Excel scientific notation strings like "2.2012345678E+10"
  if (/^\d+(?:\.\d+)?e\+\d+$/i.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return Math.round(n).toString();
  }
  // Strip trailing ".0" from numeric strings like "22012345678.0"
  if (/^\d+\.0+$/.test(s)) {
    return s.replace(/\.0+$/, '');
  }
  return s;
}

function headerMatchesCandidate(kNorm: string, cNorm: string): boolean {
  if (!kNorm || !cNorm) return false;
  if (kNorm === cNorm) return true;
  // For short tokens (<= 4 chars like "pen", "dob", "uid", "rte", "sec"), enforce whole-word match
  // so "pen" NEVER falsely matches "pending", "open", "stipend", "expenditure", etc.!
  if (cNorm.length <= 4 && !cNorm.includes(' ')) {
    const re = new RegExp(`(?:^|\\s)${cNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`);
    return re.test(kNorm);
  }
  return kNorm.includes(cNorm);
}

function extractExactDigitCode(
  raw: unknown,
  exactLen: number,
  excludeCodes: Set<string> = new Set()
): string {
  const cleaned = cellToCleanString(raw);
  if (!cleaned) return '';
  // Reject masked values like "22*******34" or "********1234"
  if (/[*xX]{3,}/.test(cleaned)) return '';

  // 1. Direct exact digit match after collapsing spaces/hyphens inside the value (e.g., "2204 5678 912")
  const compact = cleaned.replace(/[\s-]+/g, '');
  if (/^\d+$/.test(compact) && compact.length === exactLen && !excludeCodes.has(compact)) {
    return compact;
  }

  // 2. Find standalone N-digit sequence even when adjacent to letters (e.g. "PEN:22045678912(Verified)")
  const re = new RegExp(`(?:^|[^\\d])(\\d{${exactLen}})(?=[^\\d]|$)`, 'g');
  let m: RegExpExecArray | null = re.exec(cleaned);
  while (m) {
    const candidate = m[1];
    if (!excludeCodes.has(candidate)) {
      return candidate;
    }
    m = re.exec(cleaned);
  }

  // 3. Try spaced digit grouping (e.g. "PEN: 2204 5678 912")
  const collapsedAlphaSplit = cleaned.replace(/(\d)[\s-]+(?=\d)/g, '$1');
  const re2 = new RegExp(`(?:^|[^\\d])(\\d{${exactLen}})(?=[^\\d]|$)`, 'g');
  let m2: RegExpExecArray | null = re2.exec(collapsedAlphaSplit);
  while (m2) {
    const candidate = m2[1];
    if (!excludeCodes.has(candidate)) {
      return candidate;
    }
    m2 = re2.exec(collapsedAlphaSplit);
  }

  return '';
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
      if (excludeSubstrings.some((ex) => kNorm.includes(ex))) continue;
      if (kNorm === cNorm) {
        const s = cellToCleanString(val);
        if (s && s !== '-' && s.toLowerCase() !== 'na' && s.toLowerCase() !== 'null') {
          return s;
        }
      }
    }
  }
  // Second pass: word-boundary / substring match with exclusions
  for (const cand of candidates) {
    const cNorm = normText(cand);
    for (const [k, val] of entries) {
      const kNorm = normText(k);
      if (excludeSubstrings.some((ex) => kNorm.includes(ex))) continue;
      if (headerMatchesCandidate(kNorm, cNorm)) {
        const s = cellToCleanString(val);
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
      if (headerMatchesCandidate(kNorm, cNorm)) {
        if (val !== undefined && val !== null && cellToCleanString(val) !== '') {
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
function sheetToRowsSmart(ws: XLSX.WorkSheet): {
  headers: string[];
  rows: Array<Record<string, unknown>>;
} {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  if (matrix.length === 0) return { headers: [], rows: [] };

  let headerRowIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(matrix.length, 15);
  const headerKeywords = [
    'student name',
    'name of student',
    'student code',
    'national code',
    'permanent education',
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
      if (headerKeywords.some((kw) => headerMatchesCandidate(cell, kw))) score += 1;
    }
    if (score > bestScore && score >= 2) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const rawHeaders = (Array.isArray(matrix[headerRowIdx]) ? matrix[headerRowIdx] : []).map((h, i) => {
    const txt = String(h ?? '').replace(/\s+/g, ' ').trim();
    return txt || `col_${i}`;
  });

  const out: Array<Record<string, unknown>> = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const rowArr = Array.isArray(matrix[r]) ? matrix[r] : [];
    const obj: Record<string, unknown> = {};
    let hasAny = false;
    for (let c = 0; c < rawHeaders.length; c += 1) {
      const val = rowArr[c];
      if (val !== undefined && val !== null && cellToCleanString(val) !== '') {
        hasAny = true;
      }
      obj[rawHeaders[c]] = val ?? '';
    }
    if (hasAny) out.push(obj);
  }
  return { headers: rawHeaders.filter((h) => !h.startsWith('col_')), rows: out };
}

export interface UdiseSpreadsheetParseReport {
  records: UdisePulledRecord[];
  detectedHeaders: string[];
  penCount: number;
  apaarCount: number;
  maskedPenCount: number;
}

const PEN_HEADER_CANDIDATES = [
  'student pen',
  'student pen no',
  'student pen number',
  'pen number',
  'pen no',
  'pen id',
  'udise pen',
  'permanent education number',
  'permanent education no',
  'student national code',
  'national student code',
  'national code',
  'nat code',
  'student code',
  'udise student code',
  'student id pen',
  'pen',
];

const PEN_HEADER_EXCLUSIONS = [
  'pending',
  'open',
  'stipend',
  'expenditure',
  'expense',
  'independent',
  'school udise',
  'udise code',
  'block code',
  'district code',
  'state code',
  'ifsc',
  'pin code',
  'pincode',
];

const FALLBACK_PEN_SKIP_HEADERS = [
  'school',
  'udise',
  'aadhaar',
  'aadhar',
  'uid',
  'apaar',
  'abc',
  'mobile',
  'phone',
  'contact',
  'whatsapp',
  'account',
  'bank',
  'ifsc',
  'samagra',
  'sssm',
  'family',
  'pin',
  'dob',
  'birth',
  'date',
  'admission',
  'roll',
];

/**
 * Parse an Excel (.xlsx / .xls) or CSV file downloaded from sdms.udiseplus.gov.in
 * into normalized UdisePulledRecord items + diagnostic report (merging GP/EP/FP sheets automatically!).
 */
export async function parseUdisePortalSpreadsheetWithReport(
  file: File,
  options?: { schoolUdiseCode?: string }
): Promise<UdiseSpreadsheetParseReport> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const mergedMap = new Map<string, UdisePulledRecord>();
  const detectedHeadersSet = new Set<string>();
  const excludeCodes = new Set<string>();
  const cleanSchoolUdise = sanitizeDigits(options?.schoolUdiseCode, 11);
  if (cleanSchoolUdise.length === 11) {
    excludeCodes.add(cleanSchoolUdise);
  }
  let maskedPenCount = 0;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const { headers, rows } = sheetToRowsSmart(ws);
    headers.forEach((h) => detectedHeadersSet.add(h));

    for (const row of rows) {
      const name = pickColumn(
        row,
        ['student name', 'name of student', 'student_name', 'name as per aadhaar', 'name'],
        ['father', 'mother', 'guardian', 'school', 'block', 'district', 'state']
      );
      const penRaw = pickColumn(row, PEN_HEADER_CANDIDATES, PEN_HEADER_EXCLUSIONS);
      const apaarRaw = pickColumn(row, [
        'apaar id',
        'apaar no',
        'apaar number',
        'apaar',
        'abc id',
        'automated permanent academic',
      ]);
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
      const aadharRaw = pickColumn(
        row,
        ['aadhaar number', 'aadhar number', 'aadhaar no', 'aadhar no', 'aadhaar', 'aadhar', 'uid'],
        ['name', 'status', 'verify']
      );
      const sssmRaw = pickColumn(row, ['samagra id', 'samagra', 'sssm id', 'sssm', 'state student id']);

      // Detect school UDISE code column on the row itself so fallback scanner never confuses it with PEN
      const rowExclude = new Set(excludeCodes);
      const rowSchoolCode = pickColumn(row, ['school udise', 'udise code', 'school code']);
      const rowSchoolDigits = extractExactDigitCode(rowSchoolCode, 11);
      if (rowSchoolDigits) rowExclude.add(rowSchoolDigits);

      if (penRaw && /[*xX]{3,}/.test(penRaw)) {
        maskedPenCount += 1;
      }

      let penDigits = extractExactDigitCode(penRaw, 11, rowExclude);
      // Fallback: if PEN column had a merged/unexpected header, scan safe cells for a standalone 11-digit Student PEN
      if (!penDigits) {
        for (const [k, v] of Object.entries(row)) {
          const kNorm = normText(k);
          if (FALLBACK_PEN_SKIP_HEADERS.some((skip) => kNorm.includes(skip))) continue;
          const found = extractExactDigitCode(v, 11, rowExclude);
          if (found) {
            penDigits = found;
            break;
          }
        }
      }

      const apaarDigits = extractExactDigitCode(apaarRaw, 12);
      const aadharDigits = extractExactDigitCode(aadharRaw, 12);
      const sssmDigits = extractExactDigitCode(sssmRaw, 9);

      if (!name && penDigits.length !== 11 && !admNo) continue;

      const dob = normalizeIsoDate(pickRawColumn(row, ['date of birth', 'dob', 'birth date']));
      const admissionDate = normalizeIsoDate(admDateRaw);
      const gender = normalizeGender(pickColumn(row, ['gender', 'sex']));
      const fatherName = pickColumn(row, ['father name', "father's name", 'father']);
      const motherName = pickColumn(row, ['mother name', "mother's name", 'mother']);
      const caste = normalizeCaste(pickColumn(row, ['social category', 'category', 'caste']));
      const className = pickColumn(
        row,
        ['present class', 'current class', 'class', 'grade'],
        ['previous', 'roll', 'room']
      );
      const section = pickColumn(row, ['section', 'sec']);
      const mobileRaw = pickColumn(row, [
        'mobile number',
        'mobile no',
        'guardian mobile',
        'phone',
        'contact',
        'mobile',
      ]);
      const guardianPhone = extractExactDigitCode(mobileRaw, 10);
      const religion = pickColumn(row, ['religion']);
      const minorityGroup = pickColumn(row, ['minority group', 'minority']);
      const motherTongue = pickColumn(row, ['mother tongue']);
      const mediumOfInstruction = pickColumn(row, ['medium of instruction', 'medium']);
      const isBpl = parseBoolYesNo(pickColumn(row, ['bpl', 'below poverty']));
      const isCwsn = parseBoolYesNo(pickColumn(row, ['cwsn', 'special need']));
      const isRteStudent = parseBoolYesNo(pickColumn(row, ['rte']));
      const statusStr = normText(pickColumn(row, ['entry status', 'profile status', 'status']));

      const rawRec: UdisePulledRecord = {
        name,
        admissionNo: admNo || undefined,
        admissionDate: admissionDate || undefined,
        rollNo: rollNo || undefined,
        penNumber: penDigits.length === 11 ? penDigits : undefined,
        apaarId: apaarDigits.length === 12 ? apaarDigits : undefined,
        aadharNo: aadharDigits.length === 12 ? aadharDigits : undefined,
        sssmId: sssmDigits.length === 9 ? sssmDigits : undefined,
        dob: dob || undefined,
        gender: gender || undefined,
        fatherName: fatherName || undefined,
        motherName: motherName || undefined,
        caste: caste || undefined,
        className: className || undefined,
        section: section || undefined,
        guardianPhone: guardianPhone.length === 10 ? guardianPhone : undefined,
        religion: religion || undefined,
        minorityGroup: minorityGroup || undefined,
        motherTongue: motherTongue || undefined,
        mediumOfInstruction: mediumOfInstruction || undefined,
        isBpl,
        isCwsn,
        isRteStudent,
        udiseVerified:
          penDigits.length === 11 ||
          statusStr.includes('complete') ||
          statusStr.includes('verified'),
        source: 'UDISE_EXCEL',
      };

      // Also scan all raw cells on this row for stacked "Label - Value" pairs (e.g. UDISE+ List of All Students export)
      const inlineLabels = extractInlineUdiseLabels(
        Object.values(row).map((v) => cellToCleanString(v)),
        rowExclude
      );
      const cleanRec = sanitizePulledRecord(
        {
          ...rawRec,
          name: rawRec.name || inlineLabels.name || '',
          penNumber: rawRec.penNumber || inlineLabels.penNumber,
          apaarId: rawRec.apaarId || inlineLabels.apaarId,
          fatherName: rawRec.fatherName || inlineLabels.fatherName,
          motherName: rawRec.motherName || inlineLabels.motherName,
          admissionNo: rawRec.admissionNo || inlineLabels.admissionNo,
          className: rawRec.className || inlineLabels.className,
          section: rawRec.section || inlineLabels.section,
          dob: rawRec.dob || inlineLabels.dob,
          gender: rawRec.gender || inlineLabels.gender,
          aadharNo: rawRec.aadharNo || inlineLabels.aadharNo,
        },
        rowExclude
      );

      if (!cleanRec.name && !cleanRec.penNumber && !cleanRec.admissionNo) continue;

      const key =
        cleanRec.penNumber && cleanRec.penNumber.length === 11
          ? `PEN:${cleanRec.penNumber}`
          : `${normalizeClassKey(cleanRec.className)}|${normPersonName(cleanRec.name)}|${normPersonName(cleanRec.fatherName)}|${normPersonName(cleanRec.motherName)}`;

      const existing = mergedMap.get(key);
      const nextRec: UdisePulledRecord = {
        name: existing?.name || cleanRec.name,
        admissionNo: existing?.admissionNo || cleanRec.admissionNo,
        admissionDate: existing?.admissionDate || cleanRec.admissionDate,
        rollNo: existing?.rollNo || cleanRec.rollNo,
        penNumber: existing?.penNumber || cleanRec.penNumber,
        apaarId: existing?.apaarId || cleanRec.apaarId,
        aadharNo: existing?.aadharNo || cleanRec.aadharNo,
        sssmId: existing?.sssmId || cleanRec.sssmId,
        dob: existing?.dob || cleanRec.dob,
        gender: existing?.gender || cleanRec.gender,
        fatherName: existing?.fatherName || cleanRec.fatherName,
        motherName: existing?.motherName || cleanRec.motherName,
        caste: existing?.caste || cleanRec.caste,
        className: existing?.className || cleanRec.className,
        section: existing?.section || cleanRec.section,
        guardianPhone: existing?.guardianPhone || cleanRec.guardianPhone,
        religion: existing?.religion || cleanRec.religion,
        minorityGroup: existing?.minorityGroup || cleanRec.minorityGroup,
        motherTongue: existing?.motherTongue || cleanRec.motherTongue,
        mediumOfInstruction: existing?.mediumOfInstruction || cleanRec.mediumOfInstruction,
        isBpl: existing?.isBpl ?? cleanRec.isBpl,
        isCwsn: existing?.isCwsn ?? cleanRec.isCwsn,
        isRteStudent: existing?.isRteStudent ?? cleanRec.isRteStudent,
        udiseVerified: existing?.udiseVerified || cleanRec.udiseVerified,
        source: 'UDISE_EXCEL',
      };

      mergedMap.set(key, nextRec);
    }
  }

  const records = Array.from(mergedMap.values());
  return {
    records,
    detectedHeaders: Array.from(detectedHeadersSet),
    penCount: records.filter((r) => Boolean(r.penNumber)).length,
    apaarCount: records.filter((r) => Boolean(r.apaarId)).length,
    maskedPenCount,
  };
}

export async function parseUdisePortalSpreadsheet(
  file: File,
  options?: { schoolUdiseCode?: string }
): Promise<UdisePulledRecord[]> {
  const report = await parseUdisePortalSpreadsheetWithReport(file, options);
  return report.records;
}

function phoneticKey(nameNorm: string): string {
  return nameNorm
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/sh/g, 's')
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/ch/g, 'c')
    .replace(/z/g, 'j')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

function levenshteinDist(a: string, b: string): number {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;
  const m = a.length;
  const n = b.length;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function personNameSimilarity(rawA: string, rawB: string, allowPrefixSurnameMatch = false): number {
  if (!rawA || !rawB) return 0;
  if (rawA === rawB) return 1;

  const compA = rawA.replace(/\s+/g, '');
  const compB = rawB.replace(/\s+/g, '');
  if (compA === compB) return 0.99;

  const phA = phoneticKey(rawA);
  const phB = phoneticKey(rawB);
  if (phA === phB || phA.replace(/\s+/g, '') === phB.replace(/\s+/g, '')) return 0.97;

  const maxLen = Math.max(phA.length, phB.length);
  const fullSim = maxLen > 0 ? 1 - levenshteinDist(phA, phB) / maxLen : 0;

  const compPhA = phA.replace(/\s+/g, '');
  const compPhB = phB.replace(/\s+/g, '');
  const compMax = Math.max(compPhA.length, compPhB.length);
  const compSim = compMax > 0 ? 1 - levenshteinDist(compPhA, compPhB) / compMax : 0;

  let best = Math.max(fullSim, compSim);

  // Handle missing surname on one side (e.g. "AAIRA PATEL" vs "AAIRA", or "SHAHRUKH KHAN" vs "SHAHARUKH")
  if (allowPrefixSurnameMatch) {
    const tokA = phA.split(' ').filter(Boolean);
    const tokB = phB.split(' ').filter(Boolean);
    if (tokA.length > 0 && tokB.length > 0 && tokA.length !== tokB.length) {
      const firstA = tokA[0];
      const firstB = tokB[0];
      if (firstA.length >= 3 && firstB.length >= 3) {
        const fMax = Math.max(firstA.length, firstB.length);
        const fSim = 1 - levenshteinDist(firstA, firstB) / fMax;
        if (fSim >= 0.85) {
          best = Math.max(best, 0.88 * fSim);
        }
      }
    }
  }

  return best;
}

/**
 * Match pulled UDISE+ records against existing ERP students.
 * Supports Class + Name + Father + Mother priority matching (ideal when ERP has dummy serial Admission Numbers!)
 * AND safe spelling-tolerant fuzzy matching (e.g., SHAHARUKH vs SHAHRUKH, AHMAD RZA vs AHMAD RAZA, AAIRA PATEL vs AAIRA)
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
  const sanitizedRecords = pulledRecords.map((r) => sanitizePulledRecord(r));

  const byClsNameFatherMother = new Map<string, Student>();
  const byClsNameFather = new Map<string, Student>();
  const byNameFatherMother = new Map<string, Student>();
  const byClsNameMother = new Map<string, Student>();
  const byNameFatherUnique = new Map<string, Student[]>();
  const byNameMotherUnique = new Map<string, Student[]>();
  const byClsNameUnique = new Map<string, Student[]>();
  const byPen = new Map<string, Student>();
  const byAadhar = new Map<string, Student>();
  const byAdm = new Map<string, Student>();

  const indexedStudents = students.map((s) => {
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
    if (fullName && mother) {
      const k = `${fullName}|${mother}`;
      const arr = byNameMotherUnique.get(k) || [];
      arr.push(s);
      byNameMotherUnique.set(k, arr);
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

    return { student: s, cls, fullName, father, mother };
  });

  const protectedSet = new Set(
    (options.protectedClassesForAdmNo || []).map((c) => normalizeClassKey(c))
  );

  // Pass 1: Exact matching (prevents fuzzy tier from ever stealing an exact-matched sibling)
  const matchedPairs: Array<{ student: Student | null; reason: ReverseMatchReason }> = [];
  const usedStudentIds = new Set<string>();

  for (const pulled of sanitizedRecords) {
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
      } else if (pName && pMother && byNameMotherUnique.get(`${pName}|${pMother}`)?.length === 1) {
        matchedStudent = byNameMotherUnique.get(`${pName}|${pMother}`)![0];
        matchReason = 'NAME_MOTHER';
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

    if (matchedStudent) {
      usedStudentIds.add((matchedStudent as Student).id);
    }
    matchedPairs.push({ student: matchedStudent, reason: matchReason });
  }

  // Pass 2: Safe spelling-tolerant fuzzy matching (e.g. SHAHARUKH/SHAHRUKH, RZA/RAZA, missing surname)
  for (let i = 0; i < sanitizedRecords.length; i += 1) {
    if (matchedPairs[i].student) continue;
    const pulled = sanitizedRecords[i];
    const pCls = normalizeClassKey(pulled.className);
    const pName = normPersonName(pulled.name);
    const pFather = normPersonName(pulled.fatherName);
    const pMother = normPersonName(pulled.motherName);
    if (!pName || (!pFather && !pMother)) continue;

    let bestStudent: Student | null = null;
    let bestScore = 0;
    let secondBestScore = 0;

    for (const cand of indexedStudents) {
      if (usedStudentIds.has(cand.student.id)) continue;
      if (!cand.fullName) continue;

      const nameSim = personNameSimilarity(pName, cand.fullName, true);
      if (nameSim < 0.78) continue;

      const fatherSim = pFather && cand.father ? personNameSimilarity(pFather, cand.father, true) : 0;
      const motherSim = pMother && cand.mother ? personNameSimilarity(pMother, cand.mother, true) : 0;

      // Require strong parent corroboration so siblings/unrelated students NEVER collide
      const hasBothParents = Boolean(pFather && cand.father && pMother && cand.mother);
      const parentStrong = hasBothParents
        ? (fatherSim >= 0.78 && motherSim >= 0.72) || (motherSim >= 0.78 && fatherSim >= 0.72)
        : Math.max(fatherSim, motherSim) >= 0.82;
      if (!parentStrong) continue;

      // If both sides have a recognized class and they disagree, penalize heavily
      const classBonus =
        pCls && cand.cls
          ? pCls === cand.cls
            ? 0.08
            : -0.25
          : 0;

      const parentAvg = hasBothParents ? (fatherSim + motherSim) / 2 : Math.max(fatherSim, motherSim);
      const totalScore = nameSim * 0.55 + parentAvg * 0.45 + classBonus;

      if (totalScore > bestScore) {
        secondBestScore = bestScore;
        bestScore = totalScore;
        bestStudent = cand.student;
      } else if (totalScore > secondBestScore) {
        secondBestScore = totalScore;
      }
    }

    if (bestStudent && bestScore >= 0.82 && bestScore - secondBestScore >= 0.04) {
      matchedPairs[i] = { student: bestStudent, reason: 'FUZZY_NAME_PARENT' };
      usedStudentIds.add(bestStudent.id);
    }
  }

  return sanitizedRecords.map((pulled, idx) => {
    const matchedStudent = matchedPairs[idx].student;
    const matchReason = matchedPairs[idx].reason;

    const pName = normPersonName(pulled.name);
    const pPen = sanitizeDigits(pulled.penNumber, 11);
    const pUid = sanitizeDigits(pulled.aadharNo, 12);
    const pAdm = (pulled.admissionNo || '').trim().toUpperCase();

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
