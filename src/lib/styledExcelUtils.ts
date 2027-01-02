/**
 * Universal Colorful Print-Ready Excel (.xlsx / OOXML SpreadsheetML) Generator
 * Produces real styled .xlsx workbooks with school banners, module-matched colors,
 * semantic cell fills (Attendance P/A/L/Lt/S/H, Income/Expense, Dues/Paid, Pass/Fail),
 * full grid borders, auto-fitted column widths, frozen headers, repeating print titles,
 * and A4 Landscape Fit-to-1-Page-Wide color print setup — zero external dependencies.
 */

export type ExcelThemeId =
  | 'ROYAL_NAVY'
  | 'EMERALD_ATTENDANCE'
  | 'CRIMSON_DUES'
  | 'ACCOUNTS_LEDGER'
  | 'AMBER_FINANCE'
  | 'INDIGO_DOCUMENTS'
  | 'MP_GOVT_OFFICIAL';

export type CellSemanticTone =
  | 'DEFAULT'
  | 'ZEBRA'
  | 'SUCCESS'
  | 'DANGER'
  | 'WARNING'
  | 'INFO'
  | 'HALF_DAY'
  | 'SUNDAY'
  | 'HOLIDAY'
  | 'MUTED'
  | 'HIGHLIGHT'
  | 'TOTAL';

export interface StyledExcelSheet {
  sheetName: string;
  reportTitle: string;
  reportSubtitle?: string;
  schoolName?: string;
  schoolAddress?: string;
  sessionLabel?: string;
  legendText?: string;
  theme?: ExcelThemeId;
  orientation?: 'landscape' | 'portrait';
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
  /** Optional explicit indices of summary/total rows (0-based into rows) */
  totalRowIndices?: number[];
  /** Optional custom tone resolver per cell */
  getCellTone?: (
    value: string | number | boolean | null | undefined,
    header: string,
    rowIndex: number,
    colIndex: number
  ) => CellSemanticTone | undefined;
  /** Optional custom column width overrides (in Excel character units) */
  columnWidths?: Record<number, number>;
  /** Mark sheet as an attendance matrix for compact 1-31 day columns & exact P/A/L/Lt/S/H coloring */
  isAttendanceMatrix?: boolean;
}

interface ThemePalette {
  bannerBg: string;
  bannerText: string;
  subBannerBg: string;
  subBannerText: string;
  titleBarBg: string;
  titleBarText: string;
  headerBg: string;
  headerText: string;
  zebraBg: string;
  borderColor: string;
  totalBg: string;
  totalText: string;
  totalBorder: string;
}

const EXCEL_THEMES: Record<ExcelThemeId, ThemePalette> = {
  ROYAL_NAVY: {
    bannerBg: '0B1D51',
    bannerText: 'FFFFFF',
    subBannerBg: 'FEF3C7',
    subBannerText: '0B1D51',
    titleBarBg: 'D90429',
    titleBarText: 'FFFFFF',
    headerBg: '0018A8',
    headerText: 'FFFFFF',
    zebraBg: 'EFF6FF',
    borderColor: 'BFDBFE',
    totalBg: 'DBEAFE',
    totalText: '0B1D51',
    totalBorder: '1E3A8A',
  },
  EMERALD_ATTENDANCE: {
    bannerBg: '064E3B',
    bannerText: 'FFFFFF',
    subBannerBg: 'D1FAE5',
    subBannerText: '064E3B',
    titleBarBg: '047857',
    titleBarText: 'FFFFFF',
    headerBg: '065F46',
    headerText: 'FFFFFF',
    zebraBg: 'ECFDF5',
    borderColor: 'A7F3D0',
    totalBg: 'D1FAE5',
    totalText: '064E3B',
    totalBorder: '065F46',
  },
  CRIMSON_DUES: {
    bannerBg: '881337',
    bannerText: 'FFFFFF',
    subBannerBg: 'FFE4E6',
    subBannerText: '881337',
    titleBarBg: 'D90429',
    titleBarText: 'FFFFFF',
    headerBg: '9F1239',
    headerText: 'FFFFFF',
    zebraBg: 'FFF1F2',
    borderColor: 'FECDD3',
    totalBg: 'FFE4E6',
    totalText: '881337',
    totalBorder: '9F1239',
  },
  ACCOUNTS_LEDGER: {
    bannerBg: '0F172A',
    bannerText: 'FFFFFF',
    subBannerBg: 'FEF3C7',
    subBannerText: '0F172A',
    titleBarBg: '047857',
    titleBarText: 'FFFFFF',
    headerBg: '0B1D51',
    headerText: 'FFFFFF',
    zebraBg: 'F1F5F9',
    borderColor: 'CBD5E1',
    totalBg: 'DBEAFE',
    totalText: '0B1D51',
    totalBorder: '0F172A',
  },
  AMBER_FINANCE: {
    bannerBg: '78350F',
    bannerText: 'FFFFFF',
    subBannerBg: 'FEF3C7',
    subBannerText: '78350F',
    titleBarBg: 'B45309',
    titleBarText: 'FFFFFF',
    headerBg: '92400E',
    headerText: 'FFFFFF',
    zebraBg: 'FFFBEB',
    borderColor: 'FDE68A',
    totalBg: 'FEF3C7',
    totalText: '78350F',
    totalBorder: '92400E',
  },
  INDIGO_DOCUMENTS: {
    bannerBg: '1E1B4B',
    bannerText: 'FFFFFF',
    subBannerBg: 'E0E7FF',
    subBannerText: '1E1B4B',
    titleBarBg: '4338CA',
    titleBarText: 'FFFFFF',
    headerBg: '312E81',
    headerText: 'FFFFFF',
    zebraBg: 'EEF2FF',
    borderColor: 'C7D2FE',
    totalBg: 'E0E7FF',
    totalText: '1E1B4B',
    totalBorder: '312E81',
  },
  MP_GOVT_OFFICIAL: {
    bannerBg: '0F2744',
    bannerText: 'FFFFFF',
    subBannerBg: 'FEF3C7',
    subBannerText: '78350F',
    titleBarBg: 'B45309',
    titleBarText: 'FFFFFF',
    headerBg: '1E3A8A',
    headerText: 'FFFFFF',
    zebraBg: 'FFF7ED',
    borderColor: 'FED7AA',
    totalBg: 'FEF3C7',
    totalText: '0F2744',
    totalBorder: '0F2744',
  },
};

const DEFAULT_SCHOOL_NAME = 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA';
const DEFAULT_SCHOOL_ADDRESS =
  'Nagora, Tehsil Badnawar, Dist. Dhar (Madhya Pradesh) - 454001';

// ============================================================================
// XML & COLUMN HELPERS
// ============================================================================

function escapeXml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  let clean = String(raw || 'Report')
    .replace(/[\\/?*[\]:]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31);
  if (!clean) clean = 'Report';
  let candidate = clean;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    candidate = `${clean.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

// ============================================================================
// STYLE REGISTRY (Builds clean xl/styles.xml dynamically per workbook)
// ============================================================================

interface StyleDef {
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  fontColor?: string;
  bgColor?: string;
  borderColor?: string;
  borderStyle?: 'thin' | 'medium';
  topBorderStyle?: 'thin' | 'medium';
  bottomBorderStyle?: 'thin' | 'medium' | 'double';
  horizontal?: 'left' | 'center' | 'right';
  vertical?: 'top' | 'center' | 'bottom';
  wrapText?: boolean;
  numFmtId?: number;
}

class WorkbookStyleRegistry {
  private fonts: string[] = [];
  private fontMap = new Map<string, number>();

  private fills: string[] = [];
  private fillMap = new Map<string, number>();

  private borders: string[] = [];
  private borderMap = new Map<string, number>();

  private xfs: string[] = [];
  private xfMap = new Map<string, number>();

  constructor() {
    // Required Excel defaults:
    // Font 0
    this.registerFont(10, false, false, '0F172A');
    // Fill 0 (none) and Fill 1 (gray125) — mandatory per OOXML spec!
    this.fills.push('<fill><patternFill patternType="none"/></fill>');
    this.fills.push('<fill><patternFill patternType="gray125"/></fill>');
    this.fillMap.set('__none__', 0);
    this.fillMap.set('__gray125__', 1);
    // Border 0 (none)
    this.borders.push('<border><left/><right/><top/><bottom/><diagonal/></border>');
    this.borderMap.set('__none__', 0);
    // XF 0 (default)
    this.xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
    this.xfMap.set('__default__', 0);
  }

  private registerFont(size: number, bold: boolean, italic: boolean, colorHex: string): number {
    const key = `${size}|${bold ? 1 : 0}|${italic ? 1 : 0}|${colorHex}`;
    const existing = this.fontMap.get(key);
    if (existing !== undefined) return existing;
    const idx = this.fonts.length;
    this.fonts.push(
      `<font>${bold ? '<b/>' : ''}${italic ? '<i/>' : ''}<sz val="${size}"/><color rgb="FF${colorHex}"/><name val="Calibri"/></font>`
    );
    this.fontMap.set(key, idx);
    return idx;
  }

  private registerFill(bgHex?: string): number {
    if (!bgHex) return 0;
    const clean = bgHex.replace(/^#/, '').toUpperCase();
    const existing = this.fillMap.get(clean);
    if (existing !== undefined) return existing;
    const idx = this.fills.length;
    this.fills.push(
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${clean}"/><bgColor indexed="64"/></patternFill></fill>`
    );
    this.fillMap.set(clean, idx);
    return idx;
  }

  private registerBorder(
    colorHex?: string,
    sideStyle: 'thin' | 'medium' = 'thin',
    topStyle?: 'thin' | 'medium',
    bottomStyle?: 'thin' | 'medium' | 'double'
  ): number {
    if (!colorHex) return 0;
    const clean = colorHex.replace(/^#/, '').toUpperCase();
    const t = topStyle || sideStyle;
    const b = bottomStyle || sideStyle;
    const key = `${clean}|${sideStyle}|${t}|${b}`;
    const existing = this.borderMap.get(key);
    if (existing !== undefined) return existing;
    const idx = this.borders.length;
    this.borders.push(
      `<border>` +
        `<left style="${sideStyle}"><color rgb="FF${clean}"/></left>` +
        `<right style="${sideStyle}"><color rgb="FF${clean}"/></right>` +
        `<top style="${t}"><color rgb="FF${clean}"/></top>` +
        `<bottom style="${b}"><color rgb="FF${clean}"/></bottom>` +
        `<diagonal/>` +
      `</border>`
    );
    this.borderMap.set(key, idx);
    return idx;
  }

  public getStyleId(def: StyleDef): number {
    const fontId = this.registerFont(
      def.fontSize ?? 10,
      Boolean(def.bold),
      Boolean(def.italic),
      (def.fontColor || '0F172A').replace(/^#/, '').toUpperCase()
    );
    const fillId = this.registerFill(def.bgColor);
    const borderId = this.registerBorder(
      def.borderColor,
      def.borderStyle || 'thin',
      def.topBorderStyle,
      def.bottomBorderStyle
    );
    const numFmtId = def.numFmtId ?? 0;
    const h = def.horizontal || 'left';
    const v = def.vertical || 'center';
    const wrap = def.wrapText ? 1 : 0;

    const key = `${numFmtId}|${fontId}|${fillId}|${borderId}|${h}|${v}|${wrap}`;
    const existing = this.xfMap.get(key);
    if (existing !== undefined) return existing;

    const idx = this.xfs.length;
    this.xfs.push(
      `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">` +
        `<alignment horizontal="${h}" vertical="${v}" wrapText="${wrap}"/>` +
      `</xf>`
    );
    this.xfMap.set(key, idx);
    return idx;
  }

  public toXml(): string {
    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts>` +
      `<fills count="${this.fills.length}">${this.fills.join('')}</fills>` +
      `<borders count="${this.borders.length}">${this.borders.join('')}</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>` +
      `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
      `</styleSheet>`
    );
  }
}

// ============================================================================
// SEMANTIC CELL COLORING (Matches on-screen ERP visual hierarchy & states)
// ============================================================================

function detectIsTotalRow(
  row: Array<string | number | boolean | null | undefined>,
  rowIndex: number,
  totalRowIndices?: number[]
): boolean {
  if (totalRowIndices && totalRowIndices.includes(rowIndex)) return true;
  for (let i = 0; i < Math.min(4, row.length); i += 1) {
    const txt = String(row[i] ?? '').trim().toUpperCase();
    if (
      txt === 'TOTAL' ||
      txt === 'GRAND TOTAL' ||
      txt.startsWith('GRAND TOTAL') ||
      txt.startsWith('DAILY PRESENT TOTAL') ||
      txt.startsWith('कुल योग') ||
      txt.startsWith('महायोग')
    ) {
      return true;
    }
  }
  return false;
}

function inferSemanticTone(
  val: string | number | boolean | null | undefined,
  header: string,
  rowIndex: number,
  isAttendanceMatrix?: boolean
): CellSemanticTone {
  const str = String(val ?? '').trim();
  const upper = str.toUpperCase();
  const hUpper = header.trim().toUpperCase();

  // 1. Attendance day-column values (exact match to MonthlyAttendanceRegisterTable colors)
  if (isAttendanceMatrix || /^\d{2}\s*\((SU|MO|TU|WE|TH|FR|SA)\)$/i.test(header.trim())) {
    if (upper === 'P') return 'SUCCESS';
    if (upper === 'A') return 'DANGER';
    if (upper === 'HD') return 'HALF_DAY';
    if (upper === 'L') return 'WARNING';
    if (upper === 'LT') return 'INFO';
    if (upper === 'S') return 'SUNDAY';
    if (upper === 'H') return 'HOLIDAY';
    if (upper === '-' || upper === '—' || upper === '') return 'MUTED';
  }

  // 2. Explicit Status & Grade values across all modules
  if (
    upper === 'PASS' ||
    upper === 'ACTIVE' ||
    upper === 'APPROVED' ||
    upper === 'PAID' ||
    upper === 'INCOME' ||
    upper === 'A1' ||
    upper === 'A2' ||
    upper === 'A+' ||
    upper === 'A' ||
    upper === '1ST DIVISION' ||
    upper === 'उपलब्ध / AVAILABLE' ||
    upper === 'PRESENT'
  ) {
    return 'SUCCESS';
  }
  if (
    upper === 'FAIL' ||
    upper === 'ABSENT' ||
    upper === 'AB' ||
    upper === 'REJECTED' ||
    upper === 'TC_ISSUED' ||
    upper === 'UNPAID' ||
    upper === 'EXPENSE' ||
    upper === 'E' ||
    upper === 'आवश्यक / NEEDED'
  ) {
    return 'DANGER';
  }
  if (
    upper === 'PENDING' ||
    upper === 'PARTIAL' ||
    upper === 'LEAVE' ||
    upper === '2ND DIVISION' ||
    upper === 'B1' ||
    upper === 'B2' ||
    upper === 'B+' ||
    upper === 'B' ||
    upper === 'आंशिक / PARTIAL'
  ) {
    return 'WARNING';
  }
  if (upper === 'HALF_DAY' || upper === 'HALF DAY' || upper.startsWith('HALF DAY')) {
    return 'HALF_DAY';
  }
  if (
    upper === 'LATE' ||
    upper === '3RD DIVISION' ||
    upper === 'C1' ||
    upper === 'C2' ||
    upper === 'C+' ||
    upper === 'C' ||
    upper === 'D'
  ) {
    return 'INFO';
  }

  // 3. Column-based semantic tinting for financial, dues, and summary columns
  const numericVal = typeof val === 'number' ? val : Number(str.replace(/[₹,%\s]/g, ''));
  const hasNum = str !== '' && !Number.isNaN(numericVal);

  if (
    hUpper.includes('PENDING') ||
    hUpper.includes('DUES') ||
    hUpper.includes('DUE') ||
    hUpper.includes('DEFAULTER') ||
    hUpper.includes('EXPENSE') ||
    hUpper.includes('DEBIT') ||
    hUpper.includes('ABSENT')
  ) {
    if (hasNum && numericVal > 0) return 'DANGER';
    if (hasNum && numericVal === 0 && (hUpper.includes('DUE') || hUpper.includes('PENDING'))) {
      return 'SUCCESS';
    }
  }

  if (
    hUpper.includes('INCOME') ||
    hUpper.includes('COLLECTED') ||
    hUpper.includes('PAID FEE') ||
    hUpper.includes('CREDIT') ||
    hUpper.includes('PRESENT (P)') ||
    hUpper === 'PRESENT'
  ) {
    if (hasNum && numericVal > 0) return 'SUCCESS';
  }

  if (hUpper.includes('SURPLUS') || hUpper.includes('BALANCE')) {
    if (hasNum && numericVal > 0) return 'SUCCESS';
    if (hasNum && numericVal < 0) return 'DANGER';
  }

  if (hUpper.includes('LEAVE') && hasNum && numericVal > 0) {
    return 'WARNING';
  }

  if (hUpper.includes('HALF DAY') && hasNum && numericVal > 0) {
    return 'HALF_DAY';
  }

  if (hUpper.includes('LATE') && hasNum && numericVal > 0) {
    return 'INFO';
  }

  if (
    hUpper.includes('ATTENDANCE %') ||
    hUpper === 'PERCENTAGE' ||
    hUpper === 'PASS %'
  ) {
    if (hasNum) {
      if (numericVal >= 75) return 'SUCCESS';
      if (numericVal >= 50) return 'WARNING';
      return 'DANGER';
    }
  }

  if (hUpper === 'GRAND TOTAL' || hUpper.includes('NET PAYABLE') || hUpper.includes('NET FEE')) {
    return 'HIGHLIGHT';
  }

  return rowIndex % 2 === 1 ? 'ZEBRA' : 'DEFAULT';
}

function resolveToneStyle(
  tone: CellSemanticTone,
  palette: ThemePalette,
  horizontal: 'left' | 'center' | 'right',
  numFmtId = 0
): StyleDef {
  const base: StyleDef = {
    fontSize: 10,
    borderColor: palette.borderColor,
    borderStyle: 'thin',
    horizontal,
    vertical: 'center',
    wrapText: true,
    numFmtId,
  };

  switch (tone) {
    case 'SUCCESS':
      return { ...base, bgColor: 'D1FAE5', fontColor: '065F46', bold: true };
    case 'DANGER':
      return { ...base, bgColor: 'FFE4E6', fontColor: '9F1239', bold: true };
    case 'WARNING':
      return { ...base, bgColor: 'FEF3C7', fontColor: '92400E', bold: true };
    case 'INFO':
      return { ...base, bgColor: 'DBEAFE', fontColor: '1E40AF', bold: true };
    case 'HALF_DAY':
      return { ...base, bgColor: 'F3E8FF', fontColor: '6B21A8', bold: true };
    case 'SUNDAY':
      return { ...base, bgColor: 'FCE7F3', fontColor: 'BE123C', bold: true };
    case 'HOLIDAY':
      return { ...base, bgColor: 'E0F2FE', fontColor: '0369A1', bold: true };
    case 'MUTED':
      return { ...base, bgColor: 'F8FAFC', fontColor: '94A3B8', bold: false };
    case 'HIGHLIGHT':
      return { ...base, bgColor: 'EFF6FF', fontColor: '0B1D51', bold: true };
    case 'TOTAL':
      return {
        ...base,
        fontSize: 10.5,
        bgColor: palette.totalBg,
        fontColor: palette.totalText,
        bold: true,
        borderColor: palette.totalBorder,
        topBorderStyle: 'medium',
        bottomBorderStyle: 'double',
      };
    case 'ZEBRA':
      return { ...base, bgColor: palette.zebraBg, fontColor: '0F172A' };
    default:
      return { ...base, bgColor: 'FFFFFF', fontColor: '0F172A' };
  }
}

function detectHorizontalAlign(
  header: string,
  val: string | number | boolean | null | undefined,
  isAttendanceMatrix?: boolean
): 'left' | 'center' | 'right' {
  const h = header.trim().toUpperCase();
  if (
    isAttendanceMatrix &&
    (/^\d{2}\s*\((SU|MO|TU|WE|TH|FR|SA)\)$/i.test(header.trim()) ||
      h === 'S.NO.' ||
      h === 'S.NO' ||
      h.includes('PRESENT') ||
      h.includes('HALF DAY') ||
      h.includes('ABSENT') ||
      h.includes('LEAVE') ||
      h.includes('LATE') ||
      h.includes('WORKING') ||
      h.includes('%'))
  ) {
    return 'center';
  }
  if (
    h === 'S.NO.' ||
    h === 'S.NO' ||
    h === 'ROLL NO' ||
    h === 'GENDER' ||
    h === 'SECTION' ||
    h === 'STATUS' ||
    h === 'GRADE' ||
    h === 'RESULT' ||
    h === 'RANK' ||
    h === 'CATEGORY' ||
    h === 'MODE' ||
    h === 'DATE' ||
    h === 'DOB'
  ) {
    return 'center';
  }
  if (typeof val === 'number') {
    return 'right';
  }
  return 'left';
}

// ============================================================================
// WORKSHEET XML BUILDER
// ============================================================================

function buildWorksheetXml(
  sheet: StyledExcelSheet,
  styles: WorkbookStyleRegistry
): { xml: string; headerRowNumber: number } {
  const palette = EXCEL_THEMES[sheet.theme || 'ROYAL_NAVY'];
  const headers = sheet.headers.length > 0 ? sheet.headers : ['No Data'];
  const colCount = headers.length;
  const lastColLetter = colIndexToLetter(colCount - 1);

  const schoolName = (sheet.schoolName || DEFAULT_SCHOOL_NAME).toUpperCase();
  const schoolAddr = sheet.schoolAddress || DEFAULT_SCHOOL_ADDRESS;
  const sessionText = sheet.sessionLabel ? ` | Session: ${sheet.sessionLabel}` : '';
  const generatedStamp = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const subBannerLine = `${schoolAddr}${sessionText} | Generated: ${generatedStamp}`;
  const titleLine = sheet.reportSubtitle
    ? `${sheet.reportTitle}  —  ${sheet.reportSubtitle}`
    : sheet.reportTitle;

  const bannerStyle = styles.getStyleId({
    fontSize: 14,
    bold: true,
    fontColor: palette.bannerText,
    bgColor: palette.bannerBg,
    borderColor: palette.bannerBg,
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const subBannerStyle = styles.getStyleId({
    fontSize: 10,
    bold: true,
    fontColor: palette.subBannerText,
    bgColor: palette.subBannerBg,
    borderColor: palette.borderColor,
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const titleBarStyle = styles.getStyleId({
    fontSize: 11,
    bold: true,
    fontColor: palette.titleBarText,
    bgColor: palette.titleBarBg,
    borderColor: palette.titleBarBg,
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const legendStyle = styles.getStyleId({
    fontSize: 9,
    bold: true,
    italic: true,
    fontColor: '334155',
    bgColor: 'F8FAFC',
    borderColor: palette.borderColor,
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const headerStyleCenter = styles.getStyleId({
    fontSize: 10,
    bold: true,
    fontColor: palette.headerText,
    bgColor: palette.headerBg,
    borderColor: palette.bannerBg,
    borderStyle: 'thin',
    bottomBorderStyle: 'medium',
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const headerStyleLeft = styles.getStyleId({
    fontSize: 10,
    bold: true,
    fontColor: palette.headerText,
    bgColor: palette.headerBg,
    borderColor: palette.bannerBg,
    borderStyle: 'thin',
    bottomBorderStyle: 'medium',
    horizontal: 'left',
    vertical: 'center',
    wrapText: true,
  });

  const sundayHeaderStyle = styles.getStyleId({
    fontSize: 9.5,
    bold: true,
    fontColor: 'FFFFFF',
    bgColor: 'BE123C',
    borderColor: '881337',
    borderStyle: 'thin',
    bottomBorderStyle: 'medium',
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  });

  const rowsXml: string[] = [];
  const merges: string[] = [];
  let rowNum = 1;

  // Helper to emit a merged full-width banner row
  const pushMergedRow = (text: string, styleId: number, height: number) => {
    const cells: string[] = [];
    for (let c = 0; c < colCount; c += 1) {
      const ref = `${colIndexToLetter(c)}${rowNum}`;
      if (c === 0) {
        cells.push(`<c r="${ref}" s="${styleId}" t="inlineStr"><is><t>${escapeXml(text)}</t></is></c>`);
      } else {
        cells.push(`<c r="${ref}" s="${styleId}"/>`);
      }
    }
    rowsXml.push(`<row r="${rowNum}" ht="${height}" customHeight="1">${cells.join('')}</row>`);
    if (colCount > 1) {
      merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
    }
    rowNum += 1;
  };

  // Row 1: School Official Banner
  pushMergedRow(schoolName, bannerStyle, 28);
  // Row 2: School Address + Session + Date
  pushMergedRow(subBannerLine, subBannerStyle, 20);
  // Row 3: Report Title Bar
  pushMergedRow(titleLine, titleBarStyle, 24);
  // Optional Row 4: Legend / Color Key
  if (sheet.legendText) {
    pushMergedRow(sheet.legendText, legendStyle, 18);
  }

  // Table Column Header Row
  const headerRowNumber = rowNum;
  const headerCells: string[] = [];
  for (let c = 0; c < colCount; c += 1) {
    const hText = headers[c];
    const ref = `${colIndexToLetter(c)}${headerRowNumber}`;
    const isSunHeader =
      Boolean(sheet.isAttendanceMatrix) && /\(Su\)/i.test(hText);
    const isDayOrCentered =
      sheet.isAttendanceMatrix ||
      c === 0 ||
      /^(S\.NO|ROLL|CLASS|STATUS|DATE|DOB|GENDER|GRADE|RESULT|RANK|MODE|PRESENT|ABSENT|LEAVE|LATE|TOTAL|%|SC|ST|OBC|GEN)/i.test(
        hText.trim()
      );
    const sId = isSunHeader
      ? sundayHeaderStyle
      : isDayOrCentered
      ? headerStyleCenter
      : headerStyleLeft;
    headerCells.push(
      `<c r="${ref}" s="${sId}" t="inlineStr"><is><t>${escapeXml(hText)}</t></is></c>`
    );
  }
  rowsXml.push(
    `<row r="${headerRowNumber}" ht="28" customHeight="1">${headerCells.join('')}</row>`
  );
  rowNum += 1;

  // Track max text width per column for crisp auto-fit sizing
  const colCharLens = headers.map((h) => {
    if (sheet.isAttendanceMatrix && /^\d{2}\s*\((Su|Mo|Tu|We|Th|Fr|Sa)\)$/i.test(h.trim())) {
      return 5.5;
    }
    return Math.min(34, Math.max(8, h.length + 3));
  });

  // Data Rows
  const dataRows = sheet.rows.length > 0 ? sheet.rows : [headers.map((_, i) => (i === 0 ? 'No records available' : ''))];

  dataRows.forEach((rowVals, rIdx) => {
    const isTotal = detectIsTotalRow(rowVals, rIdx, sheet.totalRowIndices);
    const rowHeight = isTotal ? 24 : 20;
    const cellsXml: string[] = [];

    for (let c = 0; c < colCount; c += 1) {
      const rawVal = rowVals[c];
      const header = headers[c];
      const ref = `${colIndexToLetter(c)}${rowNum}`;
      const align = detectHorizontalAlign(header, rawVal, sheet.isAttendanceMatrix);

      const customTone = sheet.getCellTone?.(rawVal, header, rIdx, c);
      const tone: CellSemanticTone = isTotal
        ? 'TOTAL'
        : customTone || inferSemanticTone(rawVal, header, rIdx, sheet.isAttendanceMatrix);

      const isCurrencyCol = /\(₹\)|\(INR\)|FEE|AMOUNT|SALARY|BALANCE|INCOME|EXPENSE|DUES|PAID|BILLED|COLLECTED|WAIVER|CLAIM/i.test(
        header
      );
      const isPureNum = typeof rawVal === 'number' && Number.isFinite(rawVal);
      const numFmtId = isPureNum && isCurrencyCol ? 3 : 0; // 3 = #,##0

      const styleId = styles.getStyleId(resolveToneStyle(tone, palette, align, numFmtId));

      if (rawVal === null || rawVal === undefined || rawVal === '') {
        cellsXml.push(`<c r="${ref}" s="${styleId}"/>`);
      } else if (isPureNum) {
        cellsXml.push(`<c r="${ref}" s="${styleId}"><v>${rawVal}</v></c>`);
        const numLen = String(rawVal).length + (isCurrencyCol ? 4 : 2);
        if (numLen > colCharLens[c]) colCharLens[c] = Math.min(34, numLen);
      } else {
        const strVal = String(rawVal);
        cellsXml.push(
          `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t>${escapeXml(strVal)}</t></is></c>`
        );
        const isDayCol =
          Boolean(sheet.isAttendanceMatrix) &&
          /^\d{2}\s*\((Su|Mo|Tu|We|Th|Fr|Sa)\)$/i.test(header.trim());
        if (!isDayCol) {
          const approxLen = strVal.length + 3;
          if (approxLen > colCharLens[c]) {
            colCharLens[c] = Math.min(36, approxLen);
          }
        }
      }
    }

    rowsXml.push(`<row r="${rowNum}" ht="${rowHeight}" customHeight="1">${cellsXml.join('')}</row>`);
    rowNum += 1;
  });

  // Column Width Definitions
  const colsXml = colCharLens
    .map((len, idx) => {
      const override = sheet.columnWidths?.[idx];
      const w = override ?? Math.max(5.5, Math.min(36, Math.round(len * 10) / 10));
      return `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`;
    })
    .join('');

  const orientation = sheet.orientation || (colCount > 7 ? 'landscape' : 'portrait');
  const freezeCols = sheet.isAttendanceMatrix ? 3 : 0;
  const topLeftCell = `${colIndexToLetter(freezeCols)}${headerRowNumber + 1}`;
  const paneAttr =
    freezeCols > 0
      ? `<pane xSplit="${freezeCols}" ySplit="${headerRowNumber}" topLeftCell="${topLeftCell}" activePane="bottomRight" state="frozen"/>`
      : `<pane ySplit="${headerRowNumber}" topLeftCell="${topLeftCell}" activePane="bottomLeft" state="frozen"/>`;

  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';

  const xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<sheetViews><sheetView workbookViewId="0">${paneAttr}</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="20"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowsXml.join('')}</sheetData>` +
    mergeXml +
    `<printOptions gridLines="1" horizontalCentered="1"/>` +
    `<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.15" footer="0.15"/>` +
    `<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0" blackAndWhite="0"/>` +
    `</worksheet>`;

  return { xml, headerRowNumber };
}

// ============================================================================
// STANDARD PKZIP (STORE METHOD 0 + IEEE CRC-32) PACKAGING ENGINE
// 100% ECMA-376 OPC compliant for Microsoft Excel, LibreOffice & Google Sheets
// ============================================================================

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const fileRecords: Array<{
    nameBytes: Uint8Array;
    dataBytes: Uint8Array;
    crc: number;
    offset: number;
  }> = [];

  const chunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    // Local File Header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(lfh.buffer);
    view.setUint32(0, 0x04034b50, true); // signature
    view.setUint16(4, 20, true); // version needed 2.0
    view.setUint16(6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(8, 0, true); // compression method: STORE (0)
    view.setUint16(10, 0, true); // mod time
    view.setUint16(12, 0x5421, true); // mod date
    view.setUint32(14, crc, true);
    view.setUint32(18, dataBytes.length, true); // compressed size
    view.setUint32(22, dataBytes.length, true); // uncompressed size
    view.setUint16(26, nameBytes.length, true);
    view.setUint16(28, 0, true); // extra field length
    lfh.set(nameBytes, 30);

    fileRecords.push({ nameBytes, dataBytes, crc, offset });
    chunks.push(lfh, dataBytes);
    offset += lfh.length + dataBytes.length;
  }

  const centralDirOffset = offset;
  let centralDirSize = 0;

  for (const rec of fileRecords) {
    const cdh = new Uint8Array(46 + rec.nameBytes.length);
    const view = new DataView(cdh.buffer);
    view.setUint32(0, 0x02014b50, true); // central directory signature
    view.setUint16(4, 20, true); // version made by
    view.setUint16(6, 20, true); // version needed
    view.setUint16(8, 0x0800, true); // UTF-8 flag
    view.setUint16(10, 0, true); // STORE
    view.setUint16(12, 0, true); // mod time
    view.setUint16(14, 0x5421, true); // mod date
    view.setUint32(16, rec.crc, true);
    view.setUint32(20, rec.dataBytes.length, true);
    view.setUint32(24, rec.dataBytes.length, true);
    view.setUint16(28, rec.nameBytes.length, true);
    view.setUint16(30, 0, true); // extra len
    view.setUint16(32, 0, true); // comment len
    view.setUint16(34, 0, true); // disk start
    view.setUint16(36, 0, true); // internal attrs
    view.setUint32(38, 0, true); // external attrs
    view.setUint32(42, rec.offset, true); // local header offset
    cdh.set(rec.nameBytes, 46);

    chunks.push(cdh);
    centralDirSize += cdh.length;
  }

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(4, 0, true);
  eocdView.setUint16(6, 0, true);
  eocdView.setUint16(8, fileRecords.length, true);
  eocdView.setUint16(10, fileRecords.length, true);
  eocdView.setUint32(12, centralDirSize, true);
  eocdView.setUint32(16, centralDirOffset, true);
  eocdView.setUint16(20, 0, true);
  chunks.push(eocd);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

// ============================================================================
// PUBLIC API: BUILD & DOWNLOAD STYLED COLORFUL EXCEL WORKBOOKS
// ============================================================================

export function buildStyledExcelBytes(sheets: StyledExcelSheet[]): Uint8Array {
  const safeSheets = sheets.length > 0 ? sheets : [
    {
      sheetName: 'Report',
      reportTitle: 'School Report',
      headers: ['Info'],
      rows: [['No records']],
    },
  ];

  const styles = new WorkbookStyleRegistry();
  const usedNames = new Set<string>();
  const zipEntries: Array<{ name: string; content: string }> = [];

  const sheetMetaList = safeSheets.map((s, idx) => {
    const cleanName = sanitizeSheetName(s.sheetName, usedNames);
    const { xml, headerRowNumber } = buildWorksheetXml(s, styles);
    const sheetIndex = idx + 1;
    zipEntries.push({ name: `xl/worksheets/sheet${sheetIndex}.xml`, content: xml });
    return { sheetIndex, cleanName, headerRowNumber };
  });

  // [Content_Types].xml
  const contentTypeOverrides = [
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
    ...sheetMetaList.map(
      (m) =>
        `<Override PartName="/xl/worksheets/sheet${m.sheetIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ),
  ].join('');

  zipEntries.push({
    name: '[Content_Types].xml',
    content:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      contentTypeOverrides +
      `</Types>`,
  });

  // _rels/.rels
  zipEntries.push({
    name: '_rels/.rels',
    content:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
  });

  // xl/workbook.xml (includes Print_Titles so colored banner & headers repeat on every printed page!)
  const sheetsXml = sheetMetaList
    .map(
      (m) =>
        `<sheet name="${escapeXml(m.cleanName)}" sheetId="${m.sheetIndex}" r:id="rId${m.sheetIndex}"/>`
    )
    .join('');

  const printTitlesXml = sheetMetaList
    .map((m, idx) => {
      const escapedSheet = m.cleanName.replace(/'/g, "''");
      return `<definedName name="_xlnm.Print_Titles" localSheetId="${idx}">'${escapeXml(escapedSheet)}'!$1:$${m.headerRowNumber}</definedName>`;
    })
    .join('');

  zipEntries.push({
    name: 'xl/workbook.xml',
    content:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>${sheetsXml}</sheets>` +
      `<definedNames>${printTitlesXml}</definedNames>` +
      `</workbook>`,
  });

  // xl/_rels/workbook.xml.rels
  const wbRels = [
    ...sheetMetaList.map(
      (m) =>
        `<Relationship Id="rId${m.sheetIndex}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${m.sheetIndex}.xml"/>`
    ),
    `<Relationship Id="rId${sheetMetaList.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
  ].join('');

  zipEntries.push({
    name: 'xl/_rels/workbook.xml.rels',
    content:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`,
  });

  // xl/styles.xml
  zipEntries.push({
    name: 'xl/styles.xml',
    content: styles.toXml(),
  });

  return buildZipStore(zipEntries);
}

/**
 * Triggers browser download of a multi-sheet colorful, print-ready .xlsx workbook.
 */
export function exportStyledExcelWorkbook(fileName: string, sheets: StyledExcelSheet[]): void {
  const bytes = buildStyledExcelBytes(sheets);
  const cleanName = fileName.replace(/\.(csv|xlsx|xls)$/i, '') + '.xlsx';
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', cleanName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Convenience helper to convert an array of plain objects into a styled colorful single-sheet .xlsx report.
 */
export function exportObjectsToStyledExcel(params: {
  fileName: string;
  sheetName: string;
  reportTitle: string;
  reportSubtitle?: string;
  schoolName?: string;
  schoolAddress?: string;
  sessionLabel?: string;
  legendText?: string;
  theme?: ExcelThemeId;
  orientation?: 'landscape' | 'portrait';
  rows: Array<Record<string, unknown>>;
  isAttendanceMatrix?: boolean;
}): void {
  const { rows } = params;
  const headers = rows.length > 0 ? Object.keys(rows[0]) : ['Information'];
  const matrix =
    rows.length > 0
      ? rows.map((r) =>
          headers.map((h) => {
            const v = r[h];
            if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
              return v;
            }
            return v == null ? '' : String(v);
          })
        )
      : [['No records found']];

  exportStyledExcelWorkbook(params.fileName, [
    {
      sheetName: params.sheetName,
      reportTitle: params.reportTitle,
      reportSubtitle: params.reportSubtitle,
      schoolName: params.schoolName,
      schoolAddress: params.schoolAddress,
      sessionLabel: params.sessionLabel,
      legendText: params.legendText,
      theme: params.theme,
      orientation: params.orientation,
      headers,
      rows: matrix,
      isAttendanceMatrix: params.isAttendanceMatrix,
    },
  ]);
}
